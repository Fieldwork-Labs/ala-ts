import type { AlaKingdom } from "./kingdom.js"
import type { ImageFormat } from "./images.js"
import type { AlaState } from "./speciesSearch.js"

/**
 * The settings of `extra` that are set, as a one-item list; empty when none
 * is. Appended to a key, it leaves the key as it was for callers who don't
 * use these settings, so their cached results stay valid.
 */
const extraKeyPart = (extra: Record<string, unknown>) => {
  const set = Object.fromEntries(
    Object.entries(extra).filter(([, value]) => value !== undefined),
  )
  return Object.keys(set).length > 0 ? ([set] as const) : ([] as const)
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
  /**
   * `options` are the query settings of `fetchSpeciesOccurrencesPage`, other
   * than its paging and signal.
   */
  speciesOccurrences: (
    guid: string | null | undefined,
    maxResults: number | undefined,
    options: Record<string, unknown> = {},
  ) =>
    [
      "alaOccurrences",
      "bySpecies",
      guid,
      maxResults,
      ...extraKeyPart(options),
    ] as const,
  speciesByLocation: (options: {
    wkt?: string | undefined
    lat?: number | undefined
    lng?: number | undefined
    radius: number
    kingdom: AlaKingdom
    conservationListed: boolean
    maxResults: number
    q?: string | undefined
    qualityProfile?: string | undefined
    filters?: object | undefined
    fq?: string[] | undefined
  }) =>
    [
      "alaSpecies",
      "byLocation",
      options.wkt,
      options.lat,
      options.lng,
      options.radius,
      options.kingdom,
      options.conservationListed,
      options.maxResults,
      ...extraKeyPart({
        q: options.q,
        qualityProfile: options.qualityProfile,
        filters: options.filters,
        fq: options.fq,
      }),
    ] as const,
  /** `options` are the query settings of `getAlaOccurrenceFacets`. */
  occurrenceFacets: (options: Record<string, unknown>) =>
    ["alaOccurrenceFacets", options] as const,
  stateConservationSpecies: (
    state: string,
    guids: string[],
    kingdom: AlaKingdom | undefined,
  ) => ["alaStateConservationSpecies", state, guids, kingdom] as const,
}

/** Fieldbook's names for two of the keys, kept for existing callers. */
export const getALACommonNameMatchQueryKey = alaQueryKeys.commonNameMatch
export const getALANameMatchingQueryKey = alaQueryKeys.nameMatching
export const getBulkSpeciesSearchByNameQueryKey =
  alaQueryKeys.bulkSpeciesSearchByName
