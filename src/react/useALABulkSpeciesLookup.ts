import { useQuery } from "@tanstack/react-query"
import { getSpeciesLookup } from "../bulkSpeciesLookup.js"
import type { AlaKingdom } from "../kingdom.js"
import { alaQueryKeys } from "../queryKeys.js"

/**
 * Looks up taxa by GUID in one request. `data` is positional, with null for
 * GUIDs ALA can't resolve or that are outside `kingdom`.
 */
export const useALABulkSpeciesLookup = (
  alaGuids: string[],
  kingdom?: AlaKingdom,
) =>
  useQuery({
    queryKey: alaQueryKeys.bulkSpeciesLookup(alaGuids, kingdom),
    queryFn: ({ signal }) => getSpeciesLookup(alaGuids, kingdom, { signal }),
    select: (data) => data.searchDTOList,
    enabled: alaGuids.length > 0,
  })
