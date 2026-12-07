import { defu } from 'defu'
import type { FontRow, Kind, Pair, Pairs, Target } from '~/types'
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

function bestOfKind(
  target: Target,
  catalogue: FontRow[],
  kind: Kind,
  settings: PairOptions,
): Pair[] {
  const candidates = catalogue.filter(row => row.kind === kind && row.name !== target.name)
  const best = Comparison.rank(target.features, candidates).slice(0, settings.top)
  return best.map(match => toPair(match, settings))
}

/** The fonts of each other kind that pair best with the target, best match first. */
export function pairsFor(
  target: Target,
  catalogue: FontRow[],
  options: Partial<PairOptions> = {},
): Pairs {
  const settings = defu(options, PAIR_DEFAULTS)
  const suggestions: Pairs['suggestions'] = {}
  for (const kind of KINDS.filter(kind => kind !== target.kind)) {
    suggestions[kind] = bestOfKind(target, catalogue, kind, settings)
  }
  return { font: target.name, kind: target.kind, suggestions }
}

/** The fonts of one kind, which may be the target's own, that pair best with the target. */
export function pairsInKind(
  target: Target,
  catalogue: FontRow[],
  kind: Kind,
  options: Partial<PairOptions> = {},
): Pairs {
  const settings = defu(options, PAIR_DEFAULTS)
  const suggestions = { [kind]: bestOfKind(target, catalogue, kind, settings) }
  return { font: target.name, kind: target.kind, suggestions }
}
