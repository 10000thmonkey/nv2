// Reviews as the old navalachy.cz shows them (checked against the live site,
// December 2026). The imported content is missing most of the Pods links
// between reviews and cabins, so the lists are kept here by legacy ID.

const AZZY = 'horska-chata-azzy'
const DREVENICE = 'drevenice-u-azzyho'
const AZZYNKA = 'utulna-chata-azzynka'

/** Reviews on the homepage slider, in the old order (by name). */
export const homepageReviewIds = [2108, 2137, 2100, 2114, 1941, 2131, 1949, 2133, 2116, 2135, 2127, 1945, 1947, 1939, 2140]

/** Cabin each homepage review links to. */
export const reviewCabinSlug: Record<number, string> = {
  2095: AZZY, 2098: AZZY, 2125: AZZY, 2127: AZZY, 2128: AZZY, 2129: AZZY, 2131: AZZY, 2133: AZZY, 2135: AZZY, 2137: AZZY, 2140: AZZY,
  2114: DREVENICE, 2116: DREVENICE, 2122: DREVENICE, 2123: DREVENICE,
  1939: AZZYNKA, 1941: AZZYNKA, 1945: AZZYNKA, 1947: AZZYNKA, 1949: AZZYNKA, 2100: AZZYNKA, 2108: AZZYNKA,
}

/** Reviews on each cabin's detail page, in the old order. */
export const cabinReviewIds: Record<string, number[]> = {
  [AZZY]: [1053, 1054, 1050, 2095, 2098, 2125, 2127, 2128, 2129, 2131],
  [DREVENICE]: [1397, 1400, 1399, 2114, 2116, 2122, 2123],
  [AZZYNKA]: [1053, 1054, 1050, 1049, 1051, 1052, 1056, 1397, 1399, 1400],
}
