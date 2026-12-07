import uFuzzy from '@leeoniya/ufuzzy'
import type { FontRow, Target } from '~/types'
import type { FontDatabase } from '#store/font-database'
import { PROVIDERS } from '#providers/registry'
import { UserError } from '#utils/user-error'
import { licenseOf } from './license'
import { measure } from './measure'
import { openFont, openPath } from './open'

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
export async function resolve(input: string, db: FontDatabase): Promise<Target> {
  const local = await openPath(input)
  if (local) return { name: local.familyName, license: licenseOf(local), ...measure(local) }

  const known = db.find(input)
  if (known) return fromRow(known)

  for (const provider of PROVIDERS) {
    try {
      const font = openFont(await provider.download(input))
      const license = licenseOf(font)
      const measurement = measure(font)
      db.save({ name: input, category: '', source: provider.id, license, measurement })
      return { name: input, license, ...measurement }
    }
    catch {
      continue
    }
  }

  const closest = closestRow(db.all(), input)
  if (!closest) throw new UserError(`No font named "${input}"`)

  console.error(`Did you mean ${closest.name}?`)
  return fromRow(closest)
}
