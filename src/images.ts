import { assertOk, getConfig, type RequestOptions } from "./config.js"

export const ALA_IMAGE_URL = "https://images.ala.org.au/image"
export const SPECIES_IMAGES_URL =
  "https://api.ala.org.au/occurrences/images/taxon"

/** Image size: the original upload, a thumbnail, or ALA's default. */
export type ImageFormat = "original" | "thumbnail" | undefined

const NOT_SUPPLIED_IMAGE = "Not supplied"

/**
 * The URL of one ALA image. Goes through the image proxy when one is set
 * with `configure({ imageProxyUrl })`, otherwise straight to ALA.
 */
export const getSpeciesImageUrl = ({
  id,
  format,
}: {
  id: string
  format?: ImageFormat
}): string => {
  const alaUrl = `${ALA_IMAGE_URL}/${id}${format ? `/${format}` : ""}`
  const { imageProxyUrl } = getConfig()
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
