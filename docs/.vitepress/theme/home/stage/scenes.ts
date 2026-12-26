import { CHECK } from '../features'
import type { FlowGraph, HomeData } from '../home.data.mjs'
import type { ModelGraph } from '../models'
import type { States } from '../states'
import { fitGraph, GraphScene, HOT, ICE, POINTS, randomFrom, Scene, WHITE, type Color, type Label, type Point } from './scene'

const beside = (at: Point, text: string): Label => ({ at, text, alignX: 0, alignY: -0.5, shift: 18 })
const above = (at: Point, text: string, look?: Label['look']): Label => ({ at, text, look, alignX: -0.5, alignY: -1.7 })
const below = (at: Point, text: string, look?: Label['look']): Label => ({ at, text, look, alignX: -0.5, alignY: 0.85 })

const toPlace = ([x, layer]: readonly [number, number, ...unknown[]]) => ({ x, layer })
const placeModel = (graph: ModelGraph, x: number, width: number, height: number, depth: number) => ({
  points: fitGraph(graph.nodes.map(toPlace), x, width, height, depth),
  edges: graph.edges,
})
const placeFlow = (graph: FlowGraph, x: number, width: number, height: number) => ({
  points: fitGraph(graph.nodes.map(([, , nodeX, layer]) => ({ x: nodeX, layer })), x, width, height, 0.05),
  edges: graph.edges,
})

/** The scheduler model. Blue: only processor 0 is in a call or being handed over. Orange: only processor 1. */
export function schedulerScene(states: States) {
  const scene = new Scene()
  scene.turns = true
  // A few states lie far out, so scale to where nearly all of them are.
  const scale = states.axes.map((axis, k) => {
    const sorted = Int16Array.from(axis, Math.abs).sort()
    return (k === 0 ? 1.12 : 0.86) / sorted[Math.floor(sorted.length * 0.985)]
  })
  for (let i = 0; i < POINTS; i++) {
    scene.place(i, states.axes[0][i] * scale[0], states.axes[1][i] * scale[1], states.axes[2][i] * scale[2])
    const [first, second] = [states.status(i, 0) > 0, states.status(i, 1) > 0]
    const color: Color = first && !second ? [0.25, 0.5, 1]
      : second && !first ? [1, 0.45, 0.16]
        : first ? [0.95, 0.75, 0.72] : [0.72, 0.8, 0.9]
    scene.setColor(i, color, 0.5 + 0.5 * (1 - states.depth(i) / 50))
    if (states.hasEnded(i)) scene.size[i] = 2.2
  }
  return scene
}

export function sharingScene({ models }: HomeData) {
  const { sharedVariable, messages } = models
  const scene = new GraphScene([placeModel(sharedVariable, -0.55, 0.84, 1.4, 0.12), placeModel(messages, 0.55, 0.84, 1.4, 0.12)], 0.03, randomFrom(12))
  scene.labels.push(above([-0.55, 0.84, 0], 'One shared variable', 'title'), above([0.55, 0.84, 0], 'Messages to an actor', 'title'));
  [sharedVariable, messages].forEach(({ nodes }, g) => nodes.forEach(([, , ending], n) => {
    if (ending) scene.labels.push(below(scene.graphs[g].points[n], ending, ending === 'ends at 1' ? 'hot' : undefined))
  }))
  return scene
}

/** The control flow of one function, with a name at every step. */
export function flowScene(graph: FlowGraph, seed: number) {
  const scene = new GraphScene([placeFlow(graph, 0, 1.7, 1.72)], 0.03, randomFrom(seed))
  const { points } = scene.graphs[0]
  graph.nodes.forEach(([kind, label], n) => {
    scene.labels.push(kind === 'fail' || kind === 'dead' ? { ...below(points[n], label, 'dim'), alignY: 0.75, wideOnly: true } : { ...beside(points[n], label), wideOnly: kind === 'switch' })
  })
  for (const [from, to, reason] of graph.edges) {
    // Failures explain themselves at the node they lead to.
    if (!reason || reason === 'else' || /^[A-Z]/.test(reason)) continue
    const [a, b] = [points[from], points[to]]
    const isLeft = b[0] < a[0]
    scene.labels.push({
      at: [a[0] * 0.45 + b[0] * 0.55, a[1] * 0.45 + b[1] * 0.55, 0],
      text: reason,
      look: 'dim',
      alignX: isLeft ? -1 : 0,
      alignY: -0.5,
      shift: isLeft ? -14 : 14,
      wideOnly: true,
    })
  }
  return scene
}

