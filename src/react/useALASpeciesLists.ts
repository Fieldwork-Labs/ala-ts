import { useQuery } from "@tanstack/react-query"
import { alaQueryKeys } from "../queryKeys.js"
import {
  fetchAlaSpeciesLists,
  type SpeciesListsSearchOptions,
} from "../speciesLists.js"
import { DEFAULT_STALE_TIME, type AlaQueryOptions } from "./shared.js"

export type UseALASpeciesListsOptions = AlaQueryOptions &
  Omit<SpeciesListsSearchOptions, "signal">

/**
 * Species lists by type, region and other details, such as each state's
 * authoritative conservation list.
 */
export const useALASpeciesLists = (options: UseALASpeciesListsOptions = {}) => {
  const {
    enabled = true,
    staleTime = DEFAULT_STALE_TIME,
    retry = 2,
    retryDelay = 1000,
    ...search
  } = options

  return useQuery({
    queryKey: alaQueryKeys.speciesLists(search),
    queryFn: ({ signal }) => fetchAlaSpeciesLists({ ...search, signal }),
    enabled,
    staleTime,
    retry,
    retryDelay,
  })
}
