import { useInfiniteQuery } from "@tanstack/react-query"
import { useCallback, useMemo } from "react"
import {
  fetchSpeciesOccurrencesPage,
  getNextOccurrencesStart,
  getOccurrencePageSize,
} from "../occurrences.js"
import type { Occurrence } from "../occurrenceTypes.js"
import { alaQueryKeys } from "../queryKeys.js"

/**
 * Paged occurrence records for a taxon, 100 per page. `occurrences` holds
 * every page loaded so far; `maxResults` caps how many records can load.
 */
export const useALASpeciesOccurrences = (
  guid?: string | null,
  maxResults?: number,
) => {
  const query = useInfiniteQuery({
    queryKey: alaQueryKeys.speciesOccurrences(guid, maxResults),
    queryFn: ({ pageParam, signal }) =>
      guid
        ? fetchSpeciesOccurrencesPage(guid, {
            start: pageParam,
            // The last page is shortened so no more than maxResults load.
            pageSize: getOccurrencePageSize(pageParam, maxResults),
            signal,
          })
        : null,
    getNextPageParam: (page) =>
      page ? getNextOccurrencesStart(page, maxResults) : undefined,
    initialPageParam: 0,
    enabled: Boolean(guid),
    refetchOnMount: false,
  })
  const { data, hasNextPage, isFetching, fetchNextPage } = query

  const occurrences = useMemo(
    () =>
      data?.pages.flatMap<Occurrence>((page) => page?.occurrences ?? []) ?? [],
    [data],
  )

  /** Loads the next page, if there is one and nothing is loading. */
  const fetchAll = useCallback(async () => {
    if (hasNextPage && !isFetching) await fetchNextPage()
  }, [hasNextPage, isFetching, fetchNextPage])

  return { ...query, occurrences, fetchAll }
}
