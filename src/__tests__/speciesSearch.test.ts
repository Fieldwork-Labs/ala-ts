import { afterEach, describe, expect, it, vi } from "vitest"
import { fetchSpecies } from "../speciesSearch.js"

const ok = (body: unknown) =>
  new Response(JSON.stringify(body), { status: 200 })

const searchResponse = {
  searchResults: {
    totalRecords: 1,
    facetResults: [],
    results: [
      {
        guid: "urn:lsid:biodiversity.org.au:afd.taxon:abc",
        name: "Macropus fuliginosus",
        kingdom: "Animalia",
      },
    ],
  },
}

describe("fetchSpecies (ALA species search)", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("defaults to kingdom_s:Plantae for back-compatibility", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(ok(searchResponse))

    await fetchSpecies("eucalyptus")

    const searchUrl = new URL(String(fetchMock.mock.calls[0]![0]))
    expect(searchUrl.searchParams.get("fq")).toContain("kingdom_s:Plantae")
  })

  it("filters to kingdom_s:Animalia when requested", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(ok(searchResponse))

    await fetchSpecies("kangaroo", { kingdom: "Animalia" })

    const searchUrl = new URL(String(fetchMock.mock.calls[0]![0]))
    expect(searchUrl.searchParams.get("fq")).toContain("kingdom_s:Animalia")
    expect(searchUrl.searchParams.get("fq")).not.toContain("Plantae")
  })

  it("also matches the uppercase ANIMALIA casing used by AFD taxa", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(ok(searchResponse))

    await fetchSpecies("isoodon", { kingdom: "Animalia" })

    const searchUrl = new URL(String(fetchMock.mock.calls[0]![0]))
    expect(searchUrl.searchParams.get("fq")).toContain(
      "(kingdom_s:Animalia OR kingdom_s:ANIMALIA)",
    )
  })

  it("brackets the conservation status clause so the OR binds to it alone", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => ok(searchResponse))

    await fetchSpecies("eucalyptus")
    await fetchSpecies("eucalyptus", { conservationSpeciesOnly: true })

    const fqOf = (call: number) =>
      new URL(String(fetchMock.mock.calls[call]![0])).searchParams.get("fq")
    expect(fqOf(0)).not.toContain("conservationStatus")
    expect(fqOf(1)).toMatch(
      / AND \(conservationStatusWA_s:\* OR conservationStatusAUS_s:\*\)$/,
    )
  })

  it("returns the ALA search results", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(ok(searchResponse))

    const results = await fetchSpecies("macropus", { kingdom: "Animalia" })

    expect(results).toHaveLength(1)
    expect(results[0]?.kingdom).toBe("Animalia")
  })
})
