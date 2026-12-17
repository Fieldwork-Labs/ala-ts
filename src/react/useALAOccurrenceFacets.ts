import { useQuery } from "@tanstack/react-query"
import {
  getAlaOccurrenceFacets,
  type OccurrenceFacetsOptions,
} from "../occurrenceFacets.js"
import { alaQueryKeys } from "../queryKeys.js"
import { DEFAULT_STALE_TIME, type AlaQueryOptions } from "./shared.js"

export type UseALAOccurrenceFacetsOptions = Omit<
  OccurrenceFacetsOptions,
  "signal"
> &
  AlaQueryOptions

/**
 * Record counts for each value of one or more fields, over Australian
 * records in an area or the whole country. Does nothing while `facets` is
 * empty.
 */
export const useALAOccurrenceFacets = ({
  enabled = true,
  staleTime = DEFAULT_STALE_TIME,
  retry = 2,
  retryDelay = 1000,
  ...query
}: UseALAOccurrenceFacetsOptions) =>
  useQuery({
    queryKey: alaQueryKeys.occurrenceFacets(query),
    queryFn: ({ signal }) => getAlaOccurrenceFacets({ ...query, signal }),
    enabled: enabled && query.facets.length > 0,
    staleTime,
    retry,
    retryDelay,
    refetchOnMount: false,
  })
