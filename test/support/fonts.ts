import { readFileSync } from 'node:fs'
import type { LoadedFont } from '~/types'
import { FontkitLoader } from '#fonts/loaders/fontkit'
import { fixturePath } from './paths'

export function fixtureBytes(name: string): Uint8Array {
  return new Uint8Array(readFileSync(fixturePath(name)))
}

export function fixtureFont(name: string): LoadedFont {
  return new FontkitLoader().load(fixtureBytes(name))
}
