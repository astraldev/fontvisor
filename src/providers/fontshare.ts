import * as v from 'valibot'
import type { FontProvider, ProviderFamily } from '~/types'

const FONTS_URL = 'https://api.fontshare.com/v2/fonts'
const CSS_URL = 'https://api.fontshare.com/v2/css'
const TEXT_CATEGORY = /\b(?:Sans|Serif|Slab)\b/

/** The fields this reads from Fontshare's font list. */
const FontList = v.object({
  fonts: v.array(v.object({
    name: v.string(),
    /** One or more categories, such as `Sans, Display`. */
    category: v.string(),
    script: v.string(),
    designers: v.array(v.object({ name: v.string() })),
  })),
})

export class Fontshare implements FontProvider {
  readonly id = 'fontshare'

  async families(): Promise<ProviderFamily[]> {
    const fontList = v.safeParse(FontList, await (await fetch(FONTS_URL)).json())
    if (!fontList.success) {
      throw new Error(`Fontshare font list changed shape: ${v.summarize(fontList.issues)}`)
    }

    return fontList.output.fonts
      .filter(font => TEXT_CATEGORY.test(font.category))
      .map(font => ({
        name: font.name,
        category: font.category,
        designers: font.designers.map(designer => designer.name),
        latin: font.script === 'latin',
      }))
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
