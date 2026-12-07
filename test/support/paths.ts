import { resolve } from 'node:path'

export const root = resolve(import.meta.dirname, '../..')

export function fixturePath(name: string): string {
  return resolve(root, 'test/fixtures', name)
}
