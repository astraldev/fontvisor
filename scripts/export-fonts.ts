import { toCatalogue } from '#fonts/catalogue'
import { PROVIDERS } from '#providers/registry'
import { FontDatabase } from '#store/font-database'
import { output } from '#utils/logger'

const destination = Bun.argv[2] ?? 'dist/fonts.json'

// Fonts from a local file are left out: their source is a path on someone's machine.
const providers = new Set(PROVIDERS.map(provider => provider.id))
const rows = new FontDatabase().all().filter(row => providers.has(row.source))
await Bun.write(destination, JSON.stringify(toCatalogue(rows)))
output.log(`exported ${rows.length} fonts to ${destination}`)
