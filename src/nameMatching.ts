import { assertOk, type RequestOptions } from "./config.js"
import { matchesAlaKingdom, type AlaKingdom } from "./kingdom.js"

export const NAME_MATCHING_URL =
  "https://api.ala.org.au/namematching/api/autocomplete"

export interface TaxonClassification {
  kingdom: string | null
  kid: string | null
  phylum: string | null
  pid: string | null
  klass: string | null
  cid: string | null
  order: string | null
  oid: string | null
  family: string | null
  fid: string | null
  genus: string | null
  gid: string | null
  species: string | null
  sid: string | null
  specificEpithet: string | null
  subspecies: string | null
  infraspecificEpithet: string | null
  scientificName: string
  authorship: string | null
  rank: string | null
}

export interface SynonymMatch {
  lsid: string
  score: number
  commonname: string | null
  left: string | null
  rankId: number
  acceptedLsid: string
  name: string
  match: string
  rank: string | null
  cl: TaxonClassification
  right: string | null
  commonnames: string[]
}

export interface NameMatchResult {
  lsid: string
  score: number
  commonname: string | null
  synonymMatch?: SynonymMatch[]
  left: string | null
  rankId: number
  acceptedLsid: string | null
  name: string
  /** The name or synonym the search term matched. */
  match?: string
  rank: string | null
  cl: TaxonClassification
  right: string | null
  commonnames: string[]
}

export type NameMatchResponse = NameMatchResult[]

export interface NameMatchingOptions extends RequestOptions {
  /** Maximum results. Defaults to 10. */
  limit?: number | undefined
  /** Lowest score to keep. Defaults to 1. */
  scoreThreshold?: number | undefined
  kingdom?: AlaKingdom | undefined
}

const RANK_PRIORITY: Record<string, number> = {
  SPECIES: 0,
  SUBSPECIES: 1,
  VARIETY: 2,
}

const sortResults = (a: NameMatchResult, b: NameMatchResult) => {
  if (b.score !== a.score) return b.score - a.score
  const rankA = RANK_PRIORITY[a.rank ?? ""] ?? 99
  const rankB = RANK_PRIORITY[b.rank ?? ""] ?? 99
  return rankA - rankB
}

/**
 * Autocompletes taxon names, best match first, including synonyms.
 *
 * The endpoint has no kingdom parameter, so kingdom filtering is applied to
 * each result's classification.
 */
export const fetchNameMatches = async (
  searchTerm: string,
  options: NameMatchingOptions = {},
): Promise<NameMatchResponse> => {
  const { limit = 10, scoreThreshold = 1, kingdom, signal } = options
  const params = new URLSearchParams({
    q: searchTerm,
    includeSynonyms: "true",
    pageSize: limit.toString(),
  })

  const response = await fetch(`${NAME_MATCHING_URL}?${params}`, { signal: signal ?? null })
  assertOk(response)

  const data = (await response.json()) as NameMatchResponse

  return data.sort(sortResults).filter((result) => {
    if (result.score < scoreThreshold) return false
    if (!matchesAlaKingdom(result.cl.kingdom, kingdom)) return false
    return true
  })
}
