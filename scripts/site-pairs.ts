import { Comparison } from '#match/comparison'
import { FontDatabase } from '#store/font-database'
import { output } from '#utils/logger'
import { SETS } from './site-sets'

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
