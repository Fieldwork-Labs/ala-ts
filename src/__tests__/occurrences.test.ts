import { afterEach, describe, expect, it, vi } from "vitest"
import {
  fetchSpeciesOccurrencesPage,
  getAlaOccurrencesByLocation,
  getNextOccurrencesStart,
  getOccurrencePageSize,
} from "../occurrences.js"

afterEach(() => vi.restoreAllMocks())

describe("getNextOccurrencesStart", () => {
  const page = { startIndex: 0, pageSize: 100, totalRecords: 250 }

  it("moves to the next page until the records run out", () => {
    expect(getNextOccurrencesStart(page)).toBe(100)
    expect(getNextOccurrencesStart({ ...page, startIndex: 200 })).toBeUndefined()
  })

  it("stops at ALA's 5000-record cap when maxResults is left out", () => {
    const big = { startIndex: 4900, pageSize: 100, totalRecords: 6000 }
    expect(getNextOccurrencesStart(big)).toBeUndefined()
    expect(getNextOccurrencesStart({ ...big, startIndex: 4800 })).toBe(4900)
  })

  it("stops on a page with no page size", () => {
    expect(getNextOccurrencesStart({ ...page, pageSize: 0 })).toBeUndefined()
  })

  it("stops at maxResults", () => {
    expect(getNextOccurrencesStart(page, 100)).toBeUndefined()
    expect(getNextOccurrencesStart(page, 150)).toBe(100)
  })
})

describe("fetchSpeciesOccurrencesPage", () => {
  it("asks for one taxon's located Australian records with the ALA profile, and drops records without coordinates", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      Response.json({
        startIndex: 0,
        pageSize: 100,
        totalRecords: 2,
        occurrences: [
          { uuid: "a", decimalLatitude: -31.9, decimalLongitude: 115.8 },
          { uuid: "b" },
        ],
      }),
    )

    const page = await fetchSpeciesOccurrencesPage("urn:taxon:1", { start: 100 })

    const url = new URL(String(fetchMock.mock.calls[0]![0]))
    expect(url.searchParams.get("q")).toBe("taxonConceptID:urn:taxon:1")
    expect(url.searchParams.get("start")).toBe("100")
    expect(url.searchParams.get("qualityProfile")).toBe("ALA")
    expect(url.searchParams.getAll("fq")).toEqual(
      expect.arrayContaining([
        "decimalLatitude:[* TO *]",
        "country:Australia",
        "-occurrenceStatus:ABSENT",
      ]),
    )
    expect(page.occurrences.map((o) => o.uuid)).toEqual(["a"])
  })
})

describe("getOccurrencePageSize", () => {
  it("shortens the page that would run past maxResults", () => {
    expect(getOccurrencePageSize(0, 10)).toBe(10)
    expect(getOccurrencePageSize(100, 125)).toBe(25)
    expect(getOccurrencePageSize(0)).toBe(100)
    expect(getOccurrencePageSize(125, 125)).toBe(0)
  })
})

