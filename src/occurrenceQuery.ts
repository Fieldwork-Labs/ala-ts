/**
 * Options shared by the occurrence queries: where to look (an area), what to
 * keep (filters), the order of records, and which facets to count. ALA's
 * occurrence search and facet services take all of these as URL parameters;
 * this module names them and builds them.
 */

/** The largest facet value count ALA supports in a single request. */
export const MAX_ALA_RESULTS = 5000

/**
 * Fields ALA lists as facets for occurrence records, plus `species_guid`,
 * which ALA accepts but doesn't list. Any other indexed field name is also
 * accepted; ALA answers an unknown one with a 400 error.
 *
 * Where a facet's name differs from the record field it counts, it is the
 * facet name that goes here: `class`, not `classs`.
 */
export type OccurrenceFacetField =
  // Taxon
  | "scientificName"
  | "raw_scientificName"
  | "subspecies"
  | "species"
  | "species_guid"
  | "genus"
  | "family"
  | "order"
  | "class"
  | "phylum"
  | "kingdom"
  | "taxonRank"
  | "matchType"
  /** Lifeform, e.g. "Birds". */
  | "speciesGroup"
  | "speciesSubgroup"
  | "vernacularName"
  | "interaction"
  // Identification
  | "identifiedBy"
  | "identificationQualifier"
  | "taxonomicIssues"
  | "typeStatus"
  | "originalNameUsage"
  // Location
  | "country"
  | "stateProvince"
  | "coordinateUncertaintyInMeters"
  | "spatiallyValid"
  | "sensitive"
  | "locationID"
  /** Directory of Important Wetlands. */
  | "cl901"
  /** National Dynamic Land Cover. */
  | "cl1918"
  /** IBRA 7 regions. */
  | "cl1048"
  /** IBRA 7 subregions. */
  | "cl1049"
  /** IMCRA regions. */
  | "cl21"
  /** IMCRA meso-scale bioregions. */
  | "cl966"
  /** Local government areas. */
  | "cl959"
  /** NRM regions. */
  | "cl916"
  /** Ramsar wetland regions. */
  | "cl935"
  /** ASGS Australian states and territories. */
  | "cl2013"
  /** States including coastal waters. */
  | "cl927"
  /** Native vegetation types. */
  | "cl617"
  /** Present vegetation types. */
  | "cl620"
  // Occurrence
  | "recordedBy"
  | "sex"
  | "lifeStage"
  | "establishmentMeans"
  | "month"
  | "year"
  | "decade"
  | "datePrecision"
  | "stateConservation"
  | "eventID"
  | "parentEventID"
  | "fieldNumber"
  | "datasetName"
  // Record
  | "basisOfRecord"
  | "multimedia"
  | "occurrenceStatus"
  | "contentTypes"
  // Assertions
  | "assertions"
  | "outlierLayer"
  | "outlierLayerCount"
  | "userAssertions"
  | "assertionUserId"
  | "duplicateStatus"
  | "duplicateType"
  // Attribution
  | "license"
  | "userId"
  | "collectionUid"
  | "institutionUid"
  | "dataProviderUid"
  | "dataResourceUid"
  // Any other indexed field. The intersection keeps the names above
  // suggested by editors.
  | (string & {})

/** How ALA orders the values of a facet: most records first, or by name. */
export type OccurrenceFacetSort = "count" | "index"

/** Record types, as ALA's `basisOfRecord` field spells them. */
export type OccurrenceBasisOfRecord =
  | "HUMAN_OBSERVATION"
  | "PRESERVED_SPECIMEN"
  | "MACHINE_OBSERVATION"
  | "OBSERVATION"
  | "OCCURRENCE"
  | "MATERIAL_SAMPLE"
  | "LIVING_SPECIMEN"
  | "MATERIAL_CITATION"

/**
 * Where to look: a WKT polygon, or a point and radius. `wkt` takes priority.
 * When it is set, `lat`, `lng` and `radius` are left out of the request,
 * since ALA ANDs the two (a polygon query would otherwise be clipped to the
 * circle around its centre).
 */
