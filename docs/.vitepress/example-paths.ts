import { readFileSync } from 'node:fs'
import type { MarkdownRenderer } from 'vitepress'
import { exampleKey } from '../../scripts/example-key.mjs'

/** Marks each example that has stored paths, so that the page can offer them. */
export function examplePaths(md: MarkdownRenderer) {
  const paths = JSON.parse(readFileSync(new URL('./data/paths.json', import.meta.url), 'utf8'))
  const fence = md.renderer.rules.fence!
  md.renderer.rules.fence = (...args) => {
    const html = fence(...args)
    const token = args[0][args[1]]
    const key = token.info.startsWith('el') ? exampleKey(token.content) : ''
    return key in paths ? html.replace('<div ', `<div data-paths="${key}" `) : html
  }
}
