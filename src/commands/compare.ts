import { styleText } from 'node:util'
import { defineCommand } from 'citty'
import type { ComparisonReport } from '~/types'
import { Comparison } from '#fonts/comparison'
import { resolve } from '#fonts/resolve'
import { providerFor } from '#providers/registry'
import { FontDatabase } from '#store/font-database'
import { TerminalView } from '#utils/terminal-view'
import { json } from './args'

/** In tolerances: a gap at least this wide is named as a difference. */
const NOTABLE_GAP = 1.5
/** In tolerances: a gap under this counts as shared. */
const SHARED_GAP = 0.5
const BETTER_COUNT = 3

export default defineCommand({
  meta: {
    name: 'compare',
    description: 'How well two fonts pair, what they share and what sets them apart',
  },
  args: {
    first: {
      type: 'positional',
      required: true,
      description: 'A font name, a font file or a folder of them',
    },
    second: {
      type: 'positional',
      required: true,
      description: 'A font name, a font file or a folder of them',
    },
    json,
  },
  async run(context) {
    const args = context.args
    const db = new FontDatabase()
    const a = await resolve(args.first, db)
    const b = await resolve(args.second, db)
    const comparison = new Comparison(a.features, b.features)
    const unlike = comparison.differences(NOTABLE_GAP)
    const shared = comparison.shared(SHARED_GAP)

    const others = db.all().filter(row => row.name !== a.name && row.name !== b.name)
    const better = Comparison.rank(a.features, others.filter(row => row.kind === b.kind))
      .filter(match => match.comparison.percent > comparison.percent)
      .slice(0, BETTER_COUNT)

    const guesses = [a, b].filter(font => font.guessed).map(font => font.name)
    if (args.json) {
      for (const name of guesses) {
        console.error(`Did you mean ${name}?`)
      }
      const fonts = [a, b].map(font => ({ name: font.name, license: font.license }))
      const betterShown = better.map(match => ({
        name: match.candidate.name,
        match: Math.round(match.comparison.percent),
        license: match.candidate.license,
      }))
      const match = Math.round(comparison.percent)
      const report: ComparisonReport = { fonts, match, unlike, better: betterShown }
      console.log(JSON.stringify(report))
      return
    }

    const view = new TerminalView()
    for (const name of guesses) {
      console.error(view.guess(name))
    }
    const licenses = [a, b].map(font => view.license(font.license)).join(' / ')
    const unlikeLabel = `${b.name} has`
    const labelWidth = view.width(['Shared', unlikeLabel])

    console.log(`\n${view.heading(`${a.name} × ${b.name}`, licenses)}`)
    console.log(view.row(view.meter(comparison.percent), view.verdict(comparison.percent)))
    console.log()
    if (shared.length) {
      console.log(view.list(shared, { text: 'Shared', width: labelWidth }))
    }
    if (unlike.length) {
      console.log(view.list(unlike, { text: unlikeLabel, width: labelWidth }))
    }
    console.log()

    if (!better.length) {
      console.log(view.row(styleText('dim', `No ${b.kind} font pairs better with ${a.name}.`)))
      console.log()
      return
    }

    console.log(view.heading(`Better ${b.kind} fonts for ${a.name}`))
    const width = view.width(better.map(match => match.candidate.name))
    for (const match of better) {
      const font = match.candidate
      const url = providerFor(font.source)?.specimen(font.name)
      const license = styleText('dim', view.license(font.license))
      const name = view.name(font.name, { width, url })
      console.log(view.row(view.meter(match.comparison.percent), name, license))
    }
    console.log()
  },
})
