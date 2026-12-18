import { afterEach, describe, expect, it, vi } from "vitest"
import {
  ALA_NAME_MATCH_CHUNK_SIZE,
  fetchScientificNameMatch,
  fetchScientificNameMatches,
  isAlaNameMatchFound,
} from "../scientificNameMatch.js"

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 })

const bodyOf = (call: unknown[]) =>
  JSON.parse(String((call[1] as RequestInit).body)) as unknown

afterEach(() => {
  vi.restoreAllMocks()
})

describe("fetchScientificNameMatch", () => {
  it("posts the name with the kingdom as a hint", async () => {
    const match = {
      success: true,
      scientificName: "Eucalyptus marginata",
      taxonConceptID: "https://id.biodiversity.org.au/taxon/apni/51302290",
      matchType: "exactMatch",
    }
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(ok(match))

    await expect(
      fetchScientificNameMatch(" Eucalyptus marginata ", { kingdom: "Plantae" }),
    ).resolves.toEqual(match)

    const call = fetchMock.mock.calls[0]!
    expect(String(call[0])).toBe(
      "https://api.ala.org.au/namematching/api/searchByClassification",
    )
    expect(call[1]?.method).toBe("POST")
    expect(bodyOf(call)).toEqual({
      scientificName: "Eucalyptus marginata",
      kingdom: "Plantae",
    })
  })

  it("sends a classification with the class as clazz, and keeps the name's own kingdom", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(ok({ success: true }))

    await fetchScientificNameMatch(
      { scientificName: "Dasyurus geoffroii", class: "Mammalia", kingdom: "Animalia", family: "" },
      { kingdom: "Plantae", loose: true },
    )

    expect(bodyOf(fetchMock.mock.calls[0]!)).toEqual({
      scientificName: "Dasyurus geoffroii",
      kingdom: "Animalia",
      clazz: "Mammalia",
      loose: true,
    })
  })

  it("returns ALA's no-match body as it is", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      ok({ success: false, issues: ["noMatch"] }),
    )
    const match = await fetchScientificNameMatch("Notaplantus fakeus")
    expect(match.issues).toEqual(["noMatch"])
    expect(isAlaNameMatchFound(match)).toBe(false)
  })

  it("throws an API error when the request fails", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(null, { status: 502, statusText: "Bad Gateway" }),
    )
    await expect(fetchScientificNameMatch("Acacia")).rejects.toThrow(
      "API Error: 502 Bad Gateway",
    )
  })
})

describe("fetchScientificNameMatches", () => {
  it("matches names in order and skips nulls and blanks without sending them", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        ok([{ success: true, scientificName: "A" }, null, null, { success: false }]),
      )

    const results = await fetchScientificNameMatches(
      ["Acacia saligna", null, "  ", "Typo name"],
      { kingdom: "Plantae" },
    )

    expect(results).toEqual([
      { success: true, scientificName: "A" },
      null,
      null,
      { success: false },
    ])
    const call = fetchMock.mock.calls[0]!
    expect(String(call[0])).toBe(
      "https://api.ala.org.au/namematching/api/searchAllByClassification",
    )
    expect(bodyOf(call)).toEqual([
      { scientificName: "Acacia saligna", kingdom: "Plantae" },
      null,
      null,
      { scientificName: "Typo name", kingdom: "Plantae" },
    ])
  })

  it("sends long lists in chunks and keeps the order", async () => {
    const names = Array.from(
      { length: ALA_NAME_MATCH_CHUNK_SIZE + 2 },
      (_, i) => `Name ${i}`,
    )
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (_url, init) => {
        const sent = JSON.parse(String(init?.body)) as { scientificName: string }[]
        return ok(sent.map((s) => ({ success: true, scientificName: s.scientificName })))
      })

    const results = await fetchScientificNameMatches(names)

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(results.map((r) => r?.scientificName)).toEqual(names)
  })

  it("sends nothing when there is no name to match", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
    await expect(fetchScientificNameMatches([null, " "])).resolves.toEqual([null, null])
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe("isAlaNameMatchFound", () => {
  it("needs success and a taxon", () => {
    expect(isAlaNameMatchFound({ success: true, taxonConceptID: "g" })).toBe(true)
    expect(isAlaNameMatchFound({ success: true })).toBe(false)
    expect(isAlaNameMatchFound(null)).toBe(false)
  })
})
