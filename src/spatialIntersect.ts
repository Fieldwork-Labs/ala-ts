import { assertOk, type RequestOptions } from "./http.js"

/**
 * The spatial service's own host. ALA's API gateway answers 403 for
 * intersect requests (checked December 2026), so this goes direct, as the
 * species-by-area facets do with biocache-ws.
 */
export const SPATIAL_INTERSECT_URL = "https://spatial.ala.org.au/ws/intersect"
export const SPATIAL_FIELDS_SEARCH_URL =
  "https://api.ala.org.au/spatial-service/fields/search"

/**
 * Spatial layer (field) IDs for common regionalisations. These are the
 * layers ALA itself uses for the same fields on occurrence records. For any
 * other layer, such as a vegetation map or a protected-area layer, find its
 * ID with `searchAlaSpatialFields`.
 */
export const ALA_SPATIAL_FIELDS = {
  /** Australian states and territories. */
  STATE: "cl22",
  /** Local government areas. */
  LGA: "cl959",
  /** IBRA 7 bioregions. */
  IBRA_REGION: "cl1048",
  /** IBRA 7 subregions. */
  IBRA_SUBREGION: "cl1049",
  /** IMCRA 4 marine regions. */
  IMCRA_REGION: "cl966",
} as const

/** A spatial field ID, such as `cl1049`. The named ones are in `ALA_SPATIAL_FIELDS`. */
export type AlaSpatialFieldId =
  | (typeof ALA_SPATIAL_FIELDS)[keyof typeof ALA_SPATIAL_FIELDS]
  | (string & {})

/** What one spatial layer holds at a point. */
export interface AlaIntersectResult {
  /** The field ID that was asked for. */
  field: string
  /** The layer's display name, such as "IBRA 7 Subregions". */
  layername?: string | null
  /**
   * The region's name for a contextual layer, or the measured value for an
   * environmental (grid) layer. An empty string when the point falls
   * outside the layer.
   */
  value: string | number
  /** The ID of the region the point falls in, on contextual layers. */
  pid?: string | null
  description?: string | null
  /** The value's units, on environmental layers. */
  units?: string | null
}

export interface PointIntersectOptions extends RequestOptions {
  lat: number
  lng: number
}

/**
 * Which region of each spatial layer a point falls in: its state, LGA, IBRA
 * subregion and so on, several layers in one request. Results come back in
 * the order of `fieldIds`; ALA may leave out an ID it doesn't know.
 *
 * ```ts
 * const [ibra] = await fetchAlaPointIntersect(
 *   [ALA_SPATIAL_FIELDS.IBRA_SUBREGION],
 *   { lat: -31.95, lng: 115.86 },
 * )
 * ibra?.value // "Perth"
 * ```
 */
export const fetchAlaPointIntersect = async (
  fieldIds: readonly AlaSpatialFieldId[],
  { lat, lng, signal }: PointIntersectOptions,
): Promise<AlaIntersectResult[]> => {
  if (fieldIds.length === 0) return []
  if (!Number.isFinite(lat) || lat < -90 || lat > 90)
    throw new RangeError(`lat must be between -90 and 90, got ${lat}`)
  if (!Number.isFinite(lng) || lng < -180 || lng > 180)
    throw new RangeError(`lng must be between -180 and 180, got ${lng}`)

  const ids = fieldIds.map((id) => encodeURIComponent(id)).join(",")
  const response = await fetch(`${SPATIAL_INTERSECT_URL}/${ids}/${lat}/${lng}`, {
    headers: { accept: "application/json" },
    signal: signal ?? null,
  })
  assertOk(response)

  return (await response.json()) as AlaIntersectResult[]
}

/** Whether the point fell inside the layer: ALA sends an empty value when not. */
export const isAlaIntersectHit = (result: AlaIntersectResult): boolean =>
  result.value !== ""

/** A spatial layer field, as the field search returns it. */
export interface AlaSpatialField {
  /** The field ID to pass to `fetchAlaPointIntersect`, such as `cl1049`. */
  id: string
  name?: string | null
  desc?: string | null
  /** "c" for a contextual (region) layer, "e" for an environmental grid. */
  type?: string | null
  /** The ID of the layer behind the field. */
  spid?: string | null
  /** The layer property that holds each region's name. */
  sname?: string | null
  sdesc?: string | null
  enabled?: boolean | null
  intersect?: boolean | null
  defaultlayer?: boolean | null
  indb?: boolean | null
  namesearch?: boolean | null
  analysis?: boolean | null
  addtomap?: boolean | null
  layerbranch?: boolean | null
  last_update?: string | null
  /** The layer behind the field: its source, licence, display name and so on. */
  layer?: { [key: string]: unknown } | null
}

/**
 * Spatial layer fields that match the keywords in `q`, to find the field ID
 * of a layer such as a vegetation map: `searchAlaSpatialFields("NVIS")`.
 */
export const searchAlaSpatialFields = async (
  q: string,
  { signal }: RequestOptions = {},
): Promise<AlaSpatialField[]> => {
  const params = new URLSearchParams({ q })
  const response = await fetch(`${SPATIAL_FIELDS_SEARCH_URL}?${params}`, {
    headers: { accept: "application/json" },
    signal: signal ?? null,
  })
  assertOk(response)

  return (await response.json()) as AlaSpatialField[]
}
