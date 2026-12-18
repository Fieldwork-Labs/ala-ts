---
name: ala-ts
description: Use the @fieldworklabs/ala-ts package to get Atlas of Living Australia (ALA) data in TypeScript or React, from Node or the browser. Covers species search, name and common-name matching, species pages, occurrence (sighting and specimen) records, the species recorded in an area, record counts by field, state conservation listings and species images. Use when writing or changing code that needs Australian species, flora or fauna, occurrence records, biodiversity data or the ALA web services (api.ala.org.au, biocache), such as a biodiversity dashboard, a species picker, a field survey app or a map of records.
license: MIT
---

# ala-ts: Atlas of Living Australia in TypeScript

`@fieldworklabs/ala-ts` is a typed client for ALA's public web services. The core is plain `fetch` functions with no dependencies. `@fieldworklabs/ala-ts/react` wraps them in TanStack Query hooks.

Reach for it instead of writing raw `fetch` calls to `api.ala.org.au` or `biocache-ws.ala.org.au`. It already handles ALA's quirks: kingdom casing, the 5,000-record cap, batching long ID lists, records that lack coordinates, and fields ALA sometimes leaves out. Its types are checked against live ALA responses every week.

## Install

```sh
npm install @fieldworklabs/ala-ts
# React hooks only: also the optional peers
npm install react @tanstack/react-query
```

- ESM only, Node 20 or later, ships its own types. There is no CommonJS build.
- No API key, sign-in or setup call. Every function works as soon as it's imported.
- The package is at 0.x. Before relying on a detail here, check the installed version's TSDoc or `node_modules/@fieldworklabs/ala-ts/dist/*.d.ts`.

## Pick the right function

| The user wants | Core function | React hook |
| --- | --- | --- |
| A species picker or search box (name prefix) | `fetchSpecies` | `useALASpeciesSearch` |
| Autocomplete that also matches synonyms, best match first | `fetchNameMatches` | `useALANameMatching` |
| A common name ("koala", "fox") resolved to one taxon | `fetchCommonNameMatch` | `useALACommonNameMatch` |
| A species page: classification, synonyms, common names, conservation statuses | `fetchSpeciesDetail` | `useALASpeciesDetail` |
| Names and ranks for a list of GUIDs (up to 5,000 in one request) | `getSpeciesLookup` | `useALABulkSpeciesLookup` |
| Full search results for a list of GUIDs or scientific names | `fetchSpeciesChunk`, `fetchSpeciesChunkByName` (20 at a time) | `useALABulkSpeciesSearch`, `useALABulkSpeciesSearchByName` (chunk for you) |
| Which species were recorded in an area, with record counts | `getALASpeciesByLocation` | `useALASpeciesByLocation` |
| Individual records in an area (for a map or table) | `getAlaOccurrencesByLocation` | none; see the paging recipe below |
| Records of one taxon, paged | `fetchSpeciesOccurrencesPage` | `useALASpeciesOccurrences` |
| Counts per family, year, decade, state, IBRA region and so on (charts) | `getAlaOccurrenceFacets` | `useALAOccurrenceFacets` |
| WA conservation listings for a list of GUIDs | `fetchALAStateConservationSpecies` | `useALAStateConservationSpecies` |
| Image URLs | `getSpeciesImageUrl`, `getSpeciesImages` | `useALAImage`, `useALAImages`, `useALASpeciesImage` |

Every signature, option and default is in [reference.md](reference.md). Read it before you use an option this page doesn't show.

## Core recipes

```ts
import {
  fetchSpecies,
  fetchSpeciesDetail,
  getALASpeciesByLocation,
  getSpeciesLookup,
} from "@fieldworklabs/ala-ts"

// Search. kingdom defaults to "Plantae", so pass "Animalia" for fauna.
const matches = await fetchSpecies("Dasyurus", { kingdom: "Animalia", limit: 10 })

// The species page. It can be null: ALA sometimes answers 200 with a body that isn't JSON.
const detail = matches[0] ? await fetchSpeciesDetail(matches[0].guid) : null
const waStatus = detail?.conservationStatuses["WA"]?.status

// Species recorded within 5 km of a point. Returns GUIDs and counts only, or
// null when no area is given.
const counts =
  (await getALASpeciesByLocation({
    lat: -31.95,
    lng: 115.86,
    radius: 5, // kilometres
    kingdom: "Plantae", // required here
  })) ?? []

// Names for those GUIDs in one request. Entries are positional, null when unresolved.
const { searchDTOList } = await getSpeciesLookup(counts.map((c) => c.guid))
const rows = counts.map((c, i) => ({ ...c, name: searchDTOList[i]?.scientificName }))
```

