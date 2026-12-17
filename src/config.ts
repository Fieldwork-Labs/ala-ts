/** Settings shared by every function in the package. */
export interface AlaConfig {
  /**
   * Address of an image proxy you host. When set, image URLs go through it as
   * `${imageProxyUrl}?url=<ALA image URL>`. When unset, image URLs point at
   * ALA's image service directly.
   */
  imageProxyUrl?: string | undefined
}

let config: AlaConfig = {}

/** Sets package-wide options. Later calls replace only the keys they pass. */
export const configure = (options: AlaConfig): void => {
  config = { ...config, ...options }
}

/** The current package-wide options. */
export const getConfig = (): Readonly<AlaConfig> => config

/** Optional per-request settings, accepted by every fetch function. */
export interface RequestOptions {
  /** Cancels the request when aborted. */
  signal?: AbortSignal | undefined
}

/** Throws the package's standard error for a failed ALA response. */
export const assertOk = (response: Response): void => {
  if (!response.ok)
    throw new Error(`API Error: ${response.status} ${response.statusText}`)
}
