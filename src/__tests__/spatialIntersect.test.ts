import { afterEach, describe, expect, it, vi } from "vitest"
import {
  ALA_SPATIAL_FIELDS,
  fetchAlaPointIntersect,
  isAlaIntersectHit,
  searchAlaSpatialFields,
} from "../spatialIntersect.js"

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 })

afterEach(() => {
  vi.restoreAllMocks()
})

describe("fetchAlaPointIntersect", () => {
  it("asks for every field at the point in one request", async () => {
    const body = [
      { field: "cl22", layername: "Australian States and Territories", pid: "1", value: "Western Australia" },
      { field: "cl1049", layername: "IBRA 7 Subregions", pid: "2", value: "Perth" },
    ]
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(ok(body))
    const signal = new AbortController().signal

    await expect(
      fetchAlaPointIntersect(
        [ALA_SPATIAL_FIELDS.STATE, ALA_SPATIAL_FIELDS.IBRA_SUBREGION],
        { lat: -31.95, lng: 115.86, signal },
      ),
    ).resolves.toEqual(body)

    const [url, init] = fetchMock.mock.calls[0]!
    expect(String(url)).toBe(
      "https://api.ala.org.au/spatial-service/intersect/cl22,cl1049/-31.95/115.86",
    )
    expect(init?.signal).toBe(signal)
  })

  it("does not fetch for no fields", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
    await expect(fetchAlaPointIntersect([], { lat: 0, lng: 0 })).resolves.toEqual([])
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("refuses a point off the globe before sending it", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
    await expect(
      fetchAlaPointIntersect(["cl22"], { lat: 115.86, lng: -31.95 + 300 }),
    ).rejects.toThrow(RangeError)
    await expect(
      fetchAlaPointIntersect(["cl22"], { lat: Number.NaN, lng: 0 }),
    ).rejects.toThrow(RangeError)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("throws an API error when the request fails", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(null, { status: 500, statusText: "Server Error" }),
    )
    await expect(
      fetchAlaPointIntersect(["cl22"], { lat: -31.95, lng: 115.86 }),
    ).rejects.toThrow("API Error: 500 Server Error")
  })
})

describe("isAlaIntersectHit", () => {
  it("is false only for ALA's empty value", () => {
    expect(isAlaIntersectHit({ field: "cl22", value: "" })).toBe(false)
    expect(isAlaIntersectHit({ field: "cl22", value: "Victoria" })).toBe(true)
    expect(isAlaIntersectHit({ field: "el874", value: 0 })).toBe(true)
  })
})

describe("searchAlaSpatialFields", () => {
  it("sends the keywords as q", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(ok([{ id: "cl1049", name: "IBRA 7 Subregions" }]))

    const fields = await searchAlaSpatialFields("IBRA subregion")

    expect(fields[0]?.id).toBe("cl1049")
    const url = new URL(String(fetchMock.mock.calls[0]![0]))
    expect(`${url.origin}${url.pathname}`).toBe(
      "https://api.ala.org.au/spatial-service/fields/search",
    )
    expect(url.searchParams.get("q")).toBe("IBRA subregion")
  })
})