### Areas, filters and counts

`getAlaOccurrencesByLocation`, `fetchSpeciesOccurrencesPage`, `getALASpeciesByLocation` and `getAlaOccurrenceFacets` share these options:

- **Area:** `wkt`, or `lat`, `lng` and `radius` (km, default 50). `wkt` wins when both are set. WKT puts longitude first: `POLYGON((115.7 -32.0, ...))`.
- **Typed filters:** `filters: { stateProvince, basisOfRecord, year: { from, to }, month, speciesGroup, dataResourceUid, institutionUid, collectionUid, hasImages, maxCoordinateUncertainty }`. An array means "any of".
- **Raw filters:** `fq: string[]` in ALA's Solr syntax, for anything else. Each must match.
- **Query:** `q` (not on `fetchSpeciesOccurrencesPage`, which already queries its taxon).
- **Profile:** `qualityProfile: "ALA" | "CSDM"`.
- On the two record functions only: `sort`, `dir`, and `facets` with `facetLimit`, `facetSort`, `facetOffset`, `facetPrefix`.

These options add to the standard filters and never remove them (see Gotchas).

```ts
import {
  getAlaOccurrenceFacets,
  getFacetResults,
  isMissingFacetValue,
} from "@fieldworklabs/ala-ts"

const facets = await getAlaOccurrenceFacets({
  facets: ["family", "decade"],
  wkt: "POLYGON((115.7 -32.0,115.9 -32.0,115.9 -31.8,115.7 -31.8,115.7 -32.0))",
  kingdom: "Plantae",
  filters: { basisOfRecord: "HUMAN_OBSERVATION", year: { from: 1950 } },
  facetLimit: 10,
  facetSort: "count",
})
const families = getFacetResults(facets, "family")
  .filter((f) => !isMissingFacetValue(f)) // drop ALA's "Not supplied" entry
  .map((f) => ({ family: f.label, records: f.count }))
```

Useful facet fields: `family`, `genus`, `species`, `year`, `decade`, `month`, `stateProvince`, `basisOfRecord`, `speciesGroup`, `dataResourceUid`, `cl1048` (IBRA 7 regions), `cl1049` (IBRA 7 subregions), `cl959` (local government areas). `OccurrenceFacetField` lists the rest; any indexed field also works.

## React recipes

Hooks need a `QueryClientProvider` above them, React 18 or 19, and TanStack Query 5. They pass TanStack's abort signal through, so a superseded request is cancelled.

```tsx
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  useALAOccurrenceFacets,
  useALASpeciesByLocation,
  useALASpeciesSearch,
} from "@fieldworklabs/ala-ts/react"

const queryClient = new QueryClient()

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Dashboard lat={-31.95} lng={115.86} />
    </QueryClientProvider>
  )
}

function Dashboard({ lat, lng }: { lat: number; lng: number }) {
  const species = useALASpeciesByLocation({ lat, lng, radius: 10, kingdom: "Animalia" })
  const byYear = useALAOccurrenceFacets({
    facets: ["year"],
    lat,
    lng,
    radius: 10,
    kingdom: "Animalia",
    facetLimit: 100,
    facetSort: "index",
  })
  const search = useALASpeciesSearch("Dasyurus", { kingdom: "Animalia" })

  if (species.isLoading || byYear.isLoading) return <p>Loading…</p>
  return (
    <p>
      {species.data?.length ?? 0} species, {search.data?.length ?? 0} quoll matches
    </p>
  )
}
```

- The single-query hooks return TanStack's query result (`data`, `isLoading`, `error` and the rest). The search hooks also return `invalidate`.
- The chunked hooks (`useALABulkSpeciesSearch`, `useALABulkSpeciesSearchByName`, `useALAStateConservationSpecies`) return `{ data, isLoading, isFetching, isError, isSuccess, errors, queries, invalidate }`. `data` stays undefined until every chunk has loaded. Keep the array you pass stable (state or `useMemo`), because the hook re-chunks when its identity changes.
- `useALAImage` runs no query and returns `{ data: url | null }`. `useALASpeciesImage` returns the URL string, or null, directly.
- `useALASpeciesOccurrences(guid, maxResults?, options?)` returns the infinite query plus `occurrences` (every page loaded so far) and `fetchAll()`, which loads the next page.
- `alaQueryKeys` holds every hook's query key, for `invalidateQueries` or prefetching.

### Occurrence records in an area, in React

There is no hook for `getAlaOccurrencesByLocation`. Use `useInfiniteQuery` with the paging helpers:

