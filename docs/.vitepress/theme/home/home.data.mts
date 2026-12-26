import { readFileSync } from 'node:fs'
import { createMarkdownRenderer, type SiteConfig } from 'vitepress'
import { snippets } from './features'
import { all, messages, race, sharedVariable, type ModelGraph } from './models'

export interface FlowGraph {
  nodes: [kind: string, label: string, x: number, layer: number][]
  edges: [from: number, to: number, reason: string][]
}

export interface HomeData {
  /** Highlighted code, by feature. */
  code: Record<keyof typeof snippets, string>
  models: Record<'sharedVariable' | 'messages' | 'race' | 'all', ModelGraph>
  area: FlowGraph & { runs: Record<string, { input: string; path: number[]; result: string | null }> }
  quarter: FlowGraph & { runs: Record<string, { calls: [input: string, result: string][]; path: number[]; result: string }> }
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
  watch: ['../../data/home.json', './features.ts', './models.ts'],
  async load(): Promise<HomeData> {
    const site = (globalThis as unknown as { VITEPRESS_CONFIG: SiteConfig }).VITEPRESS_CONFIG
    const markdown = await createMarkdownRenderer(site.srcDir, site.markdown, site.site.base, site.logger)
    const highlight = (code: string) => /<pre[\s\S]*<\/pre>/.exec(markdown.render(`\`\`\`el\n${code}\n\`\`\``))![0]
    return {
      ...JSON.parse(readFileSync(source, 'utf8')),
      code: Object.fromEntries(Object.entries(snippets).map(([key, code]) => [key, highlight(code)])),
      models: { sharedVariable, messages, race, all },
    }
  },
}
