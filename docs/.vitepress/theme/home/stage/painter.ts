import { DISTANCE, project, type Viewport } from './camera'
import type { Color, Point } from './scene'

/** Something drawn over the points for a moment, such as the state being looked at. */
export interface Mark {
  at: Point
  color: Color
}

export interface Painter {
  /** Whether there is time to draw this at every frame. */
  readonly isFast: boolean
  /** Set for a while to draw sooner, if not as well. */
  isRough?: boolean
  /** Keeps the points until they change. */
  setPoints(positions: Float32Array, colors: Float32Array, sizes: Float32Array): void
  /** Keeps lines, two points each. */
  setLines(positions: Float32Array, colors: Float32Array): void
  begin(matrix: Float32Array, viewport: Viewport, ratio: number): void
  points(strength: number, size: number): void
  lines(strength: number): void
  marks(marks: Mark[], strength: number, size: number): void
  /** Joins marks two by two. */
  markLines(marks: Mark[], strength: number): void
  destroy(): void
}

const BACKGROUND = '#020306'

const VERTEX = `
attribute vec3 position;
attribute vec3 color;
attribute float size;
uniform mat4 matrix;
uniform float scale;
uniform float strength;
uniform float middle;
varying vec3 light;
void main() {
  gl_Position = matrix * vec4(position, 1.0);
  float away = gl_Position.w;
  gl_PointSize = clamp(scale * size / away, 1.0, 64.0);
  light = color * strength * (1.0 - smoothstep(middle - 1.1, middle + 1.6, away));
}`

const POINT = `
precision mediump float;
varying vec3 light;
void main() {
  vec2 offset = gl_PointCoord - 0.5;
  float r = dot(offset, offset) * 4.0;
  if (r > 1.0) discard;
  gl_FragColor = vec4(light * (1.0 - r) * (1.0 - r) * 1.5, 1.0);
}`

const LINE = `
precision mediump float;
varying vec3 light;
void main() {
  gl_FragColor = vec4(light, 1.0);
}`

const ATTRIBUTES = ['position', 'color', 'size']

interface Buffers {
  position: WebGLBuffer | null
  color: WebGLBuffer | null
  size: WebGLBuffer | null
}

class WebGLPainter implements Painter {
  readonly isFast = true
  private readonly pointProgram: WebGLProgram
  private readonly lineProgram: WebGLProgram
  private readonly kept: Buffers
  private readonly keptLines: Buffers
  private readonly passing: Buffers
  private keptCount = 0
  private keptLineCount = 0
  private matrix: Float32Array = new Float32Array(16)
  private ratio = 1

  constructor(private readonly gl: WebGLRenderingContext) {
    this.kept = this.buffers()
    this.keptLines = this.buffers()
    this.passing = this.buffers()
    this.pointProgram = this.program(POINT)
    this.lineProgram = this.program(LINE)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE)
    gl.clearColor(0.008, 0.012, 0.024, 1)
  }

  setPoints(positions: Float32Array, colors: Float32Array, sizes: Float32Array) {
    const { DYNAMIC_DRAW } = this.gl
    this.fill(this.kept.position, positions, DYNAMIC_DRAW)
    this.fill(this.kept.color, colors, DYNAMIC_DRAW)
    this.fill(this.kept.size, sizes, DYNAMIC_DRAW)
    this.keptCount = sizes.length
  }

  setLines(positions: Float32Array, colors: Float32Array) {
    this.fill(this.keptLines.position, positions, this.gl.STATIC_DRAW)
    this.fill(this.keptLines.color, colors, this.gl.STATIC_DRAW)
    this.keptLineCount = positions.length / 3
  }

  begin(matrix: Float32Array, { width, height }: Viewport, ratio: number) {
    const { gl } = this
    this.matrix = matrix
    this.ratio = ratio
    const canvas = gl.canvas
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
    }
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clear(gl.COLOR_BUFFER_BIT)
  }

  points(strength: number, size: number) {
    this.draw(this.pointProgram, this.kept, true, this.gl.POINTS, this.keptCount, strength, size)
  }

  lines(strength: number) {
    this.draw(this.lineProgram, this.keptLines, false, this.gl.LINES, this.keptLineCount, strength, 1)
  }

  marks(marks: Mark[], strength: number, size: number) {
    this.pass(marks)
    this.draw(this.pointProgram, this.passing, false, this.gl.POINTS, marks.length, strength, size)
  }

  markLines(marks: Mark[], strength: number) {
    this.pass(marks)
    this.draw(this.lineProgram, this.passing, false, this.gl.LINES, marks.length, strength, 1)
  }

  destroy() {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
  }

  private pass(marks: Mark[]) {
    this.fill(this.passing.position, new Float32Array(marks.flatMap(({ at }) => at)), this.gl.DYNAMIC_DRAW)
    this.fill(this.passing.color, new Float32Array(marks.flatMap(({ color }) => color)), this.gl.DYNAMIC_DRAW)
  }

  private draw(program: WebGLProgram, buffers: Buffers, hasSizes: boolean, mode: number, count: number, strength: number, size: number) {
    if (!count) return
    const { gl } = this
    gl.useProgram(program)
    const attach = (index: number, buffer: WebGLBuffer | null, width: number) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.enableVertexAttribArray(index)
      gl.vertexAttribPointer(index, width, gl.FLOAT, false, 0, 0)
    }
    attach(0, buffers.position, 3)
    attach(1, buffers.color, 3)
    if (hasSizes) {
      attach(2, buffers.size, 1)
    } else {
      gl.disableVertexAttribArray(2)
      gl.vertexAttrib1f(2, 1)
    }
    const uniform = (name: string) => gl.getUniformLocation(program, name)
    gl.uniformMatrix4fv(uniform('matrix'), false, this.matrix)
    gl.uniform1f(uniform('scale'), size * this.ratio)
    gl.uniform1f(uniform('strength'), strength)
    gl.uniform1f(uniform('middle'), this.matrix[DISTANCE])
    gl.drawArrays(mode, 0, count)
  }

  private buffers(): Buffers {
    const { gl } = this
    return { position: gl.createBuffer(), color: gl.createBuffer(), size: gl.createBuffer() }
  }

  private fill(buffer: WebGLBuffer | null, values: Float32Array, usage: number) {
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, buffer)
    this.gl.bufferData(this.gl.ARRAY_BUFFER, values, usage)
  }

  private program(fragment: string) {
    const { gl } = this
    const program = gl.createProgram()!
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
    }
    ATTRIBUTES.forEach((name, index) => gl.bindAttribLocation(program, index, name))
    gl.linkProgram(program)
    return program
  }
}

