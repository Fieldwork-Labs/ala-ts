/**
 * The TypeScript types that each live ALA sample is checked against. Each
 * alias is what a fetch function says it returns (or, for raw bodies, what
 * it casts the JSON to).
 */
import type {
  AlaCommonNameMatch,
  AlaIntersectResult,
  AlaNameUsageMatch,
  AlaSpatialField,
  AlaSpeciesListItem,
  AlaSpeciesListsPage,
  FacetField,
  OccurrencesQueryResponse,
  fetchALAStateConservationSpecies,
  fetchNameMatches,
  fetchSpecies,
  fetchSpeciesChunk,
  fetchSpeciesChunkByName,
  fetchSpeciesDetail,
  getAlaOccurrenceFacets,
  getAlaOccurrencesByLocation,
  getSpeciesImages,
  getSpeciesLookup,
} from "../src/index.js"

export type T_speciesSearch = Awaited<ReturnType<typeof fetchSpecies>>
export type T_bulkSearchByGuid = Awaited<ReturnType<typeof fetchSpeciesChunk>>
export type T_bulkSearchByName = Awaited<
  ReturnType<typeof fetchSpeciesChunkByName>
>
export type T_bulkLookup = Awaited<ReturnType<typeof getSpeciesLookup>>
export type T_speciesDetail = NonNullable<
  Awaited<ReturnType<typeof fetchSpeciesDetail>>
>
export type T_nameMatching = Awaited<ReturnType<typeof fetchNameMatches>>
export type T_commonNameMatch = AlaCommonNameMatch
export type T_speciesImages = Awaited<ReturnType<typeof getSpeciesImages>>
export type T_stateConservation = Awaited<
  ReturnType<typeof fetchALAStateConservationSpecies>
>
export type T_speciesByLocationFacets = FacetField[]
export type T_occurrenceFacets = Awaited<
  ReturnType<typeof getAlaOccurrenceFacets>
>
export type T_occurrencesByArea = NonNullable<
  Awaited<ReturnType<typeof getAlaOccurrencesByLocation>>
>
export type T_occurrences = OccurrencesQueryResponse
export type T_pointIntersect = AlaIntersectResult[]
export type T_spatialFieldSearch = AlaSpatialField[]
export type T_scientificNameMatch = AlaNameUsageMatch
export type T_scientificNameMatches = (AlaNameUsageMatch | null)[]
export type T_speciesLists = AlaSpeciesListsPage
export type T_speciesListItems = AlaSpeciesListItem[]
