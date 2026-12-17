import { useQuery } from "@tanstack/react-query"
import { alaQueryKeys } from "../queryKeys.js"
import { fetchSpeciesDetail } from "../speciesDetail.js"
import { DEFAULT_STALE_TIME, type AlaQueryOptions } from "./shared.js"

/** The full ALA species page for a taxon GUID. */
export const useALASpeciesDetail = (
  guid?: string | null,
  options: AlaQueryOptions = {},
) => {
  const {
    enabled = true,
    staleTime = DEFAULT_STALE_TIME,
    retry = 2,
    retryDelay = 1000,
  } = options

  return useQuery({
    queryKey: alaQueryKeys.speciesDetail(guid),
    queryFn: ({ signal }) => (guid ? fetchSpeciesDetail(guid, { signal }) : null),
    enabled: enabled && Boolean(guid),
    staleTime,
    retry,
    retryDelay,
  })
}
