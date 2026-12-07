import { styleText } from 'node:util'
import { defineCommand } from 'citty'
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
  async run({ args }) {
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

    if (args.json) {
      const fonts = [a, b].map(({ name, license }) => ({ name, license }))
      const betterShown = better.map(({ candidate, comparison }) => ({
        name: candidate.name,
        match: Math.round(comparison.percent),
        license: candidate.license,
      }))
      const match = Math.round(comparison.percent)
      console.log(JSON.stringify({ fonts, match, unlike, better: betterShown }))
      return
    }

    const view = new TerminalView()
    const licenses = [a, b].map(({ license }) => view.license(license)).join(' / ')
    const unlikeLabel = `${b.name} has`
    const labelWidth = view.width(['Shared', unlikeLabel])

    console.log(`\n${view.heading(`${a.name} × ${b.name}`, licenses)}`)
    console.log(view.row(view.meter(comparison.percent), view.verdict(comparison.percent)))
    console.log()
    if (shared.length) console.log(view.list('Shared', shared, labelWidth))
    if (unlike.length) console.log(view.list(unlikeLabel, unlike, labelWidth))
    console.log()

    if (!better.length) {
      console.log(view.row(styleText('dim', `No ${b.kind} font pairs better with ${a.name}.`)))
      console.log()
      return
    }

    console.log(view.heading(`Better ${b.kind} fonts for ${a.name}`))
    const width = view.width(better.map(({ candidate }) => candidate.name))
    for (const { candidate, comparison } of better) {
      const specimen = providerFor(candidate.source)?.specimen(candidate.name)
      const license = styleText('dim', view.license(candidate.license))
      const name = view.name(candidate.name, width, specimen)
      console.log(view.row(view.meter(comparison.percent), name, license))
    }
    console.log()
  },
})
