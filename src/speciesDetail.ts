import { assertOk, type RequestOptions } from "./http.js"

export const SPECIES_DETAIL_URL = "https://api.ala.org.au/species/species"

export interface TaxonConcept {
  guid: string
  parentGuid: string
  nameString: string
  nameComplete: string
  nameFormatted: string
  author: string
  nomenclaturalCode: string
  taxonomicStatus: string
  nomenclaturalStatus: string | null
  rankString: string
  nameAuthority: string
  rankID: number
  nameAccordingTo: string | null
  nameAccordingToID: string | null
  namePublishedIn: string
  namePublishedInYear: string
  namePublishedInID: string | null
  taxonRemarks: string | null
  provenance: string | null
  favourite: string | null
  infoSourceURL: string
  datasetURL: string | null
  taxonConceptID: string
  scientificNameID: string
}

/** A taxon's classification. Ranks the taxon doesn't use are left out. */
export interface Classification {
  kingdom: string
  kingdomGuid: string
  phylum: string
  phylumGuid: string
  subphylum?: string
  subphylumGuid?: string
  class: string
  classGuid: string
  subclass?: string
  subclassGuid?: string
  informal?: string
  informalGuid?: string
  superorder?: string
  superorderGuid?: string
  order: string
  orderGuid: string
  suborder?: string
  suborderGuid?: string
  infraorder?: string
  infraorderGuid?: string
  superfamily?: string
  superfamilyGuid?: string
  family: string
  familyGuid: string
  subfamily?: string
  subfamilyGuid?: string
  genus: string
  genusGuid: string
  species: string
  speciesGuid: string
  scientificName: string
  guid: string
}

export interface Synonym {
  nameString: string
  nameComplete: string
  nameFormatted: string
  nameGuid: string
  nomenclaturalCode: string
  taxonomicStatus: string
  nomenclaturalStatus: string | null
  nameAccordingTo: string | null
  nameAccordingToID: string | null
  namePublishedIn: string | null
  namePublishedInYear: string | null
  namePublishedInID: string | null
  nameAuthority: string
  taxonRemarks: string | null
  provenance: string | null
  infoSourceURL: string
  datasetURL: string | null
}

export interface CommonName {
  nameString: string
  status: string
  priority: number
  language: string
  temporal: string | null
  locationID: string
  locality: string
  countryCode: string
  sex: string | null
  lifeStage: string | null
  isPlural: boolean | null
  organismPart: string | null
  taxonRemarks: string | null
  provenance: string | null
  labels: string | null
  infoSourceName: string
  infoSourceURL: string
  datasetURL: string | null
}

export interface Identifier {
  identifier: string
  nameString: string
  status: string
  subject: string | null
  format: string | null
  provenance: string | null
  infoSourceName: string
  infoSourceURL: string | null
  datasetURL: string | null
}

export interface Variant {
  nameString: string
  nameComplete: string
  nameFormatted: string
  identifier: string
  nomenclaturalCode: string
  taxonomicStatus: string
  nomenclaturalStatus: string | null
  nameAccordingTo: string | null
  nameAccordingToID: string | null
  namePublishedIn: string
  namePublishedInYear: string
  namePublishedInID: string | null
  nameAuthority: string
  taxonRemarks: string | null
  provenance: string | null
  infoSourceName: string
  infoSourceURL: string
  datasetURL: string | null
  priority: number
}

/** A conservation listing, keyed by state code or "AUS" in `SpeciesDetail`. */
export interface ConservationStatus {
  status: string
  /** The ALA data resource (list) the status comes from. */
  dr?: string
}

/** The full ALA species page for one taxon. */
export interface SpeciesDetail {
  taxonConcept: TaxonConcept
  taxonName: string[]
  classification: Classification
  synonyms: Synonym[]
  commonNames: CommonName[]
  commonNameSingle?: string
  imageIdentifier: string | null
  wikiUrl: string | null
  hiddenImages?: unknown[] | null
  conservationStatuses: Record<string, ConservationStatus>
  extantStatuses: unknown[]
  habitats: unknown[]
  categories: unknown[]
  simpleProperties: unknown[]
  images: unknown[]
  identifiers: Identifier[]
  variants: Variant[]
  linkIdentifier: string
}

/**
 * Fetches the species page for a taxon GUID. Returns null when ALA answers
 * 200 with a body that isn't JSON, which it sometimes does.
 */
export const fetchSpeciesDetail = async (
  guid: string,
  { signal }: RequestOptions = {},
): Promise<SpeciesDetail | null> => {
  const response = await fetch(
    `${SPECIES_DETAIL_URL}/${encodeURIComponent(guid)}`,
    { headers: { accept: "application/json" }, signal: signal ?? null },
  )
  assertOk(response)

  // Read the body first so an abort or a broken connection throws; only a
  // body that isn't JSON becomes null.
  const body = await response.text()
  try {
    return JSON.parse(body) as SpeciesDetail
  } catch {
    return null
  }
}
