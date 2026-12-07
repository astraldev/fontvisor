import { copyFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { root } from '#support/paths'

/** A temporary copy of data/fonts.db. */
export function copyDatabase(): string {
  const dir = mkdtempSync(join(tmpdir(), 'font-match-'))
  const file = join(dir, 'fonts.db')
  copyFileSync(join(root, 'data/fonts.db'), file)
  return file
}