/** One layer for each step of the stack pool model, as wide as the layer has states. */
export function stackScene({ stackStates }: HomeData) {
  const scene = new Scene()
  scene.turns = true
  const random = randomFrom(14)
  const total = stackStates.reduce((a, b) => a + b, 0)
  const most = Math.max(...stackStates)
  const last = stackStates.length - 1
  const height = (step: number) => 0.92 - (step / last) * 1.84
  let next = 0
  let seen = 0
  stackStates.forEach((count, step) => {
    seen += count
    const radius = Math.sqrt(count / most) * 0.98
    for (const end = Math.min(POINTS, Math.round((seen / total) * POINTS)); next < end; next++) {
      const isRim = random() < 0.62
      const r = radius * (isRim ? 0.985 + 0.03 * random() : Math.sqrt(random()))
      const angle = random() * 2 * Math.PI
      scene.place(next, Math.cos(angle) * r, height(step), Math.sin(angle) * r)
      scene.setColor(next, ICE, (isRim ? 1 : 0.42) * (0.55 + 0.45 * Math.sin(step * 0.9) ** 2))
    }
  })
  const widest = stackStates.indexOf(most)
  scene.labels = [
    above([0, 0.97, 0], 'start', 'dim'),
    { at: [1, height(widest), 0], text: `step ${widest}: ${most.toLocaleString('en-US')} states`, alignX: 0, alignY: -0.5 },
    { ...below([0, -1.04, 0], `step ${last}: every actor has ended`, 'dim'), alignY: 0.6 },
  ]
  return scene
}

/** One column for each proved operation, as tall as the solver took, on a log scale. */
export class ProofScene extends Scene {
  private readonly perColumn: number

  constructor(private readonly proofs: HomeData['proofs']) {
    super()
    const random = randomFrom(17)
    this.perColumn = Math.floor(POINTS / proofs.length)
    proofs.forEach(([, ms], column) => {
      for (let i = 0; i < this.perColumn; i++) {
        const isTop = i < this.perColumn / 4
        const y = isTop ? this.y(ms) + (random() - 0.5) * 0.012 : -0.78 + (this.y(ms) + 0.78) * random()
        this.place(column * this.perColumn + i, this.x(column) + (random() - 0.5) * 0.003, y)
      }
    })
    this.size.fill(0, proofs.length * this.perColumn)
    this.scrubFrom = -1.02
    this.select(proofs.length - 1)
  }

  x(column: number) {
    return -1.02 + (column / (this.proofs.length - 1)) * 2.04
  }

  private y(ms: number) {
    return -0.72 + ((Math.log10(ms) - 0.75) / 2.85) * 1.4
  }

  select(selected: number) {
    this.proofs.forEach(([operation], column) => {
      const color: Color = column === selected ? HOT : operation.includes(' to ') ? [0.3, 0.45, 0.8] : WHITE
      for (let i = 0; i < this.perColumn; i++) {
        const strength = column === selected ? 1.5 : i < this.perColumn / 4 ? 1.3 : 0.5
        this.setColor(column * this.perColumn + i, color, strength)
      }
    })
    const mark = (ms: number, text: string): Label => ({ at: [-1.02, this.y(ms), 0], text, look: 'dim', alignX: 0, alignY: -0.5 })
    const [operation, ms] = this.proofs[selected]
    this.labels = [
      mark(10, '10 ms'), mark(100, '100 ms'), mark(1000, '1 s'),
      { at: [this.x(selected), this.y(ms), 0], text: operation, look: 'hot', alignX: selected > this.proofs.length / 2 ? -1.04 : 0.06, alignY: -0.8 },
    ]
    this.changed = true
  }
}

export function taskScene(group: ModelGraph, isRace: boolean) {
  const scene = new GraphScene([placeModel(group, 0, 1.9, 1.3, 0.2)], isRace ? 0.03 : 0.02, randomFrom(18))
  const { points } = scene.graphs[0]
  scene.labels.push(above(points[0], '3 tasks running'))
  group.nodes.forEach(([, , ending], n) => ending && scene.labels.push(below(points[n], ending)))
  return scene
}

/** One column for each millisecond of a clean check, and of one with nothing changed. */
export class CheckScene extends Scene {
  private static readonly ROWS = 26
  private readonly perColumn = Math.floor(POINTS / (CHECK.clean + CHECK.repeated))

