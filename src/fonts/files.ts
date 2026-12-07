import type { LoadedFont } from '~/types'
import { UserError } from '#utils/user-error'
import { FontkitLoader, REGULAR_WEIGHT } from '#fonts/loaders/fontkit'

const FONT_FILES = new Bun.Glob('**/*.{ttf,otf,woff,woff2,ttc}')
/** Sorts a family's faces toward its regular one: uprights first, then nearest weight 400. */
function closerToRegular(a: LoadedFont, b: LoadedFont): number {
  const slant = Number(a.italic) - Number(b.italic)
  if (slant !== 0) return slant
  return Math.abs(a.weight - REGULAR_WEIGHT) - Math.abs(b.weight - REGULAR_WEIGHT)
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
  return faces.toSorted(closerToRegular)[0] ?? null
}
