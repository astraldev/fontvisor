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
/** The shape of every block of output. */
const LAYOUT = {
  /** Cells in a match bar. */
  barCells: 10,
  /** Left margin of every line. */
  indent: '  ',
  /** The width to wrap at when the output is not a terminal. */
  pipedColumns: 80,
}

/** Lays out command output for a terminal: bars, aligned rows, wrapped lists and links. */
export class TerminalView {
  private readonly columns = process.stdout.columns ?? LAYOUT.pipedColumns

  heading(text: string, note = ''): string {
    return `${LAYOUT.indent}${styleText('bold', text)}${note && ` ${styleText('dim', note)}`}`
  }

  /** Asks about a name read from a typo or part of a name, the guess in bold. */
  guess(name: string): string {
    return `\n${LAYOUT.indent}Did you mean ${styleText('bold', name)}?`
  }

  row(...cells: string[]): string {
    return `${LAYOUT.indent}${cells.join('  ')}`
  }

  /** A bar and a percentage, coloured by how good the pair is: `━━━━━━────  60%`. */
  meter(percent: number): string {
    const filled = Math.round((percent / 100) * LAYOUT.barCells)
    const full = styleText(this.tier(percent).color, '━'.repeat(filled))
    const empty = styleText('dim', '─'.repeat(LAYOUT.barCells - filled))
    const bar = full + empty
    return `${bar} ${styleText('bold', `${Math.round(percent)}%`.padStart(4))}`
  }

  verdict(percent: number): string {
    const { color, label } = this.tier(percent)
    return styleText(color, label)
  }

  /** The license's name, or a note that the font file names none. */
  license(license: string | null): string {
    return license ?? 'license unknown'
  }

  /** The widest of these texts as the terminal shows them, wide characters counted twice. */
  width(texts: string[]): number {
    return Math.max(0, ...texts.map(text => stringWidth(text)))
  }

  /** The name padded to the column `width`, linked to `url` in terminals that follow links. */
  name(name: string, column: { width: number, url?: string }): string {
    const padding = ' '.repeat(Math.max(0, column.width - stringWidth(name)))
    const linked = column.url ? terminalLink(name, column.url, { fallback: false }) : name
    return linked + padding
  }

  /** `heading  item · item · item`, wrapped to the terminal with the items' column kept. */
  list(items: string[], heading: { text: string, width: number }): string {
    const labelPadding = ' '.repeat(Math.max(0, heading.width - stringWidth(heading.text)))
    const lead = `${LAYOUT.indent}${heading.text}${labelPadding}  `
    const room = this.columns - stringWidth(lead)
    const lines = ['']
    for (const item of items) {
      const line = lines.at(-1) ?? ''
      const joined = line ? `${line} · ${item}` : item
      if (line && stringWidth(joined) > room) {
        lines.push(item)
      }
      else {
        lines[lines.length - 1] = joined
      }
    }
    const styledLead = lead.replace(heading.text, styleText('dim', heading.text))
    const hangingIndent = ' '.repeat(stringWidth(lead))
    return lines.map((line, i) => (i === 0 ? styledLead : hangingIndent) + line).join('\n')
  }

  private tier(percent: number): Tier {
    return TIERS.find(tier => percent >= tier.least) ?? POOR
  }
}
