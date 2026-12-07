import { afterEach, describe, expect, it, vi } from 'vitest'
import { Fontshare } from '#providers/fontshare'
import { serveJson } from '#support/fetch'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('the Fontshare catalogue', () => {
  it('yields its text faces with designers, licenses and whether they are Latin', async () => {
    serveJson(() => ({
      fonts: [
        {
          name: 'Satoshi',
          category: 'Sans',
          script: 'latin',
          license_type: 'itf_ffl',
          designers: [{ name: 'Deni Anggara' }],
        },
        {
          name: 'Zodiak',
          category: 'Display',
          script: 'latin',
          license_type: 'itf_ffl',
          designers: [],
        },
      ],
    }))
    expect(await new Fontshare().families()).toEqual([
      {
        name: 'Satoshi',
        category: 'Sans',
        designers: ['Deni Anggara'],
        latin: true,
        license: 'ITF Free Font License',
      },
    ])
  })

  it('fails loudly when its shape changed, rather than syncing nothing', async () => {
    const designersAsText = {
      name: 'Satoshi',
      category: 'Sans',
      script: 'latin',
      license_type: 'itf_ffl',
      designers: 'Deni',
    }
    serveJson(() => ({ fonts: [designersAsText] }))
    await expect(new Fontshare().families()).rejects.toThrow(/changed shape/)
  })
})
