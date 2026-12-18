# ala-ts API reference

Signatures, options and defaults for `@fieldworklabs/ala-ts` 0.x. The installed package's TSDoc and `.d.ts` files are the final word; check them when a detail matters.

Every core function takes an optional `signal: AbortSignal` (in its options object, or as the last argument), and throws `Error("API Error: <status> <statusText>")` on a non-2xx response.

Shared types: `AlaKingdom = "Plantae" | "Animalia"`, `AlaQualityProfile = "ALA" | "CSDM"`, `AlaState = "WA" | "NT" | "SA" | "ACT" | "QLD" | "NSW" | "VIC" | "TAS"`.

## Species and names

### `fetchSpecies(searchTerm, options?) => Promise<AlaSpeciesSearchResult[]>`

Accepted species and subspecies whose scientific or common name starts with `searchTerm`.

| Option | Default | Notes |
| --- | --- | --- |
| `limit` | `10` | |
| `kingdom` | `"Plantae"` | |
| `conservationSpeciesOnly` | `false` | Only taxa with a status in `state` or nationally |
| `state` | `"WA"` | Which state's status counts |

`AlaSpeciesSearchResult` includes `guid`, `scientificName`, `scientificNameAuthorship`, `commonName`, `commonNameSingle`, `rank`, `kingdom`, `family?`, `genus?`, `occurrenceCount`, `conservationStatus`, `thumbnailUrl?`, `imageUrl?`, and the full classification as optional fields.

### `fetchNameMatches(searchTerm, options?) => Promise<NameMatchResult[]>`

ALA's autocomplete, synonyms included, sorted by score and then species before subspecies before variety. Options: `limit` (10), `scoreThreshold` (1), `kingdom` (none; filtered after the response). Each result has `lsid`, `name`, `rank`, `score`, `commonname`, `commonnames`, `acceptedLsid` (set when the match is a synonym), `match?` and `cl` (classification).

### `fetchCommonNameMatch(commonName, { kingdom?, signal? }?) => Promise<AlaCommonNameMatch | null>`

ALA's single best taxon for a whole common name, such as "fox" to *Vulpes vulpes*. Null unless the match is a species or subspecies in `kingdom`. Has `taxonConceptID`, `scientificName`, `vernacularName`, `rank`, `kingdom`, `family`, `speciesGroup` and more.

### `fetchSpeciesDetail(guid, { signal }?) => Promise<SpeciesDetail | null>`

The species page. `SpeciesDetail` has `taxonConcept` (name, author, rank, status), `classification`, `synonyms`, `commonNames`, `commonNameSingle?`, `conservationStatuses` (a record keyed by state code or `"AUS"`, each `{ status, dr? }`), `imageIdentifier`, `wikiUrl`, `identifiers` and `variants`. Null when ALA answers 200 with a body that isn't JSON.

### `getSpeciesLookup(guids, kingdom?, { signal }?) => Promise<{ searchDTOList: (SpeciesLookupResult | null)[] }>`

One POST for up to 5,000 GUIDs. Entries are positional, null for GUIDs ALA can't resolve or that are outside `kingdom`. Each has `guid`, `scientificName`, `name`, `author`, `rank`, `kingdom`, `phylum`, `classs`, `order`, `family`, `genus`, `commonNameSingle?` and image URLs.

### `fetchSpeciesChunk(guids, kingdom?, { signal }?) => Promise<AlaSpeciesSearchResult[]>`

Accepted taxa for at most 20 GUIDs (`BULK_SEARCH_CHUNK_SIZE`). No kingdom filter when `kingdom` is left out.

### `fetchSpeciesChunkByName(names, kingdom?, conservationSpeciesOnly = false, signal?) => Promise<AlaSpeciesSearchResult[]>`

Taxa for at most 20 scientific names, illegitimate names left out. `conservationSpeciesOnly` keeps taxa with a WA or national status. Note the positional `signal`.

### `fetchALAStateConservationSpecies(guids, state = "WA", kingdom?, { signal }?) => Promise<ALAStateConservationSpecies[]>`

Entries on a state's authoritative conservation list for the GUIDs given. Only `"WA"` is supported (`ALA_STATE_CONSERVATION_SPECIES_LIST_IDS`). Pass at most 20 GUIDs per call; `chunkALAStateConservationSpeciesGuids` splits a longer list. Each entry has `scientificName`, `vernacularName`, `classification.taxonConceptID` and `properties` (key and value pairs holding the listing details).

