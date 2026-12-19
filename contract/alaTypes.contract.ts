/**
 * Live contract check: calls each ALA fetch function for real, with small
 * page sizes, and compares what ALA sends back with the package's types.
 * Not part of the normal test run; see contract/vitest.config.ts and the
 * "ALA live types" workflow.
 *
 *   pnpm test:contract                        # report only
 *   ALA_CONTRACT_STRICT=1 pnpm test:contract  # also fail on type problems
 */
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import * as ts from "typescript"
import { describe, expect, it } from "vitest"

import {
  ALA_SPATIAL_FIELDS,
  fetchALAStateConservationSpecies,
  fetchAlaPointIntersect,
  fetchAlaSpeciesListEntries,
  fetchAlaSpeciesListItems,
  fetchAlaSpeciesLists,
  fetchAlaSpeciesListsForTaxon,
  fetchScientificNameMatch,
  fetchScientificNameMatches,
  searchAlaSpatialFields,
  fetchCommonNameMatch,
  fetchNameMatches,
  fetchSpecies,
  fetchSpeciesChunk,
  fetchSpeciesChunkByName,
  fetchSpeciesDetail,
  fetchSpeciesOccurrencesPage,
  getALASpeciesByLocation,
  getAlaOccurrenceFacets,
  getAlaOccurrencesByLocation,
  getSpeciesImages,
  getSpeciesLookup,
} from "../src/index.js"
import { compareToType, type Issue } from "./compareToType.js"

const here = dirname(fileURLToPath(import.meta.url))
const outDir = join(here, "out")

// Perth CBD, a small radius, so the location queries stay small.
const LAT = -31.9523
const LNG = 115.8613

type Sample = {
  name: string
  target: string
  endpoint: string
  value: unknown
}

const PAUSE_MS = 400
const REQUEST_TIMEOUT_MS = 60_000
const pause = () => new Promise((resolve) => setTimeout(resolve, PAUSE_MS))

// Record the last request's URL and raw JSON body, so raw responses can be
// checked even where a fetcher reshapes them.
const realFetch = globalThis.fetch
let lastUrl = ""
let lastRaw: unknown = undefined
const requests: string[] = []
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  await pause()
  const url = typeof input === "string" ? input : input.toString()
  lastUrl = url
  const started = Date.now()
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout
  let response: Response
  try {
    response = await realFetch(input, { ...init, signal })
  } catch (error) {
    const line = `${init?.method ?? "GET"} failed after ${Date.now() - started} ms (${(error as Error).name}) ${url}`
    requests.push(line)
    console.log(line)
    throw error
  }
  const line = `${init?.method ?? "GET"} ${response.status} in ${Date.now() - started} ms ${url}`
  requests.push(line)
  console.log(line)
  try {
    lastRaw = await response.clone().json()
  } catch {
    lastRaw = undefined
  }
  return response
}) as typeof fetch

const endpointOf = (url: string) => url.split("?")[0] ?? url

const parentOf = (path: string) => path.slice(0, path.lastIndexOf("."))
const fieldOf = (path: string) => path.slice(path.lastIndexOf(".") + 1)

const formatIssues = (issues: Issue[], seen: Map<string, number>) => {
  const lines: string[] = []
  let problemCount = 0

  // Required fields ALA left out, grouped by the object they belong to.
  const missing = new Map<string, Issue[]>()
  for (const issue of issues.filter((i) => i.kind === "missing")) {
    const parent = parentOf(issue.path)
    missing.set(parent, [...(missing.get(parent) ?? []), issue])
  }
  for (const [parent, list] of missing) {
    const of = seen.get(parent) ?? 0
    const always = list.filter((i) => i.count >= of)
    const sometimes = list.filter((i) => i.count < of)
    if (always.length) {
      problemCount += always.length
      lines.push(
        `- **missing** in \`${parent}\` (all ${of} records), ${always.length} required fields: ${always.map((i) => `\`${fieldOf(i.path)}\``).join(", ")}`,
      )
    }
    if (sometimes.length) {
      problemCount += sometimes.length
      lines.push(
        `- **sometimes missing** in \`${parent}\` (should be optional): ${sometimes.map((i) => `\`${fieldOf(i.path)}\` (absent in ${i.count} of ${of})`).join(", ")}`,
      )
    }
  }

  for (const kind of ["null", "wrong-type", "unexpected-value"] as const) {
    for (const issue of issues
      .filter((i) => i.kind === kind)
      .sort((a, b) => a.path.localeCompare(b.path))) {
      problemCount += 1
      const times = issue.count > 1 ? ` (x${issue.count})` : ""
      lines.push(`- **${kind}** \`${issue.path}\`: ${issue.detail}${times}`)
    }
  }

  const extras = issues.filter((i) => i.kind === "extra")
  if (extras.length) {
    const byParent = new Map<string, string[]>()
    for (const i of extras) {
      const parent = parentOf(i.path)
      byParent.set(parent, [...(byParent.get(parent) ?? []), `\`${fieldOf(i.path)}\` (${i.detail})`])
    }
    for (const [parent, fields] of byParent)
      lines.push(`- **not in the type** in \`${parent}\`, ${fields.length} fields: ${fields.join(", ")}`)
  }
  return { lines, problemCount }
}

