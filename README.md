<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/banner-dark.svg">
    <img alt="ala-ts: a TypeScript client for the Atlas of Living Australia, with React hooks" src=".github/assets/banner-light.svg" width="800">
  </picture>
</p>

<p align="center">
  <a href="https://github.com/Fieldwork-Labs/ala-ts/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/Fieldwork-Labs/ala-ts/actions/workflows/ci.yml/badge.svg?branch=main"></a>
  <a href="https://github.com/Fieldwork-Labs/ala-ts/actions/workflows/ala-live-types.yml"><img alt="ALA live types" src="https://github.com/Fieldwork-Labs/ala-ts/actions/workflows/ala-live-types.yml/badge.svg?branch=main"></a>
  <a href="https://www.npmjs.com/package/@fieldworklabs/ala-ts"><img alt="npm version" src="https://img.shields.io/npm/v/@fieldworklabs/ala-ts?color=3e7b4f"></a>
  <img alt="Types included" src="https://img.shields.io/badge/types-included-3178c6?logo=typescript&logoColor=white">
  <img alt="ESM only" src="https://img.shields.io/badge/module-ESM%20only-informational">
  <img alt="Node 20 or later" src="https://img.shields.io/badge/node-%3E%3D20-339933?logo=node.js&logoColor=white">
  <a href="./LICENSE"><img alt="MIT licence" src="https://img.shields.io/badge/licence-MIT-blue"></a>
</p>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#api-at-a-glance">API</a> ·
  <a href="#the-live-type-check">Live type check</a> ·
  <a href="#use-it-with-claude-code">Claude Code</a> ·
  <a href="#contributing">Contributing</a>
</p>

---

