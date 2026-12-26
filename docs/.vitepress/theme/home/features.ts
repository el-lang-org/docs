export const HEADLINE = 'Know what your code will do.'
export const TAGLINE = 'el is Elixir-inspired, statically typed, compiled to native code.'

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
  /** Markup, written here and nowhere else. */
  text: string
  conditions?: string
  /** Left out where no page covers the feature yet. */
  link?: string
}

/** The ten features, in the order the page shows them. */
export const features: Feature[] = [
  {
    key: 'immutable',
    name: 'Immutable by default',
    text: '<code>=</code> binds once. Only a local marked <code>mut</code> can be bound again, and an update always builds a new value.',
    link: '/getting-started/pattern-matching#immutable-bindings',
  },
  {
    key: 'match',
    name: 'Pattern matching',
    text: 'Match tuples, lists, structs, unions and raw bytes. The compiler checks that every case is covered, and a missing one is error E2126.',
    link: '/getting-started/pattern-matching#match-expressions',
  },
  {
    key: 'memory',
    name: 'Memory safe, no lifetimes',
    text: 'A garbage collector frees values. Every index is bounds checked. There is no <code>unsafe</code> keyword and no lifetime syntax.',
    link: '/getting-started/lists-and-tuples#indexing',
  },
  {
    key: 'actors',
    name: 'Actors and supervisors',
    text: 'Each actor runs on its own stack and receives typed, immutable messages. A runtime failure ends that actor, and its supervisor starts a new one.',
    link: '/getting-started/concurrency',
  },
  {
    key: 'errors',
    name: 'Errors as values',
    text: 'There are no exceptions. A failure is a member of the return type, and <code>?</code> returns it to the caller.',
    link: '/getting-started/pattern-matching#errors-are-values',
  },
  {
    key: 'arithmetic',
    name: 'Proven arithmetic',
    text: 'Overflow stops the program in every build mode. A Z3 proof covers every input of 195 generated operations, but not <code>**</code>.',
    link: '/getting-started/basic-types#basic-arithmetic',
  },
  {
    key: 'tasks',
    name: 'Task.all and Task.race',
    text: '<code>all</code> keeps every result and <code>race</code> keeps the first. Neither returns until every task it started has ended.',
  },
  {
    key: 'checks',
    name: 'Fast checks',
    text: `<code>el check</code> takes ${CHECK.clean} ms on about 8,000 lines, and ${CHECK.repeated} ms when nothing has changed.`,
    conditions: 'The tui_todo example with its Tui package. Release build, Linux x86_64, 4 virtual processors, best of 5 to 12 runs. Not measured on macOS.',
    link: '/getting-started/cli#el-check',
  },
  {
    key: 'property',
    name: 'Property tests',
    text: 'State what must always hold. el tries 100 generated inputs from a fixed seed and shrinks a failure to a small one.',
  },
  {
    key: 'types',
    name: 'Types without ceremony',
    text: 'Write types on functions and let the compiler infer the rest. Generics compile to one concrete function per type.',
    link: '/getting-started/modules-and-functions#explicit-generics',
  },
]

/** Code shown beside the graphs. The graphs in home.json come from these functions. */
export const snippets = {
  match: `fn area(shape: Shape) -> i64 do
	match shape do
		{:circle, r} -> 3 * r * r
		{:rect, w, h} -> w * h
		:point -> 0
	end
end`,
  errors: `fn quarter(n: i64) -> {:ok, i64} | {:error, string} do
	{:ok, half(half(n)?)?}
end`,
  types: `fn largest[T: Ord](a: T, b: T) -> T do
	if a > b do
		a
	else
		b
	end
end`,
}
