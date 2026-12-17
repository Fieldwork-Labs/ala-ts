import type { RequestOptions } from "./config.js"
import { alaKingdomFilter, type AlaKingdom } from "./kingdom.js"
import {
  readSpeciesSearchResults,
  SPECIES_SEARCH_URL,
  type AlaSpeciesSearchResult,
} from "./speciesSearch.js"

/** GUIDs or names per request, which keeps the URL short enough. */
export const BULK_SEARCH_CHUNK_SIZE = 20

/**
 * Fetches accepted taxa for one chunk of GUIDs. When `kingdom` is omitted no
 * kingdom filter is applied, so taxa of any kingdom resolve. Pass at most
 * `BULK_SEARCH_CHUNK_SIZE` GUIDs; `chunk` splits a longer list.
 */
export const fetchSpeciesChunk = async (
  guids: string[],
  kingdom?: AlaKingdom,
  { signal }: RequestOptions = {},
): Promise<AlaSpeciesSearchResult[]> => {
  if (guids.length === 0) return []

  const fq = [
    ...(kingdom ? [alaKingdomFilter(kingdom)] : []),
    `(${guids.map((guid) => `guid:"${encodeURI(guid)}"`).join(" OR ")})`,
    "taxonomicStatus:accepted",
  ].join(" AND ")

  // ALA returns 10 results per request by default, which silently drops
  // most of a 20-GUID chunk. Each GUID resolves to at most one accepted
  // taxon, so one result per GUID is enough.
  const params = new URLSearchParams({
    fq,
    pageSize: guids.length.toString(),
  })

  const response = await fetch(`${SPECIES_SEARCH_URL}?${params}`, { signal: signal ?? null })
  return readSpeciesSearchResults(response)
}
