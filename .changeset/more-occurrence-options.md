---
"@fieldworklabs/ala-ts": minor
---

The occurrence queries take more of ALA's search parameters. `getAlaOccurrencesByLocation`, `fetchSpeciesOccurrencesPage` and `getALASpeciesByLocation` now accept typed `filters` (state, record type, year range, month, lifeform, data source, images, coordinate uncertainty), raw `fq` filters, a `qualityProfile` and, where they return records, `sort` and `dir`. The two record functions can also count by field with `facets`, `facetLimit`, `facetSort`, `facetOffset` and `facetPrefix`, and search a `wkt` polygon. New `getAlaOccurrenceFacets` and `useALAOccurrenceFacets` return record counts for any facet field, with `getFacetResults` and `isMissingFacetValue` to read them. `useALASpeciesOccurrences` takes the same options as a third argument. Query keys for calls that use none of the new options are unchanged.
