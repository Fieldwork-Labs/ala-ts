import { assertOk, type RequestOptions } from "./config.js"
import { matchesAlaKingdom, type AlaKingdom } from "./kingdom.js"

export const BULK_LOOKUP_URL =
  "https://api.ala.org.au/species/species/guids/bulklookup"

/** One taxon from ALA's bulk GUID lookup. */
export interface SpeciesLookupResult {
  guid: string
  name: string
  scientificName: string
  author: string | null
  nameComplete: string
  rank: string
  kingdom: string
  phylum: string
  classs: string
  order: string
  family: string
  genus: string
  datasetName: string
  datasetID: string
  wikiUrl: string | null
  hiddenImages: unknown[] | null
  thumbnailUrl?: string
  smallImageUrl?: string
  largeImageUrl?: string
  linkIdentifier: string
  commonNameSingle?: string
}

export interface SpeciesLookupResponse {
  /** Positional entries; ALA returns null for GUIDs it cannot resolve. */
  searchDTOList: (SpeciesLookupResult | null)[]
}

/**
 * Looks up taxa by GUID in one POST (ALA accepts up to 5,000 GUIDs). The
 * endpoint has no kingdom parameter, so with `kingdom` set, entries from
 * another kingdom come back as null. Entries stay positional either way.
 */
export const getSpeciesLookup = async (
  guids: string[],
  kingdom?: AlaKingdom,
  { signal }: RequestOptions = {},
): Promise<SpeciesLookupResponse> => {
  const response = await fetch(BULK_LOOKUP_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(guids),
    signal: signal ?? null,
  })
  assertOk(response)
  const data = (await response.json()) as SpeciesLookupResponse
  if (!kingdom) return data
  return {
    ...data,
    searchDTOList: data.searchDTOList.map((entry) =>
      entry && matchesAlaKingdom(entry.kingdom, kingdom) ? entry : null,
    ),
  }
}
