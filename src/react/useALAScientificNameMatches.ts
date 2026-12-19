import { useQuery } from "@tanstack/react-query"
import type { AlaKingdom } from "../kingdom.js"
import { alaQueryKeys } from "../queryKeys.js"
import {
  fetchScientificNameMatches,
  type AlaNameSearch,
} from "../scientificNameMatch.js"
import { DEFAULT_STALE_TIME, type AlaQueryOptions } from "./shared.js"

export interface UseALAScientificNameMatchesOptions extends AlaQueryOptions {
  kingdom?: AlaKingdom | undefined
  loose?: boolean | undefined
}

/**
 * Matches a list of names, such as a field species list, in bulk. `data`
 * has one result per input, in order.
 */
export const useALAScientificNameMatches = (
  searches: ReadonlyArray<string | AlaNameSearch | null>,
  options: UseALAScientificNameMatchesOptions = {},
) => {
  const {
    kingdom,
    loose = false,
    enabled = true,
    staleTime = DEFAULT_STALE_TIME,
    retry = 2,
    retryDelay = 1000,
  } = options

  return useQuery({
    queryKey: alaQueryKeys.scientificNameMatches(searches, kingdom, loose),
    queryFn: ({ signal }) =>
      fetchScientificNameMatches(searches, { kingdom, loose, signal }),
    enabled: enabled && searches.length > 0,
    staleTime,
    retry,
    retryDelay,
  })
}
