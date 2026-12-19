import { useQuery } from "@tanstack/react-query"
import { alaQueryKeys } from "../queryKeys.js"
import {
  fetchAlaPointIntersect,
  type AlaSpatialFieldId,
} from "../spatialIntersect.js"
import { DEFAULT_STALE_TIME, type AlaQueryOptions } from "./shared.js"

/**
 * Which region of each spatial layer a point falls in, such as its state,
 * LGA and IBRA subregion. Waits while `point` is null.
 */
export const useALAPointIntersect = (
  fieldIds: readonly AlaSpatialFieldId[],
  point: { lat: number; lng: number } | null | undefined,
  options: AlaQueryOptions = {},
) => {
  const {
    enabled = true,
    staleTime = DEFAULT_STALE_TIME,
    retry = 2,
    retryDelay = 1000,
  } = options
  const lat = point?.lat ?? Number.NaN
  const lng = point?.lng ?? Number.NaN

  return useQuery({
    queryKey: alaQueryKeys.pointIntersect(fieldIds, lat, lng),
    queryFn: ({ signal }) => fetchAlaPointIntersect(fieldIds, { lat, lng, signal }),
    enabled:
      enabled &&
      fieldIds.length > 0 &&
      Number.isFinite(lat) &&
      Number.isFinite(lng),
    staleTime,
    retry,
    retryDelay,
  })
}
