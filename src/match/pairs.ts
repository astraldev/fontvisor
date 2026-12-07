import { defu } from 'defu'
import type { FontRow, Pair, Pairs, Target } from '~/types'
import { KINDS } from '#measure/measure'
import { Comparison } from './comparison'

export const PAIR_DEFAULTS = {
  /** How many fonts of each other kind to suggest. */
  top: 3,
  /** How many of each suggestion's largest differences to name. */
  differences: 2,
}

type PairOptions = typeof PAIR_DEFAULTS
type Match = { candidate: FontRow, comparison: Comparison }

function toPair(match: Match, settings: PairOptions): Pair {
  return {
    name: match.candidate.name,
    match: Math.round(match.comparison.percent),
    license: match.candidate.license,
    differences: match.comparison.largestDifferences(settings.differences),
  }
}

/** The fonts of each other kind that pair best with the target, best match first. */
export function pairsFor(
  target: Target,
  catalogue: FontRow[],
  options: Partial<PairOptions> = {},
): Pairs {
  const settings = defu(options, PAIR_DEFAULTS)
  const others = catalogue.filter(row => row.name !== target.name)
  const suggestions: Pairs['suggestions'] = {}

  for (const kind of KINDS.filter(kind => kind !== target.kind)) {
    const candidates = others.filter(row => row.kind === kind)
    const best = Comparison.rank(target.features, candidates).slice(0, settings.top)
    suggestions[kind] = best.map(match => toPair(match, settings))
  }
  return { font: target.name, kind: target.kind, suggestions }
}
