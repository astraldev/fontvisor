import type { FontRow, ProviderFamily } from '~/types'
import { Comparison } from '#match/comparison'
import { PROVIDERS } from '#providers/registry'
import { FontDatabase } from '#store/font-database'
import { output } from '#utils/logger'

// Ranks each face's own-family mono among all monos.
const families = new Map<string, ProviderFamily>()
for (const provider of PROVIDERS) {
  for (const family of await provider.families()) {
    families.set(family.name, family)
  }
}

const rows = new FontDatabase().all()
const monos = rows.filter(row => row.kind === 'mono')
// One family: the same first word, a designer in common, and both Latin.
const sameFamily = (a: ProviderFamily, b: ProviderFamily) =>
  a.latin && b.latin
  && a.name.split(' ')[0] === b.name.split(' ')[0]
  && a.designers.some(designer => b.designers.includes(designer))

const places: number[] = []
for (const face of rows.filter(row => row.kind !== 'mono')) {
  const faceFamily = families.get(face.name)
  if (!faceFamily) continue

  const ownMono = (mono: FontRow) => {
    const monoFamily = families.get(mono.name)
    return monoFamily !== undefined && sameFamily(faceFamily, monoFamily)
  }
  const own = monos.filter(ownMono).map(mono => mono.name)
  if (!own.length) continue

  const order = Comparison.rank(face, monos).map(match => match.candidate.name)
  const place = Math.min(...own.map(name => order.indexOf(name) + 1))
  places.push(place)
  const columns = [String(place).padStart(3), face.name.padEnd(28), face.kind.padEnd(5)]
  output.log(`${columns.join('  ')} → ${own.join(' / ')}`)
}

const within = (n: number) => `${places.filter(place => place <= n).length}/${places.length}`
const reciprocal = places.reduce((sum, place) => sum + 1 / place, 0) / places.length
const ranks = `own mono first: ${within(1)}, top 3: ${within(3)}, top 5: ${within(5)}`
output.log(`\n${ranks}, MRR ${reciprocal.toFixed(2)}, of ${monos.length} monos`)
