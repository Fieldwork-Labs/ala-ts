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
