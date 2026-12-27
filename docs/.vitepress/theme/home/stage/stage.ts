import type { FeatureKey } from '../features'
import type { HomeData } from '../home.data.mjs'
import type { States } from '../states'
import { cameraMatrix, isNarrow, project, type Viewport } from './camera'
import { createPainter, type Mark, type Painter } from './painter'
import { POINTS, randomFrom, Scene, type Color, type Label, type Point } from './scene'
import { CheckScene, flowScene, genericScene, ProofScene, schedulerScene, sharingScene, shrinkScene, stackScene, taskScene } from './scenes'

const makers = {
  /** Empty until the states have arrived. */
  scheduler: () => new Scene(),
  immutable: sharingScene,
  match: ({ area }: HomeData) => flowScene(area, 13),
  memory: stackScene,
  errors: ({ quarter }: HomeData) => flowScene(quarter, 16),
  arithmetic: ({ proofs }: HomeData) => new ProofScene(proofs),
  race: ({ models }: HomeData) => taskScene(models.race, true),
  all: ({ models }: HomeData) => taskScene(models.all, false),
  checks: () => new CheckScene(),
  property: shrinkScene,
  types: genericScene,
}

export type SceneKey = keyof typeof makers
type SceneOf<K extends SceneKey> = ReturnType<(typeof makers)[K]>

const WHITE: Color = [1, 1, 1]
const EXIT: Color = [0.9, 0.9, 0.9]
const EXIT_END: Color = [0.2, 0.2, 0.2]

const clamp = (low: number, high: number, value: number) => Math.max(low, Math.min(high, value))
const ease = (t: number) => t * t * (3 - 2 * t)

export interface StageEvents {
  /** Someone pressed a point of the scheduler model. */
  pick(state: number): void
  /** The pointer moved over a picture that reads from left to right, from 0 to 1. */
  scrub(scene: SceneKey, position: number): void
}

/** Draws the picture behind the home page, and turns one into the next as the page scrolls. */
export class Stage {
  private painter: Painter
  private viewport: Viewport = { width: 1, height: 1, isNarrow: false }
  private ratio = 1
  private matrix: Float32Array = new Float32Array(16)

  private readonly scenes = new Map<SceneKey, Scene>()
  private readonly brushes = new Map<SceneKey, (scene: Scene) => void>()
  private from: SceneKey = 'scheduler'
  private to: SceneKey = 'scheduler'
  private progress = 0
  private actorsInView = false

  private states?: States
  private trail = [0]
  private readonly positions = new Float32Array(POINTS * 3)
  private readonly colors = new Float32Array(POINTS * 3)
  private readonly sizes = new Float32Array(POINTS)
  /** Points leave one picture for the next at slightly different moments. */
  private readonly delays: Float32Array
  private drawn = ''

