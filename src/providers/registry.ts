import type { FontProvider } from '~/types'
import { Fontshare } from './fontshare'
import { GoogleFonts } from './google-fonts'

/** A family both providers offer is measured from the first one listed. */
export const PROVIDERS: FontProvider[] = [new GoogleFonts(), new Fontshare()]

export function providerFor(id: string): FontProvider | undefined {
  return PROVIDERS.find(provider => provider.id === id)
}
