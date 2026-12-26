import { readFileSync } from 'node:fs'
import { createMarkdownRenderer, type SiteConfig } from 'vitepress'
import { snippets } from './snippets'
import { all, messages, race, sharedVariable, type ModelGraph } from './models'

export interface FlowGraph {
  nodes: [kind: string, label: string, x: number, layer: number][]
  edges: [from: number, to: number, reason: string][]
}

/** One line of a snippet, highlighted. */
export interface Line {
  kind: 'code' | 'error' | 'printed' | 'command'
  html: string
}

export interface HomeData {
  code: Record<keyof typeof snippets, Line[]>
  models: Record<'sharedVariable' | 'messages' | 'race' | 'all', ModelGraph>
  area: FlowGraph & { runs: Record<string, { input: string; path: number[]; result: string | null; call: Line[] }> }
  quarter: FlowGraph & { runs: Record<string, { calls: [input: string, result: string][]; path: number[]; result: string; call: Line[] }> }
  largest: Record<'i64' | 'string', FlowGraph>
  /** Fastest first. */
  proofs: [operation: string, milliseconds: number, conditions: number][]
  /** How many states of the stack pool model are each number of steps from its start. */
  stackStates: number[]
  shrink: { passes: boolean; input: string; size: number }[]
  /** The steps of the scheduler model; states.bin refers to them by position. */
  steps: [thread: string, step: string][]
  handoverBug: [thread: string, step: string][]
}

declare const data: HomeData
export { data }

const source = new URL('../../data/home.json', import.meta.url)

export default {
  watch: ['../../data/home.json', './features.ts', './snippets.ts', './models.ts'],
  async load(): Promise<HomeData> {
    const site = (globalThis as unknown as { VITEPRESS_CONFIG: SiteConfig }).VITEPRESS_CONFIG
    const markdown = await createMarkdownRenderer(site.srcDir, site.markdown, site.site.base, site.logger)
    const highlight = (code: string, language: string) => {
      const html = markdown.render(`\`\`\`${language}\n${code}\n\`\`\``)
      return /<code>([\s\S]*)<\/code>/.exec(html)![1].split('\n')
    }
    const render = (snippet: string) => renderSnippet(snippet, highlight)

    const data = JSON.parse(readFileSync(source, 'utf8')) as HomeData
    for (const run of Object.values(data.area.runs)) {
      run.call = render(run.result === null ? `area(${run.input})\n! EL runtime failure: integer_overflow` : `area(${run.input}) # ${run.result}`)
    }
    for (const [input, run] of Object.entries(data.quarter.runs)) {
      run.call = render([...run.calls.map(([n, result]) => `half(${n}) # ${result}`), `quarter(${input}) # ${run.result}`].join('\n'))
    }
    return {
      ...data,
      code: Object.fromEntries(Object.entries(snippets).map(([key, snippet]) => [key, render(snippet)])) as HomeData['code'],
      models: { sharedVariable, messages, race, all },
    }
  },
}

const KINDS = { '!': 'error', '>': 'printed', $: 'command' } as const

/** Highlights the el and the commands of a snippet, and leaves messages and output as they are. See snippets.ts. */
function renderSnippet(snippet: string, highlight: (code: string, language: string) => string[]): Line[] {
  const lines = snippet.split('\n').map((line) => {
    const [, mark, message] = /^([!>$]) (.*)$/.exec(line) ?? []
    return mark ? { kind: KINDS[mark as keyof typeof KINDS], text: message } : { kind: 'code' as const, text: line }
  })
  const el = highlight(lines.filter(({ kind }) => kind === 'code').map(({ text }) => text).join('\n'), 'el')
  return lines.map(({ kind, text }) => {
    // Blank lines at the end are dropped by the highlighter.
    if (kind === 'code') return { kind, html: markResult(el.shift() ?? '') }
    if (kind === 'command') return { kind, html: markResult(highlight(text, 'sh')[0]) }
    return { kind, html: text.replace(/&/g, '&amp;').replace(/</g, '&lt;') }
  })
}

/** A comment at the end of a line gives its result, so it isn't dimmed like other comments. */
function markResult(html: string) {
  return html.replace(/<span style="[^"]*">( ?#[^<]*)<\/span>/, '<span class="result">$1</span>')
}
