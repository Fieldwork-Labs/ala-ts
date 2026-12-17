import { useQueries, useQueryClient } from "@tanstack/react-query"
import { useCallback, useMemo } from "react"
import type { AlaKingdom } from "../kingdom.js"
import { alaQueryKeys } from "../queryKeys.js"
import {
  chunkALAStateConservationSpeciesGuids,
  fetchALAStateConservationSpecies,
  type ALAStateConservationState,
} from "../stateConservation.js"
import {
  combineChunkResults,
  DEFAULT_STALE_TIME,
  type AlaQueryOptions,
} from "./shared.js"

export interface UseALAStateConservationSpeciesOptions extends AlaQueryOptions {
  kingdom?: AlaKingdom | undefined
}

/**
 * Entries on a state's authoritative conservation list for a list of GUIDs,
 * fetched 20 at a time. `data` is undefined until every chunk has loaded.
 */
export const useALAStateConservationSpecies = (
  guids: string[],
  state: ALAStateConservationState = "WA",
  options: UseALAStateConservationSpeciesOptions = {},
) => {
  const {
    enabled = true,
    staleTime = DEFAULT_STALE_TIME,
    retry = 2,
    retryDelay = 1000,
    kingdom,
  } = options
  const queryClient = useQueryClient()
  const guidChunks = useMemo(
    () => chunkALAStateConservationSpeciesGuids(guids),
    [guids],
  )

  const queries = useQueries({
    queries: guidChunks.map((chunkGuids) => ({
      queryKey: alaQueryKeys.stateConservationSpecies(state, chunkGuids, kingdom),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        fetchALAStateConservationSpecies(chunkGuids, state, kingdom, { signal }),
      enabled: enabled && chunkGuids.length > 0,
      staleTime,
      retry,
      retryDelay,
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
        queryKey: alaQueryKeys.stateConservationSpecies(state, chunkGuids, kingdom),
      })
  }, [queryClient, guidChunks, state, kingdom])

  return { ...combined, data, queries, invalidate }
}
