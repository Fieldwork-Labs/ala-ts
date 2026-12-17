/** TanStack Query options the hooks pass through. */
export interface AlaQueryOptions {
  enabled?: boolean | undefined
  staleTime?: number | undefined
  retry?: boolean | number | undefined
  retryDelay?: number | undefined
}

/** One hour: ALA's taxonomy and occurrence data change slowly. */
export const DEFAULT_STALE_TIME = 1000 * 60 * 60

/** Combines the status of chunked queries. */
export const combineChunkResults = <T>(
  queries: ReadonlyArray<{
    data: T[] | undefined
    isLoading: boolean
    isFetching: boolean
    isError: boolean
    isSuccess: boolean
    error: Error | null
  }>,
) => {
  const isSuccess = queries.every((q) => q.isSuccess)
  return {
    isLoading: queries.some((q) => q.isLoading),
    isFetching: queries.some((q) => q.isFetching),
    isError: queries.some((q) => q.isError),
    isSuccess,
    errors: queries.filter((q) => q.error).map((q) => q.error as Error),
  }
}
