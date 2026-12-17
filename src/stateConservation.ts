import { chunk } from "./chunk.js"
import { assertOk, type RequestOptions } from "./config.js"
import { matchesAlaKingdom, type AlaKingdom } from "./kingdom.js"

export const STATE_CONSERVATION_URL = "https://api.ala.org.au/specieslist/v2/species"

/**
 * A conservative limit that keeps the URL below common proxy/browser limits
 * for typical ALA GUIDs.
 */
export const ALA_STATE_CONSERVATION_GUID_CHUNK_SIZE = 20

/**
 * ALA authoritative conservation lists by Australian state or territory.
 *
 * Catalogue for adding other states:
 * https://lists.ala.org.au/?filters=listType:CONSERVATION_LIST,isAuthoritative:true
 */
export const ALA_STATE_CONSERVATION_SPECIES_LIST_IDS = {
  WA: "dr2201",
} as const

export type ALAStateConservationState =
  keyof typeof ALA_STATE_CONSERVATION_SPECIES_LIST_IDS

export type ALAStateConservationSpeciesProperty = {
  key: string
  value: string
}

export type ALAStateConservationSpeciesClassification = {
  success: boolean
  scientificName: string | null
  scientificNameAuthorship: string | null
  taxonConceptID: string
  rank: string | null
  rankID: number | null
  matchType: string | null
  nameType: string | null
  kingdom: string | null
  kingdomID: string | null
  phylum: string | null
  phylumID: string | null
  class: string | null
  classID: string | null
  order: string | null
  orderID: string | null
  family: string | null
  familyID: string | null
  genus: string | null
  genusID: string | null
  species: string | null
  speciesID: string | null
  vernacularName: string | null
  speciesGroup: string | null
  speciesSubgroup: string | null
  issues: string[] | null
  lft: number | null
  rgt: number | null
}

export type ALAStateConservationSpecies = {
  id: string
  version: number
  speciesListID: string
  taxonID: string | null
  suppliedName: string
  scientificName: string
  vernacularName: string
  kingdom: string | null
  phylum: string | null
  class: string | null
  order: string | null
  family: string | null
  genus: string | null
  properties: ALAStateConservationSpeciesProperty[]
  classification: ALAStateConservationSpeciesClassification
  dateCreated: number
  lastUpdated: number
  lastUpdatedBy: string | null
}

export const chunkALAStateConservationSpeciesGuids = (
  guids: string[],
): string[][] => chunk(guids, ALA_STATE_CONSERVATION_GUID_CHUNK_SIZE)

export const fetchALAStateConservationSpecies = async (
  guids: string[],
  state: ALAStateConservationState = "WA",
  /** Filters the results; the list endpoint has no kingdom parameter. */
  kingdom?: AlaKingdom,
  { signal }: RequestOptions = {},
): Promise<ALAStateConservationSpecies[]> => {
  if (guids.length === 0) return []

  const params = new URLSearchParams({
    speciesListIDs: ALA_STATE_CONSERVATION_SPECIES_LIST_IDS[state],
    guids: guids.join(","),
    page: "1",
    pageSize: guids.length.toString(),
  })

  const response = await fetch(`${STATE_CONSERVATION_URL}?${params}`, { signal: signal ?? null })
  assertOk(response)

  const species = (await response.json()) as ALAStateConservationSpecies[]
  if (!kingdom) return species
  return species.filter((entry) =>
    matchesAlaKingdom(entry.kingdom ?? entry.classification?.kingdom, kingdom),
  )
}
