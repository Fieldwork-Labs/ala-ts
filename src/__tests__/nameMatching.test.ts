import type { NameMatchResult } from "../nameMatching.js"
import { getALANameMatchingQueryKey } from "../queryKeys.js"
import {
  fetchNameMatches,
} from "../nameMatching.js"
import { afterEach, describe, expect, it, vi } from "vitest"

const ok = (body: unknown) =>
  new Response(JSON.stringify(body), { status: 200 })

const nameMatch = (
  lsid: string,
  kingdom: "Plantae" | "Animalia",
): NameMatchResult =>
  ({
    lsid,
    score: 100,
    commonname: null,
    synonymMatch: [],
    left: null,
    rankId: 1,
    acceptedLsid: null,
    name: `${kingdom} species`,
    rank: "SPECIES",
    cl: { kingdom },
    right: null,
    commonnames: [],
  }) as unknown as NameMatchResult

describe("fetchNameMatches", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("filters name matches to the requested kingdom", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      ok([
        nameMatch("plant-guid", "Plantae"),
        nameMatch("animal-guid", "Animalia"),
      ]),
    )

    const results = await fetchNameMatches("shared", {
      kingdom: "Animalia",
    })

    expect(results.map((result) => result.lsid)).toEqual(["animal-guid"])
  })

  it("matches kingdoms case-insensitively, as AFD fauna use ANIMALIA", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      ok([
        nameMatch("plant-guid", "Plantae"),
        {
          ...nameMatch("animal-guid", "Animalia"),
          cl: { kingdom: "ANIMALIA" },
        },
      ]),
    )

    const results = await fetchNameMatches("shared", {
      kingdom: "Animalia",
    })

    expect(results.map((result) => result.lsid)).toEqual(["animal-guid"])
  })

  it("keeps all kingdoms when no kingdom is supplied", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      ok([
        nameMatch("plant-guid", "Plantae"),
        nameMatch("animal-guid", "Animalia"),
      ]),
    )

    const results = await fetchNameMatches("shared")

    expect(results.map((result) => result.lsid)).toEqual([
      "plant-guid",
      "animal-guid",
    ])
  })

  it("uses distinct cache identities for each kingdom", () => {
    expect(getALANameMatchingQueryKey("shared", 10, 1, "Plantae")).not.toEqual(
      getALANameMatchingQueryKey("shared", 10, 1, "Animalia"),
    )
  })
})
