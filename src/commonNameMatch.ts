import { assertOk, type RequestOptions } from "./config.js"
import { matchesAlaKingdom, type AlaKingdom } from "./kingdom.js"

export const COMMON_NAME_MATCH_URL =
  "https://api.ala.org.au/namematching/api/searchByVernacularName"

/** ALA's best match for a common (vernacular) name. */
export interface AlaCommonNameMatch {
  success: boolean
  scientificName: string | null
  taxonConceptID: string | null
  vernacularName: string | null
  rank: string | null
  kingdom: string | null
  matchType: string | null
  scientificNameAuthorship?: string | null
  rankID?: number | null
  lft?: number | null
  rgt?: number | null
  nameType?: string | null
  kingdomID?: string | null
  phylum?: string | null
  phylumID?: string | null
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
  speciesGroup?: string[] | null
  speciesSubgroup?: string[] | null
  issues?: string[] | null
}

export interface CommonNameMatchOptions extends RequestOptions {
  kingdom?: AlaKingdom | undefined
}

const SELECTABLE_RANKS = new Set(["species", "subspecies"])

/**
 * Resolves a common name to ALA's single best-matching taxon, e.g. "fox" to
 * Vulpes vulpes. ALA ranks candidates server-side, which a prefix search
 * cannot do: searching "fox" there returns flying foxes and foxgloves
 * alongside the European fox.
 *
 * The endpoint matches whole names only and has no kingdom parameter, so
 * kingdom and rank filtering are applied to the result. Returns null when
 * there is no species or subspecies match.
 */
export const fetchCommonNameMatch = async (
  commonName: string,
  options: CommonNameMatchOptions = {},
): Promise<AlaCommonNameMatch | null> => {
  const { kingdom, signal } = options
  const params = new URLSearchParams({ vernacularName: commonName })

  const response = await fetch(`${COMMON_NAME_MATCH_URL}?${params}`, {
    signal: signal ?? null,
  })
  assertOk(response)

  const data = (await response.json()) as AlaCommonNameMatch

  if (!data.success || !data.taxonConceptID) return null
  if (!matchesAlaKingdom(data.kingdom, kingdom)) return null
  if (!SELECTABLE_RANKS.has(data.rank?.toLowerCase() ?? "")) return null

  return data
}
