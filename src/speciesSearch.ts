import { assertOk, type RequestOptions } from "./config.js"
import { alaKingdomFilter, type AlaKingdom } from "./kingdom.js"

export const SPECIES_SEARCH_URL = "https://api.ala.org.au/species/search"

/**
 * One taxon from ALA's species search (`/species/search`). Shared by the
 * search, bulk search by GUID and bulk search by name functions.
 *
 * Optional fields are ones ALA leaves out for some taxa: images for taxa
 * with none, and ranks that a taxon's classification doesn't use.
 */
export interface AlaSpeciesSearchResult {
  id: string
  guid: string
  linkIdentifier: string | null
  idxtype: string
  name: string
  kingdom: string | null
  nomenclaturalCode: string
  scientificName: string
  scientificNameAuthorship: string | null
  author: string | null
  nameComplete: string
  nameFormatted: string
  taxonomicStatus: string
  nomenclaturalStatus: string | null
  parentGuid: string | null
  rank: string
  rankID: number
  commonName: string
  commonNameSingle: string
  occurrenceCount: number | null
  conservationStatus: string | null
  favourite: string | null
  infoSourceName: string
  infoSourceURL: string
  acceptedConceptID?: string
  acceptedConceptName?: string
  image?: string
  imageUrl?: string
  thumbnailUrl?: string
  smallImageUrl?: string
  largeImageUrl?: string
  kingdomGuid?: string
  phylum?: string
  phylumGuid?: string
  subphylum?: string
  subphylumGuid?: string
  class?: string
  classGuid?: string
  subclass?: string
  subclassGuid?: string
  informal?: string
  informalGuid?: string
  superorder?: string
  superorderGuid?: string
  order?: string
  orderGuid?: string
  suborder?: string
  suborderGuid?: string
  infraorder?: string
  infraorderGuid?: string
  superfamily?: string
  superfamilyGuid?: string
  family?: string
  familyGuid?: string
  subfamily?: string
  subfamilyGuid?: string
  genus?: string
  genusGuid?: string
  species?: string
  speciesGuid?: string
  subspecies?: string
  subspeciesGuid?: string
}

/** The raw body of `/species/search`. */
export interface AlaSpeciesSearchResponse {
  searchResults: {
    totalRecords: number
    facetResults: unknown[]
    results: AlaSpeciesSearchResult[]
  }
}

/** Australian states and territories with an ALA conservation status field. */
export type AlaState = "WA" | "NT" | "SA" | "ACT" | "QLD" | "NSW" | "VIC" | "TAS"

export interface SpeciesSearchOptions extends RequestOptions {
  /** Maximum results. Defaults to 10. */
  limit?: number | undefined
  /** Restrict results to a taxonomic kingdom. Defaults to "Plantae". */
  kingdom?: AlaKingdom | undefined
  /** Only taxa with a conservation status in `state` or nationally. */
  conservationSpeciesOnly?: boolean | undefined
  /** State whose conservation status counts. Defaults to "WA". */
  state?: AlaState | undefined
}

/** Reads the results from a `/species/search` response. */
export const readSpeciesSearchResults = async (
  response: Response,
): Promise<AlaSpeciesSearchResult[]> => {
  assertOk(response)
  const data = (await response.json()) as AlaSpeciesSearchResponse
  return data.searchResults.results
}

/**
 * Searches accepted species and subspecies by name prefix.
 * @param searchTerm - the start of a scientific or common name
 */
export const fetchSpecies = async (
  searchTerm: string,
  options: SpeciesSearchOptions = {},
): Promise<AlaSpeciesSearchResult[]> => {
  const {
    limit = 10,
    kingdom = "Plantae",
    conservationSpeciesOnly = false,
    state = "WA",
    signal,
  } = options
  const fq = [
    alaKingdomFilter(kingdom),
    "(rank:species OR rank:subspecies)",
    "idxtype:TAXON",
    "taxonomicStatus:accepted",
  ]
  if (conservationSpeciesOnly)
    fq.push(`(conservationStatus${state}_s:* OR conservationStatusAUS_s:*)`)

  const params = new URLSearchParams({
    q: `${searchTerm.trim()}*`,
    fq: fq.join(" AND "),
    pageSize: limit.toString(),
  })

  const response = await fetch(`${SPECIES_SEARCH_URL}?${params}`, { signal: signal ?? null })
  return readSpeciesSearchResults(response)
}
