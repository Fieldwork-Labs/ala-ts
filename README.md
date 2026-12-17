# ala-ts

A TypeScript client for the [Atlas of Living Australia](https://www.ala.org.au/) (ALA) APIs, with optional React hooks built on TanStack Query.

> **Status: not released yet.** This repo is being set up. The code comes from Fieldbook and is moving here in stages. Nothing is on npm yet, and the npm package name is not settled.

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
| `ala-ts` | Framework-free fetch functions, parsers, types and query keys. Also batching of long GUID and name lists, paging maths for occurrence searches and ALA's 5,000-record cap. | Nothing beyond `fetch` |
| `ala-ts/react` | Thin hooks over the core: query keys, infinite queries, merged batch queries and cache defaults. | `react` and `@tanstack/react-query`, both optional peer dependencies |

If you only use the core functions, you never install React or TanStack Query.

## Planned API

The shape below is the plan and will change before the first release.

```ts
import { configure, fetchSpeciesByArea, fetchSpeciesDetail } from "ala-ts"
import { useSpeciesSearch, useSpeciesDetail } from "ala-ts/react"

// Image requests go through a proxy that you host.
configure({ imageProxyUrl: "https://example.com/ala-image" })

const detail = await fetchSpeciesDetail(guid, { signal })
```

Every function takes an `AbortSignal`. Every query that can return more than one taxon takes a `kingdom`, so plants and animals can be filtered apart. Occurrence searches drop absence, fossil and cultivated or captive records by default and name the data quality profile they use.

## Types and the live contract test

The published types are only useful if they match what ALA really returns. As well as unit tests against recorded responses, a scheduled GitHub Actions job will check the types against the live API every week. It will make a few small read-only requests to each endpoint and compare every response with its type. A missing or changed field fails the job and opens or updates an issue. The job will be kept out of PR checks, so an ALA outage never blocks a merge.

## Using ALA data

This package calls ALA's public web services and ships no data. The records you fetch carry their own licences, mostly Creative Commons with attribution. Cite ALA and each record's data provider as their terms ask. See the terms of use on the ALA website.

## Development

Needs Node 20 or later (22 in CI) and pnpm.

```sh
pnpm install
pnpm typecheck
pnpm test
pnpm build
```

## Licence

[MIT](./LICENSE), © Fieldwork Labs Pty Ltd.
