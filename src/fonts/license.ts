import type { LoadedFont } from '~/types'

/** Each license by the words its URL or text uses, checked in order. */
const LICENSES: { pattern: RegExp, name: string }[] = [
  { pattern: /openfontlicense|scripts\.sil\.org\/OFL|Open Font License/i, name: 'OFL' },
  { pattern: /apache/i, name: 'Apache 2.0' },
  { pattern: /ubuntu font licen[cs]e|font\.ubuntu\.com/i, name: 'Ubuntu Font License' },
  { pattern: /fontshare\.com|Indian Type Foundry/i, name: 'ITF Free Font License' },
]

/** The license a font names in its name table, or null when it names none this knows. */
export function licenseOf(font: LoadedFont): string | null {
  return LICENSES.find(license => license.pattern.test(font.licenseText))?.name ?? null
}
