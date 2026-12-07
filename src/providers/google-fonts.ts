import type { FontProvider, ProviderFamily } from '~/types'
import { GLYPHS } from '#fonts/features'
import { isRecord } from '#utils/is-record'

const METADATA_URL = 'https://fonts.google.com/metadata/fonts'
const CSS_URL = 'https://fonts.googleapis.com/css2'
const TEXT_CATEGORIES = ['Sans Serif', 'Serif', 'Monospace']

const SHAPE_CHANGED = 'Google Fonts metadata changed shape'

/** Null for a family that is not a text face. Throws when an entry changed shape. */
function toFamily(entry: unknown): ProviderFamily | null {
  if (!isRecord(entry)) throw new Error(SHAPE_CHANGED)

  const { family, category, designers, primaryScript } = entry
  const named = typeof family === 'string' && typeof category === 'string'
  if (!named) throw new Error(SHAPE_CHANGED)
  if (!Array.isArray(designers)) throw new Error(SHAPE_CHANGED)

  const listed: unknown[] = designers
  const names = listed.filter(name => typeof name === 'string')
  if (names.length !== listed.length) throw new Error(SHAPE_CHANGED)
  if (!TEXT_CATEGORIES.includes(category)) return null

  return { name: family, category, designers: names, latin: !primaryScript }
}

export class GoogleFonts implements FontProvider {
  readonly id = 'google'

  async families(): Promise<ProviderFamily[]> {
    const body: unknown = await (await fetch(METADATA_URL)).json()
    if (!isRecord(body) || !Array.isArray(body.familyMetadataList)) {
      throw new Error(SHAPE_CHANGED)
    }

    const entries: unknown[] = body.familyMetadataList
    return entries.map(toFamily).filter(family => family !== null)
  }

  /** Cut down to the glyphs `measure` reads, so even a CJK family downloads in kilobytes. */
  async download(name: string): Promise<Uint8Array> {
    const query = new URLSearchParams({ family: `${name}:wght@400`, text: GLYPHS })
    // A non-browser User-Agent makes the CSS API answer with TrueType files.
    const css = await fetch(`${CSS_URL}?${query}`, { headers: { 'User-Agent': 'font-match' } })
    if (!css.ok) throw new Error(`Google Fonts has no family "${name}"`)

    const url = /url\((https:[^)]+)\)/.exec(await css.text())?.[1]
    if (!url) throw new Error(`Google Fonts returned no file for "${name}"`)

    const file = await fetch(url)
    return new Uint8Array(await file.arrayBuffer())
  }

  specimen(name: string): string {
    return `https://fonts.google.com/specimen/${name.replaceAll(' ', '+')}`
  }
}
