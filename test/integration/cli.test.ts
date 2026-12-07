import { Database } from 'bun:sqlite'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { ComparisonReport, Pairs } from '~/types'
import { json, run } from '#support/cli'
import { copyDatabase } from '#support/database'
import { fixturePath } from '#support/paths'
import { temporaryFolder } from '#support/temp'

let db: string

beforeAll(() => {
  db = copyDatabase()
})

const compare = (a: string, b: string) => json<ComparisonReport>(['compare', a, b], { db })
const suggest = (font: string, ...more: string[]) =>
  json<Pairs>(['suggest', font, ...more], { db })

describe('comparing two fonts', () => {
  it('scores a sans higher with its family\'s mono than with an unrelated one', async () => {
    const own = await compare('IBM Plex Sans', 'IBM Plex Mono')
    const unrelated = await compare('IBM Plex Sans', 'Major Mono Display')
    expect(own.match).toBeGreaterThan(80)
    expect(own.match).toBeGreaterThan(unrelated.match)
  })

  it('offers up to 3 alternatives, each above the pair, none for a perfect one', async () => {
    const loose = await compare('Montserrat', 'JetBrains Mono')
    expect(loose.alternatives.length).toBeGreaterThan(0)
    expect(loose.alternatives.length).toBeLessThanOrEqual(3)
    for (const font of loose.alternatives) {
      expect(font.match).toBeGreaterThan(loose.match)
    }

    expect((await compare('Ubuntu', 'Ubuntu')).alternatives).toEqual([])
  })

  it('prints no alternatives line at all with --alternatives 0', async () => {
    const args = ['compare', 'Inter', 'Playfair Display', '--alternatives', '0']
    const result = await run(args, { db })
    expect(result.code).toBe(0)
    expect(result.stdout).not.toContain('pairs better')
  })

  it('takes the second font with --to, and asks for it when it is missing', async () => {
    const named = await json<ComparisonReport>(['compare', 'Inter', '--to', 'Roboto'], { db })
    expect(named).toEqual(await compare('Inter', 'Roboto'))

    const missing = await run(['compare', 'Inter'], { db })
    expect(missing.code).toBe(1)
    expect(missing.stderr).toContain('Name a second font, as in compare Inter --to Roboto')
  })
})

describe('suggesting pairs for a font', () => {
  it('offers 3 fonts of each other kind, best match first', async () => {
    const forSans = await suggest('Montserrat')
    const forMono = await suggest('JetBrains Mono')
    expect(Object.keys(forSans.suggestions).toSorted()).toEqual(['mono', 'serif'])
    expect(Object.keys(forMono.suggestions).toSorted()).toEqual(['sans', 'serif'])

    for (const list of Object.values(forSans.suggestions)) {
      const matches = list.map(font => font.match)
      expect(matches).toHaveLength(3)
      expect(matches).toEqual(matches.toSorted((a, b) => b - a))
    }
  })

  it('offers --top fonts of each kind, from 1 to 50 and nothing else', async () => {
    const seven = await suggest('Montserrat', '--top', '7')
    for (const list of Object.values(seven.suggestions)) {
      expect(list).toHaveLength(7)
    }

    for (const top of ['0', '51', '2.5']) {
      const result = await run(['suggest', 'Montserrat', '--top', top], { db })
      expect(result.code).not.toBe(0)
    }
  })
})

describe('pairing a font with fonts of one kind', () => {
  const pair = (font: string, ...more: string[]) =>
    json<Pairs>(['pair', font, ...more], { db })

  it('lists 5 fonts of its own kind, best match first, never the font itself', async () => {
    const pairs = await pair('Montserrat')
    expect(Object.keys(pairs.suggestions)).toEqual(['sans'])

    const list = pairs.suggestions.sans ?? []
    const matches = list.map(font => font.match)
    expect(matches).toHaveLength(5)
    expect(matches).toEqual(matches.toSorted((a, b) => b - a))
    expect(list.map(font => font.name)).not.toContain('Montserrat')
  })

  it('lists another kind with --kind, and rejects a kind that does not exist', async () => {
    const serifs = await pair('Montserrat', '--kind', 'serif', '--top', '2')
    expect(Object.keys(serifs.suggestions)).toEqual(['serif'])
    expect(serifs.suggestions.serif).toHaveLength(2)

    const result = await run(['pair', 'Montserrat', '--kind', 'slab'], { db })
    expect(result.code).not.toBe(0)
    expect(result.stderr.trim()).toBe('error: --kind must be one of mono, sans, serif')
  })

  it('takes --top from 1 to 50 and nothing else', async () => {
    for (const top of ['0', '51', '2.5']) {
      const result = await run(['pair', 'Montserrat', '--top', top], { db })
      expect(result.code).not.toBe(0)
      expect(result.stderr.trim()).toBe('error: --top must be a whole number from 1 to 50')
    }
  })
})

