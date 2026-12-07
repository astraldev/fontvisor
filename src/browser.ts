import type { FontLoader, FontRow } from '~/types'
import { fromCatalogue } from '#fonts/catalogue'
import { licenseOf } from '#fonts/license'
import { measure } from '#measure/measure'
import { OpentypeLoader } from '#fonts/loaders/opentype'
import { pairsFor } from '#match/pairs'

export { OpentypeLoader }
export type { FontLoader, FontRow, LoadedFont, LoadedGlyph, Pair, Pairs } from '~/types'

/**
 * Fetches the measured fonts, from the `fonts.json` next to this module unless `url` points
 * elsewhere, so the catalogue loads only on a page that matches fonts.
 */
export async function loadCatalogue(url = new URL('./fonts.json', import.meta.url)) {
  const response = await fetch(url)
  return fromCatalogue(await response.json())
}

type SuggestOptions = {
  /** How many fonts of each kind. @default PAIR_DEFAULTS.top */
  top?: number
  /** The parser that reads `bytes`, to swap in another. @default new OpentypeLoader() */
  loader?: FontLoader
}

/** The fonts of each other kind that pair with the font in `bytes`, best match first. */
export function suggestPairs(
  bytes: Uint8Array,
  catalogue: FontRow[],
  options: SuggestOptions = {},
) {
  const loader = options.loader ?? new OpentypeLoader()
  const font = loader.load(bytes)
  const name = font.familyName ?? 'Your font'
  const target = { name, license: licenseOf(font), ...measure(font) }
  return pairsFor(target, catalogue, { top: options.top })
}
