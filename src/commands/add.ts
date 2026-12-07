import { styleText } from 'node:util'
import { defineCommand } from 'citty'
import { licenseOf } from '#fonts/license'
import { measure } from '#fonts/measure'
import { openPath } from '#fonts/open'
import { FontDatabase } from '#store/font-database'
import { UserError } from '#utils/user-error'

export default defineCommand({
  meta: {
    name: 'add',
    description: 'Measure local fonts and store them for suggest and compare',
  },
  args: {
    path: {
      type: 'positional',
      required: true,
      description: 'Font files (.ttf, .otf, .woff, .woff2, .ttc) or folders of them',
    },
  },
  async run({ args }) {
    const db = new FontDatabase()
    for (const path of args._) {
      const font = await openPath(path)
      if (!font) throw new UserError(`No font file at "${path}"`)

      const measurement = measure(font)
      const name = font.familyName
      db.save({ name, category: '', source: path, license: licenseOf(font), measurement })
      console.log(`added ${styleText('bold', name)} ${styleText('dim', measurement.kind)}`)
    }
  },
})
