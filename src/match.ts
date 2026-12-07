import { FEATURES, type Feature, type Features } from "./measure.ts";

/*
 * A gap of one tolerance counts as one unit of mismatch. Each tolerance is how much the feature varies from font to
 * font (the median absolute deviation over the Google Fonts database). Storeys are 0 or 1, so they get a soft 1.5.
 */
const TOLERANCE: Record<Feature, number> = {
  xhCap: 0.029,
  asc: 0.034,
  desc: 0.06,
  overshoot: 0.0067,
  stem: 0.02,
  contrast: 0.12,
  stress: 0.0027,
  round: 0.015,
  oWide: 0.077,
  cAperture: 0.19,
  eAperture: 0.086,
  aStorey: 1.5,
  gStorey: 1.5,
};

export const LABEL: Record<Feature, string> = {
  xhCap: "x-height",
  asc: "ascender",
  desc: "descender",
  overshoot: "overshoot",
  stem: "stem weight",
  contrast: "contrast",
  stress: "stress",
  round: "o squareness",
  oWide: "o width",
  cAperture: "c aperture",
  eAperture: "e aperture",
  aStorey: "a storeys",
  gStorey: "g storeys",
};

export type Gap = { feature: Feature; gap: number };
type Candidate = { name: string } & Features;
type Match = { name: string; distance: number; gaps: Gap[] };

export function gaps(a: Features, b: Features): Gap[] {
  return FEATURES.map((feature) => ({ feature, gap: (a[feature] - b[feature]) / TOLERANCE[feature] }));
}

/** The sum of the gaps, so one odd feature cannot outweigh all the others the way a squared sum lets it. */
export function distance(featureGaps: Gap[]): number {
  return featureGaps.reduce((sum, { gap }) => sum + Math.abs(gap), 0);
}

export function rank(target: Features, candidates: Candidate[]): Match[] {
  const matches = candidates.map((candidate) => {
    const featureGaps = gaps(target, candidate);
    return { name: candidate.name, distance: distance(featureGaps), gaps: featureGaps };
  });
  return matches.sort((a, b) => a.distance - b.distance);
}
