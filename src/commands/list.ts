import { styleText } from 'node:util'
import { defineCommand } from 'citty'
import type { FontRow, Kind, Target } from '~/types'
import { findFont } from '#fonts/find-font'
import { pairsFor, pairsInKind } from '#match/pairs'
import { KINDS } from '#measure/measure'
import { providerFor } from '#providers/registry'
import { FontDatabase } from '#store/font-database'
import { gridPage } from '#utils/grid-page'
import { notice, output } from '#utils/logger'
import { TerminalView } from '#utils/terminal-view'
import { UserError } from '#utils/user-error'
import { json } from './args'

/**
 * The target, then the 5 fonts of each kind that `pair` and `suggest` rank best for it, best
 * match first. Only `kind`, when given, is ranked.
 */
function relatedTo(target: Target, catalogue: FontRow[], kind?: Kind): FontRow[] {
  const top = { top: 5 }
  const pairs = kind
    ? [pairsInKind(target, catalogue, kind, top)]
    : [pairsInKind(target, catalogue, target.kind, top), pairsFor(target, catalogue, top)]
  const names = pairs.flatMap(pair => Object.values(pair.suggestions).flat())
    .map(font => font.name)
  const rows = new Map(catalogue.map(row => [row.name, row]))
  return [target.name, ...names].flatMap(name => rows.get(name) ?? [])
}

export default defineCommand({
  meta: {
    name: 'list',
    description: 'List the stored fonts with their kind, license and source',
  },
  args: {
    font: {
      type: 'positional',
      required: false,
      description: 'A font name, file or folder. Lists it, then the fonts that pair with it',
    },
    kind: {
      type: 'string',
      description: `List only fonts of this kind: ${KINDS.join(', ')}`,
    },
    license: {
      type: 'string',
      description: 'List only fonts under this license, such as OFL (any letter case)',
    },
    html: {
      type: 'string',
      description: 'Write the listed fonts to this HTML file, each shown in its own face',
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
    const db = new FontDatabase()
    const catalogue = db.all()
      .filter(font => !license || font.license?.toLowerCase() === license)
    const target = args.font ? await findFont(args.font, db) : undefined
    if (target?.guessed) {
      const question = `Did you mean ${target.name}?`
      notice.log(args.json ? question : new TerminalView().guess(target.name))
    }
    const listed = target
      ? relatedTo(target, catalogue, kind)
      : catalogue.toSorted((a, b) => a.name.localeCompare(b.name))
    const fonts = listed.filter(font => !kind || font.kind === kind)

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
