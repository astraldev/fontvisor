import type { Features, FontRow, Kind } from '~/types'
import { isRecord } from '#utils/is-record'
import { FEATURES } from './features'
import { KINDS } from './pairs'

/** Significant digits kept per value: matching never reads finer than a tolerance. */
const DIGITS = 4
const SHAPE_CHANGED = 'The font catalogue changed shape'
const COLUMNS = ['name', 'kind', 'license', 'source', 'category', ...FEATURES.map(f => f.key)]

type Catalogue = { columns: string[], fonts: (string | number | null)[][] }

function isKind(value: unknown): value is Kind {
  return KINDS.some(kind => kind === value)
}

function isTextOrNull(value: unknown): value is string | null {
  return typeof value === 'string' || value === null
}

function hasEveryFeature(values: Record<string, number>): values is Features {
  return FEATURES.every(feature => typeof values[feature.key] === 'number')
}

function toRow(font: unknown, columns: unknown[]): FontRow {
  if (!Array.isArray(font)) throw new Error(SHAPE_CHANGED)

  const fields: unknown[] = font
  const read = (column: string) => fields[columns.indexOf(column)]
  const features: Record<string, number> = {}
  for (const feature of FEATURES) {
    const value = read(feature.key)
    if (typeof value === 'number') {
      features[feature.key] = value
    }
  }

  const name = read('name')
  const kind = read('kind')
  const license = read('license')
  const source = read('source')
  const category = read('category')
  const text = typeof name === 'string' && typeof source === 'string'
  const optional = isTextOrNull(license) && isTextOrNull(category)
  if (!text || !optional || !isKind(kind) || !hasEveryFeature(features)) {
    throw new Error(SHAPE_CHANGED)
  }
  return { name, kind, license, source, category, ...features }
}

/** The rows as the compact catalogue file: column names once, then one array per font. */
export function toCatalogue(rows: FontRow[]): Catalogue {
  const fonts = rows.map((row) => {
    const values = FEATURES.map(feature => Number(row[feature.key].toPrecision(DIGITS)))
    return [row.name, row.kind, row.license, row.source, row.category, ...values]
  })
  return { columns: COLUMNS, fonts }
}

/** The rows of a catalogue file, read by its column names. Throws when its shape changed. */
export function fromCatalogue(body: unknown): FontRow[] {
  if (!isRecord(body) || !Array.isArray(body.columns) || !Array.isArray(body.fonts)) {
    throw new Error(SHAPE_CHANGED)
  }
  const columns: unknown[] = body.columns
  const fonts: unknown[] = body.fonts
  return fonts.map(font => toRow(font, columns))
}
