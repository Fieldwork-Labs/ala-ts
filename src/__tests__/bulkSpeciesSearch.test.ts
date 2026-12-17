import { afterEach, describe, expect, it, vi } from "vitest"
import { getBulkSpeciesSearchByNameQueryKey } from "../queryKeys.js"
import { fetchSpeciesChunk } from "../bulkSpeciesSearch.js"
import {
  fetchSpeciesChunkByName,
} from "../bulkSpeciesSearchByName.js"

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

describe("fetchSpeciesChunk (bulk GUID lookup)", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("does not fetch when the GUID list is empty", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
    await fetchSpeciesChunk([])
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("applies a kingdom_s filter when a kingdom is supplied", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(ok(searchResponse))

    await fetchSpeciesChunk(["urn:lsid:afd:abc"], "Animalia")

    const searchUrl = new URL(String(fetchMock.mock.calls[0]![0]))
    expect(searchUrl.searchParams.get("fq")).toContain("kingdom_s:Animalia")
  })

  it("omits the kingdom filter when no kingdom is supplied", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(ok(searchResponse))

    await fetchSpeciesChunk(["urn:lsid:afd:abc"])

    const searchUrl = new URL(String(fetchMock.mock.calls[0]![0]))
    const fq = searchUrl.searchParams.get("fq")
    expect(fq).not.toContain("kingdom_s:")
    expect(fq).toContain('guid:"urn:lsid:afd:abc"')
  })

  it("asks for a page big enough to hold every GUID's result", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(ok(searchResponse))

    const guids = Array.from({ length: 20 }, (_, i) => `urn:lsid:afd:${i}`)
    await fetchSpeciesChunk(guids, "Plantae")

    const searchUrl = new URL(String(fetchMock.mock.calls[0]![0]))
    // ALA defaults to 10 results per request, which would silently drop half
    // of a 20-GUID chunk.
    expect(
      Number(searchUrl.searchParams.get("pageSize")),
    ).toBeGreaterThanOrEqual(guids.length)
  })
})

describe("fetchSpeciesChunkByName (bulk name lookup)", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("applies a kingdom_s filter when a kingdom is supplied", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(ok(searchResponse))

    await fetchSpeciesChunkByName(["Macropus fuliginosus"], "Animalia")

    const searchUrl = new URL(String(fetchMock.mock.calls[0]![0]))
    expect(searchUrl.searchParams.get("fq")).toContain("kingdom_s:Animalia")
  })

  it("omits the kingdom filter when no kingdom is supplied", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(ok(searchResponse))

    await fetchSpeciesChunkByName(["Eucalyptus marginata"])

    const searchUrl = new URL(String(fetchMock.mock.calls[0]![0]))
    expect(searchUrl.searchParams.get("fq")).not.toContain("kingdom_s:")
  })

  it("restricts to conservation listed taxa only when asked", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => ok(searchResponse))

    await fetchSpeciesChunkByName(["Eucalyptus marginata"], "Plantae")
    await fetchSpeciesChunkByName(["Eucalyptus marginata"], "Plantae", true)

    const fqOf = (call: number) =>
      new URL(String(fetchMock.mock.calls[call]![0])).searchParams.get("fq")
    expect(fqOf(0)).not.toContain("conservationStatus")
    expect(fqOf(1)).toContain(
      "(conservationStatusWA_s:* OR conservationStatusAUS_s:*)",
    )
  })

  it("asks for a page big enough to hold every name's results", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(ok(searchResponse))

    const names = Array.from({ length: 20 }, (_, i) => `Species number${i}`)
    await fetchSpeciesChunkByName(names, "Plantae")

    const searchUrl = new URL(String(fetchMock.mock.calls[0]![0]))
    // ALA defaults to 10 results per request, which would silently drop half
    // of a 20-name chunk and report those names as unmatched.
    expect(
      Number(searchUrl.searchParams.get("pageSize")),
    ).toBeGreaterThanOrEqual(names.length)
  })

  it("isolates identical names by kingdom in query and invalidation keys", () => {
    const names = ["Shared species"]

    expect(getBulkSpeciesSearchByNameQueryKey("Plantae", names)).not.toEqual(
      getBulkSpeciesSearchByNameQueryKey("Animalia", names),
    )
    expect(
      getBulkSpeciesSearchByNameQueryKey("Plantae", names, true),
    ).not.toEqual(getBulkSpeciesSearchByNameQueryKey("Plantae", names))
    expect(getBulkSpeciesSearchByNameQueryKey("Plantae", names)).toEqual([
      "bulkSpeciesLookup",
      "byName",
      "Plantae",
      names,
    ])
  })
})
