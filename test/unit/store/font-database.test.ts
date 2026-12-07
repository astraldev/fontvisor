import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { FontDatabase } from '#store/font-database'
import type { Measurement } from '~/types'
import { measure } from '#fonts/measure'
import { fixtureFont } from '#support/fonts'

let dir: string
let path: string
let db: FontDatabase

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'font-match-db-'))
  path = join(dir, 'fonts.db')
  db = new FontDatabase(path)
})

afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
})

const lato = measure(fixtureFont('lato/Lato-Regular.ttf'))

/** Lato's measurement with its stem set to `stem`, so saves can be told apart. */
const measurement = (stem: number): Measurement => ({
  kind: lato.kind,
  features: { ...lato.features, stem },
})

const entry = (name: string, stem = 0.2) => ({
  name,
  category: 'Sans Serif',
  source: 'google',
  license: 'OFL',
  measurement: measurement(stem),
})

describe('the font database', () => {
  it('keeps one row per name, the latest save, with every field and feature', () => {
    db.save(entry('Lato', 0.1))
    db.save({ ...entry('Lato', 0.3), license: 'Apache 2.0' })
    expect(db.all()).toHaveLength(1)
    expect(db.find('Lato')).toMatchObject({
      name: 'Lato',
      kind: lato.kind,
      license: 'Apache 2.0',
      stem: 0.3,
      xhCap: lato.features.xhCap,
    })
  })
})
