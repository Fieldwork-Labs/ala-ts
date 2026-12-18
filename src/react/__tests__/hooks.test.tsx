// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook, waitFor } from "@testing-library/react"
import type { ReactNode } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { useALAImage } from "../useALAImage.js"
import { useALAOccurrenceFacets } from "../useALAOccurrenceFacets.js"
import { useALAPointIntersect } from "../useALAPointIntersect.js"
import { useALAScientificNameMatch } from "../useALAScientificNameMatch.js"
import { useALAScientificNameMatches } from "../useALAScientificNameMatches.js"
import { useALASpatialFieldSearch } from "../useALASpatialFieldSearch.js"
import { useALASpeciesListEntries } from "../useALASpeciesListEntries.js"
import { useALASpeciesListItems } from "../useALASpeciesListItems.js"
import { useALASpeciesLists } from "../useALASpeciesLists.js"
import { useALASpeciesListsForTaxon } from "../useALASpeciesListsForTaxon.js"
import { useALASpeciesOccurrences } from "../useALASpeciesOccurrences.js"
import { useALASpeciesSearch } from "../useALASpeciesSearch.js"

const searchBody = {
  searchResults: {
    totalRecords: 1,
    facetResults: [],
    results: [{ guid: "g1", scientificName: "Eucalyptus marginata" }],
  },
}

const wrapperFor = (client: QueryClient) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>
  }

afterEach(() => {
  vi.restoreAllMocks()
})

describe("useALASpeciesSearch", () => {
  it("fetches through the QueryClient it is rendered under and invalidates there", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => Response.json(searchBody))
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    const { result } = renderHook(() => useALASpeciesSearch("Eucalyptus"), {
      wrapper: wrapperFor(client),
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.[0]?.guid).toBe("g1")
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [, init] = fetchMock.mock.calls[0]!
    expect(init?.signal).toBeInstanceOf(AbortSignal)

    await act(() => result.current.invalidate())
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
  })

  it("searches again when the state of a conservation-only search changes", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => Response.json(searchBody))
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    const { result, rerender } = renderHook(
      ({ state }: { state: "WA" | "VIC" }) =>
        useALASpeciesSearch("Grevillea", { conservationSpeciesOnly: true, state }),
      { wrapper: wrapperFor(client), initialProps: { state: "WA" } },
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    rerender({ state: "VIC" })
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    const url = new URL(String(fetchMock.mock.calls[1]![0]))
    expect(url.searchParams.get("fq")).toContain("conservationStatusVIC_s")
    expect(result.current.isPlaceholderData).toBe(false)
  })

  it("does not fetch for an empty search term", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
    const client = new QueryClient()
    const { result } = renderHook(() => useALASpeciesSearch("  "), {
      wrapper: wrapperFor(client),
    })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual([])
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe("useALAImage", () => {
  it("points at ALA directly when no proxy is given", () => {
    const { result } = renderHook(() => useALAImage("abc", "thumbnail"))
    expect(result.current.data).toBe(
      "https://images.ala.org.au/image/abc/thumbnail",
    )
  })

  it("goes through the image proxy when one is given", () => {
    const { result } = renderHook(() =>
      useALAImage("abc", undefined, {
        imageProxyUrl: "https://proxy.example/ala-image",
      }),
    )
    expect(result.current.data).toBe(
      `https://proxy.example/ala-image?url=${encodeURIComponent("https://images.ala.org.au/image/abc")}`,
    )
  })

  it("returns null without an image id", () => {
    const { result } = renderHook(() => useALAImage(null))
    expect(result.current.data).toBeNull()
  })
})

describe("useALASpeciesOccurrences", () => {
  const pagesOf = (totalRecords: number) => async (input: string | URL | Request) => {
    const url = new URL(String(input))
    const start = Number(url.searchParams.get("start"))
    const pageSize = Number(url.searchParams.get("pageSize"))
    return Response.json({
      startIndex: start,
      pageSize,
      totalRecords,
      occurrences: Array.from({ length: pageSize }, (_, i) => ({
        uuid: String(start + i),
        decimalLatitude: -31.9,
        decimalLongitude: 115.8,
      })),
    })
  }

  it("stops at 5000 records without maxResults when more match", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(pagesOf(6000))
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const { result } = renderHook(() => useALASpeciesOccurrences("g1"), {
      wrapper: wrapperFor(client),
    })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    for (let i = 0; i < 60 && result.current.hasNextPage; i++)
      await act(() => result.current.fetchNextPage())
    expect(result.current.occurrences).toHaveLength(5000)
    expect(result.current.hasNextPage).toBe(false)
    const sizes = fetchMock.mock.calls.map(([input]) =>
      new URL(String(input)).searchParams.get("pageSize"),
    )
    expect(sizes).toHaveLength(50)
    expect(sizes.every((size) => size === "100")).toBe(true)
  })

  it("loads no more than maxResults records", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = new URL(String(input))
      const start = Number(url.searchParams.get("start"))
      const pageSize = Number(url.searchParams.get("pageSize"))
      return Response.json({
        startIndex: start,
        pageSize,
        totalRecords: 1000,
        occurrences: Array.from({ length: pageSize }, (_, i) => ({
          uuid: String(start + i),
          decimalLatitude: -31.9,
          decimalLongitude: 115.8,
        })),
      })
    })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const { result } = renderHook(() => useALASpeciesOccurrences("g1", 125), {
      wrapper: wrapperFor(client),
    })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    await act(() => result.current.fetchAll())
    await waitFor(() => expect(result.current.occurrences).toHaveLength(125))
    expect(result.current.hasNextPage).toBe(false)
    const sizes = fetchMock.mock.calls.map(([input]) =>
      new URL(String(input)).searchParams.get("pageSize"),
    )
    expect(sizes).toEqual(["100", "25"])
  })
})

