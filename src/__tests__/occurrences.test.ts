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
})
