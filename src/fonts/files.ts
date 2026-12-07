import type { LoadedFont } from '~/types'
import { UserError } from '#utils/user-error'
import { FontkitLoader, REGULAR_WEIGHT } from '#fonts/loaders/fontkit'

const FONT_FILES = new Bun.Glob('**/*.{ttf,otf,woff,woff2,ttc}')
/** Puts every italic behind every upright when picking a family's regular face. */
const ITALIC_PENALTY = 1000

/** How far a face is from the regular style: its distance from weight 400, italics last. */
function distanceFromRegular(face: LoadedFont): number {
  return Math.abs(face.weight - REGULAR_WEIGHT) + (face.italic ? ITALIC_PENALTY : 0)
}

async function openFile(path: string): Promise<LoadedFont> {
  const bytes = await Bun.file(path).bytes()
  try {
    return new FontkitLoader().load(bytes)
  }
  catch {
    throw new UserError(`"${path}" is not a font file`)
  }
}

/** A font file, or a folder's regular face. Null when nothing is at the path. */
export async function openPath(path: string): Promise<LoadedFont | null> {
  const file = Bun.file(path)
  if (await file.exists()) return openFile(path)

  let names: string[]
  try {
    names = await Array.fromAsync(FONT_FILES.scan({ cwd: path, absolute: true }))
  }
  catch {
    return null
  }
  const faces = await Promise.all(names.map(openFile))
  const byDistance = (a: LoadedFont, b: LoadedFont) =>
    distanceFromRegular(a) - distanceFromRegular(b)
  return faces.toSorted(byDistance)[0] ?? null
}
