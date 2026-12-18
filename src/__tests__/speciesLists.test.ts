import { afterEach, describe, expect, it, vi } from "vitest"
import {
  ALA_SPECIES_LIST_GUID_CHUNK_SIZE,
  fetchAlaSpeciesListEntries,
  fetchAlaSpeciesListItems,
  fetchAlaSpeciesLists,
  fetchAlaSpeciesListsForTaxon,
  getAlaSpeciesListItemProperty,
} from "../speciesLists.js"

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 })
const urlOf = (call: unknown[]) => new URL(String(call[0]))

afterEach(() => {
  vi.restoreAllMocks()
})

describe("fetchAlaSpeciesLists", () => {
  it("sends the filters and paging that are set, and nothing else", async () => {
    const page = { lists: [{ id: "1", dataResourceUid: "dr1", title: "NSW" }], listCount: 1 }
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(ok(page))

    await expect(
      fetchAlaSpeciesLists({
        listType: "CONSERVATION_LIST",
        isAuthoritative: true,
        region: "New South Wales",
        q: undefined,
        page: 2,
        pageSize: 5000,
      }),
    ).resolves.toEqual(page)

    const url = urlOf(fetchMock.mock.calls[0]!)
    expect(`${url.origin}${url.pathname}`).toBe(
      "https://api.ala.org.au/specieslist/v2/speciesList",
    )
    expect(Object.fromEntries(url.searchParams)).toEqual({
      listType: "CONSERVATION_LIST",
      isAuthoritative: "true",
      region: "New South Wales",
      page: "2",
      pageSize: "1000",
    })
  })

  it("throws an API error when the request fails", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(null, { status: 400, statusText: "Bad Request" }),
    )
    await expect(fetchAlaSpeciesLists()).rejects.toThrow("API Error: 400 Bad Request")
  })
})

describe("fetchAlaSpeciesListsForTaxon", () => {
  it("looks the taxon up by GUID", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(ok({ lists: [], listCount: 0 }))

    await fetchAlaSpeciesListsForTaxon("urn:lsid:x", { pageSize: 50 })

    const url = urlOf(fetchMock.mock.calls[0]!)
    expect(`${url.origin}${url.pathname}`).toBe(
      "https://api.ala.org.au/specieslist/v2/speciesList/byGuid",
    )
    expect(url.searchParams.get("guid")).toBe("urn:lsid:x")
    expect(url.searchParams.get("pageSize")).toBe("50")
  })

  it("turns ALA's bare array past the last page into an empty page", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(ok([]))
    await expect(fetchAlaSpeciesListsForTaxon("g", { page: 99 })).resolves.toEqual({
      lists: [],
      listCount: 0,
    })
  })
})

describe("fetchAlaSpeciesListItems", () => {
  const items = [
    { id: "1", speciesListID: "dr1", suppliedName: "a", kingdom: "Plantae" },
    { id: "2", speciesListID: "dr1", suppliedName: "b", kingdom: null, classification: { kingdom: "ANIMALIA" } },
  ]

  it("reads the items of several lists in one request", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(ok(items))

    await expect(
      fetchAlaSpeciesListItems(["dr1", "dr2"], { q: "Acacia", page: 1, pageSize: 100 }),
    ).resolves.toEqual(items)

    const url = urlOf(fetchMock.mock.calls[0]!)
    expect(`${url.origin}${url.pathname}`).toBe(
      "https://api.ala.org.au/specieslist/v2/speciesListItems/dr1,dr2",
    )
    expect(url.searchParams.get("q")).toBe("Acacia")
    expect(url.searchParams.get("pageSize")).toBe("100")
  })

  it("keeps only the requested kingdom", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => ok(items))
    const animals = await fetchAlaSpeciesListItems(["dr1"], { kingdom: "Animalia" })
    expect(animals.map((item) => item.id)).toEqual(["2"])
  })

  it("does not fetch for no lists", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
    await expect(fetchAlaSpeciesListItems([])).resolves.toEqual([])
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe("fetchAlaSpeciesListEntries", () => {
  it("asks every list about the taxa, with room for an entry per list", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(ok([]))

    await fetchAlaSpeciesListEntries(["dr2201", "dr656"], ["g1", "g2", "g3"])

    const url = urlOf(fetchMock.mock.calls[0]!)
    expect(`${url.origin}${url.pathname}`).toBe(
      "https://api.ala.org.au/specieslist/v2/species",
    )
    expect(url.searchParams.get("speciesListIDs")).toBe("dr2201,dr656")
    expect(url.searchParams.get("guids")).toBe("g1,g2,g3")
    expect(url.searchParams.get("pageSize")).toBe("6")
  })

  it("sends long GUID lists in chunks and joins the entries", async () => {
    const guids = Array.from(
      { length: ALA_SPECIES_LIST_GUID_CHUNK_SIZE + 1 },
      (_, i) => `g${i}`,
    )
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input) => {
        const sent = new URL(String(input)).searchParams.get("guids")!.split(",")
        return ok(sent.map((g) => ({ id: g, speciesListID: "dr1", suppliedName: g })))
      })

    const entries = await fetchAlaSpeciesListEntries(["dr1"], guids)

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(entries.map((e) => e.id)).toEqual(guids)
  })

  it("does not fetch with no lists or no taxa", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
    await expect(fetchAlaSpeciesListEntries([], ["g"])).resolves.toEqual([])
    await expect(fetchAlaSpeciesListEntries(["dr1"], [])).resolves.toEqual([])
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe("getAlaSpeciesListItemProperty", () => {
  it("reads one of the list's columns", () => {
    const item = {
      id: "1",
      speciesListID: "dr1",
      suppliedName: "a",
      properties: [{ key: "status", value: "Endangered" }],
    }
    expect(getAlaSpeciesListItemProperty(item, "status")).toBe("Endangered")
    expect(getAlaSpeciesListItemProperty(item, "other")).toBeUndefined()
  })
})