## Occurrences

### Shared options

| Option | Notes |
| --- | --- |
| `wkt` | WKT geometry, longitude first. Wins over `lat`, `lng` and `radius` |
| `lat`, `lng`, `radius` | Point and radius in km. `radius` defaults to 50 |
| `filters` | `OccurrenceFilters`: `stateProvince` (e.g. `"Western Australia"`), `basisOfRecord` (`"HUMAN_OBSERVATION"`, `"PRESERVED_SPECIMEN"`, `"MACHINE_OBSERVATION"`, `"OBSERVATION"`, `"OCCURRENCE"`, `"MATERIAL_SAMPLE"`, `"LIVING_SPECIMEN"`, `"MATERIAL_CITATION"`), `year: { from?, to? }`, `month` (1 to 12), `speciesGroup` (e.g. `"Birds"`), `dataResourceUid`, `institutionUid`, `collectionUid`, `hasImages`, `maxCoordinateUncertainty` (metres). Arrays mean any of |
| `fq` | `string[]` of raw Solr filters, e.g. `'cl1048:"Jarrah Forest"'` |
| `qualityProfile` | `"ALA"` or `"CSDM"`; defaults differ per function |
| `sort`, `dir` | Record functions only. `dir` is `"asc"` or `"desc"` |
| `facets`, `facetLimit`, `facetSort`, `facetOffset`, `facetPrefix` | `facetLimit` defaults to ALA's 30, at most 5000. `facetSort` is `"count"` or `"index"` |

`occurrenceFiltersToFq(filters)` shows the `fq` strings that `filters` becomes. `withAlaOccurrenceDefaults(params, profile)` applies the standard filters and a profile to your own `URLSearchParams`.

### `getAlaOccurrencesByLocation(options) => Promise<OccurrencesQueryResponse<OccurrenceByLocation<Extra>> | null>`

One page of records of species and subspecies in an area. Null without an area.

| Option | Default | Notes |
| --- | --- | --- |
| `kingdom` | `"Plantae"` | |
| `pageParam` | `0` | Index of the first record |
| `pageSize` | `100` | `0` returns only `totalRecords` and facets |
| `maxResults` | `5000` | Throws above 5000; the last page is shortened to stay under it |
| `extraFields` | none | More `Occurrence` fields per record, typed into the result |
| `conservationListed` | `false` | Only taxa with a state listing |
| `q` | none | |
| `qualityProfile` | `"ALA"` | |

Throws a `RangeError` when `pageParam >= maxResults`. The response has `occurrences`, `totalRecords`, `startIndex`, `pageSize` and `facetResults`.

### `fetchSpeciesOccurrencesPage(guid, options?) => Promise<OccurrencesQueryResponse>`

One page of Australian records for a taxon, with full `Occurrence` records. Options: `start` (0), `pageSize` (100), the shared options except `q`, and `qualityProfile` (`"ALA"`). Records without coordinates are dropped from the page, but `totalRecords` and `facetResults` still count them.

### Paging helpers

- `getNextOccurrencesStart(page, maxResults = 5000) => number | undefined`: the next `pageParam` or `start`, for `getNextPageParam`.
- `getOccurrencePageSize(start, maxResults = 5000, pageSize = 100) => number`: a page size that doesn't run past `maxResults`.
- Constants: `OCCURRENCE_PAGE_SIZE` (100), `MAX_OCCURRENCE_RESULTS` (5000), `MAX_ALA_RESULTS` (5000).

### `getALASpeciesByLocation(options) => Promise<{ guid: string; count: number }[] | null>`

Species recorded in an area, most records first, from a `species_guid` facet. Subspecies count toward their species. Null without an area.

| Option | Default | Notes |
| --- | --- | --- |
| `kingdom` | required | Throws on anything but `"Plantae"` or `"Animalia"` |
| `maxResults` | `5000` | Species to return; clamped to 5000 |
| `conservationListed` | `false` | |
| `q` | `"*:*"` | |
| `qualityProfile` | `"CSDM"` | Drops records before 1970. Pass `"ALA"` to keep them |

### `getAlaOccurrenceFacets(options) => Promise<FacetField[]>`

Record counts per value of each field in `facets` (required), over Australian records in an area, or the whole country without one. `kingdom` is optional (all kingdoms when left out), `q` defaults to `"*:*"`, `qualityProfile` to `"ALA"`. Returns `[]` without a request when `facets` is empty.

