import { fetchCommonNameMatch } from "../commonNameMatch.js"
import { afterEach, describe, expect, it, vi } from "vitest"

const ok = (body: unknown) =>
  new Response(JSON.stringify(body), { status: 200 })

const foxMatch = {
  success: true,
  scientificName: "Vulpes vulpes",
  taxonConceptID: "fox-guid",
  vernacularName: "Fox",
  rank: "species",
  kingdom: "Animalia",
  matchType: "vernacularMatch",
}

describe("fetchCommonNameMatch", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("returns ALA's best match for a common name", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(ok(foxMatch))

    const result = await fetchCommonNameMatch("fox", { kingdom: "Animalia" })

    expect(result?.scientificName).toBe("Vulpes vulpes")
    expect(String(fetchSpy.mock.calls[0]![0])).toContain("vernacularName=fox")
  })

  it("returns null when ALA finds no match", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(ok({ success: false }))

    expect(await fetchCommonNameMatch("magpie")).toBeNull()
  })

  it("drops matches from another kingdom", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      ok({ ...foxMatch, kingdom: "Plantae" }),
    )

    expect(
      await fetchCommonNameMatch("fox", { kingdom: "Animalia" }),
    ).toBeNull()
  })

  it("matches the kingdom case-insensitively", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      ok({ ...foxMatch, kingdom: "ANIMALIA" }),
    )

    expect(
      await fetchCommonNameMatch("fox", { kingdom: "Animalia" }),
    ).not.toBeNull()
  })

  it("drops matches above species rank", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      ok({ ...foxMatch, scientificName: "Macropus", rank: "genus" }),
    )

    expect(await fetchCommonNameMatch("kangaroo")).toBeNull()
  })
})
