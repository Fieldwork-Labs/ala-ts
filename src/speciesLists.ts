import { chunk } from "./chunk.js"
import { assertOk, type RequestOptions } from "./http.js"
import { matchesAlaKingdom, type AlaKingdom } from "./kingdom.js"

export const SPECIES_LISTS_URL = "https://api.ala.org.au/specieslist/v2/speciesList"
export const SPECIES_LISTS_BY_TAXON_URL =
  "https://api.ala.org.au/specieslist/v2/speciesList/byGuid"
export const SPECIES_LIST_ITEMS_URL =
  "https://api.ala.org.au/specieslist/v2/speciesListItems"
export const SPECIES_LIST_ENTRIES_URL = "https://api.ala.org.au/specieslist/v2/species"

/** ALA serves at most this many lists or items per page. */
export const ALA_SPECIES_LIST_MAX_PAGE_SIZE = 1000

/** GUIDs per request when looking taxa up on lists, to keep URLs short. */
export const ALA_SPECIES_LIST_GUID_CHUNK_SIZE = 20

/** The kinds of list ALA keeps. */
export type AlaSpeciesListType =
  | "CONSERVATION_LIST"
  | "SENSITIVE_LIST"
  | "INVASIVE"
  | "COMMON_HABITAT"
  | "COMMON_TRAIT"
  | "LOCAL_LIST"
  | "SPECIES_CHARACTERS"
  | "OTHER"
  | "TEST"
  | "PROFILE"
  | (string & {})

/**
 * The region a list covers, as its owner typed it. ALA sends full names such
 * as "Western Australia" or "New South Wales", and an empty string when none
 * is set; it doesn't check them against a fixed set.
 */
export type AlaSpeciesListRegion = string

/** A species list's details. Dates are milliseconds since 1970. */
export interface AlaSpeciesList {
  /** ALA's internal ID. */
  id: string
  /** The list's data resource UID, such as `dr2201`. Use it to fetch items. */
  dataResourceUid: string
  title: string
  version?: number | null
  description?: string | null
  listType?: AlaSpeciesListType | null
  licence?: string | null
  doi?: string | null
  rowCount?: number | null
  distinctMatchCount?: number | null
  authority?: string | null
  category?: string | null
  region?: AlaSpeciesListRegion | null
  wkt?: string | null
  /** The extra columns each item carries in `properties`. */
  fieldList?: string[] | null
  originalFieldList?: string[] | null
  facetList?: string[] | null
  isVersioned?: boolean | null
  /** Lists from the body that decides the status, such as a state agency. */
  isAuthoritative?: boolean | null
  isPrivate?: boolean | null
  isInvasive?: boolean | null
  isThreatened?: boolean | null
  /** Shown on ALA's species pages. */
  isBIE?: boolean | null
  /** Used by ALA's sensitive data service to generalise locations. */
  isSDS?: boolean | null
  isBiosecurity?: boolean | null
  /**
   * ALA also sends each flag without its `is` (December 2026). Prefer the
   * `is` names above, which match the search filters.
   */
  authoritative?: boolean | null
  private?: boolean | null
  invasive?: boolean | null
  threatened?: boolean | null
  bie?: boolean | null
  sds?: boolean | null
  biosecurity?: boolean | null
  /** ALA sends this as null on public list searches. */
  classification?: unknown
  owner?: string | null
  ownerName?: string | null
  lastUpdatedBy?: string | null
  editors?: string[] | null
  approvedViewers?: string[] | null
  tags?: string[] | null
  dateCreated?: number | null
  metadataLastUpdated?: number | null
  lastUpdated?: number | null
  lastUploaded?: number | null
}

/** A page of species lists. */
export interface AlaSpeciesListsPage {
  lists: AlaSpeciesList[]
  /** How many lists match in all. */
  listCount: number
  offset?: number | null
  max?: number | null
  q?: string | null
  sort?: string | null
  order?: string | null
}

export interface AlaSpeciesListItemProperty {
  key: string
  value: string | null
}

