/**
 * Standard filters for every ALA occurrence query (biocache search and
 * facets). Field names and values are the ones ALA's own "ALA General"
 * data profile uses.
 *
 * - Absence records ("looked, didn't find it") are not sightings.
 * - Fossil specimens say nothing about where a taxon lives now.
 * - Cultivated and captive records (garden plantings, zoos) say nothing
 *   about where a taxon grows wild. ALA General marks them with
 *   degreeOfEstablishment; establishmentMeans MANAGED catches older records
 *   that only carry that field.
 *
 * The default ALA profile already drops all three, but CSDM does not, and
 * stating them here keeps results the same whichever profile a query pins.
 */
export const ALA_OCCURRENCE_FILTERS = [
  "-occurrenceStatus:ABSENT",
  '-basisOfRecord:"FOSSIL_SPECIMEN"',
  '-degreeOfEstablishment:"cultivated"',
  '-degreeOfEstablishment:"captive"',
  '-establishmentMeans:"MANAGED"',
] as const

/**
 * ALA data profiles. ALA applies "ALA" (ALA General) when a query names
 * none, and that default can change on ALA's side, so every occurrence
 * query names its profile.
 * - ALA: ALA General, ALA's own default.
 * - CSDM: species distribution modelling; drops records before 1970.
 */
export type AlaQualityProfile = "ALA" | "CSDM"

/**
 * Returns a copy of `params` with the quality profile pinned and the
 * standard occurrence filters appended. `params` itself is left unchanged.
 */
export const withAlaOccurrenceDefaults = (
  params: URLSearchParams,
  qualityProfile: AlaQualityProfile,
): URLSearchParams => {
  const query = new URLSearchParams(params)
  query.set("qualityProfile", qualityProfile)
  for (const filter of ALA_OCCURRENCE_FILTERS) query.append("fq", filter)
  return query
}
