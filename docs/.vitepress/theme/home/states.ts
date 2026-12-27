import { withBase } from 'vitepress'

const STATUS = ['running', 'in a blocking call', 'being handed over']
const PLACE = [
  'not started', 'joining the spares', 'spare, asleep', 'looking for an actor', 'taking an actor', 'running an actor',
  'in a blocking call', 'leaving the call', 'taking its processor back', 'giving its processor up',
  'putting its actor back', 'clearing the running slot',
]
const NO_ACTOR = 15
const RUNNING = PLACE.indexOf('running an actor')
const IN_CALL = [PLACE.indexOf('in a blocking call'), PLACE.indexOf('leaving the call')]
/** The model starts the fourth worker only in its larger version. */
const WORKERS = 4

export interface Step {
  to: number
  thread: string
  text: string
}

/** Every state of the scheduler model, unpacked from states.bin. */
export class States {
  readonly count: number
  readonly stepCount: number
  /** x, y, z of each state, from -32767 to 32767. */
  readonly axes: Int16Array[]
  /** The steps out of state `i` are `first[i]` up to `first[i + 1]`. */
  readonly first: Uint32Array
  readonly target: Uint16Array
  private readonly stepName: Uint8Array
  private readonly columns: Uint8Array[]

  constructor(buffer: ArrayBuffer, private readonly names: [thread: string, step: string][]) {
    const [count, stepCount] = new Uint32Array(buffer, 0, 2)
    let offset = 8
    const bytes = (length: number) => new Uint8Array(buffer, (offset += length) - length, length)
    // 16-bit values are stored as all low bytes, then all high bytes.
    const shorts = (length: number) => {
      const low = bytes(length)
      const high = bytes(length)
      return Uint16Array.from(low, (byte, i) => byte | (high[i] << 8))
    }
    this.count = count
    this.stepCount = stepCount
    this.axes = [0, 1, 2].map(() => new Int16Array(shorts(count).buffer))
    const degree = bytes(count)
    this.first = new Uint32Array(count + 1)
    degree.forEach((steps, i) => (this.first[i + 1] = this.first[i] + steps))
    this.target = shorts(stepCount)
    this.stepName = bytes(stepCount)
    this.columns = Array.from({ length: 12 }, () => bytes(count))
  }

  /** 0 running, 1 in a blocking call, 2 being handed over. */
  status(state: number, processor: number) {
    return this.columns[processor * 3 + 1][state]
  }

  hasEnded(state: number) {
    return this.columns[10][state] === 1
  }

  /** The fewest steps from the start. */
  depth(state: number) {
    return this.columns[11][state]
  }

  steps(state: number): Step[] {
    const steps = []
    for (let i = this.first[state]; i < this.first[state + 1]; i++) {
      const [thread, text] = this.names[this.stepName[i]]
      steps.push({ to: this.target[i], thread, text })
    }
    return steps
  }

  describe(state: number): [name: string, value: string][] {
    const rows: [string, string][] = []
    for (const processor of [0, 1]) {
      const [owner, status, actor] = [0, 1, 2].map((column) => this.columns[processor * 3 + column][state])
      // A processor keeps the number of its last actor, which by now may run elsewhere.
      const place = this.columns[6 + owner][state]
      const isIts = status === 0 ? place === RUNNING : status === 1 && IN_CALL.includes(place)
      rows.push([`Processor ${processor}`, `${STATUS[status]}, worker ${owner}${isIts && actor !== NO_ACTOR ? `, actor ${actor}` : ''}`])
    }
    for (let worker = 0; worker < WORKERS; worker++) {
      const place = this.columns[6 + worker][state]
      if (worker < WORKERS - 1 || place) rows.push([`Worker ${worker}`, PLACE[place]])
    }
    return rows
  }
}

/** The file is stored compressed, whatever the web server does. */
export async function loadStates(names: [string, string][]): Promise<States> {
  const response = await fetch(withBase('/states.bin'))
  if (!response.ok) throw new Error(`states.bin: ${response.status}`)
  let buffer = await response.arrayBuffer()
  const [a, b] = new Uint8Array(buffer, 0, 2)
  if (a === 0x1f && b === 0x8b) {
    const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))
    buffer = await new Response(stream).arrayBuffer()
  }
  return new States(buffer, names)
}
