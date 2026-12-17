import { useQueries, useQueryClient } from "@tanstack/react-query"
import { useCallback, useMemo } from "react"
import { BULK_SEARCH_CHUNK_SIZE } from "../bulkSpeciesSearch.js"
import { fetchSpeciesChunkByName } from "../bulkSpeciesSearchByName.js"
import { chunk } from "../chunk.js"
import type { AlaKingdom } from "../kingdom.js"
import { alaQueryKeys } from "../queryKeys.js"
import {
  combineChunkResults,
  DEFAULT_STALE_TIME,
  type AlaQueryOptions,
} from "./shared.js"

export interface UseALABulkSpeciesSearchByNameOptions extends AlaQueryOptions {
  /** Only taxa with a WA or national conservation status. */
  conservationSpeciesOnly?: boolean | undefined
}

/**
 * Taxa for a list of scientific names, fetched 20 names at a time. `data`
 * is undefined until every chunk has loaded. These queries are marked
 * `meta.persisted: false` so a persisted cache can leave them out.
 */
export const useALABulkSpeciesSearchByName = (
  names: string[],
  kingdom?: AlaKingdom,
  options: UseALABulkSpeciesSearchByNameOptions = {},
) => {
  const {
    conservationSpeciesOnly = false,
    enabled = true,
    staleTime = DEFAULT_STALE_TIME,
    retry = 2,
    retryDelay,
  } = options
  const queryClient = useQueryClient()
  const nameChunks = useMemo(() => chunk(names, BULK_SEARCH_CHUNK_SIZE), [names])

  const queries = useQueries({
    queries: nameChunks.map((chunkNames) => ({
      queryKey: alaQueryKeys.bulkSpeciesSearchByName(
        kingdom,
        chunkNames,
        conservationSpeciesOnly,
      ),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        fetchSpeciesChunkByName(
          chunkNames,
          kingdom,
          conservationSpeciesOnly,
          signal,
        ),
      enabled: enabled && chunkNames.length > 0,
      staleTime,
      retry,
      ...(retryDelay === undefined ? {} : { retryDelay }),
      meta: { persisted: false },
    })),
  })

  const combined = combineChunkResults(queries)
  const data = useMemo(
    () =>
      combined.isSuccess ? queries.flatMap((q) => q.data ?? []) : undefined,
    [queries, combined.isSuccess],
  )

  const invalidate = useCallback(() => {
    for (const chunkNames of nameChunks)
      void queryClient.invalidateQueries({
        queryKey: alaQueryKeys.bulkSpeciesSearchByName(
          kingdom,
          chunkNames,
          conservationSpeciesOnly,
        ),
      })
  }, [queryClient, nameChunks, kingdom, conservationSpeciesOnly])

  return { ...combined, data, queries, invalidate }
}
