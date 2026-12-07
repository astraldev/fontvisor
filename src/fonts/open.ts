import { create, type Font } from 'fontkit'
import { UserError } from '#utils/user-error'

const REGULAR_WEIGHT = 400
const FONT_FILES = new Bun.Glob('**/*.{ttf,otf,woff,woff2,ttc}')
/** Puts every italic behind every upright when picking a family's regular face. */
const ITALIC_PENALTY = 1000

/** How far a face is from the regular style: its distance from weight 400, italics last. */
function distanceFromRegular(face: Font): number {
  const weight = Math.abs(face['OS/2'].usWeightClass - REGULAR_WEIGHT)
  return weight + (face.italicAngle ? ITALIC_PENALTY : 0)
}

/** The regular style: a collection's first face, and a variable font at weight 400. */
export function openFont(bytes: Uint8Array): Font {
  const opened = create(Buffer.from(bytes))
  const font = 'fonts' in opened ? opened.fonts[0] : opened
  if (!font) throw new Error('Font collection is empty')

  const weight = font.variationAxes.wght
  if (!weight) return font

  const regular = Math.min(weight.max, Math.max(weight.min, REGULAR_WEIGHT))
  return font.getVariation({ wght: regular })
}

/** A font file, or a folder's regular face. Null when nothing is at the path. */
export async function openPath(path: string): Promise<Font | null> {
  const file = Bun.file(path)
  if (await file.exists()) {
    try {
      return openFont(await file.bytes())
    }
    catch {
      throw new UserError(`"${path}" is not a font file`)
    }
  }

  const faces: Font[] = []
  try {
    for await (const name of FONT_FILES.scan({ cwd: path, absolute: true })) {
      faces.push(openFont(await Bun.file(name).bytes()))
    }
  }
  catch {
    return null
  }
  const byDistance = (a: Font, b: Font) => distanceFromRegular(a) - distanceFromRegular(b)
  return faces.toSorted(byDistance)[0] ?? null
}
