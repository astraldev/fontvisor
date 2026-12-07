import { readFileSync } from 'node:fs'
import type { Font } from 'fontkit'
import { openFont } from '#fonts/open'
import { fixturePath } from '#support/paths'

export function fixtureBytes(name: string): Uint8Array {
  return new Uint8Array(readFileSync(fixturePath(name)))
}

export function fixtureFont(name: string): Font {
  return openFont(fixtureBytes(name))
}
