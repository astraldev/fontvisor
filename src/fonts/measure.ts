import type { Font } from 'fontkit'
import type { Kind, Measurement, Point, Span } from '~/types'
import { GLYPHS } from './features'
import { Outline } from './outline'

const STRESS_ANGLES = 72
/** Height of the probe through the feet of "n", per x-height: below any serif's top. */
const FOOT_HEIGHT = 0.03
/** A foot this many times wider than its stem is a serif. */
const SERIF_RATIO = 1.4

function length([start, end]: Span): number {
  return end - start
}

function firstSpan(spans: Span[], what: string): Span {
  const span = spans[0]
  if (!span) throw new Error(`No ink found across ${what}`)
  return span
}

/** Widest inkless stretch from `from` to `to`, so a probe past a terminal reads as open. */
function widestGap(spans: Span[], from: number, to: number): number {
  const edges = [from, ...spans.flat(), to]
  let gap = 0
  for (let i = 0; i < edges.length; i += 2) {
    const start = edges[i] ?? to
    const end = edges[i + 1] ?? to
    gap = Math.max(gap, end - start)
  }
  return gap
}

/** Lengths are relative to cap height or x-height, so any units-per-em compare. */
export function measure(font: Font): Measurement {
  const fontName = font.familyName || 'This font'
  const glyph = (character: string) => {
    const codePoint = character.codePointAt(0) ?? 0
    let found
    try {
      found = font.glyphForCodePoint(codePoint)
    }
    catch {
      throw new Error(`${fontName} has no character map`)
    }
    if (found.id === 0) throw new Error(`${fontName} has no "${character}"`)
    return found
  }
  const outline = (character: string) => Outline.fromGlyph(glyph(character))

  const o = outline('o')
  const n = outline('n')
  const x = outline('x')
  const h = outline('H')
  const a = outline('a')
  const g = outline('g')
  const c = outline('c')
  const e = outline('e')
  const d = outline('d')
  const p = outline('p')
  const xHeight = x.top
  const capHeight = h.top

  const centre: Point = [o.left + o.width / 2, o.bottom + o.height / 2]
  const oTop = firstSpan(o.column(centre[0]).reverse(), 'the top of o')
  const oSide = firstSpan(o.row(centre[1]), 'the side of o')
  const contrast = length(oTop) / length(oSide)

  // Stress: the sin 2θ part of the o's stroke thickness, averaged over every angle.
  let tilt = 0
  let total = 0
  for (let k = 0; k < STRESS_ANGLES; k++) {
    const angle = (2 * Math.PI * k) / STRESS_ANGLES
    const thickness = length(firstSpan(o.ray(centre, angle), 'the stroke of o'))
    tilt += thickness * Math.sin(2 * angle)
    total += thickness
  }

  const stem = length(firstSpan(n.row(xHeight / 2), 'the stem of n'))
  const foot = length(firstSpan(n.row(xHeight * FOOT_HEIGHT), 'the foot of n'))
  const advances = new Set([...GLYPHS].map(character => glyph(character).advanceWidth))
  let kind: Kind = foot / stem > SERIF_RATIO ? 'serif' : 'sans'
  if (advances.size === 1) kind = 'mono'

  const cOpening = widestGap(c.column(c.left + c.width * 0.9), c.bottom, c.top)
  const eOpening = widestGap(e.column(e.left + e.width * 0.85), e.bottom, e.top)

  return {
    kind,
    features: {
      xhCap: xHeight / capHeight,
      asc: d.top / capHeight,
      desc: -p.bottom / xHeight,
      overshoot: (o.top - xHeight) / xHeight,
      stem: stem / xHeight,
      contrast,
      stress: tilt / total,
      round: o.outerArea() / (o.width * o.height),
      oWide: o.width / o.height,
      cAperture: cOpening / xHeight,
      eAperture: eOpening / xHeight,
      aStorey: a.column(a.left + a.width / 2).length >= 3 ? 1 : 0,
      gStorey: g.column(g.left + g.width / 2).length >= 4 ? 1 : 0,
    },
  }
}
