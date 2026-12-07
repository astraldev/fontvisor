import { styleText } from 'node:util'
import { defineCommand } from 'citty'
import { PAIR_DEFAULTS, pairsFor } from '#match/pairs'
import { findFont } from '#fonts/find-font'
import { providerFor } from '#providers/registry'
import { FontDatabase } from '#store/font-database'
import { TerminalView } from '#utils/terminal-view'
import { UserError } from '#utils/user-error'
import { json } from './args'
import { output, notice } from '#utils/logger'

const MAX_TOP = 50

export default defineCommand({
  meta: {
    name: 'suggest',
    description: 'List the fonts of each other kind (mono, sans, serif) that pair with a font',
  },
  args: {
    font: {
      type: 'positional',
      required: true,
      description: 'A font name (typos find the closest stored font), a font file or folder',
    },
    top: {
      type: 'string',
      default: String(PAIR_DEFAULTS.top),
      description: `How many fonts to list of each kind, from 1 to ${MAX_TOP}`,
    },
    json,
  },
  async run(context) {
    const args = context.args
    const top = Number(args.top)
    if (!Number.isInteger(top) || top < 1 || top > MAX_TOP) {
      throw new UserError(`--top must be a whole number from 1 to ${MAX_TOP}`)
    }

    const db = new FontDatabase()
    const catalogue = db.all()
    const target = await findFont(args.font, db)
    const pairs = pairsFor(target, catalogue, { top })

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

    for (const [kind, fonts] of groups) {
      output.log(`\n${view.heading(kind)}`)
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
