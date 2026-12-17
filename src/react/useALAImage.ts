import { useQuery } from "@tanstack/react-query"
import { useMemo } from "react"
import {
  getSpeciesImages,
  getSpeciesImageUrl,
  type ImageFormat,
} from "../images.js"
import { alaQueryKeys } from "../queryKeys.js"
import { useALASpeciesDetail } from "./useALASpeciesDetail.js"
import { DEFAULT_STALE_TIME, type AlaQueryOptions } from "./shared.js"

/** Query options for one image URL, for `useQuery` or `useQueries`. */
export const getALAImageQuery = (
  id: string | null | undefined,
  format: ImageFormat,
  options: AlaQueryOptions = {},
) => {
  const { enabled = true, ...queryOptions } = options
  return {
    queryKey: alaQueryKeys.speciesImage(id, format),
    queryFn: () => (id ? getSpeciesImageUrl({ id, format }) : null),
    enabled: enabled && Boolean(id),
    ...queryOptions,
  }
}

/** The URL of one ALA image, through the configured proxy if there is one. */
export const useALAImage = (id?: string | null, format?: ImageFormat) => ({
  data: id ? getSpeciesImageUrl({ id, format }) : null,
})

/** URLs of the occurrence images ALA holds for a taxon. */
export const useALAImages = (
  guid?: string | null,
  format?: ImageFormat,
  options: AlaQueryOptions = {},
) => {
  const {
    enabled = true,
    staleTime = DEFAULT_STALE_TIME,
    retry = 2,
    retryDelay = 1000,
  } = options
  const { data, isLoading, isError, error } = useQuery({
    queryKey: alaQueryKeys.speciesImages(guid),
    queryFn: ({ signal }) => (guid ? getSpeciesImages(guid, { signal }) : []),
    enabled: enabled && Boolean(guid),
    staleTime,
    retry,
    retryDelay,
  })

  const imageUrls = useMemo(
    () => (data ?? []).map((id) => getSpeciesImageUrl({ id, format })),
    [data, format],
  )

  return { data: imageUrls, imageIds: data, isLoading, isError, error }
}

/** The URL of a taxon's main image, from its species page. */
export const useALASpeciesImage = ({
  guid,
  format = "thumbnail",
}: {
  guid?: string | null
  format?: ImageFormat
}) => {
  const { data: species } = useALASpeciesDetail(guid)
  return useALAImage(species?.imageIdentifier, format).data
}
