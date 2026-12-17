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
  fetchALAStateConservationSpecies,
  fetchCommonNameMatch,
  fetchNameMatches,
  fetchSpecies,
  fetchSpeciesChunk,
  fetchSpeciesChunkByName,
  fetchSpeciesDetail,
  fetchSpeciesOccurrencesPage,
  getALASpeciesByLocation,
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
        samples.push({
          name,
          target,
          endpoint: endpointOf(lastUrl),
          value: useRaw ? lastRaw : result,
        })
        return result
      } catch (error) {
        failures.push(`${name}: ${(error as Error).message} (${lastUrl})`)
        return undefined
      }
    }

    const plants = (await take("species search (plants)", "T_speciesSearch", () =>
      fetchSpecies("Eucalyptus marginata", { limit: 5, kingdom: "Plantae" }),
    )) as Array<{ guid: string; scientificName: string }> | undefined
    const fauna = (await take("species search (fauna)", "T_speciesSearch", () =>
      fetchSpecies("Dasyurus", { limit: 5, kingdom: "Animalia" }),
    )) as Array<{ guid: string; scientificName: string }> | undefined
    const listed = (await take(
      "species search (conservation listed)",
      "T_speciesSearch",
      () => fetchSpecies("Grevillea", { limit: 5, conservationSpeciesOnly: true }),
    )) as Array<{ guid: string; scientificName: string }> | undefined

    const plantGuids = (plants ?? []).slice(0, 3).map((r) => r.guid)
    const faunaGuids = (fauna ?? []).slice(0, 2).map((r) => r.guid)
    const listedGuids = (listed ?? []).slice(0, 3).map((r) => r.guid)
    const someGuids = [...plantGuids, ...faunaGuids]
    const plantGuid = plantGuids[0]
    const faunaGuid = faunaGuids[0]

    await take("bulk search by GUID", "T_bulkSearchByGuid", () =>
      fetchSpeciesChunk(someGuids),
    )
    await take("bulk search by name", "T_bulkSearchByName", () =>
      fetchSpeciesChunkByName(
        (plants ?? []).slice(0, 3).map((r) => r.scientificName),
        "Plantae",
      ),
    )
    await take("bulk lookup", "T_bulkLookup", () =>
      getSpeciesLookup([...someGuids, "not-a-real-guid"]),
    )
    if (plantGuid)
      await take("species detail (plant)", "T_speciesDetail", () =>
        fetchSpeciesDetail(plantGuid),
      )
    if (faunaGuid)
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
    if (plantGuid)
      await take("species images", "T_speciesImages", () =>
        getSpeciesImages(plantGuid),
      )
    await take(
      "state conservation list",
      "T_stateConservation",
      () => fetchALAStateConservationSpecies(listedGuids, "WA"),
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
    if (plantGuid)
      await take("occurrences for one taxon", "T_occurrences", () =>
        fetchSpeciesOccurrencesPage(plantGuid, { pageSize: 5 }),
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