describe("useALASpeciesOccurrences options", () => {
  const page = { startIndex: 0, pageSize: 100, totalRecords: 0, occurrences: [] }

  it("sends its options with every page, and refetches when they change", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => Response.json(page))
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const { result, rerender } = renderHook(
      ({ sort }: { sort: string }) =>
        useALASpeciesOccurrences("g1", undefined, {
          sort,
          filters: { year: { from: 2000 } },
          wkt: "POINT(115 -32)",
        }),
      { wrapper: wrapperFor(client), initialProps: { sort: "year" } },
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    const first = new URL(String(fetchMock.mock.calls[0]![0]))
    expect(first.searchParams.get("sort")).toBe("year")
    expect(first.searchParams.get("wkt")).toBe("POINT(115 -32)")
    expect(first.searchParams.getAll("fq")).toContain("year:[2000 TO *]")

    rerender({ sort: "eventDate" })
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    expect(new URL(String(fetchMock.mock.calls[1]![0])).searchParams.get("sort")).toBe(
      "eventDate",
    )
  })
})

describe("useALAOccurrenceFacets", () => {
  const facets = [
    {
      fieldName: "family",
      count: 1,
      fieldResult: [
        { label: "Fabaceae", i18nCode: "family.Fabaceae", count: 5, fq: 'family:"Fabaceae"' },
      ],
    },
  ]

  it("loads facet counts through the QueryClient it is rendered under", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => Response.json(facets))
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const { result } = renderHook(
      () =>
        useALAOccurrenceFacets({
          facets: ["family"],
          lat: -31.9,
          lng: 115.8,
          kingdom: "Plantae",
        }),
      { wrapper: wrapperFor(client) },
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(facets)
    const [input, init] = fetchMock.mock.calls[0]!
    expect(new URL(String(input)).searchParams.getAll("facets")).toEqual(["family"])
    expect(init?.signal).toBeInstanceOf(AbortSignal)
  })

  it("does not fetch while no facets are asked for, or while disabled", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
    const client = new QueryClient()
    const empty = renderHook(() => useALAOccurrenceFacets({ facets: [] }), {
      wrapper: wrapperFor(client),
    })
    const disabled = renderHook(
      () => useALAOccurrenceFacets({ facets: ["family"], enabled: false }),
      { wrapper: wrapperFor(client) },
    )
    expect(empty.result.current.fetchStatus).toBe("idle")
    expect(disabled.result.current.fetchStatus).toBe("idle")
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

const freshClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false } } })

