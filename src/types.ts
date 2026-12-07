export type Kind = 'sans' | 'serif' | 'mono'

export type Feature =
  | 'xhCap'
  | 'asc'
  | 'desc'
  | 'overshoot'
  | 'stem'
  | 'contrast'
  | 'stress'
  | 'round'
  | 'oWide'
  | 'cAperture'
  | 'eAperture'
  | 'aStorey'
  | 'gStorey'

export type FeatureDefinition = {
  key: Feature
  /** How much the feature varies between fonts. A gap this wide is one unit of mismatch. */
  tolerance: number
  /** The feature's name as people read it, such as `x-height`. */
  name: string
  /** How a font with more of the feature is described, such as `taller x-height`. */
  more: string
  /** How a font with less of the feature is described, such as `shorter x-height`. */
  less: string
}

export type Features = Record<Feature, number>
export type Gap = { feature: FeatureDefinition, gap: number }

export type Measurement = { kind: Kind, features: Features }

/** A font that pairs with another: how well, its license, and how it looks different. */
export type Pair = {
  name: string
  match: number
  license: string | null
  differences: string[]
}
export type Pairs = { font: string, kind: Kind, suggestions: Partial<Record<Kind, Pair[]>> }

/** What `compare --json` prints: the two fonts, their match, and better alternatives. */
export type ComparisonReport = {
  fonts: { name: string, license: string | null }[]
  match: number
  /** The features the two fonts measure alike. */
  shared: string[]
  /** How the second font looks different, largest difference first. */
  unlike: string[]
  /** Fonts of the second font's kind that pair better with the first, best first. */
  alternatives: Omit<Pair, 'differences'>[]
}

/** How a comparison is reported. Every field has a default in `REPORT_DEFAULTS`. */
export type ReportOptions = {
  /** In tolerances: a gap at least this wide is named as a difference. */
  notableGap: number
  /** In tolerances: a gap under this counts as shared. */
  sharedGap: number
  /** How many alternatives to the second font to offer. */
  alternatives: number
}
export type Target = {
  name: string
  license: string | null
  /** True when the name came from a typo or part of a name, so the user is asked. */
  guessed?: boolean
} & Measurement

/** A pen move in a glyph outline, in font units with y pointing up. */
export type GlyphCommand =
  | { type: 'move' | 'line', x: number, y: number }
  | { type: 'quadratic', cx: number, cy: number, x: number, y: number }
  | { type: 'cubic', c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number }
  | { type: 'close' }

export type LoadedGlyph = { advanceWidth: number, commands: GlyphCommand[] }

/** A font as measuring needs it, whichever parser read the file. */
export interface LoadedFont {
  /** Null when the name table names no family. */
  familyName: string | null
  /** The family and style, such as `Lato Bold`, or null when the name table has none. */
  fullName: string | null
  /** The size of the em square, which every outline coordinate is measured in. */
  unitsPerEm: number
  /** The OS/2 weight class, such as 400 for regular. */
  weight: number
  /** True when the font slants, read from its italic angle. */
  italic: boolean
  /** The license URL and text from the name table, joined. */
  licenseText: string
  /** Null when the font has no glyph for the character. */
  glyph(character: string): LoadedGlyph | null
}

/** Reads font file bytes into a `LoadedFont`. Each parser gets one. */
export interface FontLoader {
  load(bytes: Uint8Array): LoadedFont
}

export type Point = [x: number, y: number]
export type Span = [start: number, end: number]

export type FontRow = {
  /** The family name, which identifies the row. */
  name: string
  /** The provider's category, or null for a local file. */
  category: string | null
  /** The provider's id, or the path of a local file. */
  source: string
  /** Mono, serif or sans, as measured from the letters. */
  kind: Kind
  /** The license the font file names, or null when it names none this knows. */
  license: string | null
} & Features

export type ProviderFamily = {
  name: string
  category: string
  designers: string[]
  latin: boolean
  license: string | null
}

export interface FontProvider {
  readonly id: string
  /** Every family worth measuring: text faces, not display or script ones. */
  families(): Promise<ProviderFamily[]>
  /** The regular weight of a family, as font file bytes. */
  download(name: string): Promise<Uint8Array>
  specimen(name: string): string
  /** CSS that loads the family's regular weight, for showing it on a web page. */
  stylesheet(name: string): string
}
