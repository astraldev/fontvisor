import type { Font, FontCollection } from 'fontkit'

// fontkit 3 reads any Uint8Array, but @types/fontkit was written for fontkit 2's Buffer.
declare module 'fontkit' {
  export function create(data: Uint8Array, postscriptName?: string): Font | FontCollection
}
