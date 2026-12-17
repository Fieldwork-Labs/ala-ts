import { afterEach, describe, expect, it, vi } from "vitest"
import { getSpeciesLookup } from "../bulkSpeciesLookup.js"

const ok = (body: unknown) =>
  new Response(JSON.stringify(body), { status: 200 })

const lookupResponse = {
  searchDTOList: [
    { guid: "plant-guid", kingdom: "Plantae" },
    null,
    { guid: "animal-guid", kingdom: "ANIMALIA" },
  ],
}

describe("getSpeciesLookup (bulk GUID lookup)", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("returns every entry when no kingdom is supplied", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(ok(lookupResponse))

    const result = await getSpeciesLookup(["a", "b", "c"])

    expect(result.searchDTOList.map((entry) => entry?.guid ?? null)).toEqual([
      "plant-guid",
      null,
      "animal-guid",
    ])
  })

  it("nulls entries from another kingdom and keeps positions", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      ok(lookupResponse),
    )

    const plants = await getSpeciesLookup(["a", "b", "c"], "Plantae")
    const animals = await getSpeciesLookup(["a", "b", "c"], "Animalia")

    expect(plants.searchDTOList.map((entry) => entry?.guid ?? null)).toEqual([
      "plant-guid",
      null,
      null,
    ])
    expect(animals.searchDTOList.map((entry) => entry?.guid ?? null)).toEqual([
      null,
      null,
      "animal-guid",
    ])
  })
})
