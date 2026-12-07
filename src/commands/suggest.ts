import { styleText } from 'node:util'
import { defineCommand } from 'citty'
import type { Kind } from '~/types'
import { Comparison } from '#fonts/comparison'
import { resolve } from '#fonts/resolve'
import { providerFor } from '#providers/registry'
import { FontDatabase } from '#store/font-database'
import { TerminalView } from '#utils/terminal-view'
import { UserError } from '#utils/user-error'
import { json } from './args'

const KINDS: Kind[] = ['mono', 'sans', 'serif']
const MAX_TOP = 50

export default defineCommand({
  meta: {
    name: 'suggest',
    description: 'Fonts of every other kind (sans, serif, mono) that pair with a font',
  },
  args: {
    font: {
      type: 'positional',
      required: true,
      description: 'A font name (typos allowed), a font file or a folder of them',
    },
    top: {
      type: 'string',
      default: '3',
      description: `How many fonts of each kind, at most ${MAX_TOP}`,
    },
    json,
  },
  async run({ args }) {
    const top = Number(args.top)
    if (!Number.isInteger(top) || top < 1 || top > MAX_TOP) {
      throw new UserError(`--top must be a whole number from 1 to ${MAX_TOP}`)
    }

    const db = new FontDatabase()
    const target = await resolve(args.font, db)
    const others = db.all().filter(row => row.name !== target.name)
    const groups = KINDS.filter(kind => kind !== target.kind).map((kind) => {
      const candidates = others.filter(row => row.kind === kind)
      return { kind, matches: Comparison.rank(target.features, candidates).slice(0, top) }
    })

    if (args.json) {
      const suggestions = Object.fromEntries(groups.map(({ kind, matches }) => {
        const shown = matches.map(({ candidate, comparison }) => ({
          name: candidate.name,
          match: Math.round(comparison.percent),
          license: candidate.license,
        }))
        return [kind, shown]
      }))
      console.log(JSON.stringify({ font: target.name, kind: target.kind, suggestions }))
      return
    }

    const view = new TerminalView()
    const shown = groups.flatMap(({ matches }) => matches)
    const width = view.width(shown.map(({ candidate }) => candidate.name))
    console.log(`\n${view.heading(`Pairs for ${target.name}`, target.kind)}`)

    for (const { kind, matches } of groups) {
      console.log(`\n${view.heading(kind)}`)
      for (const { candidate, comparison } of matches) {
        const specimen = providerFor(candidate.source)?.specimen(candidate.name)
        const differences = comparison.differences(0).slice(0, 2)
        const notes = [view.license(candidate.license), ...differences].join(' · ')
        const name = view.name(candidate.name, width, specimen)
        console.log(view.row(view.meter(comparison.percent), name, styleText('dim', notes)))
      }
    }
    console.log()
  },
})
