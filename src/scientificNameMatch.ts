import { chunk } from "./chunk.js"
import { assertOk, type RequestOptions } from "./http.js"
import type { AlaKingdom } from "./kingdom.js"

export const NAME_MATCH_URL =
  "https://api.ala.org.au/namematching/api/searchByClassification"
export const BULK_NAME_MATCH_URL =
  "https://api.ala.org.au/namematching/api/searchAllByClassification"

/** How many names go in one bulk request. Longer lists are sent in turn. */
export const ALA_NAME_MATCH_CHUNK_SIZE = 100

/**
 * ALA's match for a name against the national taxonomy (APC for plants, AFD
 * for animals). ALA leaves out every empty field, so only `success` is
 * always there. When nothing matches, the body is
 * `{ success: false, issues: ["noMatch"] }`.
 */
export interface AlaNameUsageMatch {
  success: boolean
  /** The accepted name the input resolved to. */
  scientificName?: string | null
  scientificNameAuthorship?: string | null
  /** The accepted taxon's GUID. */
  taxonConceptID?: string | null
  rank?: string | null
  rankID?: number | null
  lft?: number | null
  rgt?: number | null
  /**
   * How the name matched: `exactMatch`, `canonicalMatch`, `phraseMatch`,
   * `fuzzyMatch`, `vernacularMatch`, `higherMatch` or `taxonIdMatch`. A
   * `higherMatch` found only a genus or family, not the name itself.
   */
  matchType?: string | null
  nameType?: string | null
  /**
   * Set when the input is a synonym of the matched name, such as
   * `SUBJECTIVE_SYNONYM`.
   */
  synonymType?: string | null
  kingdom?: string | null
  kingdomID?: string | null
  phylum?: string | null
  phylumID?: string | null
  /** The class. ALA spells the key with three s's. */
  classs?: string | null
  classID?: string | null
  order?: string | null
  orderID?: string | null
  family?: string | null
  familyID?: string | null
  genus?: string | null
  genusID?: string | null
  species?: string | null
  speciesID?: string | null
  vernacularName?: string | null
  speciesGroup?: string[] | null
  speciesSubgroup?: string[] | null
  /**
   * Problems or possible problems with the match, such as `homonym`,
   * `misappliedName` or `noMatch`.
   */
  issues?: string[] | null
}

/**
 * A name to match, with as much of its classification as you have. Only
 * some sort of name is needed; the rest helps ALA tell homonyms apart.
 */
export interface AlaNameSearch {
  scientificName?: string | undefined
  scientificNameAuthorship?: string | undefined
  kingdom?: string | undefined
  phylum?: string | undefined
  class?: string | undefined
  order?: string | undefined
  family?: string | undefined
  genus?: string | undefined
  specificEpithet?: string | undefined
  infraspecificEpithet?: string | undefined
  rank?: string | undefined
  vernacularName?: string | undefined
  taxonID?: string | undefined
  taxonConceptID?: string | undefined
}

export interface ScientificNameMatchOptions extends RequestOptions {
  /**
   * Sent as the kingdom of every name that doesn't give its own, so ALA can
   * tell a plant from an animal with the same name.
   */
  kingdom?: AlaKingdom | undefined
  /**
   * When ALA can't find the scientific name, also try it as a common name
   * or a taxon ID. Off by default, because a field list's typo can then
   * match an unrelated taxon by its common name.
   */
  loose?: boolean | undefined
}

type NameSearchBody = Record<string, string | boolean>

/** ALA's request body for a name: the class goes as `clazz`. */
const toNameSearchBody = (
  search: string | AlaNameSearch,
  { kingdom, loose }: ScientificNameMatchOptions,
): NameSearchBody => {
  const { class: clazz, ...rest } =
    typeof search === "string" ? { scientificName: search } : search
  const body: NameSearchBody = {}
  for (const [key, value] of Object.entries({ ...rest, clazz })) {
    const text = typeof value === "string" ? value.trim() : undefined
    if (text) body[key] = text
  }
  if (kingdom && !body.kingdom) body.kingdom = kingdom
  if (loose) body.loose = true
  return body
}

const postJson = async (
  url: string,
  body: unknown,
  signal: AbortSignal | undefined,
) => {
  const response = await fetch(url, {
    method: "POST",
    headers: { accept: "application/json", "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: signal ?? null,
  })
  assertOk(response)
  return response.json()
}

/**
 * Matches one name against the national taxonomy and returns ALA's verdict,
 * including the accepted name for a synonym and any issues such as a
 * homonym. Unlike `fetchNameMatches`, which suggests names as you type, this
 * resolves a whole name.
 *
 * ```ts
 * const match = await fetchScientificNameMatch("Eucalyptus marginata", {
 *   kingdom: "Plantae",
 * })
 * if (isAlaNameMatchFound(match)) console.log(match.taxonConceptID)
 * ```
 */
export const fetchScientificNameMatch = async (
  search: string | AlaNameSearch,
  options: ScientificNameMatchOptions = {},
): Promise<AlaNameUsageMatch> =>
  (await postJson(
    NAME_MATCH_URL,
    toNameSearchBody(search, options),
    options.signal,
  )) as AlaNameUsageMatch

/**
 * Matches a list of names, such as a field species list, in bulk: 100 names
 * a request. Returns one result per input, in order. A `null` input, or a
 * name that is blank, gives `null` back and isn't sent.
 */
export const fetchScientificNameMatches = async (
  searches: ReadonlyArray<string | AlaNameSearch | null>,
  options: ScientificNameMatchOptions = {},
): Promise<(AlaNameUsageMatch | null)[]> => {
  const bodies = searches.map((search) => {
    if (search === null) return null
    const body = toNameSearchBody(search, options)
    // A kingdom alone is not a name to match.
    const { kingdom: _kingdom, loose: _loose, ...name } = body
    return Object.keys(name).length > 0 ? body : null
  })
  if (bodies.every((body) => body === null)) return bodies.map(() => null)

  const results: (AlaNameUsageMatch | null)[] = []
  for (const part of chunk(bodies, ALA_NAME_MATCH_CHUNK_SIZE)) {
    if (part.every((body) => body === null)) {
      results.push(...part.map(() => null))
      continue
    }
    const matches = (await postJson(
      BULK_NAME_MATCH_URL,
      part,
      options.signal,
    )) as (AlaNameUsageMatch | null)[]
    results.push(...part.map((_, i) => matches[i] ?? null))
  }
  return results
}

/** Whether ALA found a taxon for the name. */
export const isAlaNameMatchFound = (
  match: AlaNameUsageMatch | null | undefined,
): match is AlaNameUsageMatch & { taxonConceptID: string } =>
  Boolean(match?.success && match.taxonConceptID)
