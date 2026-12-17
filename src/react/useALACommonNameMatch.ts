import { useQuery } from "@tanstack/react-query"
import { fetchCommonNameMatch } from "../commonNameMatch.js"
import type { AlaKingdom } from "../kingdom.js"
import { alaQueryKeys } from "../queryKeys.js"
import { DEFAULT_STALE_TIME, type AlaQueryOptions } from "./shared.js"

export interface UseALACommonNameMatchOptions extends AlaQueryOptions {
  kingdom?: AlaKingdom | undefined
}

/** Resolves a common name to ALA's best-matching species or subspecies. */
export const useALACommonNameMatch = (
  commonName: string,
  options: UseALACommonNameMatchOptions = {},
) => {
  const {
    kingdom,
    enabled = true,
    staleTime = DEFAULT_STALE_TIME,
    retry = 2,
    retryDelay = 1000,
  } = options
  const name = commonName.trim().toLowerCase()

  return useQuery({
    queryKey: alaQueryKeys.commonNameMatch(name, kingdom),
    queryFn: ({ signal }) => fetchCommonNameMatch(name, { kingdom, signal }),
    enabled: enabled && name.length > 0,
    staleTime,
    retry,
    retryDelay,
  })
}
