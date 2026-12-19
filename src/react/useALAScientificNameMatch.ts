import { useQuery } from "@tanstack/react-query"
import type { AlaKingdom } from "../kingdom.js"
import { alaQueryKeys } from "../queryKeys.js"
import {
  fetchScientificNameMatch,
  type AlaNameSearch,
} from "../scientificNameMatch.js"
import { DEFAULT_STALE_TIME, type AlaQueryOptions } from "./shared.js"

export interface UseALAScientificNameMatchOptions extends AlaQueryOptions {
  kingdom?: AlaKingdom | undefined
  loose?: boolean | undefined
}

/** Matches one name against the national taxonomy. Waits while the name is blank. */
export const useALAScientificNameMatch = (
  search: string | AlaNameSearch,
  options: UseALAScientificNameMatchOptions = {},
) => {
  const {
    kingdom,
    loose = false,
    enabled = true,
    staleTime = DEFAULT_STALE_TIME,
    retry = 2,
    retryDelay = 1000,
  } = options
  const query = typeof search === "string" ? search.trim() : search
  const hasName =
    typeof query === "string"
      ? query.length > 0
      : Object.values(query).some((value) => Boolean(value?.trim()))

  return useQuery({
    queryKey: alaQueryKeys.scientificNameMatch(query, kingdom, loose),
    queryFn: ({ signal }) =>
      fetchScientificNameMatch(query, { kingdom, loose, signal }),
    enabled: enabled && hasName,
    staleTime,
    retry,
    retryDelay,
  })
}
