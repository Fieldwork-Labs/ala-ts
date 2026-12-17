---
"@fieldworklabs/ala-ts": minor
---

The occurrence queries take more of ALA's search parameters (typed `filters`, raw `fq`, `qualityProfile`, `wkt`, `sort`, `dir` and facet options), and the new `getAlaOccurrenceFacets` and `useALAOccurrenceFacets` count records by any facet field. `getAlaOccurrencesByLocation` now accepts a latitude or longitude of 0, and `FacetField.count` is optional because ALA's record search leaves it out.