export interface OccurrenceAreaOptions {
  /** A WKT geometry. Takes priority over `lat`, `lng` and `radius`. */
  wkt?: string | undefined
  lat?: number | undefined
  lng?: number | undefined
  /** Search radius in kilometres around `lat` and `lng`. Defaults to 50. */
  radius?: number | undefined
}

/**
 * Typed filters for the fields people most often narrow a search by. Each is
 * turned into a filter query by `occurrenceFiltersToFq`, with values quoted.
 * A filter given as an array matches records with any of the values. Filters
 * given together all apply. An empty array applies no filter.
 */
export interface OccurrenceFilters {
  /** State or territory names as ALA spells them, e.g. "Western Australia". */
  stateProvince?: string | string[] | undefined
  basisOfRecord?:
    | OccurrenceBasisOfRecord
    | OccurrenceBasisOfRecord[]
    | undefined
  /** Years the record was made in, both ends included. Either may be left out. */
  year?: { from?: number | undefined; to?: number | undefined } | undefined
  /** Months of the year, 1 to 12. */
  month?: number | number[] | undefined
  /** Lifeform groups ALA assigns, e.g. "Birds" or "Plants". */
  speciesGroup?: string | string[] | undefined
  /** Data resource IDs, e.g. "dr359". */
  dataResourceUid?: string | string[] | undefined
  institutionUid?: string | string[] | undefined
  collectionUid?: string | string[] | undefined
  /** `true` keeps only records with an image; `false` only those without. */
  hasImages?: boolean | undefined
  /**
   * Keeps records whose coordinate uncertainty is at most this many metres.
   * Records that state no uncertainty are left out.
   */
  maxCoordinateUncertainty?: number | undefined
}

/** Ways to narrow a query, on top of the standard filters. */
export interface OccurrenceFilterOptions {
  /** Typed filters. See `OccurrenceFilters`. */
  filters?: OccurrenceFilters | undefined
  /**
   * More filter queries, in ALA's own syntax, e.g. `"cl1048:\"Jarrah Forest\""`.
   * Each one is a separate `fq` parameter and all must match.
   */
  fq?: string[] | undefined
}

/** The order of records. ALA's own order applies when left out. */
export interface OccurrenceSortOptions {
  /** An indexed field to sort by, e.g. "year" or "eventDate". */
  sort?: string | undefined
  /** Sort direction. ALA's default applies when left out. */
  dir?: "asc" | "desc" | undefined
}

/**
 * Facets to count over the matching records. Each facet is the number of
 * records for each value of a field, e.g. records per family.
 *
 * ALA adds a "Not supplied" entry to a facet when some matching records have
 * no value for it; see `isMissingFacetValue`. An occurrence search sends it
 * on top of `facetLimit`, and sends it on every page, even one far past the
 * last value. The facets service (`getAlaOccurrenceFacets`) may leave it out
 * even when some records have no value, so its absence doesn't mean every
 * record has one.
 *
 * To page through a facet, count only the values that are not "Not
 * supplied"; there are no more when fewer than `facetLimit` come back. A
 * page's raw length is no guide on an occurrence search: "Not supplied" makes
 * a page look full, and with a limit of 1 a page holding only that entry
 * never looks short.
 */
export interface OccurrenceFacetOptions {
  /** Fields to count. */
  facets?: OccurrenceFacetField[] | undefined
  /** Values to return per facet. ALA's default is 30. At most 5000. */
  facetLimit?: number | undefined
  /**
   * How to order values: "count" puts the most records first, "index" sorts
   * by value. ALA picks per field when left out.
   */
  facetSort?: OccurrenceFacetSort | undefined
  /**
   * Values to skip, for paging through a facet with `facetLimit`. The
   * "Not supplied" entry is not one of the values.
   */
  facetOffset?: number | undefined
  /** Only values that start with this text. */
  facetPrefix?: string | undefined
}

