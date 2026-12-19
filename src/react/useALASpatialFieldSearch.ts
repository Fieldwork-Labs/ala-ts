import { useQuery } from "@tanstack/react-query"
import { alaQueryKeys } from "../queryKeys.js"
import { searchAlaSpatialFields } from "../spatialIntersect.js"
import { DEFAULT_STALE_TIME, type AlaQueryOptions } from "./shared.js"

/** Spatial layer fields that match the keywords in `q`. Waits while `q` is blank. */
export const useALASpatialFieldSearch = (
  q: string,
  options: AlaQueryOptions = {},
) => {
  const {
    enabled = true,
    staleTime = DEFAULT_STALE_TIME,
    retry = 2,
    retryDelay = 1000,
  } = options
  const term = q.trim()

  return useQuery({
    queryKey: alaQueryKeys.spatialFieldSearch(term),
    queryFn: ({ signal }) => searchAlaSpatialFields(term, { signal }),
    enabled: enabled && term.length > 0,
    staleTime,
    retry,
    retryDelay,
  })
}
