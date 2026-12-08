import type { Kind, LoadedFont, Measurement, Point, Span } from '~/types'
import { GLYPHS } from './features'
import { Outline } from './outline'

/** Every kind a font is measured as, in the order suggestions list them. */
export const KINDS: Kind[] = ['mono', 'sans', 'serif']

/** Where measuring probes each glyph, and the thresholds it reads the probes by. */
const PROBE = {
  /** Rays cast from the centre of "o" to read its stress. */
  stressAngles: 72,
  /** Height of the line through the feet of "n", per x-height: below any serif's top. */
  footHeight: 0.03,
  /** A foot this many times wider than its stem is a serif. */
  serifRatio: 1.4,
  /** Where the lines through "c" and "e" cross, as a share of the glyph's width. */
  cOpening: 0.9,
  eOpening: 0.85,
  /** Ink runs on the middle vertical of a two-storey "a" and "g". */
  twoStoreyARuns: 3,
  twoStoreyGRuns: 4,
}

function length(span: Span): number {
  return span[1] - span[0]
}

function firstSpan(spans: Span[], what: string): Span {
  const span = spans[0]
  if (!span) throw new Error(`No ink found across ${what}`)
  return span
}

/** Widest inkless stretch within `bounds`, so a probe past a terminal reads as open. */
function widestGap(spans: Span[], bounds: Span): number {
  const [from, to] = bounds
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
export function measure(font: LoadedFont): Measurement {
  const glyph = (character: string) => {
    const found = font.glyph(character)
    if (!found) throw new Error(`${font.familyName ?? 'This font'} has no "${character}"`)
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
  // Positive when the thick strokes sit upper right and lower left, as in Garamond.
  let tilt = 0
  let total = 0
  for (let k = 0; k < PROBE.stressAngles; k++) {
    const angle = (2 * Math.PI * k) / PROBE.stressAngles
    const thickness = length(firstSpan(o.ray(centre, angle), 'the stroke of o'))
    tilt += thickness * Math.sin(2 * angle)
    total += thickness
  }

  const stem = length(firstSpan(n.row(xHeight / 2), 'the stem of n'))
  const foot = length(firstSpan(n.row(xHeight * PROBE.footHeight), 'the foot of n'))
  const advances = new Set([...GLYPHS].map(character => glyph(character).advanceWidth))
  let kind: Kind = 'sans'
  if (advances.size === 1) {
    kind = 'mono'
  }
  else if (foot / stem > PROBE.serifRatio) {
    kind = 'serif'
  }

  const cOpening = widestGap(c.column(c.left + c.width * PROBE.cOpening), [c.bottom, c.top])
  const eOpening = widestGap(e.column(e.left + e.width * PROBE.eOpening), [e.bottom, e.top])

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
      aStorey: a.column(a.left + a.width / 2).length >= PROBE.twoStoreyARuns ? 1 : 0,
      gStorey: g.column(g.left + g.width / 2).length >= PROBE.twoStoreyGRuns ? 1 : 0,
    },
  }
}