/** Wraps `value` in quotes for a Solr filter, escaping what needs it. */
export const quoteFacetValue = (value: string): string =>
  `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`

const orClause = (
  field: string,
  value: string | number | ReadonlyArray<string | number> | undefined,
): string | undefined => {
  if (value === undefined) return undefined
  const values = typeof value === "object" ? value : [value]
  if (values.length === 0) return undefined
  return values
    .map((v) => `${field}:${typeof v === "number" ? v : quoteFacetValue(v)}`)
    .join(" OR ")
}

/**
 * The filter queries (`fq` values) for a set of typed filters, one per filter
 * that is set. Filters left out add nothing.
 */
export const occurrenceFiltersToFq = (
  filters: OccurrenceFilters = {},
): string[] => {
  const fq: Array<string | undefined> = [
    orClause("stateProvince", filters.stateProvince),
    orClause("basisOfRecord", filters.basisOfRecord),
    orClause("month", filters.month),
    orClause("speciesGroup", filters.speciesGroup),
    orClause("dataResourceUid", filters.dataResourceUid),
    orClause("institutionUid", filters.institutionUid),
    orClause("collectionUid", filters.collectionUid),
  ]
  const { year, hasImages, maxCoordinateUncertainty } = filters
  if (year && (year.from !== undefined || year.to !== undefined))
    fq.push(`year:[${year.from ?? "*"} TO ${year.to ?? "*"}]`)
  if (hasImages !== undefined)
    fq.push(`${hasImages ? "" : "-"}multimedia:"Image"`)
  if (maxCoordinateUncertainty !== undefined)
    fq.push(`coordinateUncertaintyInMeters:[0 TO ${maxCoordinateUncertainty}]`)
  return fq.filter((clause): clause is string => clause !== undefined)
}

/** Whether an area has anything to search: a WKT, or a point. */
export const hasOccurrenceArea = ({
  wkt,
  lat,
  lng,
}: OccurrenceAreaOptions): boolean =>
  Boolean(wkt) || (lat != null && lng != null)

/** Sets the area parameters. `radius` defaults to 50 km. */
export const applyOccurrenceArea = (
  params: URLSearchParams,
  { wkt, lat, lng, radius = 50 }: OccurrenceAreaOptions,
): void => {
  if (wkt) {
    params.set("wkt", wkt)
  } else if (lat != null && lng != null) {
    params.set("lat", lat.toString())
    params.set("lon", lng.toString())
    params.set("radius", radius.toString())
  }
}

/** Adds the filter, sort and facet parameters that are set. */
export const applyOccurrenceQueryOptions = (
  params: URLSearchParams,
  {
    filters,
    fq,
    sort,
    dir,
    facets,
    facetLimit,
    facetSort,
    facetOffset,
    facetPrefix,
  }: OccurrenceFilterOptions &
    OccurrenceSortOptions &
    OccurrenceFacetOptions,
): void => {
  for (const clause of occurrenceFiltersToFq(filters)) params.append("fq", clause)
  for (const clause of fq ?? []) params.append("fq", clause)

  if (sort) params.set("sort", sort)
  if (dir) params.set("dir", dir)

  if (!facets?.length) return
  for (const facet of facets) params.append("facets", facet)
  if (facetLimit !== undefined) {
    if (facetLimit > MAX_ALA_RESULTS) {
      console.error(
        `Requested ${facetLimit} facet values; ALA supports at most ${MAX_ALA_RESULTS}. Clamping.`,
      )
    }
    // A negative limit would ask ALA for every value, however many.
    params.set(
      "flimit",
      Math.max(0, Math.min(facetLimit, MAX_ALA_RESULTS)).toString(),
    )
  }
  if (facetSort) params.set("fsort", facetSort)
  if (facetOffset !== undefined) params.set("foffset", facetOffset.toString())
  if (facetPrefix) params.set("fprefix", facetPrefix)
}
