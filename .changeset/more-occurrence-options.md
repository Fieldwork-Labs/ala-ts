---
"@fieldworklabs/ala-ts": minor
---

The occurrence queries take more of ALA's search parameters (typed `filters`, raw `fq`, `qualityProfile`, `wkt`, `sort`, `dir` and facet options), and the new `getAlaOccurrenceFacets` and `useALAOccurrenceFacets` count records by any facet field. `getAlaOccurrencesByLocation` now accepts a latitude or longitude of 0, and the types now match ALA's responses: `FacetField.count`, `Occurrence.raw_institutionCode` and `Occurrence.raw_catalogNumber` are optional.