describe("useALAPointIntersect", () => {
  it("intersects the point once it has one, passing the signal through", async () => {
    const body = [{ field: "cl1049", value: "Perth" }]
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => Response.json(body))
    const client = freshClient()

    const { result, rerender } = renderHook(
      ({ point }: { point: { lat: number; lng: number } | null }) =>
        useALAPointIntersect(["cl1049"], point),
      {
        wrapper: wrapperFor(client),
        initialProps: { point: null as { lat: number; lng: number } | null },
      },
    )
    expect(result.current.fetchStatus).toBe("idle")
    expect(fetchMock).not.toHaveBeenCalled()

    rerender({ point: { lat: -31.95, lng: 115.86 } })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(body)
    expect(fetchMock.mock.calls[0]![1]?.signal).toBeInstanceOf(AbortSignal)
  })
})

describe("useALASpatialFieldSearch", () => {
  it("waits for a search term", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => Response.json([{ id: "cl22" }]))
    const client = freshClient()
    const blank = renderHook(() => useALASpatialFieldSearch("  "), {
      wrapper: wrapperFor(client),
    })
    expect(blank.result.current.fetchStatus).toBe("idle")

    const { result } = renderHook(() => useALASpatialFieldSearch("states"), {
      wrapper: wrapperFor(client),
    })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe("useALAScientificNameMatch", () => {
  it("matches a name with the kingdom, and waits for a blank one", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => Response.json({ success: true, taxonConceptID: "g" }))
    const client = freshClient()

    const blank = renderHook(() => useALAScientificNameMatch(" "), {
      wrapper: wrapperFor(client),
    })
    expect(blank.result.current.fetchStatus).toBe("idle")

    const { result } = renderHook(
      () => useALAScientificNameMatch("Banksia grandis", { kingdom: "Plantae" }),
      { wrapper: wrapperFor(client) },
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.taxonConceptID).toBe("g")
    expect(JSON.parse(String(fetchMock.mock.calls[0]![1]?.body))).toEqual({
      scientificName: "Banksia grandis",
      kingdom: "Plantae",
    })
  })
})

describe("useALAScientificNameMatches", () => {
  it("matches a list in one request", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () =>
        Response.json([{ success: true }, { success: false }]),
      )
    const { result } = renderHook(
      () => useALAScientificNameMatches(["Banksia grandis", "Banksia typo"]),
      { wrapper: wrapperFor(freshClient()) },
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toHaveLength(2)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe("species list hooks", () => {
  it("useALASpeciesLists searches lists with its filters", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => Response.json({ lists: [], listCount: 0 }))
    const { result } = renderHook(
      () => useALASpeciesLists({ listType: "CONSERVATION_LIST", region: "VIC" }),
      { wrapper: wrapperFor(freshClient()) },
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    const url = new URL(String(fetchMock.mock.calls[0]![0]))
    expect(url.searchParams.get("region")).toBe("VIC")
    expect(url.searchParams.has("enabled")).toBe(false)
  })

  it("useALASpeciesListsForTaxon waits for a GUID", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
    const { result } = renderHook(() => useALASpeciesListsForTaxon(null), {
      wrapper: wrapperFor(freshClient()),
    })
    expect(result.current.fetchStatus).toBe("idle")
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("useALASpeciesListItems reads a list's items", async () => {
    const items = [{ id: "1", speciesListID: "dr1", suppliedName: "a" }]
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json(items))
    const { result } = renderHook(
      () => useALASpeciesListItems(["dr1"], { pageSize: 50 }),
      { wrapper: wrapperFor(freshClient()) },
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(items)
  })

  it("useALASpeciesListEntries waits for lists and taxa", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => Response.json([]))
    const client = freshClient()
    const none = renderHook(() => useALASpeciesListEntries(["dr1"], []), {
      wrapper: wrapperFor(client),
    })
    expect(none.result.current.fetchStatus).toBe("idle")

    const { result } = renderHook(
      () => useALASpeciesListEntries(["dr1"], ["g1"], { kingdom: "Plantae" }),
      { wrapper: wrapperFor(client) },
    )
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
