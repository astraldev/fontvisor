import type { FontRow } from '~/types'
import { providerFor } from '#providers/registry'

const SAMPLE = 'Hamburgefonstiv 0123'

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  '\'': '&#39;',
}

function escape(text: string): string {
  return text.replace(/[&<>"']/g, character => ESCAPES[character] ?? character)
}

function localFace(font: FontRow): string {
  const family = escape(font.name)
  return `@font-face { font-family: "${family}"; src: url("file://${escape(font.source)}"); }`
}

function card(font: FontRow): string {
  const stylesheet = providerFor(font.source)?.stylesheet(font.name)
  const loads = stylesheet ? ` data-stylesheet="${escape(stylesheet)}"` : ''
  const family = escape(font.name)
  const details = [font.kind, font.license ?? 'license unknown'].map(escape).join(' · ')
  return `<li${loads}>
  <p class="sample" style="font-family: '${family}', system-ui">${SAMPLE}</p>
  <p class="name">${family}</p>
  <p class="details">${details}</p>
</li>`
}

/** A page showing each font in its own face, in a grid that loads fonts as they scroll in. */
export function gridPage(fonts: FontRow[]): string {
  const localFaces = fonts.filter(font => !providerFor(font.source)).map(localFace)
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>fontvisor fonts</title>
<style>
  :root { color-scheme: light dark; font-family: system-ui; }
  body { margin: 0; padding: 24px; }
  ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 16px;
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); }
  li { border: 1px solid color-mix(in srgb, currentColor 15%, transparent); border-radius: 8px;
    padding: 16px; content-visibility: auto; contain-intrinsic-size: auto 140px; }
  .sample { font-size: 28px; margin: 0 0 12px; }
  .name { font-weight: 600; margin: 0; }
  .details { opacity: 0.6; margin: 4px 0 0; font-size: 14px; }
  ${localFaces.join('\n  ')}
</style>
</head>
<body>
<h1>${fonts.length} fonts</h1>
<ul>
${fonts.map(card).join('\n')}
</ul>
<script>
  const load = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = entry.target.dataset.stylesheet
      document.head.append(link)
      load.unobserve(entry.target)
    }
  })
  for (const card of document.querySelectorAll('[data-stylesheet]')) {
    load.observe(card)
  }
</script>
</body>
</html>
`
}
