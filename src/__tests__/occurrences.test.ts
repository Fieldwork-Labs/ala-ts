import { afterEach, describe, expect, it, vi } from "vitest"
import {
  fetchSpeciesOccurrencesPage,
  getNextOccurrencesStart,
} from "../occurrences.js"

afterEach(() => vi.restoreAllMocks())

describe("getNextOccurrencesStart", () => {
  const page = { startIndex: 0, pageSize: 100, totalRecords: 250 }

  it("moves to the next page until the records run out", () => {
    expect(getNextOccurrencesStart(page)).toBe(100)
    expect(getNextOccurrencesStart({ ...page, startIndex: 200 })).toBeUndefined()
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
