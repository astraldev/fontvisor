import { defu } from 'defu'
import type { ComparisonReport, FontRow, ReportOptions, Target } from '~/types'
import { Comparison } from './comparison'

export const REPORT_DEFAULTS: ReportOptions = {
  notableGap: 1.5,
  sharedGap: 0.5,
  alternatives: 3,
}

/** How well `second` pairs with `first`, and catalogue fonts that pair better. */
export function compareFonts(
  first: Target,
  second: Target,
  catalogue: FontRow[],
  options: Partial<ReportOptions> = {},
): ComparisonReport {
  const settings = defu(options, REPORT_DEFAULTS)
  const comparison = new Comparison(first.features, second.features)
  const others = catalogue.filter(row => row.name !== first.name && row.name !== second.name)
  const sameKind = others.filter(row => row.kind === second.kind)
  const alternatives = Comparison.rank(first.features, sameKind)
    .filter(match => match.comparison.percent > comparison.percent)
    .slice(0, settings.alternatives)

  return {
    fonts: [first, second].map(font => ({ name: font.name, license: font.license })),
    match: Math.round(comparison.percent),
    shared: comparison.shared(settings.sharedGap),
    unlike: comparison.differences(settings.notableGap),
    alternatives: alternatives.map(match => ({
      name: match.candidate.name,
      match: Math.round(match.comparison.percent),
      license: match.candidate.license,
    })),
  }
}
