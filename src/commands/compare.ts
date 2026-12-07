import { styleText } from 'node:util'
import { defineCommand } from 'citty'
import { findFont } from '#fonts/find-font'
import { compareFonts, REPORT_DEFAULTS } from '#match/report'
import { providerFor } from '#providers/registry'
import { FontDatabase } from '#store/font-database'
import { TerminalView } from '#utils/terminal-view'
import { UserError } from '#utils/user-error'
import { json } from './args'
import { output, notice } from '#utils/logger'

const MAX_ALTERNATIVES = 50

export default defineCommand({
  meta: {
    name: 'compare',
    description: 'Score two fonts as a pair, 0 to 100%, and name where they match and differ',
  },
  args: {
    first: {
      type: 'positional',
      required: true,
      description: 'The first font: a name (typos find the closest), a font file or a folder',
    },
    second: {
      type: 'positional',
      required: false,
      description: 'The second font, given the same way as the first, or with --to',
    },
    to: {
      type: 'string',
      description: 'The second font, named as in compare Inter --to Roboto',
    },
    alternatives: {
      type: 'string',
      default: String(REPORT_DEFAULTS.alternatives),
      description: `How many fonts that pair better than the second, 0 to ${MAX_ALTERNATIVES}`,
    },
    json,
  },
  async run(context) {
    const args = context.args
    const alternatives = Number(args.alternatives)
    const inRange = alternatives >= 0 && alternatives <= MAX_ALTERNATIVES
    if (!Number.isInteger(alternatives) || !inRange) {
      const range = `from 0 to ${MAX_ALTERNATIVES}`
      throw new UserError(`--alternatives must be a whole number ${range}`)
    }

    if (args.second && args.to) {
      throw new UserError(`Name the second font once: "${args.second}" or --to "${args.to}"`)
    }

    const second = args.to ?? args.second
    if (!second) {
      throw new UserError('Name a second font, as in compare Inter --to Roboto')
    }

    const db = new FontDatabase()
    const catalogue = db.all()
    const a = await findFont(args.first, db)
    const b = await findFont(second, db)
    const report = compareFonts(a, b, catalogue, { alternatives })
    const guesses = [a, b].filter(font => font.guessed).map(font => font.name)

    if (args.json) {
      for (const name of guesses) {
        notice.log(`Did you mean ${name}?`)
      }
      output.log(JSON.stringify(report))
      return
    }

    const view = new TerminalView()
    for (const name of guesses) {
      notice.log(view.guess(name))
    }
    const licenses = report.fonts.map(font => view.license(font.license)).join(' / ')
    const unlikeLabel = `${b.name} has`
    const labelWidth = view.width(['Shared', unlikeLabel])

    output.log(`\n${view.heading(`${a.name} × ${b.name}`, licenses)}`)
    output.log(view.row(view.meter(report.match), view.verdict(report.match)))
    output.log('')
    if (report.shared.length) {
      output.log(view.list(report.shared, { text: 'Shared', width: labelWidth }))
    }
    if (report.unlike.length) {
      output.log(view.list(report.unlike, { text: unlikeLabel, width: labelWidth }))
    }
    output.log('')

    // --alternatives 0 asks for no list, which says nothing about whether better fonts exist
    if (alternatives === 0) {
      return
    }

    if (!report.alternatives.length) {
      output.log(view.row(styleText('dim', `No ${b.kind} font pairs better with ${a.name}.`)))
      output.log('')
      return
    }

    const sources = new Map(catalogue.map(row => [row.name, row.source]))
    const width = view.width(report.alternatives.map(font => font.name))
    output.log(view.heading(`Better ${b.kind} fonts for ${a.name}`))
    for (const font of report.alternatives) {
      const url = providerFor(sources.get(font.name) ?? '')?.specimen(font.name)
      const license = styleText('dim', view.license(font.license))
      const name = view.name(font.name, { width, url })
      output.log(view.row(view.meter(font.match), name, license))
    }
    output.log('')
  },
})
