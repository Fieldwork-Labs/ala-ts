import { useQuery } from "@tanstack/react-query"
import { useMemo } from "react"
import {
  getSpeciesImages,
  getSpeciesImageUrl,
  type ImageFormat,
  type ImageUrlOptions,
} from "../images.js"
import { alaQueryKeys } from "../queryKeys.js"
import { useALASpeciesDetail } from "./useALASpeciesDetail.js"
import { DEFAULT_STALE_TIME, type AlaQueryOptions } from "./shared.js"

/** Query options for one image URL, for `useQuery` or `useQueries`. */
export const getALAImageQuery = (
  id: string | null | undefined,
  format: ImageFormat,
  options: AlaQueryOptions & ImageUrlOptions = {},
) => {
  const { enabled = true, imageProxyUrl, ...queryOptions } = options
  return {
    queryKey: alaQueryKeys.speciesImage(id, format, imageProxyUrl),
    queryFn: () =>
      id ? getSpeciesImageUrl({ id, format, imageProxyUrl }) : null,
    enabled: enabled && Boolean(id),
    ...queryOptions,
  }
}

/** The URL of one ALA image, through `imageProxyUrl` when given. */
export const useALAImage = (
  id?: string | null,
  format?: ImageFormat,
  { imageProxyUrl }: ImageUrlOptions = {},
) => ({
  data: id ? getSpeciesImageUrl({ id, format, imageProxyUrl }) : null,
})

/** URLs of the occurrence images ALA holds for a taxon. */
export const useALAImages = (
  guid?: string | null,
  format?: ImageFormat,
  options: AlaQueryOptions & ImageUrlOptions = {},
) => {
  const {
    imageProxyUrl,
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
    () =>
      (data ?? []).map((id) => getSpeciesImageUrl({ id, format, imageProxyUrl })),
    [data, format, imageProxyUrl],
  )

  return { data: imageUrls, imageIds: data, isLoading, isError, error }
}

/** The URL of a taxon's main image, from its species page. */
export const useALASpeciesImage = ({
  guid,
  format = "thumbnail",
  imageProxyUrl,
}: {
  guid?: string | null
  format?: ImageFormat
} & ImageUrlOptions) => {
  const { data: species } = useALASpeciesDetail(guid)
  return useALAImage(species?.imageIdentifier, format, { imageProxyUrl }).data
}
