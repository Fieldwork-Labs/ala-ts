import { useQueries, useQueryClient } from "@tanstack/react-query"
import { useCallback, useMemo } from "react"
import {
  BULK_SEARCH_CHUNK_SIZE,
  fetchSpeciesChunk,
} from "../bulkSpeciesSearch.js"
import { chunk } from "../chunk.js"
import type { AlaKingdom } from "../kingdom.js"
import { alaQueryKeys } from "../queryKeys.js"
import {
  combineChunkResults,
  DEFAULT_STALE_TIME,
  type AlaQueryOptions,
} from "./shared.js"

/**
 * Accepted taxa for a list of GUIDs, fetched 20 at a time. `data` is
 * undefined until every chunk has loaded.
 */
export const useALABulkSpeciesSearch = (
  guids: string[],
  kingdom?: AlaKingdom,
  options: AlaQueryOptions = {},
) => {
  const {
    enabled = true,
    staleTime = DEFAULT_STALE_TIME,
    retry = 2,
    retryDelay,
  } = options
  const queryClient = useQueryClient()
  const guidChunks = useMemo(() => chunk(guids, BULK_SEARCH_CHUNK_SIZE), [guids])

  const queries = useQueries({
    queries: guidChunks.map((chunkGuids) => ({
      queryKey: alaQueryKeys.bulkSpeciesSearch(chunkGuids, kingdom),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        fetchSpeciesChunk(chunkGuids, kingdom, { signal }),
      enabled: enabled && chunkGuids.length > 0,
      staleTime,
      retry,
      ...(retryDelay === undefined ? {} : { retryDelay }),
    })),
  })

  const combined = combineChunkResults(queries)
  const data = useMemo(
    () =>
      combined.isSuccess ? queries.flatMap((q) => q.data ?? []) : undefined,
    [queries, combined.isSuccess],
  )

  const invalidate = useCallback(() => {
    for (const chunkGuids of guidChunks)
      void queryClient.invalidateQueries({
        queryKey: alaQueryKeys.bulkSpeciesSearch(chunkGuids, kingdom),
      })
  }, [queryClient, guidChunks, kingdom])

  return { ...combined, data, queries, invalidate }
}
