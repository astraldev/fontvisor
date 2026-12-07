import { styleText } from 'node:util'
import { defineCommand } from 'citty'
import { pairsInKind } from '#match/pairs'
import { findFont } from '#fonts/find-font'
import { KINDS } from '#measure/measure'
import { providerFor } from '#providers/registry'
import { FontDatabase } from '#store/font-database'
import { TerminalView } from '#utils/terminal-view'
import { UserError } from '#utils/user-error'
import { json } from './args'
import { output, notice } from '#utils/logger'

export default defineCommand({
  meta: {
    name: 'pair',
    description: 'List the fonts of one kind that pair with a font, by default its own kind',
  },
  args: {
    font: {
      type: 'positional',
      required: true,
      description: 'A font name (typos find the closest stored font), a font file or folder',
    },
    kind: {
      type: 'string',
      description: `The kind to list: ${KINDS.join(', ')}. Without it, the font's own kind`,
    },
    top: {
      type: 'string',
      default: '5',
      description: 'How many fonts to list, from 1 to 50',
    },
    json,
  },
  async run(context) {
    const args = context.args
    const top = Number(args.top)
    if (!Number.isInteger(top) || top < 1 || top > 50) {
      throw new UserError('--top must be a whole number from 1 to 50')
    }
    const kind = KINDS.find(known => known === args.kind)
    if (args.kind && !kind) {
      throw new UserError(`--kind must be one of ${KINDS.join(', ')}`)
    }

    const db = new FontDatabase()
    const catalogue = db.all()
    const target = await findFont(args.font, db)
    const pairs = pairsInKind(target, catalogue, kind ?? target.kind, { top })

    if (args.json) {
      if (target.guessed) {
        notice.log(`Did you mean ${target.name}?`)
      }
      output.log(JSON.stringify(pairs))
      return
    }

    const sources = new Map(catalogue.map(row => [row.name, row.source]))
    const view = new TerminalView()
    if (target.guessed) {
      notice.log(view.guess(target.name))
    }
    const groups = Object.entries(pairs.suggestions)
    const width = view.width(groups.flatMap(group => group[1].map(font => font.name)))
    output.log(`\n${view.heading(`Pairs for ${pairs.font}`, pairs.kind)}`)

    for (const [listed, fonts] of groups) {
      output.log(`\n${view.heading(listed)}`)
      for (const font of fonts) {
        const specimen = providerFor(sources.get(font.name) ?? '')?.specimen(font.name)
        const notes = [view.license(font.license), ...font.differences].join(' · ')
        const name = view.name(font.name, { width, url: specimen })
        output.log(view.row(view.meter(font.match), name, styleText('dim', notes)))
      }
    }
    output.log('')
  },
})
