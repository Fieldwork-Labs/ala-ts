export interface ImageMetadata {
  [key: string]: Record<string, unknown>
}

/**
 * One occurrence record from ALA's occurrence search.
 *
 * Optional fields are ones ALA leaves out of records that have no value for
 * them, which for many fields is most records.
 */
export interface Occurrence {
  uuid: string
  occurrenceID?: string
  dataHubUid?: string[]
  dataHub?: string[]
  institutionUid?: string
  raw_institutionCode?: string
  institutionName?: string
  raw_collectionCode?: string
  collectionUid?: string
  collectionName?: string
  raw_catalogNumber?: string
  taxonConceptID: string
  /** Start of the event, in milliseconds since 1970. */
  eventDate?: number
  /** End of the event, in milliseconds since 1970. */
  eventDateEnd?: number
  scientificName: string
  vernacularName: string
  taxonRank: string
  taxonRankID: number
  raw_countryCode?: string
  country: string
  kingdom: string
  phylum: string
  classs: string
  order: string
  family: string
  genus: string
  genusGuid: string
  species: string
  speciesGuid: string
  subspecies?: string
  subspeciesGuid?: string
  stateProvince: string
  decimalLatitude: number
  decimalLongitude: number
  latLong: string
  /** Point coordinates rounded to 1, 0.1, 0.01, 0.001 and 0.0001 degrees. */
  point1?: string
  point01?: string
  point001?: string
  point0001?: string
  point00001?: string
  coordinateUncertaintyInMeters?: number
  geospatialKosher?: string
  year?: number
  month?: string
  basisOfRecord: string
  typeStatus?: string[]
  raw_locationRemarks?: string
  raw_occurrenceRemarks?: string
  dataProviderUid?: string
  dataProviderName?: string
  dataResourceUid: string
  dataResourceName: string
  assertions: string[]
  userAssertions?: string
  hasUserAssertions?: boolean
  speciesGroups: string[]
  image?: string
  images?: string[]
  spatiallyValid: boolean
  recordedBy?: string[]
  collector?: string[]
  collectors?: string[]
  raw_scientificName: string
  raw_basisOfRecord?: string
  raw_typeStatus?: string
  raw_vernacularName?: string
  multimedia?: string[]
  license: string
  /** Free text or a code, e.g. "verified", "needs_id" or "2". */
  identificationVerificationStatus?: string
  countryConservation?: string
  stateConservation?: string
  countryInvasive?: string
  stateInvasive?: string
  sensitive?: string
  recordNumber?: string
  references?: string
  rights?: string
  gridReference?: string
  imageMetadata?: ImageMetadata[]
  imageUrl?: string
  largeImageUrl?: string
  smallImageUrl?: string
  thumbnailUrl?: string
  imageUrls?: string[]
  occurrenceYear?: string
  occurrenceDetails?: string
  namesLsid?: string
  left?: number
  right?: number
}

export interface FacetResult {
  label: string
  i18nCode: string
  count: number
  fq: string
}

export interface FacetField {
  fieldName: string
  fieldResult: FacetResult[]
  /**
   * Not reliable, so don't use it to decide when to stop paging a facet. The
   * facets service (`getAlaOccurrenceFacets`, species by area) sends it, but
   * with several facets in one request it copies the first facet's count of
   * distinct values onto every facet. The occurrence search sends no `count`
   * in its `facetResults` at all.
   */
  count?: number
}

export interface ActiveFacet {
  name: string
  displayName: string
  value: string
}

/**
 * The body of ALA's occurrence search. `T` is the record shape, which is
 * narrower than `Occurrence` when the request names its fields with `fl`.
 */
export interface OccurrencesQueryResponse<T = Occurrence> {
  pageSize: number
  startIndex: number
  totalRecords: number
  sort: string
  dir: string
  status: string
  errorMessage?: string
  occurrences: T[]
  facetResults: FacetField[]
  query: string
  urlParameters: string
  queryTitle: string
  activeFacetMap: Record<string, ActiveFacet>
  activeFacetObj: Record<string, ActiveFacet[]>
}