**ala-ts** is a typed client for the [Atlas of Living Australia](https://www.ala.org.au/) (ALA) web services: species search, name matching (including bulk checks of a species list), species pages, occurrence records, species lists for an area, ALA's species lists such as conservation and weed lists, spatial layer lookups for a point, and images. It's for anyone building on Australian biodiversity data in TypeScript, from a quick script in Node to a React app for field surveys.

It was built for [Fieldbook](https://fieldbook.xyz), a flora and vegetation survey app, and is kept by [Fieldwork Labs](https://fieldworklabs.xyz). This package is not an official ALA project and Fieldwork Labs is not affiliated with ALA.

> [!NOTE]
> **Early days.** The package is at 0.x, so the API can still change between minor versions.

## Why ala-ts

- **Typed responses you can trust.** The types are checked against live ALA responses every week, not just written from the docs.
- **Framework-free core.** Plain `fetch` functions that run in Node 20+ and any modern browser, with no dependencies.
- **Optional React hooks.** `@fieldworklabs/ala-ts/react` wraps the core in TanStack Query hooks with sensible cache defaults. If you don't use React, you never install it.
- **Handles ALA's limits.** Long GUID and name lists are batched, occurrence paging respects ALA's 5,000-record cap, and every request can be cancelled with an `AbortSignal`.
- **Sensible defaults for field work.** Occurrence searches leave out absence, fossil, cultivated, captive and managed records, and say which ALA data profile they use.
- **Flora or fauna.** Every query that can return more than one taxon takes a `kingdom`.

## Install

```sh
npm install @fieldworklabs/ala-ts
# or
pnpm add @fieldworklabs/ala-ts
```

For the React hooks, also install the optional peers:

```sh
npm install react @tanstack/react-query
```

The package is ESM only and ships its own types.

## Quick start

### Core client

```ts
import {
  fetchSpecies,
  fetchSpeciesDetail,
  getALASpeciesByLocation,
} from "@fieldworklabs/ala-ts"

// Plant species whose names start with "Eucalyptus marg".
const results = await fetchSpecies("Eucalyptus marg", {
  kingdom: "Plantae",
  limit: 10,
})

// The full species page for the first match.
const first = results[0]
const detail = first ? await fetchSpeciesDetail(first.guid) : null

// Plant species recorded within 5 km of a point in Perth, with record counts.
const species = await getALASpeciesByLocation({
  lat: -31.95,
  lng: 115.86,
  radius: 5,
  kingdom: "Plantae",
})
```

Every fetch function takes an optional `signal`, so you can cancel a request or give it a time limit:

```ts
const quolls = await fetchSpecies("Dasyurus", {
  kingdom: "Animalia",
  signal: AbortSignal.timeout(5_000),
})
```

### React hooks

Render the hooks under your own `QueryClientProvider`. They pass TanStack Query's abort signal through, so a superseded search is cancelled for you.

```tsx
import { useALASpeciesSearch } from "@fieldworklabs/ala-ts/react"

function SpeciesPicker({ term }: { term: string }) {
  const { data = [], isLoading } = useALASpeciesSearch(term, { kingdom: "Animalia" })
  if (isLoading) return <p>Searching…</p>
  return (
    <ul>
      {data.map((taxon) => (
        <li key={taxon.guid}>{taxon.scientificName}</li>
      ))}
    </ul>
  )
}
```

### Images

Image URLs point at `images.ala.org.au`. If you host an image proxy, pass it as `imageProxyUrl` where you build the URL. There is no setup call.

```ts
import { getSpeciesImageUrl } from "@fieldworklabs/ala-ts"

getSpeciesImageUrl({ id: "abc123", format: "thumbnail" })
// https://images.ala.org.au/image/abc123/thumbnail

getSpeciesImageUrl({ id: "abc123", imageProxyUrl: "https://example.com/ala-image" })
// https://example.com/ala-image?url=https%3A%2F%2Fimages.ala.org.au%2Fimage%2Fabc123
```

The image hooks (`useALAImage`, `useALAImages`, `useALASpeciesImage` and `getALAImageQuery`) take the same optional `imageProxyUrl`.

## API at a glance

| What | Core function | React hook |
| --- | --- | --- |
| Species search by name prefix | `fetchSpecies` | `useALASpeciesSearch` |
| Species by GUID, in batches | `fetchSpeciesChunk` | `useALABulkSpeciesSearch` |
| Species by scientific name, in batches | `fetchSpeciesChunkByName` | `useALABulkSpeciesSearchByName` |
| Bulk lookup by GUID | `getSpeciesLookup` | `useALABulkSpeciesLookup` |
| Species page | `fetchSpeciesDetail` | `useALASpeciesDetail` |
| Name matching (autocomplete) | `fetchNameMatches` | `useALANameMatching` |
| Common name to taxon | `fetchCommonNameMatch` | `useALACommonNameMatch` |
| Exact name match against the national taxonomy | `fetchScientificNameMatch` | `useALAScientificNameMatch` |
| Bulk name matching, for checking a species list | `fetchScientificNameMatches` | `useALAScientificNameMatches` |
| Species recorded in an area | `getALASpeciesByLocation` | `useALASpeciesByLocation` |
| Occurrence records in an area | `getAlaOccurrencesByLocation` | |
| Occurrence records for one taxon, paged | `fetchSpeciesOccurrencesPage` | `useALASpeciesOccurrences` |
| Record counts by field (facets) | `getAlaOccurrenceFacets` | `useALAOccurrenceFacets` |
| State conservation listings | `fetchALAStateConservationSpecies` | `useALAStateConservationSpecies` |
| Find species lists (conservation, invasive, by region) | `fetchAlaSpeciesLists` | `useALASpeciesLists` |
| Lists a taxon is on | `fetchAlaSpeciesListsForTaxon` | `useALASpeciesListsForTaxon` |
| A list's items, paged | `fetchAlaSpeciesListItems` | `useALASpeciesListItems` |
| Which of some taxa are on given lists | `fetchAlaSpeciesListEntries` | `useALASpeciesListEntries` |
| Spatial layer values at a point (state, LGA, IBRA) | `fetchAlaPointIntersect` | `useALAPointIntersect` |
| Find spatial layer IDs | `searchAlaSpatialFields` | `useALASpatialFieldSearch` |
| Image URLs and a taxon's images | `getSpeciesImageUrl`, `getSpeciesImages` | `useALAImage`, `useALAImages`, `useALASpeciesImage` |

`alaQueryKeys` holds the query key for each function, if you cache results yourself. `withAlaOccurrenceDefaults` applies the standard occurrence filters to your own Biocache queries. The exports carry TSDoc comments, so your editor shows the options as you type.

### Site context, name checks and species lists

```ts
import {
  ALA_SPATIAL_FIELDS,
  fetchAlaPointIntersect,
  fetchAlaSpeciesListEntries,
  fetchAlaSpeciesLists,
  fetchScientificNameMatches,
  isAlaIntersectHit,
  isAlaNameMatchFound,
} from "@fieldworklabs/ala-ts"

// Which state, LGA and IBRA subregion is this site in?
const layers = await fetchAlaPointIntersect(
  [ALA_SPATIAL_FIELDS.STATE, ALA_SPATIAL_FIELDS.LGA, ALA_SPATIAL_FIELDS.IBRA_SUBREGION],
  { lat: -31.95, lng: 115.86 },
)
for (const layer of layers.filter(isAlaIntersectHit)) console.log(layer.layername, layer.value)

// Check a field list against the national taxonomy, in order. Requests are
// sent 100 names at a time.
const matches = await fetchScientificNameMatches(
  [{ scientificName: "Eucalyptus marginata" }, { scientificName: "Dryandra sessilis" }],
  { kingdom: "Plantae" },
)
const guids = matches.flatMap((m) => (m && isAlaNameMatchFound(m) ? [m.taxonConceptID] : []))

// Authoritative conservation lists, then which of these taxa are on the first one.
const { lists } = await fetchAlaSpeciesLists({ listType: "CONSERVATION_LIST", isAuthoritative: true })
const first = lists[0]
const listed = first ? await fetchAlaSpeciesListEntries([first.dataResourceUid], guids) : []
```

Name matching uses ALA's exact matching by default; pass `loose: true` to also try common names and loose matches, as ALA's GET endpoints do. A name ALA can't match comes back as `{ success: false, issues: ["noMatch"] }`, not as an error. The point intersect returns an entry for every layer you ask for, with `value: ""` where the point falls outside the layer, which `isAlaIntersectHit` filters out.

[docs/endpoint-coverage.md](./docs/endpoint-coverage.md) lists the ALA endpoints this package wraps and the ones that may come next.

### Occurrence filters and data profiles

Occurrence searches and species-by-area facets always leave out absence, fossil, cultivated, captive and managed records (`ALA_OCCURRENCE_FILTERS`), and always name the ALA data quality profile they use:

- occurrence searches and facet counts use `ALA`, ALA's general profile and its default
- species by area uses `CSDM`, which also drops records from before 1970

Each takes a `qualityProfile` option to pick the other profile. It is typed to the two profiles because ALA ignores a profile name it doesn't know and falls back to its default without an error. `withAlaOccurrenceDefaults` applies the same filters and a profile to your own queries.

### Narrowing, sorting and counting occurrences

`getAlaOccurrencesByLocation`, `fetchSpeciesOccurrencesPage`, `getALASpeciesByLocation` and `getAlaOccurrenceFacets` share options for ALA's search parameters. They add to the standard filters above and never replace them. Every option is optional, and one you leave out sends nothing.

| Option | Sent to ALA as | Where it works |
| --- | --- | --- |
| `wkt`, or `lat`, `lng` and `radius` | `wkt`, or `lat`, `lon` and `radius` | all four; `wkt` wins when both are given |
| `q` | `q` | all but `fetchSpeciesOccurrencesPage`, which searches for its taxon |
| `filters` | `fq`, one per filter | all four |
| `fq` | `fq`, as you write it | all four |
| `sort`, `dir` | `sort`, `dir` | the two occurrence record functions |
| `facets`, `facetLimit`, `facetSort`, `facetOffset`, `facetPrefix` | `facets`, `flimit`, `fsort`, `foffset`, `fprefix` | the two occurrence record functions, with counts in `facetResults`; and `getAlaOccurrenceFacets` |
| `qualityProfile` | `qualityProfile` | all four |

`filters` covers the fields people narrow by most: `stateProvince`, `basisOfRecord`, a `year` range, `month`, `speciesGroup`, `dataResourceUid`, `institutionUid`, `collectionUid`, `hasImages` and `maxCoordinateUncertainty`. A list matches records with any of its values, and values are quoted for you. For anything else, `fq` takes ALA's own filter syntax, and `occurrenceFiltersToFq` shows what `filters` turns into.

```ts
import {
  getAlaOccurrenceFacets,
  getFacetResults,
  isMissingFacetValue,
} from "@fieldworklabs/ala-ts"

// Records per family, and per decade, of plants in a polygon: human
// observations since 1950 that have an image.
const facets = await getAlaOccurrenceFacets({
  facets: ["family", "decade"],
  wkt: "POLYGON((115.7 -32.0,115.9 -32.0,115.9 -31.8,115.7 -31.8,115.7 -32.0))",
  kingdom: "Plantae",
  filters: {
    basisOfRecord: "HUMAN_OBSERVATION",
    year: { from: 1950 },
    hasImages: true,
  },
  facetLimit: 10,
  facetSort: "count",
})

for (const family of getFacetResults(facets, "family")) {
  // ALA may add a "Not supplied" entry for records with no family. This
  // service may leave it out, so don't rely on it being there.
  if (!isMissingFacetValue(family)) console.log(family.label, family.count)
}
```

Facet fields are ALA's names, such as `family`, `stateProvince`, `year`, `basisOfRecord` and `cl1048` (IBRA regions); `OccurrenceFacetField` lists the ones ALA documents, and any other indexed field works too. ALA returns 30 values per facet unless you set `facetLimit`, to at most 5,000. Page further with `facetOffset`. To tell when a facet has run out, count the values on a page that are not `isMissingFacetValue`, and stop when that is fewer than `facetLimit`. The raw page length is no guide on an occurrence search, which sends "Not supplied" on every page, even one past the last value, so a page can look full when it holds no more values, and with a limit of 1 it never looks short. Don't use `FacetField.count` either: it is unreliable when a request names several facets, and the occurrence search leaves it out. `facetPrefix` keeps only values that start with some text, which suits an autocomplete over `species` or `scientificName`.

## The live type check

The types are only useful if they match what ALA really returns. As well as unit tests against recorded responses, the "ALA live types" workflow checks them against the live API every Monday (UTC) and can be run by hand. It makes a few small read-only requests to each endpoint and compares each response with the type its function declares. A required field that ALA leaves out, a null the type doesn't allow or a value of the wrong kind fails the run and opens an issue, or comments on the open one. The workflow never runs on pull requests, so an ALA outage can't block a merge.

Run it locally with `pnpm test:contract`; it writes a report and the raw samples to `contract/out/`.

## Use it with Claude Code

This repo is also a [Claude Code plugin marketplace](https://code.claude.com/docs/en/plugins/create-marketplace). Its `ala-ts` plugin adds a skill that teaches Claude Code to reach for this package, and use it correctly, when you ask for Australian species, occurrence or conservation data in TypeScript or React. The skill covers which function or hook fits which job, working examples, and the defaults that catch people out, such as the kingdom defaulting to plants and the 5,000-record cap.

Install it from inside Claude Code:

```text
/plugin marketplace add Fieldwork-Labs/ala-ts
/plugin install ala-ts@fieldworklabs
```

On Claude Code 2.1.275 or later, `/plugin install ala-ts --marketplace Fieldwork-Labs/ala-ts` does both in one step. From a shell, use `claude plugin marketplace add` and `claude plugin install` with the same arguments. If cloning fails because you have no GitHub SSH key, set `CLAUDE_CODE_PLUGIN_PREFER_HTTPS=1` and try again.

The plugin has no version number, so `/plugin marketplace update fieldworklabs` picks up the skill as it stands on `main`.

To use the skill without the plugin, copy its folder into a project's `.claude/skills/` (or `~/.claude/skills/` for every project):

```sh
git clone --depth 1 https://github.com/Fieldwork-Labs/ala-ts.git /tmp/ala-ts
mkdir -p .claude/skills
cp -r /tmp/ala-ts/plugins/ala-ts/skills/ala-ts .claude/skills/
```

The skill lives in [`plugins/ala-ts/skills/ala-ts`](./plugins/ala-ts/skills/ala-ts) and isn't part of the npm package.

## ALA resources

- [ALA API documentation](https://docs.ala.org.au/): the endpoints this package wraps.
- [ALA terms of use](https://www.ala.org.au/terms-of-use/)
- [Citing the ALA](https://support.ala.org.au/support/solutions/articles/6000261662-citing-the-ala)

### Using ALA data

This package calls ALA's public web services and ships no data. The records you fetch carry their own licences, mostly Creative Commons with attribution. Cite ALA and each record's data provider as their terms ask.

## Status

Built so far:

- core client: species search, bulk search by GUID and by name, bulk lookup, species detail, name and common-name matching, exact and bulk name matching, occurrence search, occurrences by area, species by area, state conservation lists, any ALA species list, spatial layer values at a point, images
- shared occurrence filters and named data profiles
- types corrected against live ALA responses
- React hooks under `/react`, with React and TanStack Query as optional peers
- package setup: exports map, types, ESM only, dist-only files list, 0.x version
- unit tests and the weekly live type check
- a Claude Code plugin with a skill for using the package
- release tooling: publint and are-the-types-wrong in CI, Changesets, and a release workflow with npm trusted publishing and provenance

## Contributing

Bug reports, fixes and new endpoints are welcome. See [CONTRIBUTING.md](./CONTRIBUTING.md) for how to set up, test and add a changeset.

```sh
pnpm install
pnpm typecheck
pnpm test             # unit tests, no network
pnpm build
pnpm lint:package     # publint and are-the-types-wrong
pnpm test:contract    # live ALA requests
```

Found a security issue? Please report it privately, as [SECURITY.md](./SECURITY.md) describes.

## Releasing

Versions are managed with [Changesets](https://github.com/changesets/changesets). Add one to any PR that changes what users get:

```sh
pnpm changeset
```

On main, the Release workflow keeps a "Version packages" PR up to date with the pending changesets. Merging it bumps the version and changelog, and the next run publishes to npm with trusted publishing and provenance, and tags it. No npm token is stored in the repo. The workflow only releases from main, even when it's started by hand on another branch.

Two GitHub settings matter here:

- Changesets can only open the "Version packages" PR if Settings > Actions > General > Workflow permissions has **Allow GitHub Actions to create and approve pull requests** turned on.
- The workflow opens that PR with the built-in `GITHUB_TOKEN`, so its CI runs wait for a maintainer to approve them (**Approve workflows to run** on the PR) before the required checks can finish.

Nothing is published while `package.json` has `"private": true`. Before the first release:

1. Make the GitHub repo public, since npm can't attach provenance from a private repo.
2. On npmjs.com, add a trusted publisher for `@fieldworklabs/ala-ts`: GitHub Actions, repo `Fieldwork-Labs/ala-ts`, workflow `release.yml`, and tick **Allow npm publish**, because the workflow runs `npm publish` directly (new configurations only allow staged publishes by default). A new trusted publisher expires if it isn't used for a publish within 2 days, so do this just before step 3.
3. Bump the version to 0.1.0 and remove `"private": true`: merge the "Version packages" PR, then a PR that removes `"private": true` from `package.json`. The Release run on main after that publishes 0.1.0 and tags it `v0.1.0`.
4. Only if npm wouldn't add a trusted publisher in step 2 because the package doesn't exist yet: the Release run after step 3 fails at the publish step, which is expected. Then:
   1. Publish 0.1.0 once by hand from a clean checkout of main at that commit: `pnpm install --frozen-lockfile && pnpm build && npm publish --access public`.
   2. Wait until `npm view @fieldworklabs/ala-ts@0.1.0 version` prints `0.1.0`, then run the Release workflow on main from the Actions tab. It tags that commit `v0.1.0`.
   3. Leave the trusted publisher until the next version is ready. Add it as in step 2 shortly before you merge that version's "Version packages" PR, because it expires if no publish uses it within 2 days, and the tagging run above doesn't use it.

### Recovering a missing or wrong tag

Every Release run on main, whether changesets are pending or not, checks each version on npm and tags any version that has no tag yet, on the commit npm recorded for it (`npm view @fieldworklabs/ala-ts@<version> gitHead`). So a failed tag push is fixed by the next run on main, or by starting one by hand from the Actions tab once the version shows on npm.

Two cases need a person:

- **A tag points to the wrong commit.** The run fails and names both commits. Move the tag to the commit npm recorded.
- **npm has no `gitHead` for a version.** The run warns and skips it. Find the commit it was published from: for a version the workflow published, that's the commit of the Release run that published it, also shown as the source commit in the provenance on its npm page. For a version published by hand, it's the commit you published from.

```sh
sha=$(npm view @fieldworklabs/ala-ts@0.1.0 gitHead)   # or the commit you found
git tag v0.1.0 "$sha"         # add -f to move a wrong tag
git push origin v0.1.0        # add --force to move a wrong tag
```

## Licence

[MIT](./LICENSE) © Fieldwork Labs Pty Ltd. ALA data is subject to [ALA's terms of use](https://www.ala.org.au/terms-of-use/) and each record's own licence.
