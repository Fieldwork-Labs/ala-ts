import { afterEach, describe, expect, it, vi } from "vitest"
import {
  ALA_OCCURRENCE_FILTERS,
  withAlaOccurrenceDefaults,
} from "../occurrenceDefaults.js"
import { getAlaOccurrencesByLocation } from "../occurrences.js"
import { getALASpeciesByLocation } from "../speciesByLocation.js"

const ok = (body: unknown) =>
  new Response(JSON.stringify(body), { status: 200 })

describe("withAlaOccurrenceDefaults", () => {
  it("pins the profile and keeps existing fq values", () => {
    const params = new URLSearchParams({ fq: "country:Australia" })
    const query = withAlaOccurrenceDefaults(params, "ALA")

    expect(query.get("qualityProfile")).toBe("ALA")
    expect(query.getAll("fq")).toEqual([
      "country:Australia",
      "-occurrenceStatus:ABSENT",
      '-basisOfRecord:"FOSSIL_SPECIMEN"',
      '-degreeOfEstablishment:"cultivated"',
      '-degreeOfEstablishment:"captive"',
      '-establishmentMeans:"MANAGED"',
    ])
  })

  it("leaves the params it is given unchanged", () => {
    const params = new URLSearchParams({ fq: "country:Australia" })
    withAlaOccurrenceDefaults(params, "CSDM")

    expect(params.toString()).toBe("fq=country%3AAustralia")
  })
})

describe("occurrence queries use the shared defaults", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("species by location keeps CSDM and adds the filters", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(ok([]))

    await getALASpeciesByLocation({
      wkt: "POLYGON((115 -32,116 -32,116 -31,115 -31,115 -32))",
      kingdom: "Plantae",
    })

    const url = new URL(String(fetchMock.mock.calls[0]![0]))
    expect(url.searchParams.getAll("qualityProfile")).toEqual(["CSDM"])
    const fq = url.searchParams.getAll("fq")
    expect(fq).toContain('-degreeOfEstablishment:"cultivated"')
    expect(fq).toContain('-degreeOfEstablishment:"captive"')
    for (const filter of ALA_OCCURRENCE_FILTERS) {
      expect(fq).toContain(filter)
    }
  })

  it("occurrences by location pins ALA, adds the filters and has a clean field list", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        ok({ occurrences: [], totalRecords: 0, pageSize: 0, startIndex: 0 }),
      )

    await getAlaOccurrencesByLocation({ lat: -31.9, lng: 115.8 })

    const url = new URL(String(fetchMock.mock.calls[0]![0]))
    expect(url.searchParams.get("qualityProfile")).toBe("ALA")
    for (const filter of ALA_OCCURRENCE_FILTERS) {
      expect(url.searchParams.getAll("fq")).toContain(filter)
    }
    const fl = url.searchParams.get("fl") ?? ""
    expect(fl.endsWith(",")).toBe(false)
    expect(fl.split(",")).toContain("taxonConceptID")
  })

  it("adds extra fields to the field list", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        ok({ occurrences: [], totalRecords: 0, pageSize: 0, startIndex: 0 }),
      )

    await getAlaOccurrencesByLocation({
      lat: -31.9,
      lng: 115.8,
      extraFields: ["recordedBy"],
    })

    const url = new URL(String(fetchMock.mock.calls[0]![0]))
    const fields = url.searchParams.get("fl")?.split(",") ?? []
    expect(fields[fields.length - 1]).toBe("recordedBy")
  })
})
