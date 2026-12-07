import type { FeatureDefinition, Features, Gap } from '~/types'
import { FEATURES } from '#measure/features'

/**
 * The gap between two fonts on each feature, in tolerances, and a match percentage of
 * e^-(average gap): 100% when they measure the same, 37% when one tolerance apart on average.
 */
export class Comparison {
  readonly gaps: Gap[]
  readonly percent: number

  constructor(first: Features, second: Features) {
    const gapOf = (feature: FeatureDefinition) => {
      const difference = first[feature.key] - second[feature.key]
      return { feature, gap: difference / feature.tolerance }
    }
    this.gaps = FEATURES.map(gapOf)

    const total = this.gaps.reduce((sum, gap) => sum + Math.abs(gap.gap), 0)
    this.percent = 100 * Math.exp(-total / this.gaps.length)
  }

  /** Compares the target with every candidate, best match first. */
  static rank<T extends Features>(target: Features, candidates: T[]) {
    const matches = candidates.map(candidate => ({
      candidate,
      comparison: new Comparison(target, candidate),
    }))
    return matches.sort((a, b) => b.comparison.percent - a.comparison.percent)
  }

  /** The names of the features less than `most` tolerances apart. */
  shared(most: number): string[] {
    const close = this.gaps.filter(gap => Math.abs(gap.gap) < most)
    return close.map(gap => gap.feature.name)
  }

  /** Features at least `least` apart, largest first, worded as how the second font looks. */
  differences(least: number): string[] {
    const apart = this.gaps.filter(gap => Math.abs(gap.gap) >= least)
    const largestFirst = apart.toSorted((a, b) => Math.abs(b.gap) - Math.abs(a.gap))
    return largestFirst.map(gap => (gap.gap < 0 ? gap.feature.more : gap.feature.less))
  }

  /** The `count` largest differences, whatever their size, worded as the second font looks. */
  largestDifferences(count: number): string[] {
    return this.differences(0).slice(0, count)
  }
}
