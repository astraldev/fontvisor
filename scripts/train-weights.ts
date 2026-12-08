import type { FontRow, Kind } from '~/types'
import { Comparison } from '#match/comparison'
import { FEATURES } from '#measure/features'
import { Fontshare } from '#providers/fontshare'
import { FontDatabase } from '#store/font-database'
import { output } from '#utils/logger'
import { SETS } from './site-sets'

type Group = 'same' | 'mono' | 'serif'
type Pair = { a: FontRow, b: FontRow, weight: number }
type Family = { designers: string[], latin: boolean }
type Metadata = { family: string, designers: string[], primaryScript?: string }

const TRAINING = {
  cap: 3,
  sitePairWeight: 10,
  negatives: 30,
  hardPool: 30,
  epochs: 40,
  rate: 0.01,
  l2: 1,
  folds: 5,
}

function group(a: Kind, b: Kind): Group {
  if (a === b) return 'same'
  return a === 'mono' || b === 'mono' ? 'mono' : 'serif'
}

/** Per feature, the capped gap in tolerances and its square. */
function inputs(a: FontRow, b: FontRow): number[] {
  return FEATURES.flatMap((feature) => {
    const difference = Math.abs(a[feature.key] - b[feature.key])
    const gap = Math.min(TRAINING.cap, difference / feature.tolerance)
    return [gap, gap * gap]
  })
}

const score = (weights: number[], x: number[]) =>
  x.reduce((sum, value, i) => sum + (weights[i] ?? 0) * value, 0)

// Seeded, so every run samples the same negatives.
let seed = 1
const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
const pick = <T>(items: T[]) => items[Math.floor(random() * items.length)]

const rows = new FontDatabase().all()
const byName = new Map(rows.map(row => [row.name, row]))
const familyOf = (row: FontRow) => row.name.split(' ')[0] ?? ''
const today = (a: FontRow, c: FontRow) => new Comparison(a, c).percent

/**
 * Pairwise ranking: for a good pair (a, b) and a bad candidate c for a, raise the score of b
 * over c. Half the bad candidates are fonts today's formula ranks highest for a.
 */
function fit(pairs: Pair[]): Map<Group, number[]> {
  // Start at today's formula, -1 per gap, and pull back toward it.
  const prior = FEATURES.flatMap(() => [-1, 0])
  const models = new Map<Group, number[]>()
  const triples = pairs.flatMap(({ a, b, weight }) => {
    const pool = rows.filter(row => row.kind === b.kind && familyOf(row) !== familyOf(a))
    const hard = pool.map(row => ({ row, match: today(a, row) }))
      .sort((x, y) => y.match - x.match).slice(0, TRAINING.hardPool).map(({ row }) => row)
    const good = inputs(a, b)
    return Array.from({ length: TRAINING.negatives }, (_, n) => {
      const c = pick(n % 2 ? hard : pool)
      return c && { key: group(a.kind, b.kind), good, bad: inputs(a, c), weight }
    }).filter(triple => triple !== undefined)
  })
  for (let epoch = 0; epoch < TRAINING.epochs; epoch++) {
    for (const { key, good, bad, weight } of triples) {
      const weights = models.get(key) ?? [...prior]
      const margin = score(weights, good) - score(weights, bad)
      const step = TRAINING.rate * weight / (1 + Math.exp(margin))
      models.set(key, weights.map((w, i) =>
        w + step * ((good[i] ?? 0) - (bad[i] ?? 0))
        - TRAINING.rate * TRAINING.l2 * (w - (prior[i] ?? 0))))
    }
  }
  return models
}

// Known good pairs: the site sets, then families sharing a first word and a designer.
const metadata: { familyMetadataList: Metadata[] }
  = await (await fetch('https://fonts.google.com/metadata/fonts')).json()
const families = new Map<string, Family>()
for (const family of metadata.familyMetadataList) {
  families.set(family.family, { designers: family.designers, latin: !family.primaryScript })
}
for (const family of await new Fontshare().families()) {
  if (!families.has(family.name)) families.set(family.name, family)
}

const pairs: Pair[] = []
for (const [, [anchor = '', ...partners]] of SETS) {
  for (const partner of partners) {
    const a = byName.get(anchor)
    const b = byName.get(partner)
    if (a && b) pairs.push({ a, b, weight: TRAINING.sitePairWeight })
  }
}
const siteCount = pairs.length
for (const members of Map.groupBy(rows, familyOf).values()) {
  for (const [i, a] of members.entries()) {
    for (const b of members.slice(i + 1)) {
      const fa = families.get(a.name)
      const fb = families.get(b.name)
      const shared = fa?.designers.some(d => fb?.designers.includes(d))
      if (fa?.latin && fb?.latin && shared) pairs.push({ a, b, weight: 1 })
    }
  }
}

/** Rank of `b` among every stored font of its kind, scored against `a`. */
function rankOf(a: FontRow, b: FontRow, scoreOf: (a: FontRow, c: FontRow) => number): number {
  const target = scoreOf(a, b)
  const pool = rows.filter(row => row.kind === b.kind && row.name !== a.name)
  return pool.filter(row => scoreOf(a, row) > target).length + 1
}

const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length
const spread = (values: number[]) =>
  Math.sqrt(mean(values.map(v => (v - mean(values)) ** 2)))
const foldOf = (row: FontRow) =>
  [...familyOf(row)].reduce((sum, c) => sum + c.charCodeAt(0), 0) % TRAINING.folds

// Hold out whole families per fold, so a family's own pairs never train its test.
const results = { today: [] as number[], learned: [] as number[] }
const siteRanks = { today: [] as number[], learned: [] as number[] }
for (let fold = 0; fold < TRAINING.folds; fold++) {
  const models = fit(pairs.filter(pair => foldOf(pair.a) !== fold))
  const learned = (a: FontRow, c: FontRow) =>
    score(models.get(group(a.kind, c.kind)) ?? [], inputs(a, c))
  const test = pairs.filter(pair => foldOf(pair.a) === fold)
  for (const [name, scoreOf] of [['today', today], ['learned', learned]] as const) {
    results[name].push(mean(test.map(({ a, b }) => 1 / rankOf(a, b, scoreOf))))
    const sites = test.filter(pair => pairs.indexOf(pair) < siteCount)
    siteRanks[name].push(...sites.map(({ a, b }) => rankOf(a, b, scoreOf)))
  }
}

output.log(`${pairs.length} good pairs, ${TRAINING.folds} folds by family`)
for (const name of ['today', 'learned'] as const) {
  const mrr = `MRR ${mean(results[name]).toFixed(3)} ± ${spread(results[name]).toFixed(3)}`
  const sites = siteRanks[name]
  const siteMrr = mean(sites.map(rank => 1 / rank)).toFixed(3)
  output.log(`${name.padEnd(7)} ${mrr}  site MRR ${siteMrr}  site ranks ${sites.join(' ')}`)
}
