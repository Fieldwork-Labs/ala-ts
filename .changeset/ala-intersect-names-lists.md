---
"@fieldworklabs/ala-ts": minor
---

Add point intersect with ALA spatial layers (`fetchAlaPointIntersect`, `searchAlaSpatialFields`), exact and bulk scientific name matching (`fetchScientificNameMatch`, `fetchScientificNameMatches`), and access to any ALA species list (`fetchAlaSpeciesLists`, `fetchAlaSpeciesListsForTaxon`, `fetchAlaSpeciesListItems`, `fetchAlaSpeciesListEntries`), each with a React hook.

`recordedBy` and `collectors` on occurrence records are now optional, because ALA leaves them out of some records.
