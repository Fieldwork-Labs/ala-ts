import { describe, expect, it } from "vitest"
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
    const key = alaQueryKeys.speciesByLocation({
      wkt: "POINT(1 2)",
      radius: 50,
      kingdom: "Plantae",
      conservationListed: false,
      maxResults: 5000,
      filters: undefined,
    })
    expect(key).toHaveLength(9)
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
    const filtered = alaQueryKeys.speciesByLocation({
      ...base,
      filters: { year: { from: 2000 } },
    })
    const profiled = alaQueryKeys.speciesByLocation({
      ...base,
      qualityProfile: "ALA",
    })
    expect(new Set([plain, filtered, profiled].map((k) => JSON.stringify(k))).size).toBe(3)
  })
})
