# ala-ts: ALA endpoint coverage and what to build next

Checked 18 December 2026 against ALA's API docs (docs.ala.org.au OpenAPI specs) and, where the docs specs are partial (occurrences, spatial), against ALA's own service source code (biocache-service, spatial-service, ala-namematching-service, species-lists). ala-ts at main, v0.2.0.

All URLs below are on the API gateway, `https://api.ala.org.au/<service>`, unless they say otherwise.

## Covered: 17 endpoints across 6 services

The first three tier 1 items below were added with this document; the table lists what ala-ts covered before them.

### Before this change: 10 endpoints across 5 services

| Service | Endpoint | ala-ts function |
| --- | --- | --- |
| Species (BIE) | `GET /species/search` | `fetchSpecies`, `fetchSpeciesChunk`, `fetchSpeciesChunkByName` |
| Species (BIE) | `GET /species/species/{id}` | `fetchSpeciesDetail` |
| Species (BIE) | `POST /species/species/guids/bulklookup` | `getSpeciesLookup` |
| Name matching | `GET /namematching/api/autocomplete` | `fetchNameMatches` |
| Name matching | `GET /namematching/api/searchByVernacularName` | `fetchCommonNameMatch` |
| Occurrences | `GET /occurrences/occurrences/search` | `getAlaOccurrencesByLocation`, `fetchSpeciesOccurrencesPage` |
| Occurrences | `GET /occurrences/occurrence/facets` | `getALASpeciesByLocation`, `getAlaOccurrenceFacets` |
| Occurrences | `GET /occurrences/images/taxon/{guid}` | `getSpeciesImages` |
| Species lists | `GET /specieslist/v2/species` | `fetchALAStateConservationSpecies` (WA list only) |
| Images | `GET images.ala.org.au/image/{id}/{format}` | `getSpeciesImageUrl` (URL builder, no request) |

## Ranked gaps

Ranked by value to people building on ALA data for field ecology: consultancies, survey apps like Fieldbook, and agents.

### Tier 1: build first

1. **Point intersect with spatial layers** (done). `GET /spatial-service/intersect/{fieldIds}/{lat}/{lng}`, which the gateway answers with 403, so ala-ts calls `https://spatial.ala.org.au/ws/intersect/...` directly, plus `GET /spatial-service/fields/search?q=` to find layer IDs. Answers "which IBRA subregion, state, LGA or vegetation class is this site in", for one or many layers in one call. Every survey site needs this context, and it's a natural agent tool. Response is small and stable (`field`, `layername`, `value`, `pid`, `description`, `units`).
2. **Exact and bulk name matching** (done, with the POST `searchByClassification` for single names). `GET /namematching/api/search?q=` and `POST /namematching/api/searchAllByClassification`. Checks a field species list against the national taxonomy in one request: matched name, accepted taxon, match type, synonym type and issues such as homonyms. The core of species-list QA; today ala-ts only has autocomplete and common names.
3. **Any species list, not just WA's** (done, plus `GET /specieslist/v2/species` for which of some taxa are on given lists). `GET /specieslist/v2/speciesList` (find lists, filter by threatened, invasive, authoritative, region), `GET /specieslist/v2/speciesList/byGuid` (which lists a taxon is on) and `GET /specieslist/v2/speciesListItems/{ids}` (a list's items, paged). Opens up other states' conservation lists, EPBC, and weed and invasive lists. The current helper is hard-wired to WA (`dr2201`).

### Tier 2: worth doing next

4. **One occurrence record.** `GET /occurrences/occurrences/{uuid}`. Provenance, data resource, raw and processed values and quality assertions for a single record, for citing or checking a record. The response is large and nested, so the types need live samples.
5. **Child taxa.** `GET /species/childConcepts/{id}` (and `/classification/{id}`). Lists subspecies and varieties, for the "species unlisted but a subspecies is listed" check.
6. **Image details and credits.** `GET /images/ws/image/{id}` and `POST /images/ws/getImageInfoForIdList`. Licence, creator and rights holder, so apps can credit images properly.
7. **Expert distributions.** `GET /spatial-service/distribution/lsids/{lsid}` and `GET /spatial-service/distributions/radius`. Expert range polygons, useful for likelihood-of-occurrence work. Mostly fauna and marine taxa.
8. **Data resource metadata and citations.** `GET /metadata/ws/{entity}/{uid}` and `POST /metadata/ws/citations`. Names, licences and citation text for the datasets behind records.

### Tier 3: lower value or mostly covered

9. Spatial objects and shapes: `/spatial-service/objects/{fid}/{lat}/{lng}`, `/object/{pid}`, `/shape/wkt/{pid}` (the boundary of an IBRA subregion and so on).
10. `GET /occurrences/occurrences/taxaCount`: record counts for a list of taxa. Facets already cover most uses.
11. `/occurrences/explore/groups`, `/explore/group/{group}`: species-group summaries. Facets cover this.
12. Map layer URLs: `/occurrences/mapping/wms/reflect`, `/density/map`. URL builders for map apps.
13. `GET /sensitive/ws/species`: which taxa ALA generalises.
14. `GET /occurrences/occurrences/offline/download`: async bulk export. Needs an email address and a reason code, so it fits apps more than a library default.
15. `/occurrences/assertions/codes`, `/occurrences/{uuid}/assertions`: data quality flag codes and user assertions.

### Not worth wrapping

- Duplicates of what's covered: BIE `/search/auto`, `/guid/{name}`, `/guid/batch`, `/imageSearch/{id}`, `/download`; name matching `getByTaxonID`, `getAllByTaxonID`, `check`, `getGuidsForTaxa`, `searchForLSID`, `searchForLsidById`.
- Deprecated species list endpoints (`/v1/...`, `/ws/...`) and niche ones (`speciesListQid`, `listCommonKeys`, `constraints`).
- Endpoints that need an ALA login or API key, or are admin only: anything that writes (assertions, list upload, image upload and tagging), Profiles, Alerts, User details, DOI, Logger, Ecodata, Events, Surveys, and the "common" (Galah) gateway, which needs an `x-api-key`.
- Field guide and data quality service admin endpoints: niche. (ala-ts already sends the quality profile names it needs.)

## Note on types

The new types were written from ALA's service source code and then checked against live responses by running the "ALA live types" workflow by hand on the PR branch. That run found the gateway's 403 on intersect, that species list responses send each flag twice (`isAuthoritative` and `authoritative`) and give regions as full names, and that occurrence records can leave out `recordedBy` and `collectors`.
