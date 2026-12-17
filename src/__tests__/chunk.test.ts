import { describe, expect, it } from "vitest"
import { chunk } from "../chunk.js"

describe("chunk", () => {
  it("splits a list into chunks of at most size items", () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]])
  })

  it("rejects a size that is not a positive integer", () => {
    for (const size of [0, -1, 1.5, Number.NaN])
      expect(() => chunk([1], size)).toThrow(RangeError)
  })
})
