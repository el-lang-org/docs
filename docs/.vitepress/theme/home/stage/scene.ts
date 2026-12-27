import { SCHEDULER } from '../features'

export type Point = [x: number, y: number, z: number]
export type Color = [red: number, green: number, blue: number]

/** Every picture on the page is made of this many points, so that one can turn into the next. */
export const POINTS = SCHEDULER.states

export const ICE: Color = [0.52, 0.72, 1]
export const DIM: Color = [0.2, 0.29, 0.46]
export const WHITE: Color = [0.86, 0.93, 1]
export const HOT: Color = [1, 0.38, 0.13]
const NODE_ICE: Color = [0.3, 0.42, 0.6]
const NODE_WHITE: Color = [0.6, 0.65, 0.7]
const NODE_HOT: Color = [0.62, 0.2, 0.06]
const EDGE_HOT: Color = [1, 0.33, 0.1]

export interface Label {
  at: Point
  text: string
  look?: 'dim' | 'hot' | 'title'
  /** Where the label hangs, in parts of its own width and height. */
  alignX: number
  alignY: number
  /** A gap in pixels, for labels beside a node. */
  shift?: number
  wideOnly?: boolean
}

/** One picture: where each point is, or the line it runs along, and how it looks. */
export class Scene {
  readonly from = new Float32Array(POINTS * 3)
  /** Set only where points run along lines. */
  to?: Float32Array
  along?: Float32Array
  speed?: Float32Array
  readonly color = new Float32Array(POINTS * 3)
  readonly size = new Float32Array(POINTS).fill(1)
  labels: Label[] = []
  /** Pictures with depth turn by themselves; the others only lean with the pointer. */
  turns = false
  /** Set where the picture reads from left to right: the x at which it starts. It ends at the opposite x. */
  scrubFrom?: number
  /** One point to light up. */
  highlight?: Point
  changed = true

  setColor(point: number, [red, green, blue]: Color, strength = 1) {
    this.color[point * 3] = red * strength
    this.color[point * 3 + 1] = green * strength
    this.color[point * 3 + 2] = blue * strength
  }

  place(point: number, x: number, y: number, z = 0) {
    this.from[point * 3] = x
    this.from[point * 3 + 1] = y
    this.from[point * 3 + 2] = z
  }

  /** Where a point is at `time` seconds. */
  locate(point: number, time: number, out: Float32Array | number[]) {
    const { from, to } = this
    const i = point * 3
    if (!to) {
      out[0] = from[i]
      out[1] = from[i + 1]
      out[2] = from[i + 2]
      return
    }
    const run = this.along![point] + time * this.speed![point]
    const t = run - Math.floor(run)
    const across = t * t * (3 - 2 * t)
    out[0] = from[i] + (to[i] - from[i]) * across
    out[1] = from[i + 1] + (to[i + 1] - from[i + 1]) * t
    out[2] = from[i + 2] + (to[i + 2] - from[i + 2]) * across
  }
}

/** A repeatable source of numbers from 0 to 1, so that a picture always looks the same. */
export function randomFrom(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

export interface PlacedGraph {
  points: Point[]
  edges: [from: number, to: number, ...unknown[]][]
}

/** A graph drawn with points: most run along its edges and the rest gather at its nodes. */
export class GraphScene extends Scene {
  private readonly edgeRanges: [first: number, end: number][][] = []
  private readonly nodeRanges: [first: number, end: number][][] = []

  constructor(readonly graphs: PlacedGraph[], nodeRadius: number, random: () => number) {
    super()
    this.to = new Float32Array(POINTS * 3)
    this.along = new Float32Array(POINTS)
    this.speed = new Float32Array(POINTS)

    const lengths = graphs.map(({ points, edges }) =>
      edges.map(([from, to]) => Math.hypot(...points[from].map((v, k) => v - points[to][k])) + 0.05))
    const total = lengths.flat().reduce((a, b) => a + b, 0)
    const nodeCount = graphs.reduce((sum, { points }) => sum + points.length, 0)
    const onEdges = Math.floor(POINTS * 0.72)
    const perNode = Math.floor((POINTS - onEdges) / nodeCount)
    // Close to a bell curve.
    const scatter = () => (random() + random() + random() + random() - 2) / 1.2

    let next = 0
    graphs.forEach(({ points, edges }, g) => {
      this.edgeRanges.push(edges.map(([from, to], e) => {
        const first = next
        const end = Math.min(onEdges, first + Math.round((lengths[g][e] / total) * onEdges))
        for (; next < end; next++) {
          const spread = 0.006 + 0.012 * random() ** 3
          for (let k = 0; k < 3; k++) {
            const offset = scatter() * spread
            this.from[next * 3 + k] = points[from][k] + offset
            this.to![next * 3 + k] = points[to][k] + offset
          }
          this.along![next] = random()
          this.speed![next] = (0.05 + 0.06 * random()) / lengths[g][e]
        }
        return [first, next]
      }))
    })
    graphs.forEach(({ points }) => {
      this.nodeRanges.push(points.map((point) => {
        const first = next
        for (; next < first + perNode; next++) {
          const [x, y, z] = inBall(random)
          const at = [point[0] + x * nodeRadius, point[1] + y * nodeRadius, point[2] + z * nodeRadius]
          this.from.set(at, next * 3)
          this.to!.set(at, next * 3)
        }
        return [first, next]
      }))
    })
    // Rounding leaves a few points over. They stay out of sight.
    this.size.fill(0, next)
    this.paint()
  }

  /** Colors the graph, with the given nodes and edges lit. `ends` marks nodes that finish a run. */
  paint(lit: { nodes: Set<number>; edges: Set<number> }[] = [], ends?: (graph: number, node: number) => boolean) {
    this.edgeRanges.forEach((ranges, g) => ranges.forEach(([first, end], e) => {
      const on = lit[g]?.edges.has(e)
      this.fill(first, end, on ? EDGE_HOT : DIM, on ? 1.35 : 1)
    }))
    this.nodeRanges.forEach((ranges, g) => ranges.forEach(([first, end], n) => {
      this.fill(first, end, lit[g]?.nodes.has(n) ? NODE_HOT : ends?.(g, n) ? NODE_WHITE : NODE_ICE, 1)
    }))
    this.changed = true
  }

  /** Takes one edge out of the picture. */
  hideEdge(graph: number, edge: number) {
    this.fill(...this.edgeRanges[graph][edge], [0, 0, 0], 1)
    this.changed = true
  }

  private fill(first: number, end: number, color: Color, size: number) {
    for (let i = first; i < end; i++) {
      this.setColor(i, color)
      this.size[i] = size
    }
  }
}

function inBall(random: () => number): Point {
  for (;;) {
    const at: Point = [random() * 2 - 1, random() * 2 - 1, random() * 2 - 1]
    if (at[0] ** 2 + at[1] ** 2 + at[2] ** 2 <= 1) return at
  }
}

/** Fits nodes given as x and layer into a box around `centerX`. */
export function fitGraph(nodes: { x: number; layer: number }[], centerX: number, width: number, height: number, depth: number): Point[] {
  const xs = nodes.map(({ x }) => x)
  const stepX = Math.min(0.42, width / Math.max(1, Math.max(...xs) - Math.min(...xs)))
  const stepY = height / Math.max(1, ...nodes.map(({ layer }) => layer))
  return nodes.map(({ x, layer }, i) => [centerX + x * stepX, height / 2 - layer * stepY, ((((i * 37) % 7) - 3) / 3) * depth])
}
