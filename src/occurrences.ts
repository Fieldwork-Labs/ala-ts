import { assertOk, type RequestOptions } from "./http.js"
import type { AlaKingdom } from "./kingdom.js"
import {
  withAlaOccurrenceDefaults,
  type AlaQualityProfile,
} from "./occurrenceDefaults.js"
import {
  applyOccurrenceArea,
  applyOccurrenceQueryOptions,
  hasOccurrenceArea,
  type OccurrenceAreaOptions,
  type OccurrenceFacetOptions,
  type OccurrenceFilterOptions,
  type OccurrenceSortOptions,
} from "./occurrenceQuery.js"
import type { Occurrence, OccurrencesQueryResponse } from "./occurrenceTypes.js"

export const OCCURRENCE_SEARCH_URL =
  "https://api.ala.org.au/occurrences/occurrences/search/"

/** ALA's default occurrence page size. */
export const OCCURRENCE_PAGE_SIZE = 100

/** The most records ALA serves for one query; deeper pages misbehave. */
export const MAX_OCCURRENCE_RESULTS = 5000

/** Fields that `getAlaOccurrencesByLocation` always asks for. */
export const OCCURRENCE_BY_LOCATION_FIELDS = [
  "scientificName",
  "taxonConceptID",
  "kingdom",
  "family",
  "raw_occurrenceRemarks",
  "stateConservation",
  "decimalLatitude",
  "decimalLongitude",
  "year",
] as const satisfies ReadonlyArray<keyof Occurrence>

/**
 * A record from `getAlaOccurrencesByLocation`: the fields it asks for, plus
 * any `extraFields`. ALA leaves out fields a record has no value for, so all
 * but the always-present ones are optional.
 */
export type OccurrenceByLocation<Extra extends keyof Occurrence = never> =
  Pick<
    Occurrence,
    | "scientificName"
    | "taxonConceptID"
    | "kingdom"
    | "family"
    | "decimalLatitude"
    | "decimalLongitude"
  > &
    Partial<
      Pick<
        Occurrence,
        "raw_occurrenceRemarks" | "stateConservation" | "year" | Extra
      >
    >

/**
 * How many records to ask for in a page starting at `start`, so that no
 * request goes past `maxResults` (5000 when left out). 0 means the cap is
 * already reached, or that `pageSize` was 0.
 */
export const getOccurrencePageSize = (
  start: number,
  maxResults: number = MAX_OCCURRENCE_RESULTS,
  pageSize: number = OCCURRENCE_PAGE_SIZE,
): number => Math.max(0, Math.min(pageSize, maxResults - start))

export interface OccurrencesByLocationOptions<
  Extra extends keyof Occurrence = never,
> extends RequestOptions,
    OccurrenceAreaOptions,
    OccurrenceFilterOptions,
    OccurrenceSortOptions,
    OccurrenceFacetOptions {
  /**
   * Upper bound on records across pages; at most 5000. A page is shortened
   * so that it never runs past this.
   */
  maxResults?: number | undefined
  /** Records per page. Defaults to 100. */
  pageSize?: number | undefined
  /** Only records of taxa with a state conservation listing. */
  conservationListed?: boolean | undefined
  /** Defaults to "Plantae". */
  kingdom?: AlaKingdom | undefined
  /** Index of the first record, for paging. */
  pageParam?: number | undefined
  /** More fields to return with each record. */
  extraFields?: Extra[] | undefined
  /** A search query to narrow the records. Defaults to all records. */
  q?: string | undefined
  /** The ALA data profile to search under. Defaults to "ALA". */
  qualityProfile?: AlaQualityProfile | undefined
}

/**
 * One page of occurrence records of species and subspecies in an area (a WKT
 * polygon, or a point and radius), using ALA's "ALA" data profile and the
 * standard filters. Narrow the records with `filters`, `fq` and `q`, order
 * them with `sort` and `dir`, and count them by field with `facets`: the
 * counts come back in `facetResults`, alongside the record page. Returns
 * null when there is no area: no `wkt`, and `lat` or `lng` missing. Throws a
 * RangeError when `pageParam` is already at or past `maxResults`. `pageSize:
 * 0` asks for the total count and facets only.
 */
export const getAlaOccurrencesByLocation = async <
  Extra extends keyof Occurrence = never,
>({
  radius = 50,
  maxResults = MAX_OCCURRENCE_RESULTS,
  pageSize = OCCURRENCE_PAGE_SIZE,
  lat,
  lng,
  wkt,
  conservationListed,
  kingdom = "Plantae",
  pageParam = 0,
  extraFields,
  q,
  qualityProfile = "ALA",
  filters,
  fq,
  sort,
  dir,
  facets,
  facetLimit,
  facetSort,
  facetOffset,
  facetPrefix,
  signal,
}: OccurrencesByLocationOptions<Extra>): Promise<OccurrencesQueryResponse<
  OccurrenceByLocation<Extra>
