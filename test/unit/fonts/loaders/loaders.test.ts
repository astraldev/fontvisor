import { describe, expect, it } from 'vitest'
import { FEATURES } from '#measure/features'
import { licenseOf } from '#fonts/license'
import { FontkitLoader } from '#fonts/loaders/fontkit'
import { OpentypeLoader } from '#fonts/loaders/opentype'
import { measure } from '#measure/measure'
import { fixtureBytes } from '#support/fonts'

describe('the two font loaders', () => {
  it('read every fixture the same, so the browser matches as the CLI does', () => {
    const files = [
      'lato/Lato-Regular.ttf',
      'AnonymousPro-Regular.ttf',
      'CrimsonText-Regular.ttf',
      'Inconsolata-Variable.ttf',
    ]
    for (const file of files) {
      const byFontkit = new FontkitLoader().load(fixtureBytes(file))
      const byOpentype = new OpentypeLoader().load(fixtureBytes(file))
      const fontkit = measure(byFontkit)
      const opentype = measure(byOpentype)

      expect(opentype.kind).toBe(fontkit.kind)
      expect(licenseOf(byOpentype)).toBe(licenseOf(byFontkit))
      for (const feature of FEATURES) {
        expect(opentype.features[feature.key]).toBeCloseTo(fontkit.features[feature.key], 6)
      }
    }
  })
})