```tsx
import { useInfiniteQuery } from "@tanstack/react-query"
import { getAlaOccurrencesByLocation, getNextOccurrencesStart } from "@fieldworklabs/ala-ts"

const MAX = 1000 // at most 5000

function useRecordsNear(lat: number, lng: number) {
  return useInfiniteQuery({
    queryKey: ["alaOccurrences", "near", lat, lng, MAX],
    queryFn: ({ pageParam, signal }) =>
      getAlaOccurrencesByLocation({
        lat,
        lng,
        radius: 5,
        kingdom: "Animalia",
        maxResults: MAX,
        pageParam,
        extraFields: ["eventDate", "basisOfRecord"],
        signal,
      }),
    initialPageParam: 0,
    getNextPageParam: (page) => (page ? getNextOccurrencesStart(page, MAX) : undefined),
  })
}
```

Each record has `scientificName`, `taxonConceptID`, `kingdom`, `family`, `decimalLatitude` and `decimalLongitude`, and may have `raw_occurrenceRemarks`, `stateConservation`, `year` and whatever `extraFields` asks for.

## Gotchas

- **Kingdom defaults to plants.** `fetchSpecies`, `useALASpeciesSearch` and `getAlaOccurrencesByLocation` default to `"Plantae"`. Pass `kingdom: "Animalia"` for animals. `getALASpeciesByLocation` and its hook require `kingdom`. Only `"Plantae"` and `"Animalia"` are accepted; where `kingdom` is optional, leave it out to get every kingdom (fungi included).
- **`lng`, not `lon`,** and `radius` is in kilometres.
- **Standard filters always apply.** Occurrence searches, facets and species-by-area always leave out absence, fossil, cultivated, captive and managed records (`ALA_OCCURRENCE_FILTERS`). There is no option to include them.
- **Two data profiles.** Species-by-area defaults to `"CSDM"`, which drops records from before 1970. Occurrence searches and facets default to `"ALA"`, which keeps them. Set the same `qualityProfile` on both when their numbers must agree.
- **5,000-record cap.** `getAlaOccurrencesByLocation` throws when `maxResults` is over 5000, and throws a `RangeError` when `pageParam` is at or past `maxResults`. For totals, ask for `pageSize: 0` and read `totalRecords`, or use facets, rather than downloading records.
- **Null means "no area" or "no match".** The area functions return null without `wkt` or both `lat` and `lng`. `fetchSpeciesDetail` and `fetchCommonNameMatch` can return null too. Handle it.
- **Facet paging.** Stop when a page has fewer than `facetLimit` values that pass `!isMissingFacetValue(v)`. Don't use the raw page length or `FacetField.count`; both mislead.
- **Batch sizes.** `fetchSpeciesChunk` and `fetchSpeciesChunkByName` take at most 20 items (`BULK_SEARCH_CHUNK_SIZE`); split longer lists yourself or use the hooks. `getSpeciesLookup` takes up to 5,000 GUIDs in one POST and is the cheapest way to name many taxa.
- **Odd signatures.** `fetchSpeciesChunkByName(names, kingdom?, conservationSpeciesOnly?, signal?)` takes its signal as a fourth positional argument, unlike the rest, which take `{ signal }`.
- **Conservation lists.** `fetchALAStateConservationSpecies` covers WA only (`"dr2201"`). For other states, read `fetchSpeciesDetail(guid).conservationStatuses`, keyed by state code or `"AUS"`, or pass `conservationListed: true` to the area functions to keep only taxa with a state listing.
- **Errors.** A non-2xx response throws `Error("API Error: <status> <statusText>")`. The core functions don't retry; the hooks retry through TanStack Query.
- **Images.** URLs point at `images.ala.org.au`. Pass `imageProxyUrl` to route them through a proxy you host; there's no global setting.
- **Be kind to a shared public service.** There's no built-in throttling. Cache results (most hooks treat data as fresh for an hour), use bulk functions instead of loops of single requests, and use facets instead of paging through records just to count them.
- **Attribution.** Records carry their own licences, mostly Creative Commons with attribution. When the app shows ALA data, cite ALA and each record's data provider.

## When not to use it

- Data outside Australia, or global occurrence data: use GBIF's API.
- Writing to ALA (uploading records, annotations or lists), or ALA endpoints that need a sign-in: ala-ts covers public read-only services only.
- ALA services it doesn't wrap yet, such as spatial layer intersection, general species lists other than the WA conservation list, or the collections registry. Call those endpoints directly, or open an issue on the repo.
- A CommonJS-only project that can't load ESM.