- `getFacetResults(facets, fieldName) => FacetResult[]`: one facet's values (`label`, `count`, `fq`, `i18nCode`), or `[]`.
- `isMissingFacetValue(result) => boolean`: true for ALA's "Not supplied" entry.

### Record fields

`Occurrence` has `uuid`, `taxonConceptID`, `scientificName`, `vernacularName`, `taxonRank`, `kingdom`, `phylum`, `classs` (spelled with two s), `order`, `family`, `genus`, `species`, `stateProvince`, `decimalLatitude`, `decimalLongitude`, `basisOfRecord`, `dataResourceUid`, `dataResourceName`, `license`, `recordedBy`, `speciesGroups`, `assertions`, and optional `eventDate` (milliseconds since 1970), `year`, `month`, `coordinateUncertaintyInMeters`, `stateConservation`, `countryConservation`, `images`, `thumbnailUrl`, `occurrenceID` and more. ALA leaves out fields a record has no value for.

## Images

- `getSpeciesImageUrl({ id, format?, imageProxyUrl? }) => string`: `format` is `"original"`, `"thumbnail"` or left out for ALA's default size. With `imageProxyUrl` the URL is `${imageProxyUrl}?url=<encoded ALA URL>`.
- `getSpeciesImages(guid, { signal }?) => Promise<string[]>`: IDs of the occurrence images ALA holds for a taxon.
- A species page's main image is `fetchSpeciesDetail(guid)` then `imageIdentifier`.

## React hooks (`@fieldworklabs/ala-ts/react`)

Most hooks take these TanStack settings in their options: `enabled` (default true), `staleTime` (one hour), `retry` (2) and `retryDelay`. `useALASpeciesByLocation`, `useALABulkSpeciesLookup` and `useALASpeciesOccurrences` take none of them; they turn themselves on once their input is set and use TanStack's defaults for the rest.

| Hook | Arguments | Returns |
| --- | --- | --- |
| `useALASpeciesSearch` | `(searchTerm, { limit, kingdom = "Plantae", conservationSpeciesOnly, state, ...query })` | Query result plus `invalidate`. Keeps previous results while a new term loads, never across a kingdom, filter or state change. Empty term gives `[]` |
| `useALANameMatching` | `(searchTerm, { limit, scoreThreshold, kingdom, ...query })` | Query result plus `invalidate` |
| `useALACommonNameMatch` | `(commonName, { kingdom, ...query })` | Query result; the name is trimmed and lower-cased |
| `useALASpeciesDetail` | `(guid?, query?)` | Query result; disabled without a `guid` |
| `useALABulkSpeciesLookup` | `(guids, kingdom?)` | Query result whose `data` is the positional `searchDTOList` |
| `useALABulkSpeciesSearch` | `(guids, kingdom?, query?)` | Chunked result (below) |
| `useALABulkSpeciesSearchByName` | `(names, kingdom?, { conservationSpeciesOnly, ...query })` | Chunked result; marked `meta.persisted: false` |
| `useALAStateConservationSpecies` | `(guids, state = "WA", { kingdom, ...query })` | Chunked result |
| `useALASpeciesByLocation` | Same options as `getALASpeciesByLocation`, without `signal` | Query result; disabled without an area |
| `useALAOccurrenceFacets` | Same options as `getAlaOccurrenceFacets`, plus query settings | Query result; disabled while `facets` is empty |
| `useALASpeciesOccurrences` | `(guid?, maxResults?, options?)`; options as `fetchSpeciesOccurrencesPage` without `start`, `pageSize` or `signal` | Infinite query plus `occurrences` (every page loaded so far) and `fetchAll()`, which loads the next page |
| `useALAImages` | `(guid?, format?, { imageProxyUrl, ...query })` | `{ data: urls, imageIds, isLoading, isError, error }` |
| `useALAImage` | `(id?, format?, { imageProxyUrl })` | `{ data: url \| null }`; no request |
| `useALASpeciesImage` | `({ guid, format = "thumbnail", imageProxyUrl })` | The main image URL or null, from the species page |
| `getALAImageQuery` | `(id, format, { imageProxyUrl, ...query })` | Query options for `useQuery` or `useQueries` |

Chunked result: `{ data, isLoading, isFetching, isError, isSuccess, errors, queries, invalidate }`. `data` is undefined until every 20-item chunk has loaded.

`alaQueryKeys` builds each hook's query key, for `queryClient.invalidateQueries` or `prefetchQuery`. `DEFAULT_STALE_TIME` is one hour.
