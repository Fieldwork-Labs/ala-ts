import { afterEach, describe, expect, it, vi } from "vitest"
import {
  applyOccurrenceArea,
  applyOccurrenceQueryOptions,
  hasOccurrenceArea,
  MAX_ALA_RESULTS,
  occurrenceFiltersToFq,
  quoteFacetValue,
} from "../occurrenceQuery.js"

afterEach(() => vi.restoreAllMocks())

describe("quoteFacetValue", () => {
  it("wraps a value in quotes and escapes quotes and backslashes", () => {
    expect(quoteFacetValue("Western Australia")).toBe('"Western Australia"')
    expect(quoteFacetValue('a "b" c')).toBe('"a \\"b\\" c"')
    expect(quoteFacetValue("a\\b")).toBe('"a\\\\b"')
  })
})

describe("occurrenceFiltersToFq", () => {
  it("adds nothing for no filters, undefined filters or empty lists", () => {
    expect(occurrenceFiltersToFq()).toEqual([])
    expect(
      occurrenceFiltersToFq({
        stateProvince: undefined,
        basisOfRecord: [],
        month: [],
        year: {},
      }),
    ).toEqual([])
  })

  it("quotes string values and ORs lists into one filter", () => {
    expect(
      occurrenceFiltersToFq({
        stateProvince: "Western Australia",
        basisOfRecord: ["HUMAN_OBSERVATION", "PRESERVED_SPECIMEN"],
      }),
    ).toEqual([
      'stateProvince:"Western Australia"',
      'basisOfRecord:"HUMAN_OBSERVATION" OR basisOfRecord:"PRESERVED_SPECIMEN"',
    ])
  })

  it("leaves numbers unquoted", () => {
    expect(occurrenceFiltersToFq({ month: [6, 7] })).toEqual([
      "month:6 OR month:7",
    ])
    // A zero is a value, not a missing one.
    expect(occurrenceFiltersToFq({ month: 0 })).toEqual(["month:0"])
  })

  it("escapes quotes in values so they can't end the clause early", () => {
    expect(occurrenceFiltersToFq({ speciesGroup: 'Birds" OR x:"y' })).toEqual([
      'speciesGroup:"Birds\\" OR x:\\"y"',
    ])
  })

  it("builds year ranges, open at either end", () => {
    expect(occurrenceFiltersToFq({ year: { from: 2000, to: 2010 } })).toEqual([
      "year:[2000 TO 2010]",
    ])
    expect(occurrenceFiltersToFq({ year: { from: 2000 } })).toEqual([
      "year:[2000 TO *]",
    ])
    expect(occurrenceFiltersToFq({ year: { to: 1999 } })).toEqual([
      "year:[* TO 1999]",
    ])
  })

  it("filters on images either way, and on coordinate uncertainty", () => {
    expect(occurrenceFiltersToFq({ hasImages: true })).toEqual([
      'multimedia:"Image"',
    ])
    expect(occurrenceFiltersToFq({ hasImages: false })).toEqual([
      '-multimedia:"Image"',
    ])
    expect(occurrenceFiltersToFq({ maxCoordinateUncertainty: 1000 })).toEqual([
      "coordinateUncertaintyInMeters:[0 TO 1000]",
    ])
  })

  it("filters on the data source fields", () => {
    expect(
      occurrenceFiltersToFq({
        dataResourceUid: "dr359",
        institutionUid: ["in1", "in2"],
        collectionUid: "co1",
      }),
    ).toEqual([
      'dataResourceUid:"dr359"',
      'institutionUid:"in1" OR institutionUid:"in2"',
      'collectionUid:"co1"',
    ])
  })
})

describe("applyOccurrenceArea", () => {
  it("uses the point and radius, with a 50 km default", () => {
    const params = new URLSearchParams()
    applyOccurrenceArea(params, { lat: -31.9, lng: 115.8 })
    expect(Object.fromEntries(params)).toEqual({
      lat: "-31.9",
      lon: "115.8",
      radius: "50",
    })
  })

  it("lets wkt win and sends no point or radius with it", () => {
    const params = new URLSearchParams()
    applyOccurrenceArea(params, { wkt: "POINT(115 -32)", lat: 1, lng: 2, radius: 3 })
    expect(Object.fromEntries(params)).toEqual({ wkt: "POINT(115 -32)" })
  })

  it("sets nothing for no area", () => {
    const params = new URLSearchParams()
    applyOccurrenceArea(params, { lat: -31.9 })
    expect([...params]).toEqual([])
  })
})

describe("hasOccurrenceArea", () => {
  it("is true for a wkt or a full point, and counts a zero coordinate", () => {
    expect(hasOccurrenceArea({ wkt: "POINT(1 2)" })).toBe(true)
    expect(hasOccurrenceArea({ lat: 0, lng: 0 })).toBe(true)
    expect(hasOccurrenceArea({ lat: 1 })).toBe(false)
    expect(hasOccurrenceArea({})).toBe(false)
  })
})

describe("applyOccurrenceQueryOptions", () => {
  it("appends typed filters and then raw fq, each as its own fq", () => {
    const params = new URLSearchParams({ fq: "kingdom:Plantae" })
    applyOccurrenceQueryOptions(params, {
      filters: { stateProvince: "Western Australia" },
      fq: ['cl1048:"Jarrah Forest"', "year:[2000 TO *]"],
    })
    expect(params.getAll("fq")).toEqual([
      "kingdom:Plantae",
      'stateProvince:"Western Australia"',
      'cl1048:"Jarrah Forest"',
      "year:[2000 TO *]",
    ])
  })

  it("sets sort and direction", () => {
    const params = new URLSearchParams()
    applyOccurrenceQueryOptions(params, { sort: "year", dir: "desc" })
    expect(params.get("sort")).toBe("year")
    expect(params.get("dir")).toBe("desc")
  })

  it("sends each facet as its own parameter, with its paging settings", () => {
    const params = new URLSearchParams()
    applyOccurrenceQueryOptions(params, {
      facets: ["family", "stateConservation"],
      facetLimit: 20,
      facetSort: "index",
      facetOffset: 40,
      facetPrefix: "Aca",
    })
    expect(params.getAll("facets")).toEqual(["family", "stateConservation"])
    expect(params.get("flimit")).toBe("20")
    expect(params.get("fsort")).toBe("index")
    expect(params.get("foffset")).toBe("40")
    expect(params.get("fprefix")).toBe("Aca")
  })

  it("sends no facet settings when there are no facets", () => {
    const params = new URLSearchParams()
    applyOccurrenceQueryOptions(params, {
      facets: [],
      facetLimit: 20,
      facetSort: "count",
    })
    expect([...params]).toEqual([])
  })

  it("clamps a facet limit over ALA's maximum, and never asks for all values", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    const over = new URLSearchParams()
    applyOccurrenceQueryOptions(over, {
      facets: ["species"],
      facetLimit: MAX_ALA_RESULTS + 1,
    })
    expect(over.get("flimit")).toBe(MAX_ALA_RESULTS.toString())
    expect(consoleError).toHaveBeenCalledTimes(1)

    // ALA reads -1 as "every value".
    const negative = new URLSearchParams()
    applyOccurrenceQueryOptions(negative, { facets: ["species"], facetLimit: -1 })
    expect(negative.get("flimit")).toBe("0")
  })
})
