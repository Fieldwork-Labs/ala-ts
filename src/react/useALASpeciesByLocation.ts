import { useQuery } from "@tanstack/react-query"
import { alaQueryKeys } from "../queryKeys.js"
import {
  getALASpeciesByLocation,
  MAX_ALA_RESULTS,
  type SpeciesByLocationOptions,
} from "../speciesByLocation.js"

export type UseALASpeciesByLocationOptions = Omit<
  SpeciesByLocationOptions,
  "signal"
>

/** Species recorded in an area, with record counts. */
export const useALASpeciesByLocation = ({
  wkt,
  lat,
  lng,
  radius = 50,
  kingdom,
  conservationListed = false,
  maxResults = MAX_ALA_RESULTS,
  q,
  qualityProfile,
  filters,
  fq,
}: UseALASpeciesByLocationOptions) =>
  useQuery({
    queryKey: alaQueryKeys.speciesByLocation({
      wkt,
      lat,
      lng,
      radius,
      kingdom,
      conservationListed,
      maxResults,
      q,
      qualityProfile,
      filters,
      fq,
    }),
    queryFn: ({ signal }) =>
      getALASpeciesByLocation({
        wkt,
        lat,
        lng,
        radius,
        kingdom,
        conservationListed,
        maxResults,
        q,
        qualityProfile,
        filters,
        fq,
        signal,
      }),
    enabled: Boolean(wkt) || (lat != null && lng != null),
    staleTime: 1000 * 60 * 60, // ALA occurrence data barely changes
    gcTime: 1000 * 60 * 60 * 24,
    refetchOnMount: false,
  })
