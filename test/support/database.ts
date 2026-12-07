import { copyFileSync } from 'node:fs'
import { join } from 'node:path'
import { root } from './paths'
import { temporaryFolder } from './temp'

/** A temporary copy of data/fonts.db. */
export function copyDatabase(): string {
  const file = join(temporaryFolder(), 'fonts.db')
  copyFileSync(join(root, 'data/fonts.db'), file)
  return file
}
