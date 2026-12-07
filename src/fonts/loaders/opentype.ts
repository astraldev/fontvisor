import { parse, type PathCommand } from 'opentype.js'
import type { FontLoader, GlyphCommand, LoadedFont } from '~/types'
import * as v from 'valibot'

const PLATFORMS = ['windows', 'macintosh']

/** opentype.js 2.0's name records: platform, then record name, then language. */
const LanguageNames = v.record(v.string(), v.string())
const NameRecords = v.record(v.string(), v.record(v.string(), LanguageNames))

/**
 * Reads TrueType, OpenType and WOFF files with the smaller opentype.js: the browser's loader.
 * A variable font is read at its default instance, which opentype.js cannot change.
 */
export class OpentypeLoader implements FontLoader {
  private static toCommand(command: PathCommand): GlyphCommand {
    if (command.type === 'M') return { type: 'move', x: command.x, y: command.y }
    if (command.type === 'L') return { type: 'line', x: command.x, y: command.y }
    if (command.type === 'Q') {
      return { type: 'quadratic', cx: command.x1, cy: command.y1, x: command.x, y: command.y }
    }
    if (command.type === 'C') {
      const { x1, y1, x2, y2, x, y } = command
      return { type: 'cubic', c1x: x1, c1y: y1, c2x: x2, c2y: y2, x, y }
    }
    return { type: 'close' }
  }

  /** An English name record, Windows records first: `getEnglishName` reads only Mac ones. */
  private static englishName(names: unknown, key: string): string | null {
    const records = v.parse(NameRecords, names)
    for (const platform of PLATFORMS) {
      const english = records[platform]?.[key]?.en
      if (english) return english
    }
    return null
  }

  load(bytes: Uint8Array): LoadedFont {
    // A buffer of its own, since `bytes` may be a view into a larger one.
    const fontBuffer = new Uint8Array(bytes).buffer
    const font = parse(fontBuffer)
    const name = (key: string) => OpentypeLoader.englishName(font.names, key)
    const familyName = name('fontFamily')
    const weight: unknown = font.tables.os2?.usWeightClass
    const italicAngle: unknown = font.tables.post?.italicAngle
    if (typeof weight !== 'number' || typeof italicAngle !== 'number') {
      throw new Error(`${familyName ?? 'This font'} has no OS/2 or post table`)
    }

    return {
      familyName,
      fullName: name('fullName'),
      unitsPerEm: font.unitsPerEm,
      weight,
      italic: italicAngle !== 0,
      licenseText: [name('licenseURL'), name('license')].join(' '),
      glyph(character) {
        const found = font.charToGlyph(character)
        if (found.index === 0) return null
        if (found.advanceWidth === undefined) {
          throw new Error(`${familyName ?? 'This font'} gives "${character}" no advance width`)
        }
        const commands = found.path.commands.map(OpentypeLoader.toCommand)
        return { advanceWidth: found.advanceWidth, commands }
      },
    }
  }
}
