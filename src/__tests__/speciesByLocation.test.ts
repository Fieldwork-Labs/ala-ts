import { afterEach, describe, expect, it, vi } from "vitest"
import {
  getALASpeciesByLocation,
  MAX_ALA_RESULTS,
} from "../speciesByLocation.js"

const SPECIES_GUID = "https://biodiversity.org.au/afd/taxa/alpha"

const facetResponse = [
  {
    fieldName: "species_guid",
    fieldResult: [
      {
        label: SPECIES_GUID,
        i18nCode: `species_guid.${SPECIES_GUID}`,
        count: 12,
        fq: `species_guid:"${SPECIES_GUID}"`,
      },
      {
        label: "https://biodiversity.org.au/afd/taxa/beta",
        i18nCode: "species_guid.beta",
        count: 4,
        fq: 'species_guid:"https://biodiversity.org.au/afd/taxa/beta"',
      },
    ],
    count: 2,
  },
]

const ok = (body: unknown) =>
  new Response(JSON.stringify(body), { status: 200 })

const wkt = "POLYGON((115 -32,116 -32,116 -31,115 -31,115 -32))"

describe("getALASpeciesByLocation", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("returns the species GUID list with occurrence counts", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(ok(facetResponse))

    const result = await getALASpeciesByLocation({
      wkt,
      kingdom: "Plantae",
    })

    expect(result).toEqual([
      { guid: SPECIES_GUID, count: 12 },
      { guid: "https://biodiversity.org.au/afd/taxa/beta", count: 4 },
    ])
  })

  it("prioritises wkt and drops lat/lon/radius when wkt is supplied", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(ok(facetResponse))

    await getALASpeciesByLocation({
      wkt,
      lat: -31.5,
      lng: 115.5,
      radius: 50,
      kingdom: "Plantae",
    })

    const facetUrl = new URL(String(fetchMock.mock.calls[0]![0]))
    expect(facetUrl.searchParams.get("wkt")).toBe(wkt)
    expect(facetUrl.searchParams.get("lat")).toBeNull()
    expect(facetUrl.searchParams.get("lon")).toBeNull()
    expect(facetUrl.searchParams.get("radius")).toBeNull()
    expect(facetUrl.searchParams.get("facets")).toBe("species_guid")
    expect(facetUrl.searchParams.get("pageSize")).toBe("0")
    expect(facetUrl.searchParams.get("fsort")).toBe("count")
  })

  it("uses the point/radius spatial query when no wkt is supplied", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(ok(facetResponse))

    await getALASpeciesByLocation({
      lat: -31.5,
      lng: 115.5,
      kingdom: "Animalia",
    })

    const facetUrl = new URL(String(fetchMock.mock.calls[0]![0]))
    expect(facetUrl.searchParams.get("wkt")).toBeNull()
    expect(facetUrl.searchParams.get("lat")).toBe("-31.5")
    expect(facetUrl.searchParams.get("lon")).toBe("115.5")
    expect(facetUrl.searchParams.get("radius")).toBe("50")
  })

  it("applies fq=stateConservation:* when conservationListed is set", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(ok(facetResponse))

    await getALASpeciesByLocation({
      wkt,
      kingdom: "Plantae",
      conservationListed: true,
    })

    const facetUrl = new URL(String(fetchMock.mock.calls[0]![0]))
    expect(facetUrl.searchParams.getAll("fq")).toContain("stateConservation:*")
  })

  it("clamps maxResults over the ALA limit instead of throwing", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(ok(facetResponse))
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})

    await getALASpeciesByLocation({
      wkt,
      kingdom: "Plantae",
      maxResults: MAX_ALA_RESULTS + 1,
    })

    const facetUrl = new URL(String(fetchMock.mock.calls[0]![0]))
    expect(facetUrl.searchParams.get("flimit")).toBe(MAX_ALA_RESULTS.toString())
    expect(consoleError).toHaveBeenCalled()
  })

  it("supports a WKT-only spatial query", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(ok([]))

    await expect(
      getALASpeciesByLocation({ wkt: "POINT(115 -32)", kingdom: "Animalia" }),
    ).resolves.toEqual([])
  })

  it("does not fetch when no spatial geometry is supplied", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")

    await expect(
      getALASpeciesByLocation({ kingdom: "Plantae" }),
    ).resolves.toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("counts under the CSDM profile unless another is chosen", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => ok(facetResponse))

    await getALASpeciesByLocation({ wkt, kingdom: "Plantae" })
    await getALASpeciesByLocation({ wkt, kingdom: "Plantae", qualityProfile: "ALA" })

    const profiles = fetchMock.mock.calls.map(([url]) =>
      new URL(String(url)).searchParams.get("qualityProfile"),
    )
    expect(profiles).toEqual(["CSDM", "ALA"])
  })

  it("narrows the records counted with q, filters and fq", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(ok(facetResponse))

    await getALASpeciesByLocation({
      wkt,
      kingdom: "Plantae",
      q: "Acacia",
      filters: { year: { from: 2000 }, dataResourceUid: "dr359" },
      fq: ['cl1048:"Jarrah Forest"'],
    })

    const url = new URL(String(fetchMock.mock.calls[0]![0]))
    expect(url.searchParams.get("q")).toBe("Acacia")
    expect(url.searchParams.getAll("fq")).toEqual(
      expect.arrayContaining([
        "kingdom:Plantae",
        "year:[2000 TO *]",
        'dataResourceUid:"dr359"',
        'cl1048:"Jarrah Forest"',
      ]),
    )
  })
})