describe("getAlaOccurrencesByLocation", () => {
  const emptyPage = { startIndex: 0, pageSize: 10, totalRecords: 0, occurrences: [] }

  it("asks for no more records than maxResults allows", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => Response.json(emptyPage))
    await getAlaOccurrencesByLocation({ lat: -31.9, lng: 115.8, maxResults: 10 })
    const url = new URL(String(fetchMock.mock.calls[0]![0]))
    expect(url.searchParams.get("pageSize")).toBe("10")
  })

  it("still sends an explicit pageSize of 0, for a count without records", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => Response.json(emptyPage))
    await getAlaOccurrencesByLocation({ lat: -31.9, lng: 115.8, pageSize: 0 })
    const url = new URL(String(fetchMock.mock.calls[0]![0]))
    expect(url.searchParams.get("pageSize")).toBe("0")
  })

  it("refuses a page that starts at maxResults", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
    await expect(
      getAlaOccurrencesByLocation({ lat: -31.9, lng: 115.8, maxResults: 100, pageParam: 100 }),
    ).rejects.toBeInstanceOf(RangeError)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("still sends the point and the ALA profile when none of the new options are used", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => Response.json(emptyPage))
    await getAlaOccurrencesByLocation({ lat: -31.9, lng: 115.8, radius: 10 })
    const url = new URL(String(fetchMock.mock.calls[0]![0]))
    expect(url.searchParams.get("lat")).toBe("-31.9")
    expect(url.searchParams.get("lon")).toBe("115.8")
    expect(url.searchParams.get("radius")).toBe("10")
    expect(url.searchParams.get("qualityProfile")).toBe("ALA")
    for (const name of ["q", "sort", "dir", "facets", "flimit", "wkt"])
      expect(url.searchParams.has(name)).toBe(false)
  })

  it("searches a WKT polygon, dropping the point and radius", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => Response.json(emptyPage))
    const wkt = "POLYGON((115 -32,116 -32,116 -31,115 -31,115 -32))"
    await getAlaOccurrencesByLocation({ wkt, lat: -31.9, lng: 115.8, radius: 10 })
    const url = new URL(String(fetchMock.mock.calls[0]![0]))
    expect(url.searchParams.get("wkt")).toBe(wkt)
    for (const name of ["lat", "lon", "radius"])
      expect(url.searchParams.has(name)).toBe(false)
  })

  it("searches around a point with a latitude or longitude of 0", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => Response.json(emptyPage))
    await getAlaOccurrencesByLocation({ lat: 0, lng: 142, radius: 1500 })
    const url = new URL(String(fetchMock.mock.calls[0]![0]))
    expect(url.searchParams.get("lat")).toBe("0")
    expect(url.searchParams.get("lon")).toBe("142")
  })

  it("returns null, without a request, when there is neither a wkt nor a point", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
    await expect(getAlaOccurrencesByLocation({ lat: -31.9 })).resolves.toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("sends filters, sort, facets, q and a chosen profile", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => Response.json(emptyPage))
    await getAlaOccurrencesByLocation({
      lat: -31.9,
      lng: 115.8,
      q: "Acacia",
      qualityProfile: "CSDM",
      filters: { basisOfRecord: "HUMAN_OBSERVATION", hasImages: true },
      fq: ["cl1048:\"Jarrah Forest\""],
      sort: "year",
      dir: "desc",
      facets: ["family", "year"],
      facetLimit: 5,
      facetSort: "count",
      pageSize: 0,
    })
    const url = new URL(String(fetchMock.mock.calls[0]![0]))
    expect(url.searchParams.get("q")).toBe("Acacia")
    expect(url.searchParams.get("qualityProfile")).toBe("CSDM")
    expect(url.searchParams.getAll("fq")).toEqual(
      expect.arrayContaining([
        "kingdom:Plantae",
        'basisOfRecord:"HUMAN_OBSERVATION"',
        'multimedia:"Image"',
        'cl1048:"Jarrah Forest"',
        "country:Australia",
        "-occurrenceStatus:ABSENT",
      ]),
    )
    expect(url.searchParams.get("sort")).toBe("year")
    expect(url.searchParams.get("dir")).toBe("desc")
    expect(url.searchParams.getAll("facets")).toEqual(["family", "year"])
    expect(url.searchParams.get("flimit")).toBe("5")
    expect(url.searchParams.get("fsort")).toBe("count")
    expect(url.searchParams.get("pageSize")).toBe("0")
  })
})

describe("fetchSpeciesOccurrencesPage options", () => {
  const emptyPage = { startIndex: 0, pageSize: 100, totalRecords: 0, occurrences: [] }

  it("limits a taxon's records to an area, filters, sorts and counts facets", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => Response.json(emptyPage))
    const wkt = "POLYGON((115 -32,116 -32,116 -31,115 -31,115 -32))"
    await fetchSpeciesOccurrencesPage("urn:taxon:1", {
      wkt,
      filters: { year: { from: 2010 }, stateProvince: "Western Australia" },
      fq: ["multimedia:*"],
      sort: "eventDate",
      dir: "asc",
      facets: ["year"],
      facetLimit: 100,
      facetSort: "index",
      qualityProfile: "CSDM",
    })
    const url = new URL(String(fetchMock.mock.calls[0]![0]))
    expect(url.searchParams.get("q")).toBe("taxonConceptID:urn:taxon:1")
    expect(url.searchParams.get("wkt")).toBe(wkt)
    expect(url.searchParams.get("qualityProfile")).toBe("CSDM")
    expect(url.searchParams.getAll("fq")).toEqual(
      expect.arrayContaining([
        "decimalLatitude:[* TO *]",
        "country:Australia",
        "year:[2010 TO *]",
        'stateProvince:"Western Australia"',
        "multimedia:*",
      ]),
    )
    expect(url.searchParams.get("sort")).toBe("eventDate")
    expect(url.searchParams.get("dir")).toBe("asc")
    expect(url.searchParams.getAll("facets")).toEqual(["year"])
    expect(url.searchParams.get("flimit")).toBe("100")
  })

  it("sends no area or facet parameters by default", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => Response.json(emptyPage))
    await fetchSpeciesOccurrencesPage("urn:taxon:1")
    const url = new URL(String(fetchMock.mock.calls[0]![0]))
    for (const name of ["wkt", "lat", "lon", "radius", "facets", "sort", "dir"])
      expect(url.searchParams.has(name)).toBe(false)
  })
})
