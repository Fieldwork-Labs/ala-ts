import { assertOk, type RequestOptions } from "./http.js"
import type { AlaKingdom } from "./kingdom.js"
import {
  withAlaOccurrenceDefaults,
  type AlaQualityProfile,
} from "./occurrenceDefaults.js"
import {
  applyOccurrenceArea,
  applyOccurrenceQueryOptions,
  type OccurrenceAreaOptions,
  type OccurrenceFacetOptions,
  type OccurrenceFilterOptions,
  type OccurrenceFacetField,
} from "./occurrenceQuery.js"
import type { FacetField, FacetResult } from "./occurrenceTypes.js"
import { OCCURRENCE_FACETS_URL } from "./speciesByLocation.js"

export interface OccurrenceFacetsOptions
  extends RequestOptions,
    OccurrenceAreaOptions,
    OccurrenceFilterOptions,
    OccurrenceFacetOptions {
  /** Fields to count. Nothing is requested when this is empty. */
  facets: OccurrenceFacetField[]
  /** Restrict to one kingdom. All kingdoms when left out. */
  kingdom?: AlaKingdom | undefined
  /** A search query to narrow the records counted. Defaults to all records. */
  q?: string | undefined
  /**
   * The ALA data profile to count records under. Defaults to "ALA", the same
   * as occurrence searches, so the counts agree with their record totals.
   */
  qualityProfile?: AlaQualityProfile | undefined
}

/**
 * Record counts for each value of one or more fields, e.g. records per
 * family, per decade or per state, over Australian records in an area (a WKT
 * polygon, or a point and radius) or across the whole country when none is
 * given. Uses ALA's "ALA" data profile and the standard filters; narrow the
 * records further with `kingdom`, `q`, `filters` and `fq`.
 *
 * Returns one entry per facet, in the order ALA returns them, each with its
 * values. Page through a facet with `facetLimit` and `facetOffset`, and stop
 * when fewer than `facetLimit` values that pass `!isMissingFacetValue` come
 * back. Don't use `FacetField.count` for that: it is unreliable with several
 * facets. ALA's "Not supplied" entry may be left out here. Returns an empty
 * list, without a request, when `facets` is empty.
 */
export const getAlaOccurrenceFacets = async ({
  facets,
  kingdom,
  q = "*:*",
  qualityProfile = "ALA",
  wkt,
  lat,
  lng,
  radius,
  filters,
  fq,
  facetLimit,
  facetSort,
  facetOffset,
  facetPrefix,
  signal,
}: OccurrenceFacetsOptions): Promise<FacetField[]> => {
  if (facets.length === 0) return []

  const params = new URLSearchParams({ q, pageSize: "0" })
  applyOccurrenceArea(params, { wkt, lat, lng, radius })
  if (kingdom) params.append("fq", `kingdom:${kingdom}`)
  params.append("fq", "country:Australia")
  applyOccurrenceQueryOptions(params, {
    filters,
    fq,
    facets,
    facetLimit,
    facetSort,
    facetOffset,
    facetPrefix,
  })
  const query = withAlaOccurrenceDefaults(params, qualityProfile)

  const response = await fetch(`${OCCURRENCE_FACETS_URL}?${query}`, {
    signal: signal ?? null,
  })
  assertOk(response)
  return (await response.json()) as FacetField[]
}

/** The values of one facet in a facets response, or [] if it isn't there. */
export const getFacetResults = (
  facets: FacetField[],
  fieldName: OccurrenceFacetField,
): FacetResult[] =>
  facets.find((facet) => facet.fieldName === fieldName)?.fieldResult ?? []

/**
 * Whether a facet value is ALA's "Not supplied" entry: the matching records
 * that have no value for the field. Its `fq` is `-<field>:*`, which finds
 * those records. The check reads the `fq`, not the label or `i18nCode`,
 * because a real value can look like either, e.g. a value of "novalue".
 */
export const isMissingFacetValue = (result: FacetResult): boolean =>
  /^-[^:]+:\*$/.test(result.fq)
