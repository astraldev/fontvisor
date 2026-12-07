import { create, type Font } from "fontkit";
import { Outline, length, widestGap, type Point, type Span } from "./outline.ts";

/** Every character `measure` reads; also the subset requested from Google Fonts. */
export const GLYPHS = "onxHagcedpil";

export const FEATURES = [
  "xhCap", "asc", "desc", "overshoot", "stem", "contrast", "stress", "round", "oWide",
  "cAperture", "eAperture", "aStorey", "gStorey",
] as const;

export type Feature = (typeof FEATURES)[number];
export type Features = Record<Feature, number>;
export type Kind = "sans" | "serif" | "mono";
export type Measurement = { kind: Kind; features: Features };

const STRESS_ANGLES = 72;
/** Height of the probe through the feet of "n", per x-height: low enough to cross a serif, above the overshoot. */
const FOOT_HEIGHT = 0.03;
/** A foot this many times wider than its stem is a serif. */
const SERIF_RATIO = 1.4;

export function openFont(bytes: Uint8Array): Font {
  const font = create(Buffer.from(bytes));
  if ("fonts" in font) {
    const [first] = font.fonts;
    if (!first) {
      throw new Error("Font collection is empty");
    }
    return first;
  }
  return font;
}

function first(spans: Span[], what: string): Span {
  const [span] = spans;
  if (!span) {
    throw new Error(`No ink found across ${what}`);
  }
  return span;
}

/** Measure a font's default style. Lengths are relative, so fonts with any units-per-em compare. */
export function measure(font: Font): Measurement {
  const glyph = (character: string) => {
    const found = font.glyphForCodePoint(character.codePointAt(0) ?? 0);
    if (found.id === 0) {
      throw new Error(`${font.familyName} has no "${character}"`);
    }
    return found;
  };
  const outline = (character: string) => Outline.fromGlyph(glyph(character));
  const o = outline("o");
  const n = outline("n");
  const x = outline("x");
  const h = outline("H");
  const a = outline("a");
  const g = outline("g");
  const c = outline("c");
  const e = outline("e");
  const d = outline("d");
  const p = outline("p");

  const xh = x.top;
  const centre: Point = [o.left + o.width / 2, o.bottom + o.height / 2];
  const oTop = first(o.column(centre[0]).reverse(), "the top of o");
  const oSide = first(o.row(centre[1]), "the side of o");
  const contrast = length(oTop) / length(oSide);

  // The tilt of the o's thick strokes: the sin 2θ part of its stroke thickness all the way round, which averages out noise.
  let tilt = 0;
  let total = 0;
  for (let k = 0; k < STRESS_ANGLES; k++) {
    const angle = (2 * Math.PI * k) / STRESS_ANGLES;
    const thickness = length(first(o.ray(centre, angle), "the stroke of o"));
    tilt += thickness * Math.sin(2 * angle);
    total += thickness;
  }

  const stem = length(first(n.row(xh / 2), "the stem of n"));
  const foot = length(first(n.row(xh * FOOT_HEIGHT), "the foot of n"));
  const advances = new Set([...GLYPHS].map((character) => glyph(character).advanceWidth));
  let kind: Kind = foot / stem > SERIF_RATIO ? "serif" : "sans";
  if (advances.size === 1) {
    kind = "mono";
  }

  return {
    kind,
    features: {
      xhCap: xh / h.top,
      asc: d.top / h.top,
      desc: -p.bottom / xh,
      overshoot: (o.top - xh) / xh,
      stem: stem / xh,
      contrast,
      stress: tilt / total,
      round: o.outerArea() / (o.width * o.height),
      oWide: o.width / o.height,
      cAperture: widestGap(c.column(c.left + c.width * 0.9), c.bottom, c.top) / xh,
      eAperture: widestGap(e.column(e.left + e.width * 0.85), e.bottom, e.top) / xh,
      aStorey: a.column(a.left + a.width / 2).length >= 3 ? 1 : 0,
      gStorey: g.column(g.left + g.width / 2).length >= 4 ? 1 : 0,
    },
  };
}
