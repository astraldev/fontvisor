import { afterEach, describe, expect, it, vi } from 'vitest'
import { Fontshare } from '#providers/fontshare'
import { serveJson } from '#support/fetch'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('the Fontshare catalogue', () => {
  it('yields its text faces with their designers and whether they are Latin', async () => {
    serveJson({
      fonts: [
        {
          name: 'Satoshi',
          category: 'Sans',
          script: 'latin',
          designers: [{ name: 'Deni Anggara' }],
        },
        { name: 'Zodiak', category: 'Display', script: 'latin', designers: [] },
      ],
    })
    expect(await new Fontshare().families()).toEqual([
      { name: 'Satoshi', category: 'Sans', designers: ['Deni Anggara'], latin: true },
    ])
  })

  it('fails loudly when its shape changed, rather than syncing nothing', async () => {
    const designersAsText = {
      name: 'Satoshi',
      category: 'Sans',
      script: 'latin',
      designers: 'Deni',
    }
    serveJson({ fonts: [designersAsText] })
    await expect(new Fontshare().families()).rejects.toThrow(/changed shape/)
  })
})
