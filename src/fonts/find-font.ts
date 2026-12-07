import { basename } from 'node:path'
import uFuzzy from '@leeoniya/ufuzzy'
import type { FontRow, Target } from '~/types'
import type { FontDatabase } from '#store/font-database'
import { PROVIDERS } from '#providers/registry'
import { UserError } from '#utils/user-error'
import { licenseOf } from './license'
import { measure } from '#measure/measure'
import { openPath } from './files'
import { FontkitLoader } from '#fonts/loaders/fontkit'

/** `uFuzzy.IntraMode.SingleError`, a const enum that is gone at runtime: one typo per word. */
const SINGLE_ERROR = 1
const finder = new uFuzzy({ intraMode: SINGLE_ERROR })

function fromRow(row: FontRow): Target {
  return { name: row.name, license: row.license, kind: row.kind, features: row }
}

/** The stored row whose name best matches a partial or misspelt one. */
function closestRow(rows: FontRow[], input: string): FontRow | undefined {
  const names = rows.map(row => row.name)
  const [matches, info, order] = finder.search(names, input, 1)
  const first = order?.[0]
  const best = info && first !== undefined ? info.idx[first] : matches?.[0]
  return best === undefined ? undefined : rows[best]
}

/** The font that a path, or a loosely typed name, refers to. */
export async function findFont(input: string, db: FontDatabase): Promise<Target> {
  const local = await openPath(input)
  if (local) {
    const name = local.familyName ?? basename(input)
    return { name, license: licenseOf(local), ...measure(local) }
  }

  const known = db.find(input)
  if (known) return fromRow(known)

  for (const provider of PROVIDERS) {
    let bytes: Uint8Array
    try {
      bytes = await provider.download(input)
    }
    catch {
      continue
    }
    const font = new FontkitLoader().load(bytes)
    const license = licenseOf(font)
    const measurement = measure(font)
    db.save({ name: input, category: null, source: provider.id, license, measurement })
    return { name: input, license, ...measurement }
  }

  const closest = closestRow(db.all(), input)
  if (!closest) throw new UserError(`No font named "${input}"`)

  return { ...fromRow(closest), guessed: true }
}
