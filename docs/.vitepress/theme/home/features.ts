export const HEADLINE = 'Know what your code will do.'
// The no-break spaces keep the last sentence on one line.
export const TAGLINE = 'Statically typed. Compiled to native code. Syntax\u00a0inspired\u00a0by\u00a0Elixir.'

/** How large the scheduler model in states.bin is. */
export const SCHEDULER = { states: 22424, steps: 62231 }

/** Milliseconds that `el check` takes, under the conditions given below. */
export const CHECK = { clean: 277, repeated: 10 }

export type FeatureKey =
  | 'immutable' | 'match' | 'memory' | 'actors' | 'errors'
  | 'arithmetic' | 'tasks' | 'checks' | 'property' | 'types'

export interface Feature {
  key: FeatureKey
  name: string
  conditions?: string
  /** Left out where no page covers the feature yet. */
  link?: string
}

/** The ten features, in the order the page shows them. Their code is in snippets.ts. */
export const features: Feature[] = [
  { key: 'immutable', name: 'Immutable by default', link: '/getting-started/pattern-matching#immutable-bindings' },
  { key: 'match', name: 'Pattern matching', link: '/getting-started/pattern-matching#match-expressions' },
  { key: 'memory', name: 'Memory safe, no lifetimes', link: '/getting-started/lists-and-tuples#indexing' },
  { key: 'actors', name: 'Actors and supervisors', link: '/getting-started/concurrency' },
  { key: 'errors', name: 'Errors as values', link: '/getting-started/pattern-matching#errors-are-values' },
  { key: 'arithmetic', name: 'Proven arithmetic', link: '/getting-started/basic-types#basic-arithmetic' },
  { key: 'tasks', name: 'Task.all and Task.race', link: '/getting-started/concurrency#run-several-tasks-at-once' },
  {
    key: 'checks',
    name: 'Fast checks',
    conditions: 'The tui_todo example with its Tui package, built once before. Release build, Linux x86_64, 4 virtual processors, best of 5 to 12 runs. Not measured on macOS.',
    link: '/getting-started/cli#el-check',
  },
  { key: 'property', name: 'Property tests', link: '/std/property' },
  { key: 'types', name: 'Types without ceremony', link: '/getting-started/modules-and-functions#explicit-generics' },
]