describe('listing the stored fonts', () => {
  type Listed = { name: string, kind: string, license: string | null }
  const list = (...args: string[]) => json<Listed[]>(['list', ...args], { db })

  it('lists a named font first, then 5 of each kind that pair with it', async () => {
    const related = await list('Montserrat')
    expect(related[0]?.name).toBe('Montserrat')
    const kinds = related.slice(1).map(font => font.kind)
    const five = (kind: string) => Array.from({ length: 5 }, () => kind)
    expect(kinds).toEqual([...five('sans'), ...five('mono'), ...five('serif')])
  })

  it('ranks only the --kind and --license fonts that pair with the named font', async () => {
    const serifs = await list('Montserrat', '--kind', 'serif', '--license', 'ofl')
    expect(serifs).toHaveLength(5)
    expect(serifs.every(font => font.kind === 'serif' && font.license === 'OFL')).toBe(true)
  })

  it('writes the same fonts to --html', async () => {
    const page = join(temporaryFolder(), 'monos.html')
    const monos = await list('Montserrat', '--kind', 'mono')
    await run(['list', 'Montserrat', '--kind', 'mono', '--html', page], { db })
    const html = await Bun.file(page).text()
    for (const font of monos) {
      expect(html).toContain(font.name)
    }
  })
})

describe('naming a font loosely', () => {
  it('reads any letter case as the same font, without a question', async () => {
    const result = await run(['suggest', 'jetbrains mono', '--json'], { db })
    const pairs: Pairs = JSON.parse(result.stdout)
    expect(pairs.font).toBe('JetBrains Mono')
    expect(result.stderr).toBe('')
  })

  it('reads a misspelt or partial name as the closest font and asks about it', async () => {
    const misspelt = await run(['suggest', 'Montserat', '--json'], { db })
    const partial = await run(['suggest', 'plex mono', '--json'], { db })
    const pairs: Pairs = JSON.parse(misspelt.stdout)
    expect(pairs.font).toBe('Montserrat')
    expect(misspelt.stderr.trim()).toBe('Did you mean Montserrat?')
    expect(partial.stderr.trim()).toBe('Did you mean IBM Plex Mono?')
  })

  it('fails in one line on a name like no font', async () => {
    const result = await run(['suggest', 'xqzvwkjh'], { db })
    expect(result.code).not.toBe(0)
    expect(result.stderr.trim()).toBe('error: No font named "xqzvwkjh"')
  })
})

describe('naming a font by its files', () => {
  it('reads a folder of faces as its regular face', async () => {
    const folder = await compare(fixturePath('lato'), 'Montserrat')
    const regular = await compare(fixturePath('lato/Lato-Regular.ttf'), 'Montserrat')
    expect(regular.fonts[0]?.name).toBe('Lato')
    expect(folder).toEqual(regular)
  })

  it('finds a font stored with add by its family name', async () => {
    const own = copyDatabase()
    const sqlite = new Database(own)
    sqlite.run('DELETE FROM font WHERE name = ?', ['Gafata'])
    sqlite.close()

    await run(['add', fixturePath('Gafata-Regular.ttf')], { db: own })
    const dead = 'http://127.0.0.1:9'
    const offline = { HTTPS_PROXY: dead, HTTP_PROXY: dead }
    const result = await run(['suggest', 'gafata', '--json'], { db: own, env: offline })
    const pairs: Pairs = JSON.parse(result.stdout)
    expect(pairs.font).toBe('Gafata')
  })
})

describe('the output', () => {
  it('is one line of JSON, whole matches and licenses, with --json or under CI', async () => {
    const flagged = await run(['compare', 'Montserrat', 'JetBrains Mono', '--json'], { db })
    const inCi = await run(
      ['compare', 'Montserrat', 'JetBrains Mono'],
      { db, env: { CI: 'true' } },
    )
    expect(flagged.stdout.trimEnd().split('\n')).toHaveLength(1)
    expect(inCi.stdout).toBe(flagged.stdout)

    const parsed: ComparisonReport = JSON.parse(flagged.stdout)
    expect(Number.isInteger(parsed.match)).toBe(true)
    expect(parsed.fonts.map(font => font.license)).toEqual(['OFL', 'OFL'])
  })

  it('links font names to their specimen pages where the terminal can', async () => {
    const result = await run(['suggest', 'Montserrat'], { db, env: { FORCE_HYPERLINK: '1' } })
    expect(result.stdout).toContain('\u001B]8;;https://fonts.google.com/specimen/')
  })
})
