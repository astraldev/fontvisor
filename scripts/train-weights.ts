import type { FontRow, Kind } from '~/types'
import { Comparison } from '#match/comparison'
import { FEATURES } from '#measure/features'
import { Fontshare } from '#providers/fontshare'
import { FontDatabase } from '#store/font-database'
import { output } from '#utils/logger'
import { SETS } from './site-sets'

type Group = 'same' | 'mono' | 'serif'
type Model = { bias: number, weights: number[] }
type Example = { group: Group, gaps: number[], good: number }
type Family = { designers: string[], latin: boolean }

const TRAINING = { cap: 3, negativesPerPair: 20, epochs: 3000, rate: 0.05, l2: 0.01, folds: 5 }

function group(a: Kind, b: Kind): Group {
  if (a === b) return 'same'
  return a === 'mono' || b === 'mono' ? 'mono' : 'serif'
}

function gaps(a: FontRow, b: FontRow): number[] {
  const gapOf = new Map(new Comparison(a, b).gaps.map(gap => [gap.feature.key, gap.gap]))
  return FEATURES.map(feature => Math.min(TRAINING.cap, Math.abs(gapOf.get(feature.key) ?? 0)))
}

function score(model: Model, x: number[]): number {
  return x.reduce((sum, gap, i) => sum + (model.weights[i] ?? 0) * gap, model.bias)
}

/** Logistic regression by full-batch gradient descent, with an L2 penalty on the weights. */
function fit(examples: Example[]): Model {
  const model: Model = { bias: 0, weights: FEATURES.map(() => 0) }
  for (let epoch = 0; epoch < TRAINING.epochs; epoch++) {
    const gradient = FEATURES.map(() => 0)
    let biasGradient = 0
    for (const { gaps: x, good } of examples) {
      const error = 1 / (1 + Math.exp(-score(model, x))) - good
      biasGradient += error
      x.forEach((gap, i) => (gradient[i] = (gradient[i] ?? 0) + error * gap))
    }
    model.bias -= (TRAINING.rate * biasGradient) / examples.length
    model.weights = model.weights.map((weight, i) =>
      weight - TRAINING.rate * ((gradient[i] ?? 0) / examples.length + TRAINING.l2 * weight))
  }
  return model
}

// Seeded, so every run samples the same negatives.
let seed = 1
const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646

const rows = new FontDatabase().all()
const byName = new Map(rows.map(row => [row.name, row]))

// Known good pairs: the site sets, then families sharing a first word and a designer.
type Metadata = { family: string, designers: string[], primaryScript?: string }
const metadata: { familyMetadataList: Metadata[] }
  = await (await fetch('https://fonts.google.com/metadata/fonts')).json()
const families = new Map<string, Family>()
for (const family of metadata.familyMetadataList) {
  families.set(family.family, { designers: family.designers, latin: !family.primaryScript })
}
for (const family of await new Fontshare().families()) {
  if (!families.has(family.name)) families.set(family.name, family)
}

const pairs: [FontRow, FontRow][] = []
for (const [, [anchor = '', ...partners]] of SETS) {
  for (const partner of partners) {
    const a = byName.get(anchor)
    const b = byName.get(partner)
    if (a && b) pairs.push([a, b])
  }
}
const byFirstWord = Map.groupBy(rows, row => row.name.split(' ')[0] ?? '')
for (const members of byFirstWord.values()) {
  for (const [i, a] of members.entries()) {
    for (const b of members.slice(i + 1)) {
      const fa = families.get(a.name)
      const fb = families.get(b.name)
      const shared = fa?.designers.some(d => fb?.designers.includes(d))
      const related = fa?.latin && fb?.latin && shared
      if (related) pairs.push([a, b])
    }
  }
}

const familyOf = (row: FontRow) => row.name.split(' ')[0] ?? ''
const foldOf = (name: string) =>
  [...name].reduce((sum, c) => sum + c.charCodeAt(0), 0) % TRAINING.folds

function examplesFor(trainPairs: [FontRow, FontRow][]): Map<Group, Example[]> {
  const examples = new Map<Group, Example[]>()
  const add = (a: FontRow, b: FontRow, good: number) => {
    const key = group(a.kind, b.kind)
    examples.set(key, [...examples.get(key) ?? [], { group: key, gaps: gaps(a, b), good }])
  }
  for (const [a, b] of trainPairs) {
    add(a, b, 1)
    const pool = rows.filter(row => row.kind === b.kind && familyOf(row) !== familyOf(a))
    for (let n = 0; n < TRAINING.negativesPerPair; n++) {
      const other = pool[Math.floor(random() * pool.length)]
      if (other) add(a, other, 0)
    }
  }
  return examples
}

function fitAll(trainPairs: [FontRow, FontRow][]): Map<Group, Model> {
  const models = new Map<Group, Model>()
  for (const [key, examples] of examplesFor(trainPairs)) models.set(key, fit(examples))
  return models
}

/** Rank of `b` among every stored font of its kind, scored against `a`. */
function rankOf(a: FontRow, b: FontRow, scoreOf: (a: FontRow, c: FontRow) => number): number {
  const target = scoreOf(a, b)
  const pool = rows.filter(row => row.kind === b.kind && row.name !== a.name)
  return pool.filter(row => scoreOf(a, row) > target)
    .length + 1
}

const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length
const spread = (values: number[]) =>
  Math.sqrt(mean(values.map(v => (v - mean(values)) ** 2)))

// Hold out whole families per fold, so a family's own pairs never train its test.
const learned: number[] = []
const today: number[] = []
const siteLearned: number[] = []
const siteToday: number[] = []
const sitePairs = new Set(pairs.slice(0, 27).map(([a, b]) => `${a.name}|${b.name}`))
for (let fold = 0; fold < TRAINING.folds; fold++) {
  const test = pairs.filter(([a]) => foldOf(familyOf(a)) === fold)
  const models = fitAll(pairs.filter(([a]) => foldOf(familyOf(a)) !== fold))
  const learnedScore = (a: FontRow, c: FontRow) => {
    const model = models.get(group(a.kind, c.kind))
    return model ? score(model, gaps(a, c)) : 0
  }
  const todayScore = (a: FontRow, c: FontRow) => new Comparison(a, c).percent
  const mrr = (scoreOf: typeof learnedScore) =>
    mean(test.map(([a, b]) => 1 / rankOf(a, b, scoreOf)))
  learned.push(mrr(learnedScore))
  today.push(mrr(todayScore))
  for (const [a, b] of test.filter(([a, b]) => sitePairs.has(`${a.name}|${b.name}`))) {
    siteLearned.push(rankOf(a, b, learnedScore))
    siteToday.push(rankOf(a, b, todayScore))
  }
}

const report = (name: string, values: number[]) =>
  `${name} MRR ${mean(values).toFixed(3)} ± ${spread(values).toFixed(3)}`
output.log(`${pairs.length} good pairs, ${TRAINING.folds} folds by family`)
output.log(report('today  ', today))
output.log(report('learned', learned))
output.log(`site pairs, held out: today ranks ${siteToday.join(' ')}`)
output.log(`                    learned ranks ${siteLearned.join(' ')}`)

const final = fitAll(pairs)
const lines = [...final].map(([key, model]) => {
  const weights = FEATURES.map((feature, i) =>
    `${feature.key}: ${(model.weights[i] ?? 0).toFixed(3)}`)
  return `  ${key}: { bias: ${model.bias.toFixed(3)}, weights: { ${weights.join(', ')} } },`
})
output.log(`\n${lines.join('\n')}`)
