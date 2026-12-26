import { layered } from '../../../../scripts/flow-graph.mjs'

/**
 * Small models written for the home page. Each lists every state that can be
 * reached, which is how the page can say how many there are and how they end.
 */
export interface ModelGraph {
  /** `[x, layer, ending]`, where an ending is a caption for a final state. */
  nodes: [x: number, layer: number, ending: string | null][]
  edges: [from: number, to: number, step: string][]
}

function explore<State>(start: State, steps: (state: State) => [string, State][], ending: (state: State) => string | null): ModelGraph {
  const states = [start]
  const index = new Map([[JSON.stringify(start), 0]])
  const edges: [number, number, string][] = []
  for (let from = 0; from < states.length; from++) {
    for (const [step, next] of steps(states[from])) {
      const key = JSON.stringify(next)
      if (!index.has(key)) {
        index.set(key, states.length)
        states.push(next)
      }
      edges.push([from, index.get(key)!, step])
    }
  }
  const at = layered(states.map((_, id) => id), edges, 0)
  return { nodes: states.map((state, id) => [...at.get(id)!, ending(state)] as [number, number, string | null]), edges }
}

const replace = <T>(list: T[], index: number, value: T) => list.map((item, i) => (i === index ? value : item))
const threads = [0, 1]

/** Two threads that each read a shared variable, then write back one more. */
export const sharedVariable = explore(
  { value: 0, at: ['read', 'read'], seen: [0, 0] },
  (state) => threads.flatMap((id): [string, typeof state][] => {
    const name = 'AB'[id]
    if (state.at[id] === 'read') {
      return [[`${name} reads ${state.value}`, { ...state, at: replace(state.at, id, 'write'), seen: replace(state.seen, id, state.value) }]]
    }
    if (state.at[id] === 'write') {
      const value = state.seen[id] + 1
      return [[`${name} writes ${value}`, { value, at: replace(state.at, id, 'done'), seen: replace(state.seen, id, 0) }]]
    }
    return []
  }),
  (state) => (state.at.every((at) => at === 'done') ? `ends at ${state.value}` : null),
)

/** Two actors that each send one message to a counter. */
export const messages = explore(
  { count: 0, mailbox: '', sent: [false, false] },
  (state) => {
    const steps: [string, typeof state][] = threads.filter((id) => !state.sent[id]).map((id) =>
      [`${'AB'[id]} sends 1`, { ...state, mailbox: state.mailbox + 'AB'[id], sent: replace(state.sent, id, true) }])
    if (state.mailbox) {
      const count = state.count + 1
      steps.push([`the counter adds 1, now ${count}`, { ...state, count, mailbox: state.mailbox.slice(1) }])
    }
    return steps
  },
  (state) => (state.count === 2 ? 'ends at 2' : null),
)

type TaskState = 'running' | 'finished' | 'failed' | 'killed'

/**
 * Three tasks started by `Task.race` or `Task.all`. In a race the first to
 * finish stops the group; otherwise only a failure does.
 */
function taskGroup(isRace: boolean) {
  const start = { tasks: ['running', 'running', 'running'] as TaskState[], stoppedBy: -1, returned: false }
  return explore(
    start,
    (state) => {
      if (state.returned) return []
      const steps: [string, typeof start][] = []
      state.tasks.forEach((task, id) => {
        if (task !== 'running') return
        const become = (next: TaskState, stoppedBy: number) => ({ ...state, tasks: replace(state.tasks, id, next), stoppedBy })
        if (state.stoppedBy >= 0) {
          steps.push([`task ${id + 1} is killed`, become('killed', state.stoppedBy)])
          return
        }
        steps.push([`task ${id + 1} finishes`, become('finished', isRace ? id : -1)])
        if (!isRace) steps.push([`task ${id + 1} fails`, become('failed', id)])
      })
      if (!state.tasks.includes('running')) steps.push(['the call returns', { ...state, returned: true }])
      return steps
    },
    (state) => {
      if (!state.returned) return null
      if (isRace) return `task ${state.stoppedBy + 1} won`
      return state.stoppedBy < 0 ? '3 results' : ''
    },
  )
}

export const race = taskGroup(true)
export const all = taskGroup(false)
