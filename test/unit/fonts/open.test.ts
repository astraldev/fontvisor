import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openFont, openPath } from '#fonts/open'
import { UserError } from '#utils/user-error'
import { fixtureBytes } from '#support/fonts'
import { fixturePath } from '#support/paths'

let dir: string

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'font-match-open-'))
})

afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
})

const latoFolder = (name: string, files: string[]) => {
  const folder = join(dir, name)
  mkdirSync(folder)
  for (const file of files) copyFileSync(fixturePath(`lato/${file}`), join(folder, file))
  return folder
}

describe('opening a font', () => {
  it('sets a variable font to weight 400', () => {
    const font = openFont(fixtureBytes('Inconsolata-Variable.ttf'))
    expect(font['OS/2'].usWeightClass).toBe(400)
  })

  it('takes a folder\'s regular face in any file order, else its upright bold', async () => {
    const faces = ['Lato-Bold.ttf', 'Lato-Italic.ttf', 'Lato-Regular.ttf']
    const regularLast = latoFolder('all', faces)
    const noRegular = latoFolder('none', ['Lato-Italic.ttf', 'Lato-Bold.ttf'])
    expect((await openPath(regularLast))?.fullName).toBe('Lato Regular')
    expect((await openPath(noRegular))?.fullName).toBe('Lato Bold')
  })

  it('gives null where nothing is, for the name lookup, but fails on a non-font', async () => {
    const notes = join(dir, 'notes.txt')
    writeFileSync(notes, 'not a font')
    expect(await openPath(join(dir, 'Lato'))).toBeNull()
    await expect(openPath(notes)).rejects.toBeInstanceOf(UserError)
  })
})
