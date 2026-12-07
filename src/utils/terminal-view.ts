import { styleText } from 'node:util'
import stringWidth from 'string-width'
import terminalLink from 'terminal-link'

type Color = 'green' | 'cyan' | 'yellow' | 'red'
type Tier = { least: number, label: string, color: Color }

const POOR: Tier = { least: 0, label: 'poor pair', color: 'red' }
const TIERS: Tier[] = [
  { least: 75, label: 'very close', color: 'green' },
  { least: 55, label: 'good pair', color: 'cyan' },
  { least: 35, label: 'loose pair', color: 'yellow' },
  POOR,
]
const BAR_CELLS = 10
const INDENT = '  '

/** Lays out command output for a terminal: bars, aligned rows, wrapped lists and links. */
export class TerminalView {
  private readonly columns = process.stdout.columns ?? 100

  heading(text: string, note = ''): string {
    return `${INDENT}${styleText('bold', text)}${note && ` ${styleText('dim', note)}`}`
  }

  row(...cells: string[]): string {
    return `${INDENT}${cells.join('  ')}`
  }

  /** A bar and a percentage, coloured by how good the pair is: `██████░░░░  60%`. */
  meter(percent: number): string {
    const filled = Math.round((percent / 100) * BAR_CELLS)
    const full = styleText(this.tier(percent).color, '█'.repeat(filled))
    const empty = styleText('dim', '░'.repeat(BAR_CELLS - filled))
    const bar = full + empty
    return `${bar} ${styleText('bold', `${Math.round(percent)}%`.padStart(4))}`
  }

  verdict(percent: number): string {
    const { color, label } = this.tier(percent)
    return styleText(color, label)
  }

  /** The license's name, or a note that the font file names none. */
  license(license: string): string {
    return license || 'license unknown'
  }

  /** The widest of these texts as the terminal shows them, wide characters counted twice. */
  width(texts: string[]): number {
    return Math.max(0, ...texts.map(text => stringWidth(text)))
  }

  /** The name padded to `width`, linked to `url` in terminals that follow links. */
  name(name: string, width: number, url?: string): string {
    const padding = ' '.repeat(Math.max(0, width - stringWidth(name)))
    const shown = url ? terminalLink(name, url, { fallback: false }) : name
    return shown + padding
  }

  /** `label  item · item · item`, wrapped to the terminal with the items' column kept. */
  list(label: string, items: string[], labelWidth: number): string {
    const labelPadding = ' '.repeat(Math.max(0, labelWidth - stringWidth(label)))
    const lead = `${INDENT}${label}${labelPadding}  `
    const room = this.columns - stringWidth(lead)
    const lines = ['']
    for (const item of items) {
      const line = lines.at(-1) ?? ''
      const joined = line ? `${line} · ${item}` : item
      if (line && stringWidth(joined) > room) lines.push(item)
      else lines[lines.length - 1] = joined
    }
    const styledLead = lead.replace(label, styleText('dim', label))
    const hangingIndent = ' '.repeat(stringWidth(lead))
    return lines.map((line, i) => (i === 0 ? styledLead : hangingIndent) + line).join('\n')
  }

  private tier(percent: number): Tier {
    return TIERS.find(({ least }) => percent >= least) ?? POOR
  }
}
