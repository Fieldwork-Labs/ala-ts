import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useCallback } from "react"
import { fetchNameMatches, type NameMatchingOptions } from "../nameMatching.js"
import { alaQueryKeys } from "../queryKeys.js"
import { DEFAULT_STALE_TIME, type AlaQueryOptions } from "./shared.js"

export type UseALANameMatchingOptions = Omit<NameMatchingOptions, "signal"> &
  AlaQueryOptions

/** Autocompletes taxon names, best match first. */
export const useALANameMatching = (
  searchTerm: string,
  options: UseALANameMatchingOptions = {},
) => {
  const {
    limit,
    scoreThreshold,
    kingdom,
    enabled = true,
    staleTime = DEFAULT_STALE_TIME,
    retry = 2,
    retryDelay = 1000,
  } = options
  const queryClient = useQueryClient()
  const term = searchTerm.trim()
  const isSearchTerm = term.length > 0
  const queryKey = alaQueryKeys.nameMatching(term, limit, scoreThreshold, kingdom)

  const queryResults = useQuery({
    queryKey,
    queryFn: ({ signal }) =>
      isSearchTerm
        ? fetchNameMatches(term, { limit, scoreThreshold, kingdom, signal })
        : [],
    enabled,
    staleTime,
    retry,
    retryDelay,
    // Bridge results while a new term loads, never after the search clears.
    placeholderData: (previous, previousQuery) => {
      if (!enabled || !isSearchTerm) return undefined
      return previousQuery?.queryKey[4] === kingdom ? previous : undefined
    },
  })

  const invalidate = useCallback(
    () => queryClient.invalidateQueries({ queryKey }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [queryClient, term, limit, scoreThreshold, kingdom],
  )

  return { ...queryResults, invalidate }
}
