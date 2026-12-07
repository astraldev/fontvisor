import { styleText } from 'node:util'
import { defineCommand } from 'citty'
import { KINDS } from '#measure/measure'
import { providerFor } from '#providers/registry'
import { FontDatabase } from '#store/font-database'
import { gridPage } from '#utils/grid-page'
import { output } from '#utils/logger'
import { TerminalView } from '#utils/terminal-view'
import { UserError } from '#utils/user-error'
import { json } from './args'

export default defineCommand({
  meta: {
    name: 'list',
    description: 'The stored fonts, with their kind, license and where they come from',
  },
  args: {
    kind: {
      type: 'string',
      description: `Only fonts of this kind: ${KINDS.join(', ')}`,
    },
    license: {
      type: 'string',
      description: 'Only fonts under this license, such as OFL',
    },
    html: {
      type: 'string',
      description: 'Write a page showing every font in its own face to this file',
    },
    json,
  },
  async run(context) {
    const args = context.args
    const kind = KINDS.find(known => known === args.kind)
    if (args.kind && !kind) {
      throw new UserError(`--kind must be one of ${KINDS.join(', ')}`)
    }

    const license = args.license?.toLowerCase()
    const fonts = new FontDatabase().all()
      .filter(font => !kind || font.kind === kind)
      .filter(font => !license || font.license?.toLowerCase() === license)
      .toSorted((a, b) => a.name.localeCompare(b.name))

    if (args.html) {
      await Bun.write(args.html, gridPage(fonts))
      output.log(`wrote ${fonts.length} fonts to ${args.html}`)
      return
    }
    if (args.json) {
      const listed = fonts.map(font => ({
        name: font.name,
        kind: font.kind,
        license: font.license,
        source: font.source,
      }))
      output.log(JSON.stringify(listed))
      return
    }

    const view = new TerminalView()
    const width = view.width(fonts.map(font => font.name))
    output.log('')
    for (const font of fonts) {
      const url = providerFor(font.source)?.specimen(font.name)
      const details = styleText('dim', `${view.license(font.license)} · ${font.source}`)
      output.log(view.row(view.name(font.name, { width, url }), font.kind.padEnd(5), details))
    }
    output.log(`\n${view.row(styleText('dim', `${fonts.length} fonts`))}\n`)
  },
})
