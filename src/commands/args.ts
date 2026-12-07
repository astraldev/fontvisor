import type { BooleanArgDef } from 'citty'

export const json: BooleanArgDef = {
  type: 'boolean',
  default: Boolean(process.env.CI),
  description: 'Print one line of JSON instead of styled text. On by default when CI is set',
}
