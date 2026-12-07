import type { Font } from 'fontkit'

/** Each license by the words its URL or text uses, checked in order. */
const LICENSES: { pattern: RegExp, name: string }[] = [
  { pattern: /openfontlicense|scripts\.sil\.org\/OFL|Open Font License/i, name: 'OFL' },
  { pattern: /apache/i, name: 'Apache 2.0' },
  { pattern: /ubuntu font licen[cs]e|font\.ubuntu\.com/i, name: 'Ubuntu Font License' },
  { pattern: /fontshare\.com|Indian Type Foundry/i, name: 'ITF Free Font License' },
]

/** The license a font file names in its name table, or '' when it names none this knows. */
export function licenseOf(font: Font): string {
  const url = font.getName('licenseURL', 'en') ?? ''
  const text = font.getName('license', 'en') ?? ''
  const named = `${url} ${text}`
  return LICENSES.find(({ pattern }) => pattern.test(named))?.name ?? ''
}
