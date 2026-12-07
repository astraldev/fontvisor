import { afterEach, describe, expect, it, vi } from 'vitest'
import { GoogleFonts } from '#providers/google-fonts'
import { serveJson } from '#support/fetch'

const families = [
  {
    family: 'Lato',
    category: 'Sans Serif',
    designers: ['Lukasz Dziedzic'],
    primaryScript: '',
  },
  { family: 'Noto Sans Arabic', category: 'Sans Serif', designers: [], primaryScript: 'Arab' },
  { family: 'Lobster', category: 'Display', designers: [], primaryScript: '' },
]

/** The metadata, and a google/fonts repository holding only Lato, in its `ofl` folder. */
function catalogue(url: string): unknown {
  if (url.endsWith('/trees/main')) return { tree: [{ path: 'ofl', sha: 'ofl-tree' }] }
  if (url.endsWith('/trees/ofl-tree')) return { tree: [{ path: 'lato', sha: 'lato-tree' }] }
  return { familyMetadataList: families }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('the Google Fonts catalogue', () => {
  it('yields its text faces with designers, licenses and whether they are Latin', async () => {
    serveJson(catalogue)
    expect(await new GoogleFonts().families()).toEqual([
      {
        name: 'Lato',
        category: 'Sans Serif',
        designers: ['Lukasz Dziedzic'],
        latin: true,
        license: 'OFL',
      },
      {
        name: 'Noto Sans Arabic',
        category: 'Sans Serif',
        designers: [],
        latin: false,
        license: null,
      },
    ])
  })

  it('fails loudly when its shape changed, rather than syncing nothing', async () => {
    serveJson(() => ({ familyMetadataList: [{ name: 'Lato' }] }))
    await expect(new GoogleFonts().families()).rejects.toThrow(/changed shape/)
  })
})
