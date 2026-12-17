/** Taxonomic kingdom filter used across the package ("Plantae" | "Animalia"). */
export type AlaKingdom = "Plantae" | "Animalia"

/**
 * Solr filter clause restricting ALA species search to a kingdom.
 *
 * `kingdom_s` is a case-sensitive string field and ALA's sources disagree on
 * casing: plants (APC) are indexed as "Plantae", but the bulk of animals (AFD)
 * are indexed as "ANIMALIA" with only a small remainder as "Animalia". Match
 * both casings, otherwise fauna searches silently return almost nothing.
 */
export const alaKingdomFilter = (kingdom: AlaKingdom): string =>
  `(kingdom_s:${kingdom} OR kingdom_s:${kingdom.toUpperCase()})`

/**
 * Whether a kingdom value returned by ALA is the requested kingdom. For
 * endpoints with no kingdom parameter, where the filter runs on the results.
 * Case-insensitive for the same reason as `alaKingdomFilter`. With no
 * requested kingdom every value matches.
 */
export const matchesAlaKingdom = (
  value: string | null | undefined,
  kingdom: AlaKingdom | undefined,
): boolean => !kingdom || (value ?? "").toLowerCase() === kingdom.toLowerCase()
