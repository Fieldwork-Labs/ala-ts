import type { AlaKingdom } from "./kingdom.js"
import type { ImageFormat } from "./images.js"
import type { OccurrenceFacetsOptions } from "./occurrenceFacets.js"
import type { AlaNameSearch } from "./scientificNameMatch.js"
import type {
  SpeciesListItemsOptions,
  SpeciesListsSearchOptions,
} from "./speciesLists.js"
import type { SpeciesOccurrencesPageOptions } from "./occurrences.js"
import type { SpeciesByLocationOptions } from "./speciesByLocation.js"
import type { AlaState } from "./speciesSearch.js"

type SpeciesByLocationKeyExtra = "q" | "qualityProfile" | "filters" | "fq"

/**
 * The settings of `extra` that are set, as a one-item list; empty when none
 * is. Appended to a key, it leaves the key as it was for callers who don't
 * use these settings, so their cached results stay valid.
 */
const extraKeyPart = (extra: object) => {
  const set = Object.fromEntries(
    Object.entries(extra).filter(([, value]) => value !== undefined),
  )
  return Object.keys(set).length > 0 ? ([set] as const) : ([] as const)
}

/** What decides a species occurrences page, not where it starts or its size. */
export type SpeciesOccurrencesKeyOptions = Omit<
  SpeciesOccurrencesPageOptions,
  "start" | "pageSize" | "signal"
>

type SpeciesOccurrencesKey = readonly [
  "alaOccurrences",
  "bySpecies",
  string | null | undefined,
  number | undefined,
]

// The signature of calls that predate the options goes last: TypeScript reads
// `Parameters` and `ReturnType` from the last overload, so code that derives
// types from this factory sees the signature it always had. A call with
// options can't match the one without, so it resolves to the first.
function speciesOccurrencesKey(
  guid: string | null | undefined,
  maxResults: number | undefined,
  options: SpeciesOccurrencesKeyOptions,
): SpeciesOccurrencesKey | readonly [...SpeciesOccurrencesKey, object]
function speciesOccurrencesKey(
  guid: string | null | undefined,
  maxResults: number | undefined,
): SpeciesOccurrencesKey
function speciesOccurrencesKey(
  guid: string | null | undefined,
  maxResults: number | undefined,
  options: SpeciesOccurrencesKeyOptions = {},
) {
  // The types leave these out, but a wider object can still carry them, and
  // an AbortSignal or a page start must never reach a cache key.
  const { start, pageSize, signal, ...settings } =
    options as SpeciesOccurrencesPageOptions
  return [
    "alaOccurrences",
    "bySpecies",
    guid,
    maxResults,
    ...extraKeyPart(settings),
  ] as const
}

/** What decides which area and species a species by location query covers. */
export type SpeciesByLocationKeyOptions = Omit<
  SpeciesByLocationOptions,
  "signal" | "radius" | "conservationListed" | "maxResults" | SpeciesByLocationKeyExtra
> & {
  radius: number
  conservationListed: boolean
  maxResults: number
}

/** The settings that narrow or change what a species by location query counts. */
export type SpeciesByLocationKeyExtraOptions = Pick<
  SpeciesByLocationOptions,
  SpeciesByLocationKeyExtra
>

type SpeciesByLocationKey = readonly [
  "alaSpecies",
  "byLocation",
  string | undefined,
  number | undefined,
  number | undefined,
  number,
  AlaKingdom,
  boolean,
  number,
]

// As for the species occurrences key, the signature without the extra
// settings goes last.
function speciesByLocationKey(
  options: SpeciesByLocationKeyOptions,
  extra: SpeciesByLocationKeyExtraOptions,
): SpeciesByLocationKey | readonly [...SpeciesByLocationKey, object]
function speciesByLocationKey(
  options: SpeciesByLocationKeyOptions,
): SpeciesByLocationKey
function speciesByLocationKey(
  options: SpeciesByLocationKeyOptions,
  extra: SpeciesByLocationKeyExtraOptions = {},
) {
  return [
    "alaSpecies",
    "byLocation",
    options.wkt,
    options.lat,
    options.lng,
    options.radius,
    options.kingdom,
    options.conservationListed,
    options.maxResults,
    ...extraKeyPart(extra),
  ] as const
}

/**
 * Query keys for each fetch function, for use with TanStack Query or any
 * cache keyed by arrays. The React hooks use these.
 */
