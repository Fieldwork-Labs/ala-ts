# @fieldworklabs/ala-ts

A TypeScript client for the [Atlas of Living Australia](https://www.ala.org.au/) (ALA) APIs, with optional React hooks built on TanStack Query.

> **Status: not released yet.** The code has moved here from Fieldbook and is at 0.x, so the API can still change between minor versions. Nothing is on npm yet.

## What it covers

Plain fetch functions, response parsers, types and query keys for the ALA endpoints used in field survey work:

- species search, bulk search by GUID or name, and bulk lookup
- species detail
- name matching and common-name matching
- species lists for an area (occurrence facets)
- occurrences for an area, and paged occurrences for one taxon
- state conservation lists
- species images

It covers ALA only. It has no storage, no auth and no app-specific data.

## Layout

One package with two entry points:

| Import | What it holds | Needs |
| --- | --- | --- |
| `@fieldworklabs/ala-ts` | Framework-free fetch functions, parsers, types and query keys. Also batching of long GUID and name lists, paging maths for occurrence searches and ALA's 5,000-record cap. | Nothing beyond `fetch` |
| `@fieldworklabs/ala-ts/react` | Thin hooks over the core: query keys, infinite queries, merged batch queries and cache defaults. | `react` and `@tanstack/react-query`, both optional peer dependencies |

If you only use the core functions, you never install React or TanStack Query.

## Usage

The package is ESM only and needs `fetch` (Node 20 or later, or any browser).

```ts
import {
  fetchSpecies,
  fetchSpeciesDetail,
  getALASpeciesByLocation,
} from "@fieldworklabs/ala-ts"

const controller = new AbortController()
const results = await fetchSpecies("Eucalyptus marg", {
  kingdom: "Plantae",
  limit: 10,
  signal: controller.signal,
})
const first = results[0]
const detail = first ? await fetchSpeciesDetail(first.guid) : null

// Species recorded within 5 km of a point, with record counts.
const species = await getALASpeciesByLocation({
  lat: -31.95,
  lng: 115.86,
  radius: 5,
  kingdom: "Plantae",
})
```

With React and TanStack Query, render the hooks under your own `QueryClientProvider`:

```tsx
import { useALASpeciesSearch, useALASpeciesDetail } from "@fieldworklabs/ala-ts/react"

function SpeciesPicker({ term }: { term: string }) {
  const { data = [], isLoading } = useALASpeciesSearch(term, { kingdom: "Animalia" })
  // ...
}
```

Image URLs point at `images.ala.org.au` unless you pass an image proxy that you host. There is no setup call; the proxy is an optional argument where you build the URL:

```ts
import { getSpeciesImageUrl } from "@fieldworklabs/ala-ts"

getSpeciesImageUrl({ id: "abc123", format: "thumbnail" })
// https://images.ala.org.au/image/abc123/thumbnail

getSpeciesImageUrl({ id: "abc123", imageProxyUrl: "https://example.com/ala-image" })
// https://example.com/ala-image?url=https%3A%2F%2Fimages.ala.org.au%2Fimage%2Fabc123
```

The image hooks take the same optional `imageProxyUrl`.

Every fetch function takes an `AbortSignal`, and the hooks pass TanStack Query's own. Every query that can return more than one taxon takes a `kingdom` ("Plantae" or "Animalia"). `alaQueryKeys` holds the query key for each function, if you cache results yourself.

### Occurrence filters and data profiles

Occurrence searches and species-by-area facets always leave out absence, fossil, cultivated, captive and managed records (`ALA_OCCURRENCE_FILTERS`), and always name the ALA data quality profile they use:

- occurrence searches use `ALA`, ALA's general profile and its default
- species by area uses `CSDM`, which also drops records from before 1970

`withAlaOccurrenceDefaults` applies the same filters and a profile to your own queries.

## Types and the live type check

The types are only useful if they match what ALA really returns. As well as unit tests against recorded responses, the "ALA live types" workflow checks them against the live API every Monday (UTC) and can be run by hand. It makes a few small read-only requests to each endpoint and compares each response with the type its function declares. A required field that ALA leaves out, a null the type doesn't allow or a value of the wrong kind fails the run and opens an issue, or comments on the open one. The workflow never runs on pull requests, so an ALA outage can't block a merge.

Run it locally with `pnpm test:contract`; it writes a report and the raw samples to `contract/out/`.

## Using ALA data

This package calls ALA's public web services and ships no data. The records you fetch carry their own licences, mostly Creative Commons with attribution. Cite ALA and each record's data provider as their terms ask. See the terms of use on the ALA website.

## Roadmap

Done in the move from Fieldbook:

- core client: species search, bulk search by GUID and by name, bulk lookup, species detail, name and common-name matching, occurrence search, occurrences by area, species by area, state conservation lists, images
- shared occurrence filters and named data profiles
- types corrected against live ALA responses
- React hooks under `/react`, with React and TanStack Query as optional peers
- package setup: exports map, types, ESM only, dist-only files list, 0.x version
- unit tests and the weekly live type check

Still to build, in order:

1. Release tooling: publint and are-the-types-wrong in CI, Changesets, and a release workflow with npm trusted publishing and provenance.
2. First release, once the repo is public and trusted publishing is linked on npm (see Releasing).
3. Cleanups that change the API, while it's still 0.x:
   - escape user input in Solr queries
   - a typed `AlaApiError` in place of plain errors and silent nulls
   - one bulk species search in place of the GUID and name versions
   - tidier names, a required `kingdom` where it now defaults to "Plantae", and options objects in place of positional arguments
4. Switch Fieldbook and Nasti over to the package.

## Development

Needs Node 20 or later (22 in CI) and pnpm.

```sh
pnpm install
pnpm typecheck
pnpm test             # unit tests, no network
pnpm build
pnpm test:contract    # live ALA requests
```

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

[MIT](./LICENSE), © Fieldwork Labs Pty Ltd.
