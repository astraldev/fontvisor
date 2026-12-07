import { afterEach, describe, expect, it } from 'vitest'
import { TerminalView } from '#utils/terminal-view'

const saved = {
  isTTY: Object.getOwnPropertyDescriptor(process.stdout, 'isTTY'),
  columns: Object.getOwnPropertyDescriptor(process.stdout, 'columns'),
}

/** A view of piped output, as if the terminal were `columns` wide. */
const viewOf = (columns: number) => {
  Object.defineProperty(process.stdout, 'isTTY', { value: false, configurable: true })
  Object.defineProperty(process.stdout, 'columns', { value: columns, configurable: true })
  return new TerminalView()
}

afterEach(() => {
  for (const [key, descriptor] of Object.entries(saved)) {
    if (descriptor) {
      Object.defineProperty(process.stdout, key, descriptor)
    }
    else {
      Reflect.deleteProperty(process.stdout, key)
    }
  }
})

describe('a match shown to a person', () => {
  const view = viewOf(80)

  it('gets the verdict of the tier it falls in, each tier starting at its boundary', () => {
    const verdicts = [100, 75, 74, 55, 54, 35, 34, 0].map(percent => view.verdict(percent))
    expect(verdicts).toEqual([
      'very close',
      'very close',
      'good pair',
      'good pair',
      'loose pair',
      'loose pair',
      'poor pair',
      'poor pair',
    ])
  })
})

describe('a font name', () => {
  it('is padded by the width the terminal shows, so a CJK name keeps the column', () => {
    const name = viewOf(80).name('源ノ角', { width: 10 })
    expect(name).toBe('源ノ角    ')
  })
})

describe('a list too long for the terminal', () => {
  const items = [
    'shorter x-height',
    'heavier',
    'narrower o',
    'more contrast',
    'less overshoot',
  ]

  it('wraps within the width, indents under the first item, and loses no item', () => {
    const lines = viewOf(40).list(items, { text: 'Shared', width: 8 }).split('\n')
    const column = lines[0]?.indexOf(items[0] ?? '') ?? -1

    expect(lines.length).toBeGreaterThan(1)
    for (const line of lines) {
      expect(line.length).toBeLessThanOrEqual(40)
    }
    for (const line of lines.slice(1)) {
      expect(line.slice(0, column).trim()).toBe('')
    }
    for (const item of items) {
      expect(lines.join(' ')).toContain(item)
    }
  })
})
