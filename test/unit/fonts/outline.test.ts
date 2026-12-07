import { describe, expect, it } from 'vitest'
import { Outline } from '#fonts/outline'
import type { Point } from '~/types'

/** A rectangle drawn counterclockwise, which reads as ink. */
const box = (x0: number, y0: number, x1: number, y1: number): Point[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
]

describe('an o-shaped ring', () => {
  const ring = new Outline([box(0, 0, 10, 10), box(3, 3, 7, 7).reverse()])

  it('has a gap for its counter, whichever way its outer edge is drawn', () => {
    const flipped = new Outline([box(0, 0, 10, 10).reverse(), box(3, 3, 7, 7)])
    expect(ring.row(5)).toEqual([[0, 3], [7, 10]])
    expect(flipped.row(5)).toEqual([[0, 3], [7, 10]])
    expect(ring.outerArea()).toBeCloseTo(100)
  })
})

describe('two overlapping strokes, as variable fonts leave them', () => {
  const overlap = new Outline([box(0, 0, 6, 6), box(4, 4, 10, 10)])

  it('read as one stroke and count once in the outer area', () => {
    expect(overlap.row(5)).toEqual([[0, 10]])
    expect(Math.abs(overlap.outerArea() - 68)).toBeLessThan(1)
  })
})

describe('a ray', () => {
  it('measures from its origin when it starts inside the ink', () => {
    const [stroke] = new Outline([box(0, 0, 10, 10)]).ray([4, 5], 0)
    expect(stroke?.[0]).toBeCloseTo(0)
    expect(stroke?.[1]).toBeCloseTo(6)
  })
})