/**
 * Fixed taxa, so that the requests that need GUIDs or names never depend on
 * what a search happens to return.
 */
const FIXTURES = {
  /** Eucalyptus marginata (jarrah) and two more plants. */
  plantGuids: [
    "https://id.biodiversity.org.au/taxon/apni/51302290",
    "https://id.biodiversity.org.au/node/apni/2888838",
    "https://id.biodiversity.org.au/node/apni/2907338",
  ],
  /** Two Dasyurus species. */
  faunaGuids: [
    "https://biodiversity.org.au/afd/taxa/1e9f1b49-78b5-409d-91f2-21615ce88e9d",
    "https://biodiversity.org.au/afd/taxa/c6030d1b-3542-448e-8f8f-c78e1089c557",
  ],
  /** Plants on WA's conservation list (dr2201). */
  waListedGuids: [
    "https://id.biodiversity.org.au/node/apni/2914280",
    "https://id.biodiversity.org.au/node/apni/2909383",
    "https://id.biodiversity.org.au/node/apni/2891603",
  ],
  plantNames: [
    "Eucalyptus marginata",
    "Eucalyptus marginata subsp. marginata",
    "Eucalyptus marginata subsp. thalassica",
  ],
  /**
   * A field list's worth of names: a synonym (Dryandra sessilis, now
   * Banksia sessilis), a misspelling, an animal and a name that matches
   * nothing.
   */
  fieldListNames: [
    "Eucalyptus marginata",
    "Dryandra sessilis",
    "Banksia grandiss",
    "Dasyurus geoffroii",
    "Notaplantus fakeus",
  ],
} as const

// A point in the Indian Ocean, outside every land layer.
const SEA_LAT = -32.0
const SEA_LNG = 112.0

/** True when a response holds nothing to check the type against. */
const isEmptySample = (value: unknown): boolean => {
  if (value === null || value === undefined) return true
  if (Array.isArray(value))
    // A facet response is a list of facets, each with its own results.
    return (
      value.length === 0 ||
      value.every(
        (item) =>
          typeof item === "object" &&
          item !== null &&
          Array.isArray((item as { fieldResult?: unknown }).fieldResult) &&
          (item as { fieldResult: unknown[] }).fieldResult.length === 0,
      )
    )
  if (typeof value !== "object") return false
  const record = value as Record<string, unknown>
  for (const key of ["occurrences", "searchDTOList"])
    if (Array.isArray(record[key]))
      return (record[key] as unknown[]).every((item) => item === null)
  return Object.keys(record).length === 0
}

