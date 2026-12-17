import { afterEach, describe, expect, it, vi } from "vitest"
import { fetchSpeciesDetail } from "../speciesDetail.js"

afterEach(() => vi.restoreAllMocks())

describe("fetchSpeciesDetail", () => {
  it("returns null when the body isn't JSON", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("<html>"))
    await expect(fetchSpeciesDetail("g1")).resolves.toBeNull()
  })

  it("rethrows an abort while the body is read", async () => {
    const controller = new AbortController()
    const body = new ReadableStream({
      start(streamController) {
        streamController.enqueue(new TextEncoder().encode('{"taxonConcept":'))
        controller.signal.addEventListener("abort", () =>
          streamController.error(new DOMException("Aborted", "AbortError")),
        )
      },
    })
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(body))
    const pending = fetchSpeciesDetail("g1", { signal: controller.signal })
    controller.abort()
    await expect(pending).rejects.toMatchObject({ name: "AbortError" })
  })
})
