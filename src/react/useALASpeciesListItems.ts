import { useQuery } from "@tanstack/react-query"
import { alaQueryKeys } from "../queryKeys.js"
import {
  fetchAlaSpeciesListItems,
  type SpeciesListItemsOptions,
} from "../speciesLists.js"
import { DEFAULT_STALE_TIME, type AlaQueryOptions } from "./shared.js"

export type UseALASpeciesListItemsOptions = AlaQueryOptions &
  Omit<SpeciesListItemsOptions, "signal">

/**
 * The taxa on one or more species lists, a page at a time.
 */
export const useALASpeciesListItems = (
  listIds: readonly string[],
  options: UseALASpeciesListItemsOptions = {},
) => {
  const {
    enabled = true,
    staleTime = DEFAULT_STALE_TIME,
    retry = 2,
    retryDelay = 1000,
    ...settings
  } = options

  return useQuery({
    queryKey: alaQueryKeys.speciesListItems(listIds, settings),
    queryFn: ({ signal }) =>
      fetchAlaSpeciesListItems(listIds, { ...settings, signal }),
    enabled: enabled && listIds.length > 0,
    staleTime,
    retry,
    retryDelay,
  })
}