/** Draws the same points without WebGL. Too slow for motion, so it paints only when something changes. */
class CanvasPainter implements Painter {
  readonly isFast = false
  isRough = false
  private positions = new Float32Array()
  private colors = new Float32Array()
  private sizes = new Float32Array()
  private matrix: Float32Array = new Float32Array(16)
  private viewport: Viewport = { width: 1, height: 1, isNarrow: false }

  constructor(private readonly context: CanvasRenderingContext2D) {}

  setPoints(positions: Float32Array, colors: Float32Array, sizes: Float32Array) {
    Object.assign(this, { positions, colors, sizes })
  }

  /** Tens of thousands of lines would take seconds here. The points show the shape well enough. */
  setLines() {}
  lines() {}

  begin(matrix: Float32Array, viewport: Viewport, ratio: number) {
    const { context } = this
    this.matrix = matrix
    this.viewport = viewport
    context.canvas.width = Math.round(viewport.width * ratio)
    context.canvas.height = Math.round(viewport.height * ratio)
    context.scale(ratio, ratio)
    context.fillStyle = BACKGROUND
    context.fillRect(0, 0, viewport.width, viewport.height)
    context.globalCompositeOperation = 'lighter'
  }

  points() {
    const { context, positions, colors, sizes } = this
    for (let i = 0; i < sizes.length; i += this.isRough ? 4 : 1) {
      if (!sizes[i]) continue
      const j = i * 3
      const { x, y } = project([positions[j], positions[j + 1], positions[j + 2]], this.matrix, this.viewport)
      if (x < 0 || y < 0 || x > this.viewport.width || y > this.viewport.height) continue
      context.fillStyle = `rgb(${colors[j] * 190} ${colors[j + 1] * 190} ${colors[j + 2] * 190})`
      context.fillRect(x, y, sizes[i] * 1.3, sizes[i] * 1.3)
    }
  }

  marks(marks: Mark[], strength: number, size: number) {
    if (!strength) return
    for (const { at, color } of marks) {
      const { x, y } = project(at, this.matrix, this.viewport)
      this.context.fillStyle = this.css(color)
      this.context.beginPath()
      this.context.arc(x, y, size / 14, 0, 7)
      this.context.fill()
    }
  }

  markLines(marks: Mark[], strength: number) {
    if (!strength) return
    for (let i = 0; i < marks.length; i += 2) {
      const [from, to] = [marks[i], marks[i + 1]].map(({ at }) => project(at, this.matrix, this.viewport))
      this.context.strokeStyle = this.css(marks[i].color)
      this.context.beginPath()
      this.context.moveTo(from.x, from.y)
      this.context.lineTo(to.x, to.y)
      this.context.stroke()
    }
  }

  destroy() {}

  private css(color: Color) {
    return `rgb(${color.map((part) => part * 255).join(' ')})`
  }
}

export function createPainter(canvas: HTMLCanvasElement): Painter {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' })
  return gl ? new WebGLPainter(gl) : new CanvasPainter(canvas.getContext('2d')!)
}
