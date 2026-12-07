import type { FontRow, Kind, Pairs, Target } from '~/types'
import { Comparison } from './comparison'

/** In the order suggestions are listed. */
export const KINDS: Kind[] = ['mono', 'sans', 'serif']

/** The `top` fonts of each other kind that pair best with the target, best match first. */
export function pairsFor(
  target: Target,
  catalogue: FontRow[],
  options: { top: number },
): Pairs {
  const others = catalogue.filter(row => row.name !== target.name)
  const suggestions: Pairs['suggestions'] = {}

  for (const kind of KINDS.filter(kind => kind !== target.kind)) {
    const candidates = others.filter(row => row.kind === kind)
    suggestions[kind] = Comparison.rank(target.features, candidates)
      .slice(0, options.top)
      .map(match => ({
        name: match.candidate.name,
        match: Math.round(match.comparison.percent),
        license: match.candidate.license,
        differences: match.comparison.differences(0).slice(0, 2),
      }))
  }
  return { font: target.name, kind: target.kind, suggestions }
}
