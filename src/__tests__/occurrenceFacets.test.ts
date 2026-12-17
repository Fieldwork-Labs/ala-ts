import { afterEach, describe, expect, it, vi } from "vitest"
import {
  getAlaOccurrenceFacets,
  getFacetResults,
  isMissingFacetValue,
} from "../occurrenceFacets.js"
import type { FacetField } from "../occurrenceTypes.js"

afterEach(() => vi.restoreAllMocks())

const familyFacet: FacetField = {
  fieldName: "family",
  count: 3,
  fieldResult: [
    {
      label: "Fabaceae",
      i18nCode: "family.Fabaceae",
      count: 1304,
      fq: 'family:"Fabaceae"',
    },
    {
      label: "Not supplied",
      i18nCode: "family.novalue",
      count: 3,
      fq: "-family:*",
    },
  ],
}

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 })

describe("getAlaOccurrenceFacets", () => {
  it("counts the requested facets over an area with the ALA profile and standard filters", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(ok([familyFacet]))

    const result = await getAlaOccurrenceFacets({
      facets: ["family", "stateConservation"],
      lat: -31.9,
      lng: 115.8,
      radius: 5,
      kingdom: "Plantae",
      facetLimit: 10,
      facetSort: "count",
    })

    expect(result).toEqual([familyFacet])
    const [input, init] = fetchMock.mock.calls[0]!
    const url = new URL(String(input))
    expect(url.origin + url.pathname).toBe(
      "https://biocache-ws.ala.org.au/ws/occurrences/facets",
    )
    expect(url.searchParams.getAll("facets")).toEqual(["family", "stateConservation"])
    expect(url.searchParams.get("q")).toBe("*:*")
    expect(url.searchParams.get("pageSize")).toBe("0")
    expect(url.searchParams.get("lat")).toBe("-31.9")
    expect(url.searchParams.get("lon")).toBe("115.8")
    expect(url.searchParams.get("radius")).toBe("5")
    expect(url.searchParams.get("flimit")).toBe("10")
    expect(url.searchParams.get("fsort")).toBe("count")
    expect(url.searchParams.get("qualityProfile")).toBe("ALA")
    expect(url.searchParams.getAll("fq")).toEqual(
      expect.arrayContaining([
        "kingdom:Plantae",
        "country:Australia",
        "-occurrenceStatus:ABSENT",
      ]),
    )
    expect(init?.signal).toBeNull()
  })

  it("passes the abort signal through", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(ok([]))
    const controller = new AbortController()
    await getAlaOccurrenceFacets({ facets: ["year"], signal: controller.signal })
    expect(fetchMock.mock.calls[0]![1]?.signal).toBe(controller.signal)
  })

  it("searches the whole country, in every kingdom, when no area or kingdom is given", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(ok([]))
    await getAlaOccurrenceFacets({ facets: ["basisOfRecord"] })
    const url = new URL(String(fetchMock.mock.calls[0]![0]))
    for (const name of ["wkt", "lat", "lon", "radius"])
      expect(url.searchParams.has(name)).toBe(false)
    expect(url.searchParams.getAll("fq").some((fq) => fq.startsWith("kingdom:"))).toBe(false)
  })

  it("uses wkt instead of a point, and applies filters, q and a chosen profile", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(ok([]))
    const wkt = "POLYGON((115 -32,116 -32,116 -31,115 -31,115 -32))"
    await getAlaOccurrenceFacets({
      facets: ["decade"],
      wkt,
      lat: -31,
      lng: 115,
      q: "Acacia",
      qualityProfile: "CSDM",
      filters: { stateProvince: "Western Australia", year: { from: 1900 } },
      fq: ["multimedia:*"],
      facetSort: "index",
      facetOffset: 10,
      facetPrefix: "19",
    })
    const url = new URL(String(fetchMock.mock.calls[0]![0]))
    expect(url.searchParams.get("wkt")).toBe(wkt)
    expect(url.searchParams.has("lat")).toBe(false)
    expect(url.searchParams.get("q")).toBe("Acacia")
    expect(url.searchParams.get("qualityProfile")).toBe("CSDM")
    expect(url.searchParams.getAll("fq")).toEqual(
      expect.arrayContaining([
        'stateProvince:"Western Australia"',
        "year:[1900 TO *]",
        "multimedia:*",
      ]),
    )
    expect(url.searchParams.get("foffset")).toBe("10")
    expect(url.searchParams.get("fprefix")).toBe("19")
  })

  it("makes no request when there are no facets to count", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
    await expect(getAlaOccurrenceFacets({ facets: [] })).resolves.toEqual([])
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("throws on a failed response", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("bad", { status: 400, statusText: "Bad Request" }),
    )
    await expect(
      getAlaOccurrenceFacets({ facets: ["notAField"] }),
    ).rejects.toThrow("API Error: 400 Bad Request")
  })
})

describe("getFacetResults", () => {
  it("returns the values of the named facet, or none", () => {
    expect(getFacetResults([familyFacet], "family")).toHaveLength(2)
    expect(getFacetResults([familyFacet], "genus")).toEqual([])
    expect(getFacetResults([], "family")).toEqual([])
  })
})

describe("isMissingFacetValue", () => {
  it("spots ALA's 'Not supplied' entry", () => {
    const [named, missing] = familyFacet.fieldResult
    expect(isMissingFacetValue(named!)).toBe(false)
    expect(isMissingFacetValue(missing!)).toBe(true)
  })

  it("does not take a real value that looks like the missing entry for it", () => {
    // ALA's i18nCode is `${field}.${value}`, so these end in ".novalue" too.
    for (const value of ["novalue", "foo.novalue"]) {
      expect(
        isMissingFacetValue({
          label: value,
          i18nCode: `family.${value}`,
          count: 2,
          fq: `family:"${value}"`,
        }),
      ).toBe(false)
    }
  })
})
