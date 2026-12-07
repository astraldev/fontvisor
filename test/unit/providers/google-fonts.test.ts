import { afterEach, describe, expect, it, vi } from 'vitest'
import { GoogleFonts } from '#providers/google-fonts'

const serve = (body: unknown) => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body))))
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('the Google Fonts catalogue', () => {
  it('yields its text faces with their designers and whether they are Latin', async () => {
    serve({
      familyMetadataList: [
        {
          family: 'Lato',
          category: 'Sans Serif',
          designers: ['Lukasz Dziedzic'],
          primaryScript: '',
        },
        {
          family: 'Noto Sans Arabic',
          category: 'Sans Serif',
          designers: [],
          primaryScript: 'Arab',
        },
        { family: 'Lobster', category: 'Display', designers: [], primaryScript: '' },
      ],
    })
    expect(await new GoogleFonts().families()).toEqual([
      { name: 'Lato', category: 'Sans Serif', designers: ['Lukasz Dziedzic'], latin: true },
      { name: 'Noto Sans Arabic', category: 'Sans Serif', designers: [], latin: false },
    ])
  })

  it('fails loudly when its shape changed, rather than syncing nothing', async () => {
    serve({ familyMetadataList: [{ name: 'Lato' }] })
    await expect(new GoogleFonts().families()).rejects.toThrow(/changed shape/)
  })
})
