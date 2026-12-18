import { useQuery } from "@tanstack/react-query"
import { alaQueryKeys } from "../queryKeys.js"
import { fetchAlaSpeciesListsForTaxon } from "../speciesLists.js"
import { DEFAULT_STALE_TIME, type AlaQueryOptions } from "./shared.js"

export interface UseALASpeciesListsForTaxonOptions extends AlaQueryOptions {
  page?: number | undefined
  pageSize?: number | undefined
}

/** The public species lists a taxon is on. Waits while `guid` is empty. */
export const useALASpeciesListsForTaxon = (
  guid: string | null | undefined,
  options: UseALASpeciesListsForTaxonOptions = {},
) => {
  const {
    enabled = true,
    staleTime = DEFAULT_STALE_TIME,
    retry = 2,
    retryDelay = 1000,
    page,
    pageSize,
  } = options

  return useQuery({
    queryKey: alaQueryKeys.speciesListsForTaxon(guid, page, pageSize),
    queryFn: ({ signal }) =>
      fetchAlaSpeciesListsForTaxon(guid as string, { page, pageSize, signal }),
    enabled: enabled && Boolean(guid),
    staleTime,
    retry,
    retryDelay,
  })
}
