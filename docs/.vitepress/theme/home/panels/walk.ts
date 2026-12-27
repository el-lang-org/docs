import type { FlowGraph } from '../home.data.mjs'
import type { ModelGraph } from '../models'

/** The nodes and edges to light for a path given as node ids. */
export function along({ edges }: Pick<FlowGraph, 'edges'>, path: number[]) {
  const steps = new Set(path.slice(1).map((to, i) => `${path[i]} ${to}`))
  return {
    nodes: new Set(path),
    edges: new Set(edges.flatMap(([from, to], i) => (steps.has(`${from} ${to}`) ? [i] : []))),
  }
}

/** One order of events, picked at random: the nodes it visits and the edges it takes. */
export function walk({ edges }: ModelGraph) {
  const nodes = [0]
  const taken: number[] = []
  for (;;) {
    const exits = edges.flatMap(([from], i) => (from === nodes.at(-1) ? [i] : []))
    if (!exits.length) return { nodes: new Set(nodes), edges: new Set(taken), steps: taken.map((i) => edges[i][2]), end: nodes.at(-1)! }
    const next = exits[Math.floor(Math.random() * exits.length)]
    taken.push(next)
    nodes.push(edges[next][1])
  }
}
