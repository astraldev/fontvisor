import { describe, expect, it } from 'vitest'
import { measure } from '#fonts/measure'
import { openFont } from '#fonts/open'
import { fixtureBytes, fixtureFont } from '#support/fonts'

const measured = (file: string) => measure(fixtureFont(file))

describe('measuring a font', () => {
  it('tells a sans, a mono and a serif apart', () => {
    expect(measured('lato/Lato-Regular.ttf').kind).toBe('sans')
    expect(measured('AnonymousPro-Regular.ttf').kind).toBe('mono')
    expect(measured('CrimsonText-Regular.ttf').kind).toBe('serif')
  })

  it('reads a bold as heavier and a serif as higher in contrast', () => {
    const regular = measured('lato/Lato-Regular.ttf').features
    const bold = measured('lato/Lato-Bold.ttf').features
    const serif = measured('CrimsonText-Regular.ttf').features
    expect(bold.stem).toBeGreaterThan(regular.stem)
    expect(serif.contrast).toBeLessThan(regular.contrast)
  })

  it('fails with a message, not a crash in the font parser, when letters are missing', () => {
    const empty = openFont(fixtureBytes('lato/Lato-Regular.ttf')).createSubset().encode()
    expect(() => measure(openFont(new Uint8Array(empty)))).toThrow(/has no character map/)
  })
})
