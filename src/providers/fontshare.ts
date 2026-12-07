import type { FontProvider, ProviderFamily } from '~/types'
import { isRecord } from '#utils/is-record'

const FONTS_URL = 'https://api.fontshare.com/v2/fonts'
const CSS_URL = 'https://api.fontshare.com/v2/css'
const TEXT_CATEGORY = /\b(?:Sans|Serif|Slab)\b/

const SHAPE_CHANGED = 'Fontshare font list changed shape'

function designerName(designer: unknown): string {
  if (!isRecord(designer) || typeof designer.name !== 'string') throw new Error(SHAPE_CHANGED)
  return designer.name
}

function designerNames(designers: unknown): string[] {
  if (!Array.isArray(designers)) throw new Error(SHAPE_CHANGED)
  return designers.map(designerName)
}

/** Null for a family that is not a text face. Throws when an entry changed shape. */
function toFamily(entry: unknown): ProviderFamily | null {
  if (!isRecord(entry)) throw new Error(SHAPE_CHANGED)

  const { name, category, designers, script } = entry
  if (typeof name !== 'string' || typeof category !== 'string') throw new Error(SHAPE_CHANGED)
  const names = designerNames(designers)
  if (!TEXT_CATEGORY.test(category)) return null

  return { name, category, designers: names, latin: script === 'latin' }
}

export class Fontshare implements FontProvider {
  readonly id = 'fontshare'

  async families(): Promise<ProviderFamily[]> {
    const body: unknown = await (await fetch(FONTS_URL)).json()
    if (!isRecord(body) || !Array.isArray(body.fonts)) {
      throw new Error(SHAPE_CHANGED)
    }

    const entries: unknown[] = body.fonts
    return entries.map(toFamily).filter(family => family !== null)
  }

  async download(name: string): Promise<Uint8Array> {
    const css = await fetch(`${CSS_URL}?f[]=${this.slug(name)}@400`)
    const url = /url\('(\/\/[^']+\.woff2)'\)/.exec(await css.text())?.[1]
    if (!css.ok || !url) throw new Error(`Fontshare has no family "${name}"`)

    const file = await fetch(`https:${url}`)
    return new Uint8Array(await file.arrayBuffer())
  }

  specimen(name: string): string {
    return `https://www.fontshare.com/fonts/${this.slug(name)}`
  }

  private slug(name: string): string {
    return name.toLowerCase().replaceAll(' ', '-')
  }
}
