import { Comparison } from '#match/comparison'
import { FontDatabase } from '#store/font-database'
import { output } from '#utils/logger'

// Font pairs from 20 sites' design systems. The first font is the one pairs are asked for.
const SETS: [site: string, fonts: string[]][] = [
  ['Mozilla Protocol', ['Inter', 'Zilla Slab']],
  ['Mozilla Foundation', ['Nunito Sans', 'Zilla Slab']],
  ['Mozilla 2024 brand', ['Mozilla Text', 'Mozilla Headline']],
  ['rustdoc', ['Source Serif 4', 'Fira Sans', 'Source Code Pro']],
  ['Read the Docs theme', ['Lato', 'Roboto Slab']],
  ['Hugging Face', ['Source Sans 3', 'IBM Plex Mono']],
  ['USWDS', ['Source Sans 3', 'Merriweather', 'Roboto Mono']],
  ['Canada.ca', ['Noto Sans', 'Lato', 'Noto Sans Mono']],
  ['Elastic EUI', ['Inter', 'Roboto Mono']],
  ['GitLab Pajamas', ['Inter', 'JetBrains Mono']],
  ['Raycast', ['Inter', 'JetBrains Mono']],
  ['Django', ['Roboto', 'Fira Mono']],
  ['Vercel Geist', ['Geist', 'Geist Mono']],
  ['GitHub brand', ['Mona Sans', 'Hubot Sans']],
  ['IBM Carbon', ['IBM Plex Sans', 'IBM Plex Mono', 'IBM Plex Serif']],
  ['Svelte', ['EB Garamond', 'DM Serif Display', 'Fira Sans', 'Fira Mono']],
  ['Ontario', ['Open Sans', 'Raleway']],
  ['Ubuntu', ['Ubuntu Sans', 'Ubuntu Sans Mono']],
  ['Red Hat', ['Red Hat Text', 'Red Hat Display', 'Red Hat Mono']],
  ['Somerset Council', ['Source Sans 3', 'Atkinson Hyperlegible']],
]

const rows = new FontDatabase().all()
const byName = new Map(rows.map(row => [row.name, row]))
let inTopTenth = 0
let total = 0
for (const [site, [anchorName = '', ...partners]] of SETS) {
  const anchor = byName.get(anchorName)
  if (!anchor) continue
  for (const name of partners) {
    const partner = byName.get(name)
    if (!partner) continue
    const pool = rows.filter(row => row.kind === partner.kind && row.name !== anchor.name)
    const rank = Comparison.rank(anchor, pool).findIndex(m => m.candidate.name === name) + 1
    const match = Math.round(new Comparison(anchor, partner).percent)
    total++
    if (rank <= pool.length / 10) inTopTenth++
    const place = `${String(rank).padStart(4)}/${pool.length}`
    output.log(`${place}  ${match}%  ${site}: ${anchor.name} → ${name}`)
  }
}
output.log(`\npartner in top 10% of its kind: ${inTopTenth}/${total}`)
