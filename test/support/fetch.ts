import { vi } from 'vitest'

/** Makes `fetch` answer each URL with `respond(url)` as JSON, as a provider's API would. */
export function serveJson(respond: (url: string) => unknown): void {
  const fetch = vi.fn(async (url: string) => new Response(JSON.stringify(respond(url))))
  vi.stubGlobal('fetch', fetch)
}