> | null> => {
  if (maxResults > MAX_OCCURRENCE_RESULTS)
    throw new Error("Max results exceeded")

  if (!hasOccurrenceArea({ wkt, lat, lng })) return null
  if (pageParam >= maxResults)
    throw new RangeError(
      `pageParam ${pageParam} is at or past maxResults ${maxResults}`,
    )
  const size = getOccurrencePageSize(pageParam, maxResults, pageSize)
  const params = new URLSearchParams({
    fq: `kingdom:${kingdom}`,
    start: pageParam.toString(),
    pageSize: size.toString(),
    fl: [...OCCURRENCE_BY_LOCATION_FIELDS, ...(extraFields ?? [])].join(","),
  })
  if (q) params.set("q", q)
  // WKT takes priority over the point and radius, as in species by location.
  applyOccurrenceArea(params, { wkt, lat, lng, radius })
  params.append("fq", "country:Australia")
  params.append("fq", 'taxonRank:"species" OR taxonRank:"subspecies"')
  if (conservationListed) params.append("fq", "stateConservation:*")
  applyOccurrenceQueryOptions(params, {
    filters,
    fq,
    sort,
    dir,
    facets,
    facetLimit,
    facetSort,
    facetOffset,
    facetPrefix,
  })
  const query = withAlaOccurrenceDefaults(params, qualityProfile)

  const response = await fetch(`${OCCURRENCE_SEARCH_URL}?${query}`, { signal: signal ?? null })
  assertOk(response)
  return (await response.json()) as OccurrencesQueryResponse<
    OccurrenceByLocation<Extra>
  >
}

export interface SpeciesOccurrencesPageOptions
  extends RequestOptions,
    OccurrenceAreaOptions,
    OccurrenceFilterOptions,
    OccurrenceSortOptions,
    OccurrenceFacetOptions {
  /** Index of the first record. Defaults to 0. */
  start?: number | undefined
  pageSize?: number | undefined
  /** The ALA data profile to search under. Defaults to "ALA". */
  qualityProfile?: AlaQualityProfile | undefined
}

/**
 * One page of Australian occurrence records for a taxon, using ALA's "ALA"
 * data profile and the standard filters. Records without coordinates are
 * dropped from the page. Limit the records to an area with `wkt`, or `lat`,
 * `lng` and `radius`, narrow them with `filters` and `fq`, order them with
 * `sort` and `dir`, and count them by field with `facets`. The page's
 * `totalRecords` and `facetResults` count every matching record, including
 * ones dropped from the page for lacking coordinates.
 */
export const fetchSpeciesOccurrencesPage = async (
  guid: string,
  {
    start = 0,
    pageSize = OCCURRENCE_PAGE_SIZE,
    wkt,
    lat,
    lng,
    radius,
    filters,
    fq,
    sort,
    dir,
    facets,
    facetLimit,
    facetSort,
    facetOffset,
    facetPrefix,
    qualityProfile = "ALA",
    signal,
  }: SpeciesOccurrencesPageOptions = {},
): Promise<OccurrencesQueryResponse> => {
  const params = new URLSearchParams({
    q: `taxonConceptID:${guid}`,
    fq: "decimalLatitude:[* TO *]",
    start: start.toString(),
    pageSize: pageSize.toString(),
  })
  applyOccurrenceArea(params, { wkt, lat, lng, radius })
  params.append("fq", "country:Australia")
  applyOccurrenceQueryOptions(params, {
    filters,
    fq,
    sort,
    dir,
    facets,
    facetLimit,
    facetSort,
    facetOffset,
    facetPrefix,
  })
  const query = withAlaOccurrenceDefaults(params, qualityProfile)

  const response = await fetch(`${OCCURRENCE_SEARCH_URL}?${query}`, { signal: signal ?? null })
  assertOk(response)

  const result = (await response.json()) as OccurrencesQueryResponse
  return {
    ...result,
    // ALA returns some records with no coordinates despite the filter.
    occurrences: result.occurrences.filter(
      (occ) => occ.decimalLatitude && occ.decimalLongitude,
    ),
  }
}

/**
 * The start index of the page after `page`, or undefined when there is none.
 * `maxResults` caps the records fetched across all pages; it defaults to
 * ALA's 5000, the same limit `getOccurrencePageSize` uses.
 */
export const getNextOccurrencesStart = (
  page: Pick<OccurrencesQueryResponse<unknown>, "startIndex" | "pageSize" | "totalRecords">,
  maxResults: number = MAX_OCCURRENCE_RESULTS,
): number | undefined => {
  // An empty page can't move the start forward, so paging stops there.
  if (page.pageSize <= 0) return undefined
  const next = page.startIndex + page.pageSize
  const end = Math.min(page.totalRecords, maxResults)
  return next < end ? next : undefined
}
