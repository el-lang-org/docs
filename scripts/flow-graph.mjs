// Turns el's Core IR text into a small control-flow graph that a page can draw.

/** Splits `a, {b, c}, "d,e"` at its top-level commas. */
function splitList(text) {
  const parts = []
  let depth = 0
  let quoted = false
  let part = ''
  for (const char of text) {
    if (char === '"') quoted = !quoted
    if (!quoted && '([{'.includes(char)) depth++
    if (!quoted && ')]}'.includes(char)) depth--
    if (char === ',' && !depth && !quoted) {
      parts.push(part.trim())
      part = ''
    } else {
      part += char
    }
  }
  if (part.trim()) parts.push(part.trim())
  return parts
}

/** Reads `fn name -> type { ... }` blocks. Spans are byte offsets in the source. */
export function parseCore(text) {
  const functions = []
  for (const match of text.matchAll(/^fn (\S+) -> .* \{\n([\s\S]*?)^\}$/gm)) {
    functions.push({ name: match[1], blocks: parseBlocks(match[2]) })
  }
  return functions
}

function parseBlocks(body) {
  const blocks = []
  let block
  for (const line of body.split('\n')) {
    const header = /^\s*b(\d+)(?:\((.*)\))?:$/.exec(line)
    if (header) {
      const params = header[2] ? splitList(header[2]).map((param) => param.split(':')[0]) : []
      block = { id: Number(header[1]), params, ops: [], next: [] }
      blocks.push(block)
      continue
    }
    const [, op, start, end] = /^\s*(.*?)(?:\s+;; (\d+)\.\.(\d+))?$/.exec(line)
    if (!block || !op || op.startsWith('safepoint')) continue
    block.ops.push({ text: op, span: start ? [Number(start), Number(end)] : null })
    block.next.push(...successors(op))
  }
  return blocks
}

/** The blocks that an operation can go to, each with the reason for going there. */
function successors(op) {
  let match
  if ((match = /^branch b(\d+)/.exec(op))) return [[Number(match[1]), '']]
  if ((match = /^branch_if \S+, b(\d+), b(\d+)/.exec(op))) {
    return [[Number(match[1]), 'true'], [Number(match[2]), 'false']]
  }
  if ((match = /^switch \S+ \[(.*)\](?: default b(\d+))?/.exec(op))) {
    const arms = splitList(match[1]).map((arm) => {
      const [, pattern, target] = /^(.*) => b(\d+)$/.exec(arm)
      return [Number(target), pattern.replace(/^Atom\("(.*)"\)$/, ':$1').replace(/^\w+\((.*)\)$/, '$1')]
    })
    return match[2] ? [...arms, [Number(match[2]), 'else']] : arms
  }
  return [...op.matchAll(/(\w+) => b(\d+)/g)].map((failure) => [Number(failure[2]), failure[1]])
}

/** Merges blocks that always run together, and drops blocks that only jump on. */
function contract(blocks) {
  const root = blocks[0].id
  const nodes = new Map(blocks.map(({ id, ops, next }) => [id, { id, ops: [...ops], next }]))
  const reached = new Set()
  const visit = (id) => {
    if (reached.has(id)) return
    reached.add(id)
    nodes.get(id).next.forEach(([target]) => visit(target))
  }
  visit(root)
  for (const id of nodes.keys()) if (!reached.has(id)) nodes.delete(id)

  const isJump = (op) => op.text.startsWith('branch ')
  const mergeOne = () => {
    const sources = new Map()
    for (const node of nodes.values()) {
      for (const [target] of node.next) sources.set(target, [...(sources.get(target) ?? []), node.id])
    }
    for (const node of nodes.values()) {
      if (node.next.length !== 1) continue
      const target = nodes.get(node.next[0][0])
      if (target === node) continue
      if (sources.get(target.id).length === 1 && target.id !== root) {
        node.ops = [...node.ops.filter((op) => !isJump(op)), ...target.ops]
        node.next = target.next
        nodes.delete(target.id)
        return true
      }
      if (node.ops.length === 1 && isJump(node.ops[0]) && node.id !== root) {
        for (const id of sources.get(node.id) ?? []) {
          const source = nodes.get(id)
          source.next = source.next.map(([to, why]) => [to === node.id ? target.id : to, why])
        }
        nodes.delete(node.id)
        return true
      }
    }
    return false
  }
  while (mergeOne());
  return [...nodes.values()]
}

/**
 * A short name for what a node does. `isPublic` tells which called functions
 * a reader can look up; the compiler's own helpers are never named.
 */
