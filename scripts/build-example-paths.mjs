// Compiles the examples in the docs and stores the paths through each one, so
// that the site can draw them without a compiler. See "Example paths" in the
// README.
import { execFile } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { exampleKey } from './example-key.mjs'
import { flowGraph, parseCore } from './flow-graph.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const docs = join(root, 'docs')
const output = join(docs, '.vitepress/data/paths.json')
const api = JSON.parse(readFileSync(join(root, 'scripts/stdlib-api.json'), 'utf8'))
const publicNames = new Set(Object.values(api).flat().map((name) => name.split('.').at(-1)))
const run = promisify(execFile)

const [flag, el, ...extra] = process.argv.slice(2)
if (flag !== '--el' || !el || extra.length) {
  console.error('Usage: node scripts/build-example-paths.mjs --el PATH')
  process.exit(1)
}
const compiler = resolve(el)

const examples = new Map()
for (const file of readdirSync(docs, { recursive: true })) {
  if (!file.endsWith('.md') || file.startsWith('.vitepress')) continue
  const text = readFileSync(join(docs, file), 'utf8')
  for (const [, code] of text.matchAll(/^```el[^\n]*\n(.*?)^```/gms)) examples.set(exampleKey(code), code)
}

const queue = [...examples]
const paths = {}
let compiled = 0
let lastError
await Promise.all(Array.from({ length: availableParallelism() }, async () => {
  for (let next; (next = queue.pop()); ) {
    const [key, code] = next
    const graphs = await graphsOf(code)
    if (graphs) compiled++
    if (graphs?.length) paths[key] = graphs
  }
}))

// Most examples are fragments, but if none compiles the command is at fault.
if (!compiled) throw lastError

const sorted = Object.fromEntries(Object.keys(paths).sort().map((key) => [key, paths[key]]))
mkdirSync(dirname(output), { recursive: true })
writeFileSync(output, `{\n${Object.entries(sorted).map(([key, graphs]) => `${JSON.stringify(key)}:${JSON.stringify(graphs)}`).join(',\n')}\n}\n`)
console.log(`${examples.size} examples, ${compiled} compile on their own, ${Object.keys(sorted).length} branch. Wrote ${relative(root, output)}.`)

/** The graphs of an example's functions, or null when it doesn't compile alone. */
async function graphsOf(code) {
  const declares = /^(private )?(fn|module|struct|protocol|impl|test|type)\b|^@/m.test(code)
  if (declares && !/^(private )?fn /m.test(code)) return null
  const module = /^module (\S+)/m.exec(code)?.[1] ?? 'Main'
  // Statements on their own go into a function, indented by one tab.
  const [header, indent] = /^module /m.test(code) ? ['', 0] : declares ? ['module Main\n\n', 0] : ['module Main\n\nfn example() do\n', 1]
  const body = indent ? code.trimEnd().split('\n').map((line) => (line ? `\t${line}` : line)).join('\n') + '\n\tunit\nend\n' : code
  const source = header + body

  const dir = mkdtempSync(join(tmpdir(), 'el-example-'))
  try {
    const file = module.split('.').map((part) => part.replace(/(?<!^)(?=[A-Z])/g, '_').toLowerCase()).join('/')
    mkdirSync(dirname(join(dir, 'src', file)), { recursive: true })
    writeFileSync(join(dir, 'src', `${file}.ell`), source)
    writeFileSync(join(dir, 'el.toml'), '[package]\nname = "example"\nnamespace = "Docs"\nversion = "0.1.0"\n')
    const { stdout } = await run(compiler, ['emit', 'core', '--module', module], { cwd: dir, maxBuffer: 1 << 26 })
    const own = new Set([...source.matchAll(/^(?:private )?fn (\w+)/gm)].map((match) => match[1]))
    const isPublic = (name) => own.has(name) || publicNames.has(name)
    const place = locator(source, header.split('\n').length - 1, indent, code)
    return parseCore(stdout)
      .filter(({ name }) => own.has(name))
      .map((fn) => ({ name: fn.name, ...flowGraph(fn, isPublic) }))
      .filter(({ nodes }) => nodes.length > 1)
      .map(({ name, nodes, edges }) => ({
        name: name === 'example' && indent ? '' : name,
        nodes: nodes.map(({ kind, label, at, spans }) => [kind, label, round(at[0]), at[1], narrowest(spans.flatMap(place))]),
        edges,
      }))
  } catch (error) {
    if (error.code === 'ENOENT') throw error
    lastError = error
    return null
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/** Maps byte offsets in the compiled file to `[line, column, line, column]` in the example. */
function locator(source, headerLines, indent, code) {
  const starts = [0]
  const lines = source.split('\n')
  for (const line of lines) starts.push(starts.at(-1) + Buffer.byteLength(line) + 1)
  const lineCount = code.trimEnd().split('\n').length
  const position = (offset) => {
    let line = 0
    while (starts[line + 1] <= offset) line++
    const column = Buffer.from(lines[line]).subarray(0, offset - starts[line]).toString().length
    return [line - headerLines, Math.max(0, column - indent)]
  }
  return ([start, end]) => {
    const from = position(start)
    const to = position(end)
    const inside = [from, to].every(([line]) => line >= 0 && line < lineCount)
    return inside && (to[0] > from[0] || to[1] > from[1]) ? [[...from, ...to]] : []
  }
}

/** Keeps the spans that cover the fewest lines: the operations, not the expression around them. */
function narrowest(spans) {
  const height = Math.min(...spans.map(([from, , to]) => to - from))
  const seen = new Set()
  return spans.filter((span) => span[2] - span[0] === height && !seen.has(String(span)) && seen.add(String(span)))
}

function round(value) {
  return Math.round(value * 100) / 100
}
