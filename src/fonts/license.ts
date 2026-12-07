import type { LoadedFont } from '~/types'

export const LICENSE = {
  ofl: 'OFL',
  apache: 'Apache 2.0',
  ufl: 'Ubuntu Font License',
  itf: 'ITF Free Font License',
}

const PATTERNS: { pattern: RegExp, name: string }[] = [
  { pattern: /openfontlicense|scripts\.sil\.org\/OFL|Open Font License/i, name: LICENSE.ofl },
  { pattern: /apache/i, name: LICENSE.apache },
  { pattern: /ubuntu font licen[cs]e|font\.ubuntu\.com/i, name: LICENSE.ufl },
  { pattern: /fontshare\.com|Indian Type Foundry/i, name: LICENSE.itf },
]

/** The license a font names in its name table, or null when it names none this knows. */
export function licenseOf(font: LoadedFont): string | null {
  return PATTERNS.find(license => license.pattern.test(font.licenseText))?.name ?? null
}
