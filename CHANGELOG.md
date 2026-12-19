# @fieldworklabs/ala-ts

## 0.3.0

### Minor Changes

- 307161d: Add point intersect with ALA spatial layers (`fetchAlaPointIntersect`, `searchAlaSpatialFields`), exact and bulk scientific name matching (`fetchScientificNameMatch`, `fetchScientificNameMatches`), and access to any ALA species list (`fetchAlaSpeciesLists`, `fetchAlaSpeciesListsForTaxon`, `fetchAlaSpeciesListItems`, `fetchAlaSpeciesListEntries`), each with a React hook.

  `recordedBy` and `collectors` on occurrence records are now optional, because ALA leaves them out of some records.

## 0.2.0

### Minor Changes

- 95eb12e: The occurrence queries take more of ALA's search parameters (typed `filters`, raw `fq`, `qualityProfile`, `wkt`, `sort`, `dir` and facet options), and the new `getAlaOccurrenceFacets` and `useALAOccurrenceFacets` count records by any facet field. `getAlaOccurrencesByLocation` now accepts a latitude or longitude of 0, and the types now match ALA's responses: `FacetField.count`, `Occurrence.raw_institutionCode` and `Occurrence.raw_catalogNumber` are optional.

## 0.1.0

### Minor Changes

- 6129b24: First release: the ALA client and React hooks, moved from Fieldbook.
