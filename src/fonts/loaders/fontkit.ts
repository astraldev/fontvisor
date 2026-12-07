import { create, type Font } from 'fontkit'
import type { FontLoader, GlyphCommand, LoadedFont } from '~/types'

export const REGULAR_WEIGHT = 400

/** Reads every format fontkit knows, WOFF2 and collections included: the CLI's loader. */
export class FontkitLoader implements FontLoader {
  /** A collection's first face, and a variable font set to weight 400. */
  private static regularFace(bytes: Uint8Array): Font {
    const opened = create(bytes)
    const font = 'fonts' in opened ? opened.fonts[0] : opened
    if (!font) throw new Error('Font collection is empty')

    const weight = font.variationAxes.wght
    if (!weight) return font
    const regular = Math.min(weight.max, Math.max(weight.min, REGULAR_WEIGHT))
    return font.getVariation({ wght: regular })
  }

  private static toCommand(command: { command: string, args: number[] }): GlyphCommand {
    const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0] = command.args
    if (command.command === 'moveTo') return { type: 'move', x: a, y: b }
    if (command.command === 'lineTo') return { type: 'line', x: a, y: b }
    if (command.command === 'quadraticCurveTo') {
      return { type: 'quadratic', cx: a, cy: b, x: c, y: d }
    }
    if (command.command === 'bezierCurveTo') {
      return { type: 'cubic', c1x: a, c1y: b, c2x: c, c2y: d, x: e, y: f }
    }
    return { type: 'close' }
  }

  load(bytes: Uint8Array): LoadedFont {
    const font = FontkitLoader.regularFace(bytes)
    return {
      familyName: font.familyName || null,
      fullName: font.fullName || null,
      unitsPerEm: font.unitsPerEm,
      weight: font['OS/2'].usWeightClass,
      italic: font.italicAngle !== 0,
      licenseText: [font.getName('licenseURL', 'en'), font.getName('license', 'en')].join(' '),
      glyph(character) {
        let found
        try {
          found = font.glyphForCodePoint(character.codePointAt(0) ?? 0)
        }
        catch {
          throw new Error(`${font.familyName || 'This font'} has no character map`)
        }
        if (found.id === 0) return null
        const commands = found.path.commands.map(FontkitLoader.toCommand)
        return { advanceWidth: found.advanceWidth, commands }
      },
    }
  }
}