/** How ALA matched an item's name to the national taxonomy. */
export interface AlaSpeciesListItemClassification {
  success?: boolean | null
  scientificName?: string | null
  scientificNameAuthorship?: string | null
  taxonConceptID?: string | null
  rank?: string | null
  rankID?: number | null
  matchType?: string | null
  nameType?: string | null
  kingdom?: string | null
  kingdomID?: string | null
  phylum?: string | null
  phylumID?: string | null
  class?: string | null
  classID?: string | null
  order?: string | null
  orderID?: string | null
  family?: string | null
  familyID?: string | null
  genus?: string | null
  genusID?: string | null
  species?: string | null
  speciesID?: string | null
  vernacularName?: string | null
  speciesGroup?: string[] | null
  speciesSubgroup?: string[] | null
  issues?: string[] | null
  lft?: number | null
  rgt?: number | null
}

/**
 * One taxon on a list. `properties` holds the list's own columns, such as a
 * conservation status or a weed category.
 */
export interface AlaSpeciesListItem {
  id: string
  speciesListID: string
  /** The name as the list gives it. */
  suppliedName: string
  /** The GUID ALA matched the name to, if it found one. */
  taxonID?: string | null
  scientificName?: string | null
  vernacularName?: string | null
  kingdom?: string | null
  phylum?: string | null
  class?: string | null
  order?: string | null
  family?: string | null
  genus?: string | null
  properties?: AlaSpeciesListItemProperty[] | null
  classification?: AlaSpeciesListItemClassification | null
  version?: number | null
  dateCreated?: number | null
  lastUpdated?: number | null
  lastUpdatedBy?: string | null
}

export interface SpeciesListsSearchOptions extends RequestOptions {
  /** Words to look for in the list's title and details. */
  q?: string | undefined
  listType?: AlaSpeciesListType | undefined
  /** A full region name as ALA stores it, such as "Western Australia". */
  region?: AlaSpeciesListRegion | undefined
  dataResourceUid?: string | undefined
  /** Lists from the body that decides the status, such as a state agency. */
  isAuthoritative?: boolean | undefined
  isThreatened?: boolean | undefined
  isInvasive?: boolean | undefined
  isBiosecurity?: boolean | undefined
  /** Lists shown on ALA's species pages. */
  isBIE?: boolean | undefined
  /** Lists ALA's sensitive data service uses to generalise locations. */
  isSDS?: boolean | undefined
  sort?:
    | "listName"
    | "count"
    | "listType"
    | "dateCreated"
    | "lastUpdated"
    | "region"
    | "category"
    | "authority"
    | undefined
  order?: "asc" | "desc" | undefined
  /** Starts at 1. */
  page?: number | undefined
  /** At most 1,000. ALA's default is 10. */
  pageSize?: number | undefined
}

const getJson = async (url: string, signal: AbortSignal | undefined) => {
  const response = await fetch(url, {
    headers: { accept: "application/json" },
    signal: signal ?? null,
  })
  assertOk(response)
  return response.json()
}

const pageParams = (page?: number, pageSize?: number) => {
  const params = new URLSearchParams()
  if (page !== undefined) params.set("page", String(page))
  if (pageSize !== undefined)
    params.set("pageSize", String(Math.min(pageSize, ALA_SPECIES_LIST_MAX_PAGE_SIZE)))
  return params
}

/**
 * Finds species lists, such as each state's authoritative conservation list,
 * the EPBC list or weed lists, by type, region and other details. Use a
 * list's `dataResourceUid` with `fetchAlaSpeciesListItems` or
 * `fetchAlaSpeciesListEntries`.
 *
 * ```ts
 * const { lists } = await fetchAlaSpeciesLists({
 *   listType: "CONSERVATION_LIST",
 *   isAuthoritative: true,
 *   region: "New South Wales",
 * })
 * ```
 */
export const fetchAlaSpeciesLists = async (
  options: SpeciesListsSearchOptions = {},
): Promise<AlaSpeciesListsPage> => {
  const { signal, page, pageSize, ...filters } = options
  const params = pageParams(page, pageSize)
  for (const [key, value] of Object.entries(filters))
    if (value !== undefined && value !== "") params.set(key, String(value))

  return (await getJson(`${SPECIES_LISTS_URL}?${params}`, signal)) as AlaSpeciesListsPage
}

export interface SpeciesListsForTaxonOptions extends RequestOptions {
  /** Starts at 1. */
  page?: number | undefined
  /** At most 1,000. ALA's default is 10. */
  pageSize?: number | undefined
}

