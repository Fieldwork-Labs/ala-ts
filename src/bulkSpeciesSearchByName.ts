import { alaKingdomFilter, type AlaKingdom } from "./kingdom.js"
import {
  readSpeciesSearchResults,
  SPECIES_SEARCH_URL,
  type AlaSpeciesSearchResult,
} from "./speciesSearch.js"

/** Result headroom per queried name, since a name can match several taxa. */
const RESULTS_PER_NAME = 10

/**
 * Fetches taxa for one chunk of scientific names. When `kingdom` is omitted
 * no kingdom filter is applied. `conservationSpeciesOnly` keeps only taxa
 * with a WA or national conservation status, as the species search does.
 * Pass at most `BULK_SEARCH_CHUNK_SIZE` names; `chunk` splits a longer list.
 */
export const fetchSpeciesChunkByName = async (
  names: string[],
  kingdom?: AlaKingdom,
  conservationSpeciesOnly = false,
  signal?: AbortSignal,
): Promise<AlaSpeciesSearchResult[]> => {
  if (names.length === 0) return []

  const fq = [
    ...(kingdom ? [alaKingdomFilter(kingdom)] : []),
    `(${names.map((name) => `scientificName:"${name}"`).join(" OR ")})`,
    // Leaves out illegitimate names that would otherwise match.
    'NOT nomenclaturalStatus:"nom. illeg."',
    ...(conservationSpeciesOnly
      ? ["(conservationStatusWA_s:* OR conservationStatusAUS_s:*)"]
      : []),
  ].join(" AND ")

  // ALA defaults to 10 results per request, which silently drops most of a
  // chunk (20 names regularly resolve to more taxa than that, once synonyms
  // and infraspecific ranks are counted) and reports the dropped names as
  // unmatched. Ask for a page big enough that no chunk can overflow it.
  const params = new URLSearchParams({
    fq,
    pageSize: (names.length * RESULTS_PER_NAME).toString(),
  })

  const response = await fetch(`${SPECIES_SEARCH_URL}?${params}`, { signal: signal ?? null })
  return readSpeciesSearchResults(response)
}
