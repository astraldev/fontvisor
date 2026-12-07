import { styleText } from 'node:util'
import { defineCommand } from 'citty'
import { licenseOf } from '#fonts/license'
import { measure } from '#measure/measure'
import { openPath } from '#fonts/files'
import { FontDatabase } from '#store/font-database'
import { UserError } from '#utils/user-error'
import { output } from '#utils/logger'

export default defineCommand({
  meta: {
    name: 'add',
    description: 'Measure font files on this computer and store them for the other commands',
  },
  args: {
    path: {
      type: 'positional',
      required: true,
      description: 'Font files (.ttf, .otf, .woff, .woff2, .ttc) or folders of them',
    },
  },
  async run(context) {
    const args = context.args
    const db = new FontDatabase()
    for (const path of args._) {
      const font = await openPath(path)
      if (!font) throw new UserError(`No font file at "${path}"`)

      const name = font.familyName
      if (!name) throw new UserError(`"${path}" names no font family to store it under`)

      const measurement = measure(font)
      db.save({ name, category: null, source: path, license: licenseOf(font), measurement })
      output.log(`added ${styleText('bold', name)} ${styleText('dim', measurement.kind)}`)
    }
  },
})