describe("ALA responses match the TypeScript types", () => {
  it("checks every ALA fetcher against live responses", async () => {
    const samples: Sample[] = []
    const failures: string[] = []

    const take = async (
      name: string,
      target: string,
      run: () => Promise<unknown>,
      useRaw = false,
    ) => {
      try {
        const result = await run()
        const value = useRaw ? lastRaw : result
        // An empty answer would let the type check pass without checking
        // anything, so it counts as a failed request.
        if (isEmptySample(value)) {
          failures.push(`${name}: returned no records to check (${lastUrl})`)
          return result
        }
        samples.push({
          name,
          target,
          endpoint: endpointOf(lastUrl),
          value,
        })
        return result
      } catch (error) {
        failures.push(`${name}: ${(error as Error).message} (${lastUrl})`)
        return undefined
      }
    }

    await take("species search (plants)", "T_speciesSearch", () =>
      fetchSpecies("Eucalyptus marginata", { limit: 5, kingdom: "Plantae" }),
    )
    await take("species search (fauna)", "T_speciesSearch", () =>
      fetchSpecies("Dasyurus", { limit: 5, kingdom: "Animalia" }),
    )
    await take("species search (conservation listed)", "T_speciesSearch", () =>
      fetchSpecies("Grevillea", { limit: 5, conservationSpeciesOnly: true }),
    )

    const [plantGuid] = FIXTURES.plantGuids
    const [faunaGuid] = FIXTURES.faunaGuids
    const someGuids = [...FIXTURES.plantGuids, ...FIXTURES.faunaGuids]

    await take("bulk search by GUID", "T_bulkSearchByGuid", () =>
      fetchSpeciesChunk(someGuids),
    )
    await take("bulk search by name", "T_bulkSearchByName", () =>
      fetchSpeciesChunkByName([...FIXTURES.plantNames], "Plantae"),
    )
    await take("bulk lookup", "T_bulkLookup", () =>
      getSpeciesLookup([...someGuids, "not-a-real-guid"]),
    )
    await take("species detail (plant)", "T_speciesDetail", () =>
      fetchSpeciesDetail(plantGuid),
    )
    await take("species detail (animal)", "T_speciesDetail", () =>
      fetchSpeciesDetail(faunaGuid),
    )
    await take("name matching", "T_nameMatching", () =>
      fetchNameMatches("Eucalyptus marg", { limit: 5 }),
    )
    await take(
      "common name match",
      "T_commonNameMatch",
      () => fetchCommonNameMatch("Jarrah"),
      true,
    )
    await take("species images", "T_speciesImages", () =>
      getSpeciesImages(plantGuid),
    )
    await take(
      "state conservation list",
      "T_stateConservation",
      () => fetchALAStateConservationSpecies([...FIXTURES.waListedGuids], "WA"),
    )
    await take(
      "species by area (raw facets)",
      "T_speciesByLocationFacets",
      () =>
        getALASpeciesByLocation({
          lat: LAT,
          lng: LNG,
          radius: 2,
          kingdom: "Plantae",
          maxResults: 20,
        }),
      true,
    )
    await take("occurrences by area", "T_occurrencesByArea", () =>
      getAlaOccurrencesByLocation({
        lat: LAT,
        lng: LNG,
        radius: 2,
        pageSize: 5,
        kingdom: "Plantae",
      }),
    )
    await take("occurrences for one taxon", "T_occurrences", () =>
      fetchSpeciesOccurrencesPage(plantGuid, { pageSize: 5 }),
    )

    // Facets named in the request. The record search and the facets service
    // shape them differently (the search sends no per-facet `count`), so each
    // is sampled, with more than one facet so a multi-field response is seen.
    await take("occurrences by area, with facets", "T_occurrencesByArea", () =>
      getAlaOccurrencesByLocation({
        lat: LAT,
        lng: LNG,
        radius: 2,
        pageSize: 5,
        kingdom: "Plantae",
        facets: ["family", "decade"],
        facetLimit: 3,
      }),
    )
    await take("occurrences for one taxon, with facets", "T_occurrences", () =>
      fetchSpeciesOccurrencesPage(plantGuid, {
        pageSize: 5,
        facets: ["year", "stateProvince"],
        facetLimit: 3,
      }),
    )
    await take("occurrence facets (several fields)", "T_occurrenceFacets", () =>
      getAlaOccurrenceFacets({
        facets: ["family", "decade", "basisOfRecord"],
        lat: LAT,
        lng: LNG,
        radius: 2,
        kingdom: "Plantae",
        facetLimit: 3,
      }),
    )

    const allFields = Object.values(ALA_SPATIAL_FIELDS)
    await take("point intersect", "T_pointIntersect", () =>
      fetchAlaPointIntersect(allFields, { lat: LAT, lng: LNG }),
    )
    await take("point intersect (at sea)", "T_pointIntersect", () =>
      fetchAlaPointIntersect(allFields, { lat: SEA_LAT, lng: SEA_LNG }),
    )
    await take("spatial field search", "T_spatialFieldSearch", () =>
      searchAlaSpatialFields("IBRA"),
    )

    await take("scientific name match", "T_scientificNameMatch", () =>
      fetchScientificNameMatch("Eucalyptus marginata", { kingdom: "Plantae" }),
    )
    await take("scientific name match (synonym)", "T_scientificNameMatch", () =>
      fetchScientificNameMatch("Dryandra sessilis", { kingdom: "Plantae" }),
    )
    await take("scientific name match (no match)", "T_scientificNameMatch", () =>
      fetchScientificNameMatch("Notaplantus fakeus"),
    )
    await take("scientific name matches (bulk)", "T_scientificNameMatches", () =>
      fetchScientificNameMatches([...FIXTURES.fieldListNames, null]),
    )

    await take("species lists (authoritative conservation)", "T_speciesLists", () =>
      fetchAlaSpeciesLists({
        listType: "CONSERVATION_LIST",
        isAuthoritative: true,
        pageSize: 10,
      }),
    )
    await take("species lists for a taxon", "T_speciesLists", () =>
      fetchAlaSpeciesListsForTaxon(FIXTURES.waListedGuids[0], { pageSize: 10 }),
    )
    await take("species list items", "T_speciesListItems", () =>
      fetchAlaSpeciesListItems(["dr2201"], { pageSize: 10 }),
    )
    await take("species list entries", "T_speciesListItems", () =>
      fetchAlaSpeciesListEntries(["dr2201"], [...FIXTURES.waListedGuids]),
    )

    // Compare each sample with its type.
    const targetsFile = join(here, "targets.ts")
    const program = ts.createProgram([targetsFile], {
      strict: true,
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.NodeNext,
      moduleResolution: ts.ModuleResolutionKind.NodeNext,
      jsx: ts.JsxEmit.ReactJSX,
      skipLibCheck: true,
      noEmit: true,
      types: [],
    })
    const checker = program.getTypeChecker()
    const source = program.getSourceFile(targetsFile)
    const moduleSymbol = source && checker.getSymbolAtLocation(source)
    if (!moduleSymbol) throw new Error("Could not load targets.ts")
    const exportsByName = new Map(
      checker.getExportsOfModule(moduleSymbol).map((s) => [s.getName(), s]),
    )

    mkdirSync(join(outDir, "samples"), { recursive: true })
    const report: string[] = [
      "# ALA responses against the ala-ts types",
      "",
      `Run ${new Date().toISOString()}, ${requests.length} requests.`,
      "",
    ]
    let totalProblems = 0
    for (const sample of samples) {
      const symbol = exportsByName.get(sample.target)
      if (!symbol) throw new Error(`No type ${sample.target} in targets.ts`)
      const type = checker.getDeclaredTypeOfSymbol(symbol)
      const { issues, seen } = compareToType(ts, checker, sample.value, type)
      const { lines, problemCount } = formatIssues(issues, seen)
      totalProblems += problemCount
      const size = Array.isArray(sample.value) ? ` ${sample.value.length} items,` : ""
      report.push(
        `## ${sample.name}`,
        "",
        `\`${sample.endpoint}\` checked against \`${checker.typeToString(type)}\`,${size} ${problemCount} problems.`,
        "",
        ...(lines.length ? lines : ["- matches"]),
        "",
      )
      writeFileSync(
        join(outDir, "samples", `${sample.name.replace(/\W+/g, "-")}.json`),
        JSON.stringify(sample.value, null, 2),
      )
    }
    if (failures.length)
      report.push("## Requests that failed", "", ...failures.map((f) => `- ${f}`), "")
    report.push("## Requests", "", ...requests.map((r) => `- ${r}`), "")

    const text = report.join("\n")
    writeFileSync(join(outDir, "report.md"), text)
    if (process.env.GITHUB_STEP_SUMMARY)
      appendFileSync(process.env.GITHUB_STEP_SUMMARY, text)
    console.log(text)

    expect(failures).toEqual([])
    if (process.env.ALA_CONTRACT_STRICT) expect(totalProblems).toBe(0)
  }, 420_000)
})
