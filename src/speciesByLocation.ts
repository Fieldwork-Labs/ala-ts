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
  MAX_ALA_RESULTS,
  type OccurrenceFilterOptions,
} from "./occurrenceQuery.js"
import type { FacetField } from "./occurrenceTypes.js"

export const OCCURRENCE_FACETS_URL =
  "https://biocache-ws.ala.org.au/ws/occurrences/facets"

// Defined with the other occurrence query limits; kept exported from here.
export { MAX_ALA_RESULTS }

export interface SpeciesByLocationOptions
  extends RequestOptions,
    OccurrenceFilterOptions {
  /** A WKT polygon. Takes priority over `lat`, `lng` and `radius`. */
  wkt?: string | undefined
  lat?: number | undefined
  lng?: number | undefined
  /** Search radius in kilometres. Defaults to 50. */
  radius?: number | undefined
  kingdom: AlaKingdom
  /** Restrict to species with a state conservation listing. */
  conservationListed?: boolean | undefined
  /** Number of species to return. ALA supports up to 5000. */
  maxResults?: number | undefined
  /** A search query to narrow the records counted. Defaults to all records. */
  q?: string | undefined
  /**
   * The ALA data profile to count records under. Defaults to "CSDM", which
   * drops records from before 1970, so the species counted are ones recorded
   * recently. Pass "ALA" for ALA's general profile, which keeps older records.
   */
  qualityProfile?: AlaQualityProfile | undefined
}

/** Species GUIDs with their record counts, most records first. */
export type ALASpeciesByLocationResult = {
  guid: string
  count: number
}[]

/** Reads the species GUID facet from a facets response. */
export const getFacetGuids = (
  facets: FacetField[],
): ALASpeciesByLocationResult =>
  facets
    .find((facet) => facet.fieldName === "species_guid")
    ?.fieldResult.filter((result) => result.label)
    .map((result) => ({ guid: result.label, count: result.count })) ?? []

/**
 * Species recorded in an area (a WKT polygon, or a point and radius), from
 * occurrence facets. Uses ALA's "CSDM" data profile, which drops records
 * before 1970, plus the standard filters; `qualityProfile` changes the
 * profile. `filters` and `fq` narrow the records counted, e.g. to one data
 * resource or to records since a year. Subspecies records count toward their
 * species. Returns null when no area is given.
 */
export const getALASpeciesByLocation = async ({
  wkt,
  lat,
  lng,
  radius = 50,
  kingdom,
  conservationListed = false,
  maxResults = MAX_ALA_RESULTS,
  q = "*:*",
  qualityProfile = "CSDM",
  filters,
  fq,
  signal,
}: SpeciesByLocationOptions): Promise<ALASpeciesByLocationResult | null> => {
  if (!hasOccurrenceArea({ wkt, lat, lng })) return null
  if (maxResults > MAX_ALA_RESULTS) {
    console.error(
      `Requested ${maxResults} species results; ALA supports at most ${MAX_ALA_RESULTS}. Clamping.`,
    )
    maxResults = MAX_ALA_RESULTS
  }
  if (kingdom !== "Animalia" && kingdom !== "Plantae")
    throw new Error("Invalid kingdom")

  const params = new URLSearchParams({
    q,
    facets: "species_guid",
    flimit: maxResults.toString(),
    pageSize: "0",
    fsort: "count",
  })

  // WKT takes priority: the spatial filter is either the polygon or the
  // point and radius, never both, since ALA ANDs them (a polygon query
  // would otherwise be clipped to the circle around its centre).
  applyOccurrenceArea(params, { wkt, lat, lng, radius })

  params.append("fq", `kingdom:${kingdom}`)
  params.append("fq", "country:Australia")
  // species_guid facets resolve subspecies occurrences to their parent
  // species, so subspecies counts fold into the species row.
  params.append("fq", 'taxonRank:"species" OR taxonRank:"subspecies"')
  if (conservationListed) params.append("fq", "stateConservation:*")
  applyOccurrenceQueryOptions(params, { filters, fq })
  // CSDM is the default on purpose: it changes which records are counted.
  const query = withAlaOccurrenceDefaults(params, qualityProfile)

  const response = await fetch(`${OCCURRENCE_FACETS_URL}?${query}`, { signal: signal ?? null })
  assertOk(response)

  return getFacetGuids((await response.json()) as FacetField[])
}