  constructor() {
    super()
    const x = (ms: number) => -1.02 + (ms / CHECK.clean) * 2.04
    for (let column = 0; column < CHECK.clean + CHECK.repeated; column++) {
      const isClean = column < CHECK.clean
      const ms = isClean ? column : column - CHECK.clean
      for (let i = 0; i < this.perColumn; i++) {
        const row = Math.floor((i / this.perColumn) * CheckScene.ROWS) / (CheckScene.ROWS - 1) - 0.5
        // A gap after every tenth column makes them countable.
        this.place(column * this.perColumn + i, x(Math.floor(ms / 10) * 10 + (ms % 10) * 0.86 + 0.6), (isClean ? 0.34 : -0.36) + row * 0.44)
      }
    }
    this.size.fill(0, (CHECK.clean + CHECK.repeated) * this.perColumn)
    this.labels = [
      { at: [-1.02, 0.62, 0], text: 'Clean check', look: 'title', alignX: 0, alignY: -1 },
      { at: [1.02, 0.62, 0], text: `${CHECK.clean} ms`, alignX: -1, alignY: -1 },
      { at: [-1.02, -0.08, 0], text: 'Nothing changed', look: 'title', alignX: 0, alignY: -1 },
      { at: [x(CHECK.repeated) + 0.03, -0.36, 0], text: `${CHECK.repeated} ms`, alignX: 0, alignY: -0.5 },
    ]
    this.showUntil(CHECK.clean)
  }

  showUntil(ms: number) {
    for (let column = 0; column < CHECK.clean + CHECK.repeated; column++) {
      const isClean = column < CHECK.clean
      const isPast = (isClean ? column : column - CHECK.clean) < ms
      const color: Color = !isPast ? [0.03, 0.045, 0.08] : isClean ? ICE : HOT
      for (let i = 0; i < this.perColumn; i++) this.setColor(column * this.perColumn + i, color)
    }
    this.changed = true
    return ms < CHECK.clean
  }
}

/** Every run of a failing property test: how large its input was, and which failure it came from. */
export function shrinkScene({ shrink }: HomeData) {
  const largest = Math.max(...shrink.map(({ size }) => size))
  const points = shrink.map(({ size }, run): Point => [-1 + (run / (shrink.length - 1)) * 2, -0.6 + (size / largest) ** 0.6 * 1.3, 0])
  const firstFailure = shrink.findIndex(({ passes }) => !passes)
  const edges: [number, number][] = []
  const failures = new Set<number>()
  const nodes = new Set<number>()
  let last = 0
  for (let run = 1; run < shrink.length; run++) {
    // Before the first failure the runs follow each other; after it they all start from the last one.
    edges.push([last, run])
    if (!shrink[run].passes) {
      if (run > firstFailure) failures.add(edges.length - 1)
      nodes.add(run)
    }
    if (run <= firstFailure || !shrink[run].passes) last = run
  }
  const scene = new GraphScene([{ points, edges }], 0.017, randomFrom(20))
  scene.scrubFrom = -1
  scene.paint([{ nodes, edges: failures }])
  scene.labels = [
    { at: points[firstFailure], text: `input ${firstFailure + 1} fails: 4 fields`, look: 'hot', alignX: 0.04, alignY: -1.2 },
    { at: points.at(-1)!, text: `run ${shrink.length}`, look: 'dim', alignX: -0.5, alignY: 1.4 },
    { at: points[last], text: shrink[last].input, look: 'hot', alignX: -0.5, alignY: -2 },
  ]
  return scene
}

/** A generic function, and the two that the compiler makes from it. */
export function genericScene({ largest }: HomeData) {
  const copies = [placeFlow(largest.i64, -0.55, 0.7, 0.95), placeFlow(largest.string, 0.55, 0.7, 0.95)]
  copies.forEach(({ points }) => points.forEach((point) => (point[1] -= 0.32)))
  const root = { points: [[0, 0.72, 0], copies[0].points[0], copies[1].points[0]] as Point[], edges: [[0, 1], [0, 2]] as [number, number][] }
  const scene = new GraphScene([root, ...copies], 0.034, randomFrom(21))
  scene.paint([{ nodes: new Set([0]), edges: new Set([0, 1]) }])
  scene.labels.push(above(root.points[0], 'largest[T: Ord]', 'hot'))
  const facts = [['for i64', 'cmp, then cmovg'], ['for string', 'a call to memcmp']];
  [largest.i64, largest.string].forEach((graph, g) => {
    const x = g ? 0.55 : -0.55
    scene.labels.push(
      { at: [x, 0.24, 0], text: facts[g][0], look: 'title', alignX: g ? 0.25 : -1.25, alignY: -0.5 },
      { at: [x, -0.86, 0], text: facts[g][1], look: 'dim', alignX: -0.5, alignY: 0 },
      ...graph.nodes.map(([, label], n) => beside(copies[g].points[n], label)),
    )
  })
  return scene
}
