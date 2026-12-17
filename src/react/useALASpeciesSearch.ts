import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useCallback } from "react"
import { alaQueryKeys } from "../queryKeys.js"
import { fetchSpecies, type SpeciesSearchOptions } from "../speciesSearch.js"
import { DEFAULT_STALE_TIME, type AlaQueryOptions } from "./shared.js"

export type UseALASpeciesSearchOptions = Omit<SpeciesSearchOptions, "signal"> &
  AlaQueryOptions

/**
 * Searches species by name prefix. Keeps the previous results visible while
 * a new term loads, but never across a kingdom, conservation filter or state
 * change.
 */
export const useALASpeciesSearch = (
  searchTerm: string,
  options: UseALASpeciesSearchOptions = {},
) => {
  const {
    limit,
    kingdom = "Plantae",
    conservationSpeciesOnly = false,
    state = "WA",
    enabled = true,
    staleTime = DEFAULT_STALE_TIME,
    retry = 2,
    retryDelay = 1000,
  } = options
  const queryClient = useQueryClient()
  const isSearchTerm = searchTerm.trim().length > 0
  const queryKey = alaQueryKeys.speciesSearch(
    searchTerm,
    conservationSpeciesOnly,
    limit,
    kingdom,
    state,
  )

  const queryResults = useQuery({
    queryKey,
    queryFn: ({ signal }) =>
      isSearchTerm
        ? fetchSpecies(searchTerm, {
            limit,
            kingdom,
            conservationSpeciesOnly,
            state,
            signal,
          })
        : [],
    enabled,
    staleTime,
    retry,
    retryDelay,
    // A flora list must not show while the fauna request loads, and once the
    // search is cleared or disabled the old results go.
    placeholderData: (previous, previousQuery) => {
      if (!enabled || !isSearchTerm) return undefined
      const previousKey = previousQuery?.queryKey
      if (!previousKey) return undefined
      const sameKingdom = previousKey[4] === kingdom
      const sameConservationFilter = previousKey[2] === conservationSpeciesOnly
      // Keys of conservation-only searches outside WA end with the state.
      const sameState = previousKey[5] === queryKey[5]
      return sameKingdom && sameConservationFilter && sameState
        ? previous
        : undefined
    },
  })

  const invalidate = useCallback(
    () => queryClient.invalidateQueries({ queryKey }),
    // queryKey is rebuilt each render; its parts are the real dependencies.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [queryClient, searchTerm, conservationSpeciesOnly, limit, kingdom, state],
  )

  return { ...queryResults, invalidate }
}
