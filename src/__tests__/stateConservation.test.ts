import { afterEach, describe, expect, it, vi } from "vitest"
import {
  ALA_STATE_CONSERVATION_GUID_CHUNK_SIZE,
  chunkALAStateConservationSpeciesGuids,
  fetchALAStateConservationSpecies,
} from "../stateConservation.js"

const GUID_1 = "https://id.biodiversity.org.au/node/apni/2895821"
const GUID_2 = "https://id.biodiversity.org.au/node/apni/2898115"

const ok = (body: unknown) =>
  new Response(JSON.stringify(body), { status: 200 })

describe("fetchALAStateConservationSpecies", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("requests the WA conservation list with the supplied GUIDs", async () => {
    const response = [{ id: "listed-species" }]
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(ok(response))

    await expect(
      fetchALAStateConservationSpecies([GUID_1, GUID_2]),
    ).resolves.toEqual(response)

    const url = new URL(String(fetchMock.mock.calls[0]![0]))
    expect(`${url.origin}${url.pathname}`).toBe(
      "https://api.ala.org.au/specieslist/v2/species",
    )
    expect(url.searchParams.get("speciesListIDs")).toBe("dr2201")
    expect(url.searchParams.get("guids")).toBe(`${GUID_1},${GUID_2}`)
    expect(url.searchParams.get("page")).toBe("1")
    expect(url.searchParams.get("pageSize")).toBe("2")
  })

  it("does not fetch an empty GUID list", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")

    await expect(fetchALAStateConservationSpecies([])).resolves.toEqual([])
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("throws an API error when the request fails", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(null, { status: 503, statusText: "Unavailable" }),
    )

    await expect(fetchALAStateConservationSpecies([GUID_1])).rejects.toThrow(
      "API Error: 503 Unavailable",
    )
  })
})

describe("fetchALAStateConservationSpecies kingdom filter", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  const listed = [
    { id: "plant", kingdom: "Plantae", classification: { kingdom: "Plantae" } },
    { id: "animal", kingdom: null, classification: { kingdom: "ANIMALIA" } },
  ]

  it("keeps every kingdom when none is supplied", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(ok(listed))

    const result = await fetchALAStateConservationSpecies([GUID_1, GUID_2])

    expect(result.map((entry) => entry.id)).toEqual(["plant", "animal"])
  })

  it("keeps only the requested kingdom, falling back to the classification", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => ok(listed))

    const plants = await fetchALAStateConservationSpecies(
      [GUID_1, GUID_2],
      "WA",
      "Plantae",
    )
    const animals = await fetchALAStateConservationSpecies(
      [GUID_1, GUID_2],
      "WA",
      "Animalia",
    )

    expect(plants.map((entry) => entry.id)).toEqual(["plant"])
    expect(animals.map((entry) => entry.id)).toEqual(["animal"])
  })
})

describe("chunkALAStateConservationSpeciesGuids", () => {
  it("splits large GUID lists to keep request URLs bounded", () => {
    const guids = Array.from(
      { length: ALA_STATE_CONSERVATION_GUID_CHUNK_SIZE + 1 },
      (_, index) => `guid-${index}`,
    )

    expect(chunkALAStateConservationSpeciesGuids(guids)).toEqual([
      guids.slice(0, ALA_STATE_CONSERVATION_GUID_CHUNK_SIZE),
      guids.slice(ALA_STATE_CONSERVATION_GUID_CHUNK_SIZE),
    ])
  })
})
