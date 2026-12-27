/** What `scripts/build-example-paths.mjs` stores for one function of an example. */
export interface StoredGraph {
  name: string
  nodes: [kind: string, label: string, x: number, layer: number, spans: Span[]][]
  edges: [from: number, to: number, reason: string][]
}

export type Span = [fromLine: number, fromColumn: number, toLine: number, toColumn: number]

const LAYER = 74
const COLUMN = 96
const NODE_HEIGHT = 30
const MARGIN = 26

/** Places a graph for drawing: widths follow the labels, and nodes in a row never overlap. */
export function drawing({ name, nodes, edges }: StoredGraph) {
  const widths = nodes.map(([, label]) => label.length * 7.6 + 22)
  const xs = nodes.map(([, , x]) => x * COLUMN)
  const rows = new Map<number, number[]>()
  nodes.forEach(([, , , layer], index) => rows.set(layer, [...(rows.get(layer) ?? []), index]))
  for (const row of rows.values()) {
    row.sort((a, b) => xs[a] - xs[b])
    const before = row.map((index) => xs[index])
    for (let i = 1; i < row.length; i++) {
      const least = xs[row[i - 1]] + (widths[row[i - 1]] + widths[row[i]]) / 2 + 14
      xs[row[i]] = Math.max(xs[row[i]], least)
    }
    const shift = row.reduce((sum, index, i) => sum + xs[index] - before[i], 0) / row.length
    row.forEach((index) => (xs[index] -= shift))
  }
  const left = Math.min(...xs.map((x, i) => x - widths[i] / 2))
  const right = Math.max(...xs.map((x, i) => x + widths[i] / 2))
  const bottom = Math.max(...rows.keys()) * LAYER
  /** The arrows out of a step, in words. */
  const describe = (index: number) => {
    const exits = edges.filter(([from]) => from === index).map(([, to, reason]) => `${nodes[to][1]}${reason && ` on ${reason}`}`)
    return `${nodes[index][1]}, ${exits.length ? `goes to ${exits.join(', or ')}` : 'ends here'}`
  }

  return {
    name,
    left: left - MARGIN,
    width: right - left + MARGIN * 2,
    height: bottom + NODE_HEIGHT + 16,
    nodes: nodes.map(([kind, label, , layer], i) => ({ kind, label, x: xs[i], y: layer * LAYER, width: widths[i], description: describe(i) })),
    edges: edges.map(([from, to, reason]) => {
      const [x1, y1] = [xs[from], nodes[from][3] * LAYER + NODE_HEIGHT / 2]
      const [x2, y2] = [xs[to], nodes[to][3] * LAYER - NODE_HEIGHT / 2]
      const isBack = y2 < y1
      const side = right + 20
      const path = isBack
        ? `M${x1} ${y1 - 15}C${side} ${y1} ${side} ${y2 + 30} ${x2 + widths[to] / 2} ${y2 + 15}`
        : `M${x1} ${y1}C${x1} ${y1 + 22} ${x2} ${y2 - 22} ${x2} ${y2}`
      // Failures explain themselves at the node they lead to.
      const shows = !isBack && reason !== 'else' && !/^[A-Z]/.test(reason) && reason.length < 22
      return { from, to, path, reason: shows ? reason : '', x: x1 + (x2 - x1) * 0.72, y: (y1 + y2) / 2 + 7 }
    }),
  }
}

/** Wraps the given places of a code block in `<mark>`. Returns a function that takes the marks away. */
export function markSpans(code: HTMLElement, spans: Span[]) {
  const inside = (line: number, column: number) => spans.some(([fromLine, fromColumn, toLine, toColumn]) =>
    (line > fromLine || (line === fromLine && column >= fromColumn)) &&
    (line < toLine || (line === toLine && column < toColumn)))

  const ranges: [Text, number, number][] = []
  const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT)
  let line = 0
  let column = 0
  for (let node; (node = walker.nextNode() as Text | null); ) {
    for (let i = 0; i < node.length; i++) {
      const char = node.data[i]
      if (!/\s/.test(char) || (char === ' ' && inside(line, column + 1))) {
        if (inside(line, column)) {
          const last = ranges.at(-1)
          if (last && last[0] === node && last[2] === i) last[2]++
          else ranges.push([node, i, i + 1])
        }
      }
      if (char === '\n') {
        line++
        column = 0
      } else {
        column++
      }
    }
  }
  const marks = ranges.reverse().map(([node, start, end]) => {
    const range = document.createRange()
    range.setStart(node, start)
    range.setEnd(node, end)
    const mark = document.createElement('mark')
    range.surroundContents(mark)
    return mark
  })
  return () => {
    for (const mark of marks) {
      const parent = mark.parentNode
      mark.replaceWith(...mark.childNodes)
      parent?.normalize()
    }
  }
}
