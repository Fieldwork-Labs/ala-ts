import { describe, expect, it } from "vitest"
import { getSpeciesImageUrl } from "../images.js"
import { alaQueryKeys } from "../queryKeys.js"

describe("getSpeciesImageUrl", () => {
  it("points at ALA directly without a proxy", () => {
    expect(getSpeciesImageUrl({ id: "abc", format: "original" })).toBe(
      "https://images.ala.org.au/image/abc/original",
    )
  })

  it("wraps the ALA URL in the proxy when one is given", () => {
    expect(
      getSpeciesImageUrl({ id: "abc", imageProxyUrl: "https://proxy.example/img" }),
    ).toBe(
      `https://proxy.example/img?url=${encodeURIComponent("https://images.ala.org.au/image/abc")}`,
    )
  })
})

describe("alaQueryKeys.speciesImage", () => {
  it("keeps the Fieldbook key without a proxy and adds the proxy when given", () => {
    expect(alaQueryKeys.speciesImage("abc", "thumbnail")).toEqual([
      "speciesImage",
      "abc",
      "thumbnail",
    ])
    expect(
      alaQueryKeys.speciesImage("abc", "thumbnail", "https://proxy.example/img"),
    ).toEqual(["speciesImage", "abc", "thumbnail", "https://proxy.example/img"])
  })
})
