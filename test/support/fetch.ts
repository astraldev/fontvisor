import { vi } from 'vitest'

/** Makes every `fetch` answer with `body` as JSON, as a provider's catalogue would. */
export function serveJson(body: unknown): void {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body))))
}
