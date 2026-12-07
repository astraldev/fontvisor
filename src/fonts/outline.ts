import type { LoadedGlyph, Point, Span } from '~/types'

type Crossing = { at: number, direction: number }

/** How finely outlines are sampled. */
const SAMPLING = {
  /** Straight segments each quadratic curve is flattened into. */
  quadraticSteps: 12,
  /** Straight segments each cubic curve is flattened into. */
  cubicSteps: 16,
  /** Rows scanned to estimate the outer area. */
  areaRows: 64,
  /** Below this, a ray and an edge count as parallel and never cross. */
  parallel: 1e-9,
}

/** A glyph flattened to polygons, for casting lines and rays through. */
export class Outline {
  readonly left: number
  readonly bottom: number
  readonly right: number
  readonly top: number
  private readonly contours: Point[][]

  /** Ink spans by the nonzero winding rule, so overlapping contours read as one stroke. */
  private static ink(crossings: Crossing[], startWinding = 0): Span[] {
    crossings.sort((a, b) => a.at - b.at)
    const spans: Span[] = []
    let winding = startWinding
    let start = 0
    for (const crossing of crossings) {
      if (winding === 0) {
        start = crossing.at
      }
      winding += crossing.direction
      if (winding === 0) {
        spans.push([start, crossing.at])
      }
    }
    return spans
  }

  constructor(contours: Point[][]) {
    this.contours = contours.filter(contour => contour.length > 2)
    const points = this.contours.flat()
    if (!points.length) throw new Error('Outline has no contours')

    const xs = points.map(point => point[0])
    const ys = points.map(point => point[1])
    this.left = Math.min(...xs)
    this.right = Math.max(...xs)
    this.bottom = Math.min(...ys)
    this.top = Math.max(...ys)
  }

  static fromGlyph(glyph: LoadedGlyph): Outline {
    const contours: Point[][] = []
    let pen: Point = [0, 0]

    for (const command of glyph.commands) {
      const contour = contours.at(-1)
      if (command.type === 'move') {
        pen = [command.x, command.y]
        contours.push([pen])
      }
      else if (command.type === 'line' && contour) {
        pen = [command.x, command.y]
        contour.push(pen)
      }
      else if (command.type === 'quadratic' && contour) {
        const { cx, cy, x, y } = command
        for (let i = 1; i <= SAMPLING.quadraticSteps; i++) {
          const t = i / SAMPLING.quadraticSteps
          const u = 1 - t
          contour.push([
            u * u * pen[0] + 2 * u * t * cx + t * t * x,
            u * u * pen[1] + 2 * u * t * cy + t * t * y,
          ])
        }
        pen = [x, y]
      }
      else if (command.type === 'cubic' && contour) {
        const { c1x, c1y, c2x, c2y, x, y } = command
        for (let i = 1; i <= SAMPLING.cubicSteps; i++) {
          const t = i / SAMPLING.cubicSteps
          const u = 1 - t
          contour.push([
            u ** 3 * pen[0] + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t ** 3 * x,
            u ** 3 * pen[1] + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t ** 3 * y,
          ])
        }
        pen = [x, y]
      }
    }
    return new Outline(contours)
  }

  get width(): number {
    return this.right - this.left
  }

  get height(): number {
    return this.top - this.bottom
  }

  /** Ink along the horizontal line at `y`. */
  row(y: number): Span[] {
    const crossings: Crossing[] = []
    for (const [[x0, y0], [x1, y1]] of this.edges()) {
      if ((y0 <= y && y < y1) || (y1 <= y && y < y0)) {
        const at = x0 + ((y - y0) * (x1 - x0)) / (y1 - y0)
        crossings.push({ at, direction: Math.sign(y1 - y0) })
      }
    }
    return Outline.ink(crossings)
  }

  /** Ink along the vertical line at `x`. */
  column(x: number): Span[] {
    const crossings: Crossing[] = []
    for (const [[x0, y0], [x1, y1]] of this.edges()) {
      if ((x0 <= x && x < x1) || (x1 <= x && x < x0)) {
        const at = y0 + ((x - x0) * (y1 - y0)) / (x1 - x0)
        crossings.push({ at, direction: Math.sign(x1 - x0) })
      }
    }
    return Outline.ink(crossings)
  }

  /** Ink along the ray from `origin` at `angle` radians, as distances from the origin. */
  ray(origin: Point, angle: number): Span[] {
    const [ox, oy] = origin
    const dx = Math.cos(angle)
    const dy = Math.sin(angle)
    const crossings: Crossing[] = []
    let windingAtOrigin = 0
    for (const [[x0, y0], [x1, y1]] of this.edges()) {
      const ex = x1 - x0
      const ey = y1 - y0
      const determinant = dx * ey - dy * ex
      if (Math.abs(determinant) < SAMPLING.parallel) continue

      const along = ((x0 - ox) * ey - (y0 - oy) * ex) / determinant
      const onEdge = ((x0 - ox) * dy - (y0 - oy) * dx) / determinant
      if (onEdge < 0 || onEdge >= 1) continue

      const direction = Math.sign(determinant)
      if (along > 0) {
        crossings.push({ at: along, direction })
      }
      else {
        windingAtOrigin += direction
      }
    }
    return Outline.ink(crossings, windingAtOrigin)
  }

  /** Sum over 64 rows of the width from first to last ink, so counters and gaps count. */
  outerArea(): number {
    const step = this.height / SAMPLING.areaRows
    let area = 0
    for (let i = 0; i < SAMPLING.areaRows; i++) {
      const spans = this.row(this.bottom + (i + 0.5) * step)
      const first = spans[0]
      const last = spans.at(-1)
      if (first && last) {
        area += (last[1] - first[0]) * step
      }
    }
    return area
  }

  private* edges(): Generator<[Point, Point]> {
    for (const contour of this.contours) {
      for (const [i, point] of contour.entries()) {
        yield [point, contour[(i + 1) % contour.length] ?? point]
      }
    }
  }
}