function describe(node, isPublic) {
  const ops = node.ops.map((op) => op.text.replace(/^v\d+ = /, ''))
  const last = ops.at(-1) ?? ''
  if (last.startsWith('fail ')) {
    const reason = last.slice(5).split('(')[0].replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()
    return ['fail', reason]
  }
  if (last.startsWith('unreachable')) return ['dead', 'unreachable']

  const named = (pattern) => [...new Set(ops.flatMap((op) => pattern.exec(op)?.[1] ?? []))]
  const calls = named(/^call ([^(]+)/).map((name) =>
    isPublic(name) ? name : /show/.test(name) ? 'show' : 'library call')
  const checked = named(/^checked\.(\w+)/).map((name) => name.toLowerCase())
  const compared = named(/^compare\.(\w+)/).map((name) => name.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase())
  const work = [calls, checked, compared].find((names) => names.length)
  const text = work ? [...new Set(work)].slice(0, 2).join(', ') : ''
  if (last.startsWith('return')) return ['return', text ? `${text}, return` : 'return']
  if (/^(switch|branch_if)/.test(last)) return ['switch', text || 'switch']
  const builds = named(/^(tuple|list|struct|index|project|closure)\b/)
  return ['step', text || builds[0] || 'step']
}

/**
 * Puts nodes in layers from the root down and orders each layer to keep edges
 * short. Returns `[x, layer]` for each node id, with x in units of one node.
 */
export function layered(ids, edges, root) {
  const out = new Map(ids.map((id) => [id, []]))
  edges.forEach(([from, to], index) => out.get(from).push([to, index]))
  const state = new Map()
  const back = new Set()
  const visit = (id) => {
    state.set(id, 'open')
    for (const [to, index] of out.get(id)) {
      if (state.get(to) === 'open') back.add(index)
      else if (!state.has(to)) visit(to)
    }
    state.set(id, 'done')
  }
  visit(root)
  ids.forEach((id) => state.has(id) || visit(id))

  const layer = new Map(ids.map((id) => [id, 0]))
  for (let moved = true; moved; ) {
    moved = false
    edges.forEach(([from, to], index) => {
      if (back.has(index) || layer.get(to) > layer.get(from)) return
      layer.set(to, layer.get(from) + 1)
      moved = true
    })
  }
  const layers = []
  ids.forEach((id) => (layers[layer.get(id)] ??= []).push(id))

  const x = new Map()
  const spread = (row) => row.forEach((id, index) => x.set(id, index - (row.length - 1) / 2))
  layers.forEach(spread)
  const average = (values) => values.reduce((sum, value) => sum + value, 0) / values.length
  for (let round = 0; round < 14; round++) {
    const up = round % 2
    for (const row of up ? [...layers].reverse() : layers) {
      const pull = new Map(row.map((id) => {
        const near = edges.filter((edge) => edge[up ? 0 : 1] === id).map((edge) => x.get(edge[up ? 1 : 0]))
        return [id, near.length ? average(near) : x.get(id)]
      }))
      row.sort((a, b) => pull.get(a) - pull.get(b))
      spread(row)
    }
  }
  for (let round = 0; round < 10; round++) {
    for (const row of layers) {
      const wanted = row.map((id) => {
        const near = edges.filter(([from, to]) => from === id || to === id)
          .map(([from, to]) => x.get(from === id ? to : from))
        return near.length ? average(near) : x.get(id)
      })
      row.forEach((id, index) => x.set(id, x.get(id) * 0.4 + wanted[index] * 0.6))
      for (let i = 1; i < row.length; i++) x.set(row[i], Math.max(x.get(row[i]), x.get(row[i - 1]) + 1))
      const shift = average(row.map((id) => x.get(id))) - average(wanted)
      row.forEach((id) => x.set(id, x.get(id) - shift))
    }
  }
  const all = [...x.values()]
  const middle = (Math.min(...all) + Math.max(...all)) / 2
  return new Map(ids.map((id) => [id, [x.get(id) - middle, layer.get(id)]]))
}

/**
 * One function as a graph. Node: `{ kind, label, at, spans }`, where
 * `at` is `[x, layer]`. Edge: `[from, to, reason]`, by position in `nodes`.
 */
export function flowGraph({ blocks }, isPublic) {
  const nodes = contract(blocks)
  const ids = nodes.map((node) => node.id)
  const edges = nodes.flatMap((node) => {
    const reasons = new Map()
    for (const [to, why] of node.next) reasons.set(to, [reasons.get(to), why].filter(Boolean).join(' '))
    return [...reasons].map(([to, why]) => [node.id, to, why])
  })
  const at = layered(ids, edges, blocks[0].id)
  return {
    nodes: nodes.map((node) => {
      const [kind, label] = describe(node, isPublic)
      return { kind, label, at: at.get(node.id), spans: node.ops.flatMap((op) => (op.span ? [op.span] : [])) }
    }),
    edges: edges.map(([from, to, why]) => [ids.indexOf(from), ids.indexOf(to), why]),
  }
}
