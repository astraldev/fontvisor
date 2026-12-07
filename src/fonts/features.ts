import type { FeatureDefinition } from '~/types'

/** Every character `measure` reads, and the subset asked of providers that can cut one. */
export const GLYPHS = 'onxHagcedpil'

/** Each tolerance is the feature's median absolute deviation over Google Fonts. */
export const FEATURES: FeatureDefinition[] = [
  {
    key: 'xhCap',
    tolerance: 0.029,
    name: 'x-height',
    more: 'taller x-height',
    less: 'shorter x-height',
  },
  {
    key: 'asc',
    tolerance: 0.034,
    name: 'ascenders',
    more: 'taller ascenders',
    less: 'shorter ascenders',
  },
  {
    key: 'desc',
    tolerance: 0.06,
    name: 'descenders',
    more: 'longer descenders',
    less: 'shorter descenders',
  },
  {
    key: 'overshoot',
    tolerance: 0.0067,
    name: 'overshoot',
    more: 'more overshoot',
    less: 'less overshoot',
  },
  {
    key: 'stem',
    tolerance: 0.02,
    name: 'weight',
    more: 'heavier',
    less: 'lighter',
  },
  {
    key: 'contrast',
    tolerance: 0.12,
    name: 'contrast',
    more: 'more even strokes',
    less: 'more contrast',
  },
  {
    key: 'stress',
    tolerance: 0.0027,
    name: 'stress',
    more: 'different stress',
    less: 'different stress',
  },
  {
    key: 'round',
    tolerance: 0.015,
    name: 'o shape',
    more: 'squarer o',
    less: 'rounder o',
  },
  {
    key: 'oWide',
    tolerance: 0.077,
    name: 'o width',
    more: 'wider o',
    less: 'narrower o',
  },
  {
    key: 'cAperture',
    tolerance: 0.19,
    name: 'c opening',
    more: 'more open c',
    less: 'tighter c',
  },
  {
    key: 'eAperture',
    tolerance: 0.086,
    name: 'e opening',
    more: 'more open e',
    less: 'tighter e',
  },
  {
    key: 'aStorey',
    tolerance: 1.5,
    name: 'a shape',
    more: 'two-storey a',
    less: 'one-storey a',
  },
  {
    key: 'gStorey',
    tolerance: 1.5,
    name: 'g shape',
    more: 'two-storey g',
    less: 'one-storey g',
  },
]
