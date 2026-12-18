import { useQuery } from "@tanstack/react-query"
import type { AlaKingdom } from "../kingdom.js"
import { alaQueryKeys } from "../queryKeys.js"
import { fetchAlaSpeciesListEntries } from "../speciesLists.js"
import { DEFAULT_STALE_TIME, type AlaQueryOptions } from "./shared.js"

export interface UseALASpeciesListEntriesOptions extends AlaQueryOptions {
  kingdom?: AlaKingdom | undefined
}

/**
 * Which of these taxa are on these species lists, with each list's entry for
 * them, such as a conservation status.
 */
export const useALASpeciesListEntries = (
  listIds: readonly string[],
  guids: readonly string[],
  options: UseALASpeciesListEntriesOptions = {},
) => {
  const {
    kingdom,
    enabled = true,
    staleTime = DEFAULT_STALE_TIME,
    retry = 2,
    retryDelay = 1000,
  } = options

  return useQuery({
    queryKey: alaQueryKeys.speciesListEntries(listIds, guids, kingdom),
    queryFn: ({ signal }) =>
      fetchAlaSpeciesListEntries(listIds, guids, { kingdom, signal }),
    enabled: enabled && listIds.length > 0 && guids.length > 0,
    staleTime,
    retry,
    retryDelay,
  })
}
