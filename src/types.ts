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
export type Target = { name: string, license: string } & Measurement

export type Point = [x: number, y: number]
export type Span = [start: number, end: number]

export type FontRow = {
  name: string
  /** The provider's category, or '' for a local file. */
  category: string
  /** The provider's id, or the path of a local file. */
  source: string
  kind: Kind
  /** The license the font file names, or '' when unknown. */
  license: string
} & Features

export type ProviderFamily = {
  name: string
  category: string
  designers: string[]
  latin: boolean
}

export interface FontProvider {
  readonly id: string
  /** Every family worth measuring: text faces, not display or script ones. */
  families(): Promise<ProviderFamily[]>
  /** The regular weight of a family, as font file bytes. */
  download(name: string): Promise<Uint8Array>
  specimen(name: string): string
}