  private yaw = 0.5
  private pitch = 0.18
  private lean = [0, 0]
  private time = 0
  private last = 0
  private frame = 0
  private playing?: { scene: CheckScene; start: number }
  private labels: { element: HTMLElement; label: Label }[] = []
  private labelsOf?: Label[]
  private drag?: { x: number; y: number; yaw: number; pitch: number; distance: number }

  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  private readonly listeners = new AbortController()
  private isVisible = true
  private isPaused = false
  private calm = 0

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly labelLayer: HTMLElement,
    private readonly data: HomeData,
    private readonly events: StageEvents,
  ) {
    const random = randomFrom(7)
    this.delays = Float32Array.from({ length: POINTS }, random)
    this.painter = createPainter(canvas)
    this.resize()

    const { signal } = this.listeners
    window.addEventListener('resize', () => this.resize(), { signal })
    window.addEventListener('pointermove', (event) => this.onPointerMove(event), { passive: true, signal })
    document.addEventListener('visibilitychange', () => this.request(), { signal })
    this.reducedMotion.addEventListener('change', () => this.request(), { signal })
    canvas.addEventListener('pointerdown', (event) => this.onPointerDown(event), { signal })
    canvas.addEventListener('pointerup', (event) => this.onPointerUp(event), { signal })
    canvas.addEventListener('pointercancel', () => (this.drag = undefined), { signal })
    canvas.addEventListener('webglcontextlost', (event) => event.preventDefault(), { signal })
    canvas.addEventListener('webglcontextrestored', () => {
      this.painter = createPainter(canvas)
      this.drawn = ''
      this.keepLinks()
      this.request()
    }, { signal })
    // Labels are placed by their measured width.
    document.fonts.ready.then(() => this.request())
  }

  destroy() {
    this.listeners.abort()
    window.clearTimeout(this.calm)
    cancelAnimationFrame(this.frame)
    this.painter.destroy()
    this.labelLayer.replaceChildren()
  }

  setStates(states: States) {
    this.states = states
    this.scenes.set('scheduler', schedulerScene(states))
    this.keepLinks()
    this.request()
  }

  /** Moves to a place between two pictures, with `progress` from 0 to 1. */
  move(from: SceneKey, to: SceneKey, progress: number, feature: FeatureKey | undefined) {
    this.from = from
    this.to = to
    this.progress = from === to ? 0 : this.reducedMotion.matches ? Math.round(progress) : progress
    this.actorsInView = feature === 'actors'
    this.hurry()
    this.request()
  }

  setVisible(isVisible: boolean) {
    this.isVisible = isVisible
    this.request()
  }

  /** Sets how a picture is painted. It runs now, or once the picture is first needed. */
  paint<K extends SceneKey>(key: K, brush: (scene: SceneOf<K>) => void) {
    this.brushes.set(key, brush as (scene: Scene) => void)
    const scene = this.scenes.get(key)
    if (scene) brush(scene as SceneOf<K>)
    this.request()
  }

  /** The states walked through so far. The last one is the one being looked at. */
  follow(trail: number[]) {
    this.trail = trail
    this.request()
  }

  /** Whether pictures can move by themselves. */
  get canMove() {
    return this.painter.isFast && !this.reducedMotion.matches
  }

  get moves() {
    return this.canMove && !this.isPaused
  }

  setPaused(isPaused: boolean) {
    this.isPaused = isPaused
    this.request()
  }

  /** While the page scrolls or the picture is dragged, a slow painter draws fewer points, and all of them once it stops. */
  private hurry() {
    if (this.painter.isFast) return
    this.painter.isRough = true
    window.clearTimeout(this.calm)
    this.calm = window.setTimeout(() => {
      this.painter.isRough = false
      this.request()
    }, 150)
  }

  /** Plays both checks at a tenth of their speed. */
  playChecks() {
    const scene = this.scene('checks') as CheckScene
    this.playing = { scene, start: performance.now() }
    this.request()
  }

  request() {
    if (this.frame || !this.isVisible || document.hidden) return
    this.frame = requestAnimationFrame((now) => {
      this.frame = 0
      const elapsed = Math.min(0.05, (now - this.last) / 1000)
      this.last = now
      if (this.moves) this.advance(elapsed, now)
      this.draw()
      if (this.moves) this.request()
    })
  }

  private advance(elapsed: number, now: number) {
    this.time += elapsed
    if (this.shown.turns && !this.drag) this.yaw += elapsed * 0.09
    if (this.playing && !this.playing.scene.showUntil((now - this.playing.start) / 10)) this.playing = undefined
  }

  private scene(key: SceneKey) {
    let scene = this.scenes.get(key)
    if (!scene) {
      scene = (makers[key] as (data: HomeData) => Scene)(this.data)
      this.scenes.set(key, scene)
      this.brushes.get(key)?.(scene)
    }
    return scene
  }

  private get shownKey() {
    return this.progress < 0.5 ? this.from : this.to
  }

  private get shown() {
    return this.scene(this.shownKey)
  }

  private resize() {
    const { clientWidth: width, clientHeight: height } = this.canvas
    this.viewport = { width, height, isNarrow: isNarrow() }
    this.ratio = Math.min(this.viewport.isNarrow ? 2 : 1.75, window.devicePixelRatio || 1)
    this.request()
  }

  private draw() {
    const from = this.scene(this.from)
    const to = this.scene(this.to)
    const { progress, painter, viewport } = this

    const mix = ease(progress)
    const angle = (scene: Scene) => (scene.turns ? [this.yaw, this.pitch] : [this.lean[0] * 0.16, this.lean[1] * 0.08])
    const [a, b] = [angle(from), angle(to)]
    this.matrix = cameraMatrix(viewport, a[0] + (b[0] - a[0]) * mix, a[1] + (b[1] - a[1]) * mix)
    this.drawLabels()

    const place = `${this.from} ${this.to} ${progress}`
    if (place !== this.drawn || from.changed || to.changed || from.to || (progress && to.to)) {
      this.mix(from, to)
      painter.setPoints(this.positions, this.colors, this.sizes)
      this.drawn = place
      from.changed = to.changed = false
    }

    painter.begin(this.matrix, viewport, this.ratio)
    const scheduler = this.states ? (this.from === 'scheduler' ? 1 - progress : 0) + (this.to === 'scheduler' ? progress : 0) : 0
    const isScheduler = scheduler > 0.5
    const links = clamp(0, 1, (scheduler - 0.75) * 4)
    if (links) painter.lines((viewport.isNarrow ? 0.05 : 0.075) * links * (this.actorsInView ? 0.62 : 1))
    painter.points(isScheduler ? (this.actorsInView ? 0.5 : 0.72) : 0.4, (isScheduler ? 6.4 : 6.6) * (viewport.isNarrow ? 1.5 : 1))
    if (this.shown.highlight) painter.marks([{ at: this.shown.highlight, color: WHITE }], 1, 60)
    if (links && this.actorsInView) this.drawTrail(links)
  }

  /** Fills in where every point is between the two pictures. */
  private mix(from: Scene, to: Scene) {
    const { positions, colors, sizes, progress, time } = this
    const [a, b] = [[0, 0, 0], [0, 0, 0]]
    for (let i = 0; i < POINTS; i++) {
      const j = i * 3
      from.locate(i, time, a)
      if (!progress) {
        for (let k = 0; k < 3; k++) {
          positions[j + k] = a[k]
          colors[j + k] = from.color[j + k]
        }
        sizes[i] = from.size[i]
        continue
      }
      to.locate(i, time, b)
      const t = ease(clamp(0, 1, (progress - this.delays[i] * 0.35) / 0.65))
      const bend = t * (1 - t) * 0.9 * (this.delays[i] - 0.5)
      positions[j] = a[0] + (b[0] - a[0]) * t
      positions[j + 1] = a[1] + (b[1] - a[1]) * t + bend * 0.4
      positions[j + 2] = a[2] + (b[2] - a[2]) * t + bend
      for (let k = 0; k < 3; k++) colors[j + k] = from.color[j + k] + (to.color[j + k] - from.color[j + k]) * t
      sizes[i] = from.size[i] + (to.size[i] - from.size[i]) * t
    }
  }

  /** Hands the painter one line for each step of the scheduler model. */
  private keepLinks() {
    const { states } = this
    if (!states) return
    const { from, color } = this.scene('scheduler')
    const positions = new Float32Array(states.stepCount * 6)
    const colors = new Float32Array(states.stepCount * 6)
    for (let state = 0; state < states.count; state++) {
      for (let step = states.first[state]; step < states.first[state + 1]; step++) {
        const target = states.target[step]
        positions.set(from.subarray(state * 3, state * 3 + 3), step * 6)
        positions.set(from.subarray(target * 3, target * 3 + 3), step * 6 + 3)
        colors.set(color.subarray(state * 3, state * 3 + 3), step * 6)
        colors.set(color.subarray(target * 3, target * 3 + 3), step * 6 + 3)
      }
    }
    this.painter.setLines(positions, colors)
  }

  private drawTrail(strength: number) {
    const { painter, trail } = this
    const mark = (state: number, color: Color): Mark => ({ at: this.placeOf(state), color })
    const current = trail.at(-1)!
    const marks = trail.slice(1).flatMap((state, i) => [mark(trail[i], WHITE), mark(state, WHITE)])
    marks.push(...this.states!.steps(current).flatMap(({ to }) => [mark(current, EXIT), mark(to, EXIT_END)]))
    painter.markLines(marks, strength)
    painter.marks(marks, strength, 26)
    painter.marks([mark(current, WHITE)], strength, 120)
  }

  private placeOf(state: number): Point {
    const { from } = this.scene('scheduler')
    return [from[state * 3], from[state * 3 + 1], from[state * 3 + 2]]
  }

  private drawLabels() {
    const { labels } = this.shown
    if (labels !== this.labelsOf) {
      this.labelsOf = labels
      this.labels = labels.map((label) => {
        const element = document.createElement('div')
        element.textContent = label.text
        element.className = [label.look, label.wideOnly && 'wide-only'].filter(Boolean).join(' ')
        return { element, label }
      })
      this.labelLayer.replaceChildren(...this.labels.map(({ element }) => element))
    }
    // Labels fade out while the points are on their way.
    this.labelLayer.style.opacity = `${this.progress ? clamp(0, 1, Math.abs(this.progress - 0.5) * 5 - 1.2) : 1}`
    const widths = this.labels.map(({ element }) => [element.offsetWidth, element.offsetHeight])
    this.labels.forEach(({ element, label }, i) => {
      const [width, height] = widths[i]
      const { x, y } = project(label.at, this.matrix, this.viewport)
      let left = x + (label.shift ?? 0) + width * label.alignX
      if (this.viewport.isNarrow) left = clamp(8, this.viewport.width - width - 8, left)
      element.style.transform = `translate(${left.toFixed(1)}px, ${(y + height * label.alignY).toFixed(1)}px)`
    })
  }

  private onPointerDown({ clientX, clientY, pointerId }: PointerEvent) {
    this.drag = { x: clientX, y: clientY, yaw: this.yaw, pitch: this.pitch, distance: 0 }
    this.canvas.setPointerCapture(pointerId)
  }

  private onPointerMove({ clientX, clientY, pointerType, target }: PointerEvent) {
    const { drag, viewport } = this
    if (drag) {
      const [dx, dy] = [clientX - drag.x, clientY - drag.y]
      drag.distance = Math.max(drag.distance, Math.hypot(dx, dy))
      this.yaw = drag.yaw + dx * 0.006
      this.pitch = clamp(-1.3, 1.3, drag.pitch + dy * 0.005)
      this.hurry()
      this.request()
    }
    if (pointerType === 'touch') return
    if (!this.reducedMotion.matches) this.lean = [(clientX / viewport.width) * 2 - 1, (clientY / viewport.height) * 2 - 1]
    const { scrubFrom } = this.shown
    if (target !== this.canvas || scrubFrom === undefined) return
    const [left, right] = [scrubFrom, -scrubFrom].map((x) => project([x, 0, 0], this.matrix, viewport).x)
    const position = (clientX - left) / (right - left)
    if (position >= 0 && position <= 1) this.events.scrub(this.shownKey, position)
  }

  private onPointerUp({ clientX, clientY }: PointerEvent) {
    const { drag, states } = this
    this.drag = undefined
    if (!drag || drag.distance > 5 || !states || this.shownKey !== 'scheduler') return
    let nearest = -1
    let least = 400
    for (let state = 0; state < states.count; state++) {
      const { x, y, distance } = project(this.placeOf(state), this.matrix, this.viewport)
      const away = (x - clientX) ** 2 + (y - clientY) ** 2 + (distance - 2) * 30
      if (away < least) {
        least = away
        nearest = state
      }
    }
    if (nearest >= 0) this.events.pick(nearest)
  }
}
