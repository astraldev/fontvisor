import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'
import { loadCatalogue, suggestPairs } from '~/browser'
import { fixtureBytes } from '#support/fonts'
import { root } from '#support/paths'
import { temporaryFolder } from '#support/temp'

describe('a web page matching a visitor\'s font', () => {
  it('suggests pairs from the published catalogue, as the CLI does', async () => {
    const file = join(temporaryFolder(), 'fonts.json')
    Bun.spawnSync(['bun', 'scripts/export-fonts.ts', file], { cwd: root })

    const catalogue = await loadCatalogue(pathToFileURL(file))
    const pairs = suggestPairs(fixtureBytes('lato/Lato-Regular.ttf'), catalogue)
    expect(pairs.kind).toBe('sans')
    expect(Object.keys(pairs.suggestions).toSorted()).toEqual(['mono', 'serif'])
    expect(pairs.suggestions.mono).toHaveLength(3)
  })
})
