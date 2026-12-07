import { describe, expect, it } from 'vitest'
import { Comparison } from '#match/comparison'
import { FEATURES } from '#measure/features'
import { measure } from '#measure/measure'
import type { Feature, Features } from '~/types'
import { fixtureFont } from '#support/fonts'

const lato = measure(fixtureFont('lato/Lato-Regular.ttf')).features

/** Lato with each listed feature moved by that many of its tolerances. */
const latoMoved = (moves: Partial<Record<Feature, number>>): Features => {
  const moved = { ...lato }
  for (const feature of FEATURES) {
    moved[feature.key] += (moves[feature.key] ?? 0) * feature.tolerance
  }
  return moved
}

const wording = (key: Feature) => {
  const found = FEATURES.find(feature => feature.key === key)
  if (!found) throw new Error(`no feature ${key}`)
  return found
}

describe('how a second font differs from Lato', () => {
  it('is worded as how the second font looks, largest difference first', () => {
    const comparison = new Comparison(lato, latoMoved({ stem: 1.5, round: -4, asc: 2.5 }))
    expect(comparison.differences(1)).toEqual([
      wording('round').less,
      wording('asc').more,
      wording('stem').more,
    ])
  })

  it('counts a gap exactly at the threshold as a difference, not as shared', () => {
    const comparison = new Comparison(lato, latoMoved({ stem: 1 }))
    const threshold = Math.max(...comparison.gaps.map(gap => Math.abs(gap.gap)))
    expect(comparison.differences(threshold)).toEqual([wording('stem').more])
    expect(comparison.shared(threshold)).not.toContain(wording('stem').name)
  })
})
