// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook, waitFor } from "@testing-library/react"
import type { ReactNode } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { configure } from "../../config.js"
import { useALAImage } from "../useALAImage.js"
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
  configure({ imageProxyUrl: undefined })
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
  it("points at ALA directly when no proxy is configured", () => {
    const { result } = renderHook(() => useALAImage("abc", "thumbnail"))
    expect(result.current.data).toBe(
      "https://images.ala.org.au/image/abc/thumbnail",
    )
  })

  it("goes through the configured image proxy", () => {
    configure({ imageProxyUrl: "https://proxy.example/ala-image" })
    const { result } = renderHook(() => useALAImage("abc"))
    expect(result.current.data).toBe(
      `https://proxy.example/ala-image?url=${encodeURIComponent("https://images.ala.org.au/image/abc")}`,
    )
  })

  it("returns null without an image id", () => {
    const { result } = renderHook(() => useALAImage(null))
    expect(result.current.data).toBeNull()
  })
})
