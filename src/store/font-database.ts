import { resolve } from 'node:path'
import { Database, type Statement } from 'bun:sqlite'
import type { FontRow, Measurement } from '~/types'
import { FEATURES } from '#measure/features'

type FontEntry = {
  name: string
  category: string | null
  source: string
  license: string | null
  measurement: Measurement
}

const SHIPPED_PATH = resolve(import.meta.dirname, '../../data/fonts.db')
const DEFAULT_PATH = process.env.FONTVISOR_DB ?? SHIPPED_PATH
const COLUMNS = FEATURES.map(feature => feature.key)

/** Measured fonts: one row per family, one column per feature. */
export class FontDatabase {
  private readonly db: Database
  private readonly insert: Statement

  constructor(path = DEFAULT_PATH) {
    this.db = new Database(path, { create: true, strict: true })
    this.db.run(`create table if not exists font (
      name text primary key,
      category text,
      source text not null,
      kind text not null,
      license text,
      ${COLUMNS.map(column => `${column} real not null`).join(',\n      ')}
    )`)
    const names = ['name', 'category', 'source', 'kind', 'license', ...COLUMNS]
    const values = names.map(name => `$${name}`)
    this.insert = this.db.query(
      `insert or replace into font (${names.join(', ')}) values (${values.join(', ')})`,
    )
  }

  save({ name, category, source, license, measurement }: FontEntry): void {
    const { kind, features } = measurement
    this.insert.run({ name, category, source, license, kind, ...features })
  }

  all(): FontRow[] {
    return this.db.query<FontRow, []>('select * from font').all()
  }

  find(name: string): FontRow | null {
    const query = this.db.query<FontRow, [string]>(
      'select * from font where name = ? collate nocase',
    )
    return query.get(name)
  }
}
