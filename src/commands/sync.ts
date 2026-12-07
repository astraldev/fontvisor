import { styleText } from 'node:util'
import { defineCommand } from 'citty'
import type { FontProvider, ProviderFamily } from '~/types'
import { licenseOf } from '#fonts/license'
import { measure } from '#measure/measure'
import { FontkitLoader } from '#fonts/loaders/fontkit'
import { PROVIDERS } from '#providers/registry'
import { FontDatabase } from '#store/font-database'
import { output, notice } from '#utils/logger'

const CONCURRENCY = 8

async function store(db: FontDatabase, provider: FontProvider, family: ProviderFamily) {
  try {
    const font = new FontkitLoader().load(await provider.download(family.name))
    db.save({
      name: family.name,
      category: family.category,
      source: provider.id,
      license: family.license ?? licenseOf(font),
      measurement: measure(font),
    })
  }
  catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    notice.log(styleText('dim', `skipped ${family.name}: ${reason}`))
  }
}

export default defineCommand({
  meta: {
    name: 'sync',
    description: 'Download, measure and store every text family on Google Fonts and Fontshare',
  },
  async run() {
    const db = new FontDatabase()
    const seen = new Set<string>()

    for (const provider of PROVIDERS) {
      const families = await provider.families()
      const queue = families.filter(family => !seen.has(family.name))
      for (const family of queue) {
        seen.add(family.name)
      }

      const total = queue.length
      const worker = async () => {
        for (let family = queue.shift(); family; family = queue.shift()) {
          await store(db, provider, family)
        }
      }
      await Promise.all(Array.from({ length: CONCURRENCY }, worker))
      output.log(`measured ${total} families from ${provider.id}`)
    }
  },
})
