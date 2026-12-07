import type { Glyph } from "fontkit";

export type Point = [number, number];
export type Span = [start: number, end: number];

type Crossing = { at: number; direction: number };

const QUADRATIC_STEPS = 12;
const CUBIC_STEPS = 16;
const AREA_SCANS = 64;

export class Outline {
  private readonly contours: Point[][];
  readonly left: number;
  readonly bottom: number;
  readonly right: number;
  readonly top: number;

  constructor(contours: Point[][]) {
    this.contours = contours.filter((contour) => contour.length > 2);
    const points = this.contours.flat();
    if (!points.length) {
      throw new Error("Outline has no contours");
    }
    this.left = Math.min(...points.map(([x]) => x));
    this.right = Math.max(...points.map(([x]) => x));
    this.bottom = Math.min(...points.map(([, y]) => y));
    this.top = Math.max(...points.map(([, y]) => y));
  }

  static fromGlyph(glyph: Glyph): Outline {
    const contours: Point[][] = [];
    let pen: Point = [0, 0];
    for (const { command, args } of glyph.path.commands) {
      const contour = contours.at(-1);
      if (command === "moveTo") {
        const [x = 0, y = 0] = args;
        pen = [x, y];
        contours.push([pen]);
      } else if (command === "lineTo" && contour) {
        const [x = 0, y = 0] = args;
        pen = [x, y];
        contour.push(pen);
      } else if (command === "quadraticCurveTo" && contour) {
        const [cx = 0, cy = 0, x = 0, y = 0] = args;
        for (let i = 1; i <= QUADRATIC_STEPS; i++) {
          const t = i / QUADRATIC_STEPS;
          const u = 1 - t;
          contour.push([u * u * pen[0] + 2 * u * t * cx + t * t * x, u * u * pen[1] + 2 * u * t * cy + t * t * y]);
        }
        pen = [x, y];
      } else if (command === "bezierCurveTo" && contour) {
        const [c1x = 0, c1y = 0, c2x = 0, c2y = 0, x = 0, y = 0] = args;
        for (let i = 1; i <= CUBIC_STEPS; i++) {
          const t = i / CUBIC_STEPS;
          const u = 1 - t;
          contour.push([
            u ** 3 * pen[0] + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t ** 3 * x,
            u ** 3 * pen[1] + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t ** 3 * y,
          ]);
        }
        pen = [x, y];
      }
    }
    return new Outline(contours);
  }

  get width(): number {
    return this.right - this.left;
  }

  get height(): number {
    return this.top - this.bottom;
  }

  row(y: number): Span[] {
    const crossings: Crossing[] = [];
    for (const [[x0, y0], [x1, y1]] of this.edges()) {
      if ((y0 <= y && y < y1) || (y1 <= y && y < y0)) {
        crossings.push({ at: x0 + ((y - y0) * (x1 - x0)) / (y1 - y0), direction: Math.sign(y1 - y0) });
      }
    }
    return ink(crossings);
  }

  column(x: number): Span[] {
    const crossings: Crossing[] = [];
    for (const [[x0, y0], [x1, y1]] of this.edges()) {
      if ((x0 <= x && x < x1) || (x1 <= x && x < x0)) {
        crossings.push({ at: y0 + ((x - x0) * (y1 - y0)) / (x1 - x0), direction: Math.sign(x1 - x0) });
      }
    }
    return ink(crossings);
  }

  /** Ink on the ray from `origin` at `angle` radians, as distances from the origin. */
  ray([ox, oy]: Point, angle: number): Span[] {
    const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
    const crossings: Crossing[] = [];
    for (const [[x0, y0], [x1, y1]] of this.edges()) {
      const [ex, ey] = [x1 - x0, y1 - y0];
      const determinant = dx * ey - dy * ex;
      if (Math.abs(determinant) < 1e-9) {
        continue;
      }
      const along = ((x0 - ox) * ey - (y0 - oy) * ex) / determinant;
      const onEdge = ((x0 - ox) * dy - (y0 - oy) * dx) / determinant;
      if (along > 0 && onEdge >= 0 && onEdge < 1) {
        crossings.push({ at: along, direction: Math.sign(determinant) });
      }
    }
    return ink(crossings);
  }

  /** Area inside the outer edge, counters included, from horizontal scans: overlapping contours count once. */
  outerArea(): number {
    const step = this.height / AREA_SCANS;
    let area = 0;
    for (let i = 0; i < AREA_SCANS; i++) {
      const spans = this.row(this.bottom + (i + 0.5) * step);
      const [firstSpan] = spans;
      const lastSpan = spans.at(-1);
      if (firstSpan && lastSpan) {
        area += (lastSpan[1] - firstSpan[0]) * step;
      }
    }
    return area;
  }

  private *edges(): Generator<[Point, Point]> {
    for (const contour of this.contours) {
      for (const [i, point] of contour.entries()) {
        yield [point, contour[(i + 1) % contour.length] ?? point];
      }
    }
  }
}

/*
 * Ink along a line by the nonzero winding rule, so overlapping contours (which variable-font instances keep)
 * read as one stroke instead of adding crossings.
 */
function ink(crossings: Crossing[]): Span[] {
  crossings.sort((a, b) => a.at - b.at);
  const spans: Span[] = [];
  let winding = 0;
  let start = 0;
  for (const { at, direction } of crossings) {
    if (winding === 0) {
      start = at;
    }
    winding += direction;
    if (winding === 0) {
      spans.push([start, at]);
    }
  }
  return spans;
}

export function length([start, end]: Span): number {
  return end - start;
}

/** The widest stretch without ink between `from` and `to`, so a probe that misses a terminal reads as open. */
export function widestGap(spans: Span[], from: number, to: number): number {
  const edges = [from, ...spans.flat(), to];
  let gap = 0;
  for (let i = 0; i < edges.length; i += 2) {
    gap = Math.max(gap, (edges[i + 1] ?? to) - (edges[i] ?? to));
  }
  return gap;
}