export const alaQueryKeys = {
  /**
   * `state` only changes a conservation-only search, so it joins the key only
   * then, and only when it isn't the default WA.
   */
  speciesSearch: (
    searchTerm: string,
    conservationSpeciesOnly: boolean,
    limit: number | undefined,
    kingdom: AlaKingdom,
    state: AlaState = "WA",
  ) =>
    conservationSpeciesOnly && state !== "WA"
      ? ([
          "speciesSearch",
          searchTerm,
          conservationSpeciesOnly,
          limit,
          kingdom,
          state,
        ] as const)
      : ([
          "speciesSearch",
          searchTerm,
          conservationSpeciesOnly,
          limit,
          kingdom,
        ] as const),
  bulkSpeciesSearch: (guids: string[], kingdom: AlaKingdom | undefined) =>
    ["bulkSpeciesLookup", guids, kingdom] as const,
  bulkSpeciesSearchByName: (
    kingdom: AlaKingdom | undefined,
    names: string[],
    conservationSpeciesOnly = false,
  ) =>
    [
      "bulkSpeciesLookup",
      "byName",
      kingdom,
      names,
      ...(conservationSpeciesOnly ? (["conservationOnly"] as const) : []),
    ] as const,
  bulkSpeciesLookup: (guids: string[], kingdom: AlaKingdom | undefined) =>
    ["alaBulkSpeciesLookup", guids, kingdom] as const,
  commonNameMatch: (commonName: string, kingdom: AlaKingdom | undefined) =>
    ["commonNameMatch", commonName, kingdom] as const,
  nameMatching: (
    searchTerm: string,
    limit: number | undefined,
    scoreThreshold: number | undefined,
    kingdom: AlaKingdom | undefined,
  ) => ["nameMatch", searchTerm, limit, scoreThreshold, kingdom] as const,
  speciesDetail: (guid: string | null | undefined) =>
    ["alaSpeciesDetail", guid] as const,
  speciesImages: (guid: string | null | undefined) =>
    ["speciesImages", guid] as const,
  speciesImage: (
    id: string | null | undefined,
    format: ImageFormat,
    imageProxyUrl?: string,
  ) =>
    imageProxyUrl
      ? (["speciesImage", id, format, imageProxyUrl] as const)
      : (["speciesImage", id, format] as const),
  speciesOccurrences: speciesOccurrencesKey,
  speciesByLocation: speciesByLocationKey,
  /** `options` are the query settings of `getAlaOccurrenceFacets`. */
  occurrenceFacets: (options: Omit<OccurrenceFacetsOptions, "signal">) => {
    // Keep a signal that a wider object carries out of the key.
    const { signal, ...settings } = options as OccurrenceFacetsOptions
    return ["alaOccurrenceFacets", settings] as const
  },
  stateConservationSpecies: (
    state: string,
    guids: string[],
    kingdom: AlaKingdom | undefined,
  ) => ["alaStateConservationSpecies", state, guids, kingdom] as const,
  pointIntersect: (fieldIds: readonly string[], lat: number, lng: number) =>
    ["alaPointIntersect", fieldIds, lat, lng] as const,
  spatialFieldSearch: (q: string) => ["alaSpatialFieldSearch", q] as const,
  scientificNameMatch: (
    search: string | AlaNameSearch,
    kingdom: AlaKingdom | undefined,
    loose = false,
  ) => ["alaScientificNameMatch", search, kingdom, loose] as const,
  scientificNameMatches: (
    searches: ReadonlyArray<string | AlaNameSearch | null>,
    kingdom: AlaKingdom | undefined,
    loose = false,
  ) => ["alaScientificNameMatches", searches, kingdom, loose] as const,
  /** `options` are the query settings of `fetchAlaSpeciesLists`. */
  speciesLists: (options: Omit<SpeciesListsSearchOptions, "signal">) => {
    const { signal, ...settings } = options as SpeciesListsSearchOptions
    return ["alaSpeciesLists", settings] as const
  },
  speciesListsForTaxon: (
    guid: string | null | undefined,
    page: number | undefined,
    pageSize: number | undefined,
  ) => ["alaSpeciesListsForTaxon", guid, page, pageSize] as const,
  /** `options` are the query settings of `fetchAlaSpeciesListItems`. */
  speciesListItems: (
    listIds: readonly string[],
    options: Omit<SpeciesListItemsOptions, "signal">,
  ) => {
    const { signal, ...settings } = options as SpeciesListItemsOptions
    return ["alaSpeciesListItems", listIds, settings] as const
  },
  speciesListEntries: (
    listIds: readonly string[],
    guids: readonly string[],
    kingdom: AlaKingdom | undefined,
  ) => ["alaSpeciesListEntries", listIds, guids, kingdom] as const,
}

/** Older names for three of the keys, kept for existing callers. */
export const getALACommonNameMatchQueryKey = alaQueryKeys.commonNameMatch
export const getALANameMatchingQueryKey = alaQueryKeys.nameMatching
export const getBulkSpeciesSearchByNameQueryKey =
  alaQueryKeys.bulkSpeciesSearchByName
