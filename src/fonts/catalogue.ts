import * as v from 'valibot'
import type { Features, FontRow } from '~/types'
import { FEATURES } from '#measure/features'
import { KINDS } from '#measure/measure'

/** Significant digits kept per value: matching never reads finer than a tolerance. */
const DIGITS = 4
const DETAILS = ['name', 'kind', 'license', 'source', 'category']
const COLUMNS = [...DETAILS, ...FEATURES.map(feature => feature.key)]

/** The catalogue file: column names once, then one array of values per font. */
const CatalogueFile = v.object({
  columns: v.array(v.string()),
  fonts: v.array(v.array(v.nullable(v.union([v.string(), v.number()])))),
})

const Details = v.object({
  name: v.string(),
  kind: v.picklist(KINDS),
  license: v.nullable(v.string()),
  source: v.string(),
  category: v.nullable(v.string()),
})

type CatalogueFile = v.InferOutput<typeof CatalogueFile>

function hasEveryFeature(values: Record<string, number>): values is Features {
  return FEATURES.every(feature => typeof values[feature.key] === 'number')
}

function shapeChanged(issues: [v.BaseIssue<unknown>, ...v.BaseIssue<unknown>[]]): Error {
  return new Error(`The font catalogue changed shape: ${v.summarize(issues)}`)
}

/** One font's values, read by the file's column names. */
function toRow(values: CatalogueFile['fonts'][number], columns: string[]): FontRow {
  const byColumn = Object.fromEntries(columns.map((column, i) => [column, values[i]]))
  const details = v.safeParse(Details, byColumn)
  if (!details.success) throw shapeChanged(details.issues)

  const features: Record<string, number> = {}
  for (const feature of FEATURES) {
    const value = byColumn[feature.key]
    if (typeof value === 'number') {
      features[feature.key] = value
    }
  }
  if (!hasEveryFeature(features)) {
    throw new Error('The font catalogue changed shape: a feature column is missing')
  }
  return { ...details.output, ...features }
}

/** The rows as the compact catalogue file. */
export function toCatalogue(rows: FontRow[]): CatalogueFile {
  const fonts = rows.map((row) => {
    const values = FEATURES.map(feature => Number(row[feature.key].toPrecision(DIGITS)))
    return [row.name, row.kind, row.license, row.source, row.category, ...values]
  })
  return { columns: COLUMNS, fonts }
}

/** The rows of a catalogue file, read by its column names. Throws when its shape changed. */
export function fromCatalogue(body: unknown): FontRow[] {
  const file = v.safeParse(CatalogueFile, body)
  if (!file.success) throw shapeChanged(file.issues)

  return file.output.fonts.map(values => toRow(values, file.output.columns))
}
