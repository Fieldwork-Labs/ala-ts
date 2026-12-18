import { describe, expect, it } from "vitest"
import type {
  OccurrenceFacetsOptions,
  SpeciesByLocationOptions,
  SpeciesOccurrencesPageOptions,
} from "../index.js"
import { alaQueryKeys } from "../queryKeys.js"

describe("alaQueryKeys occurrence keys", () => {
  it("leaves the species occurrences key as it was when no options are set", () => {
    expect(alaQueryKeys.speciesOccurrences("g1", 500)).toEqual([
      "alaOccurrences",
      "bySpecies",
      "g1",
      500,
    ])
    expect(
      alaQueryKeys.speciesOccurrences("g1", 500, { sort: undefined }),
    ).toEqual(["alaOccurrences", "bySpecies", "g1", 500])
  })

  it("tells species occurrences apart by their options", () => {
    const a = alaQueryKeys.speciesOccurrences("g1", 500, { sort: "year" })
    const b = alaQueryKeys.speciesOccurrences("g1", 500, { sort: "eventDate" })
    expect(a).not.toEqual(b)
    expect(a.at(-1)).toEqual({ sort: "year" })
  })

  it("leaves the species by location key as it was when no new options are set", () => {
    const base = {
      wkt: "POINT(1 2)",
      radius: 50,
      kingdom: "Plantae" as const,
      conservationListed: false,
      maxResults: 5000,
    }
    expect(alaQueryKeys.speciesByLocation(base)).toHaveLength(9)
    expect(
      alaQueryKeys.speciesByLocation(base, { filters: undefined, q: undefined }),
    ).toHaveLength(9)
  })

  it("tells species by location apart by filters and profile", () => {
    const base = {
      wkt: "POINT(1 2)",
      radius: 50,
      kingdom: "Plantae" as const,
      conservationListed: false,
      maxResults: 5000,
    }
    const plain = alaQueryKeys.speciesByLocation(base)
    const filtered = alaQueryKeys.speciesByLocation(base, {
      filters: { year: { from: 2000 } },
    })
    const profiled = alaQueryKeys.speciesByLocation(base, { qualityProfile: "ALA" })
    expect(new Set([plain, filtered, profiled].map((k) => JSON.stringify(k))).size).toBe(3)
  })

  it("keeps the original key types for calls that use none of the options", () => {
    // These are compile-time checks: `pnpm typecheck` fails if the key types
    // widen to a union of tuple lengths.
    const occurrences: readonly [
      "alaOccurrences",
      "bySpecies",
      string | null | undefined,
      number | undefined,
    ] = alaQueryKeys.speciesOccurrences("guid", 100)
    const byLocation: readonly [
      "alaSpecies",
      "byLocation",
      string | undefined,
      number | undefined,
      number | undefined,
      number,
      "Plantae" | "Animalia",
      boolean,
      number,
    ] = alaQueryKeys.speciesByLocation({
      wkt: "POINT(1 2)",
      radius: 50,
      kingdom: "Plantae",
      conservationListed: false,
      maxResults: 5000,
    })
    expect(occurrences).toHaveLength(4)
    expect(byLocation).toHaveLength(9)
  })

  it("takes the core option types, and leaves the signal and paging out of the key", () => {
    const facetOptions: OccurrenceFacetsOptions = {
      facets: ["family"],
      signal: new AbortController().signal,
    }
    expect(alaQueryKeys.occurrenceFacets(facetOptions)).toEqual([
      "alaOccurrenceFacets",
      { facets: ["family"] },
    ])

    const pageOptions: SpeciesOccurrencesPageOptions = {
      sort: "year",
      start: 100,
      pageSize: 50,
      signal: new AbortController().signal,
    }
    expect(alaQueryKeys.speciesOccurrences("g1", 500, pageOptions)).toEqual([
      "alaOccurrences",
      "bySpecies",
      "g1",
      500,
      { sort: "year" },
    ])
    // A key with only paging left over is the plain key.
    expect(
      alaQueryKeys.speciesOccurrences("g1", 500, { start: 100 } as SpeciesOccurrencesPageOptions),
    ).toHaveLength(4)

    const byLocationOptions = {
      wkt: "POINT(1 2)",
      radius: 50,
      kingdom: "Plantae",
      conservationListed: false,
      maxResults: 5000,
    } satisfies SpeciesByLocationOptions
    expect(
      alaQueryKeys.speciesByLocation(byLocationOptions, { qualityProfile: "ALA" }).at(-1),
    ).toEqual({ qualityProfile: "ALA" })
  })

  it("keeps the signatures that code derives its types from", () => {
    // Compile-time checks. `Parameters` and `ReturnType` read the last
    // overload, which has to be the signature from before the options.
    const occurrencesArgs: Parameters<typeof alaQueryKeys.speciesOccurrences> = [
      "guid",
      100,
    ]
    const occurrencesKey: ReturnType<typeof alaQueryKeys.speciesOccurrences> =
      alaQueryKeys.speciesOccurrences(...occurrencesArgs)

    const byLocationArgs: Parameters<typeof alaQueryKeys.speciesByLocation> = [
      {
        wkt: "POINT(1 2)",
        radius: 50,
        kingdom: "Plantae",
        conservationListed: false,
        maxResults: 5000,
      },
    ]
    const byLocationKey: ReturnType<typeof alaQueryKeys.speciesByLocation> =
      alaQueryKeys.speciesByLocation(...byLocationArgs)

    // The key types are tuples of fixed length, not a union of lengths.
    const occurrencesLength: 4 = occurrencesKey.length
    const byLocationLength: 9 = byLocationKey.length
    expect([occurrencesLength, byLocationLength]).toEqual([4, 9])
  })
})

describe("alaQueryKeys for spatial, name match and species list keys", () => {
  it("keeps a signal out of the species list keys", () => {
    const signal = new AbortController().signal
    const options = { region: "WA", signal } as { region: string }
    expect(alaQueryKeys.speciesLists(options)).toEqual([
      "alaSpeciesLists",
      { region: "WA" },
    ])
    expect(alaQueryKeys.speciesListItems(["dr1"], { page: 2, signal } as { page: number })).toEqual([
      "alaSpeciesListItems",
      ["dr1"],
      { page: 2 },
    ])
  })

  it("tells name matches apart by kingdom and looseness", () => {
    const plain = alaQueryKeys.scientificNameMatch("Acacia", "Plantae")
    expect(plain).toEqual(["alaScientificNameMatch", "Acacia", "Plantae", false])
    expect(alaQueryKeys.scientificNameMatch("Acacia", "Plantae", true)).not.toEqual(plain)
    expect(alaQueryKeys.scientificNameMatches(["Acacia"], undefined)).toEqual([
      "alaScientificNameMatches",
      ["Acacia"],
      undefined,
      false,
    ])
  })

  it("keys a point intersect by its fields and point", () => {
    expect(alaQueryKeys.pointIntersect(["cl22"], -31.9, 115.8)).toEqual([
      "alaPointIntersect",
      ["cl22"],
      -31.9,
      115.8,
    ])
  })
})
