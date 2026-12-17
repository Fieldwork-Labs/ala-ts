import { assertOk, type RequestOptions } from "./http.js"

export const ALA_IMAGE_URL = "https://images.ala.org.au/image"
export const SPECIES_IMAGES_URL =
  "https://api.ala.org.au/occurrences/images/taxon"

/** Image size: the original upload, a thumbnail, or ALA's default. */
export type ImageFormat = "original" | "thumbnail" | undefined

const NOT_SUPPLIED_IMAGE = "Not supplied"

/** Options for building image URLs. */
export interface ImageUrlOptions {
  /**
   * Address of an image proxy you host. When given, the URL goes through it as
   * `${imageProxyUrl}?url=<ALA image URL>`. When left out, the URL points at
   * ALA's image service directly.
   */
  imageProxyUrl?: string | undefined
}

/** The URL of one ALA image, through `imageProxyUrl` when given. */
export const getSpeciesImageUrl = ({
  id,
  format,
  imageProxyUrl,
}: {
  id: string
  format?: ImageFormat
} & ImageUrlOptions): string => {
  const alaUrl = `${ALA_IMAGE_URL}/${id}${format ? `/${format}` : ""}`
  if (!imageProxyUrl) return alaUrl
  return `${imageProxyUrl}?url=${encodeURIComponent(alaUrl)}`
}

/** IDs of the occurrence images ALA holds for a taxon. */
export const getSpeciesImages = async (
  guid: string,
  { signal }: RequestOptions = {},
): Promise<string[]> => {
  const response = await fetch(
    `${SPECIES_IMAGES_URL}/${encodeURIComponent(guid)}`,
    { signal: signal ?? null },
  )
  assertOk(response)
  const images = (await response.json()) as string[]
  return images.filter((imageId) => imageId !== NOT_SUPPLIED_IMAGE)
}