/**
 * The public lists a taxon is on, by its GUID: conservation, weed,
 * sensitive and other lists. `listCount` is ALA's count of matching items,
 * so treat it as approximate.
 */
export const fetchAlaSpeciesListsForTaxon = async (
  guid: string,
  { page, pageSize, signal }: SpeciesListsForTaxonOptions = {},
): Promise<AlaSpeciesListsPage> => {
  const params = pageParams(page, pageSize)
  params.set("guid", guid)
  const body = (await getJson(`${SPECIES_LISTS_BY_TAXON_URL}?${params}`, signal)) as
    | AlaSpeciesListsPage
    | []
  // ALA sends a bare empty array for a page past the end.
  return Array.isArray(body) ? { lists: [], listCount: 0 } : body
}

export interface SpeciesListItemsOptions extends RequestOptions {
  /** Words to look for in the items' names. */
  q?: string | undefined
  /** Filters the results; the endpoint has no kingdom parameter. */
  kingdom?: AlaKingdom | undefined
  sort?: string | undefined
  dir?: "asc" | "desc" | undefined
  /** Starts at 1. */
  page?: number | undefined
  /** At most 1,000. ALA's default is 10. */
  pageSize?: number | undefined
}

/**
 * The taxa on one or more lists, a page at a time. With `kingdom`, items of
 * other kingdoms are dropped after paging, so a page can come back short.
 */
export const fetchAlaSpeciesListItems = async (
  listIds: readonly string[],
  options: SpeciesListItemsOptions = {},
): Promise<AlaSpeciesListItem[]> => {
  if (listIds.length === 0) return []
  const { q, kingdom, sort, dir, page, pageSize, signal } = options
  const params = pageParams(page, pageSize)
  if (q) params.set("q", q)
  if (sort) params.set("sort", sort)
  if (dir) params.set("dir", dir)

  const ids = listIds.map((id) => encodeURIComponent(id)).join(",")
  const items = (await getJson(
    `${SPECIES_LIST_ITEMS_URL}/${ids}?${params}`,
    signal,
  )) as AlaSpeciesListItem[]
  return filterByKingdom(items, kingdom)
}

export interface SpeciesListEntriesOptions extends RequestOptions {
  /** Filters the results; the endpoint has no kingdom parameter. */
  kingdom?: AlaKingdom | undefined
}

/**
 * Which of these taxa are on these lists, with each list's entry for them,
 * such as their status on a state conservation list or the EPBC list. A
 * taxon on two of the lists has two entries; one on none has none. GUIDs
 * are sent 20 a request, so pass at most 50 lists to get every entry.
 */
export const fetchAlaSpeciesListEntries = async (
  listIds: readonly string[],
  guids: readonly string[],
  { kingdom, signal }: SpeciesListEntriesOptions = {},
): Promise<AlaSpeciesListItem[]> => {
  if (listIds.length === 0 || guids.length === 0) return []

  const entries: AlaSpeciesListItem[] = []
  for (const part of chunk(guids, ALA_SPECIES_LIST_GUID_CHUNK_SIZE)) {
    const params = new URLSearchParams({
      speciesListIDs: listIds.join(","),
      guids: part.join(","),
      page: "1",
      // Each taxon can have one entry on every list.
      pageSize: String(
        Math.min(part.length * listIds.length, ALA_SPECIES_LIST_MAX_PAGE_SIZE),
      ),
    })
    const found = (await getJson(
      `${SPECIES_LIST_ENTRIES_URL}?${params}`,
      signal,
    )) as AlaSpeciesListItem[]
    entries.push(...found)
  }
  return filterByKingdom(entries, kingdom)
}

/** The value of one of an item's list columns, such as its status. */
export const getAlaSpeciesListItemProperty = (
  item: AlaSpeciesListItem,
  key: string,
): string | null | undefined =>
  item.properties?.find((property) => property.key === key)?.value

const filterByKingdom = (
  items: AlaSpeciesListItem[],
  kingdom: AlaKingdom | undefined,
) =>
  kingdom
    ? items.filter((item) =>
        matchesAlaKingdom(item.kingdom ?? item.classification?.kingdom, kingdom),
      )
    : items
