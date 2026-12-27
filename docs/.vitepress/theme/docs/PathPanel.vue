<script setup lang="ts">
import { onContentUpdated } from 'vitepress'
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, shallowRef } from 'vue'
import { drawing, markSpans, type StoredGraph } from './paths'

interface Example {
  element: HTMLElement
  graphs: StoredGraph[]
}

const examples = shallowRef<Example[]>([])
const current = shallowRef<Example>()
const open = ref(false)
const panel = ref<HTMLElement>()
const pointed = reactive({ graph: -1, node: -1 })
const drawings = computed(() => current.value?.graphs.map(drawing) ?? [])

let removeMarks = () => {}
let opener: HTMLElement | null = null

onContentUpdated(async () => {
  const elements = [...document.querySelectorAll<HTMLElement>('.vp-doc [data-paths]')]
  show(undefined)
  open.value = false
  examples.value = []
  if (!elements.length) return

  // Without its data the page still reads well, so a failed load is left at that.
  const loaded = await import('../../data/paths.json').catch(() => undefined)
  if (!loaded) return
  const paths = loaded.default as unknown as Record<string, StoredGraph[]>
  if (!elements[0].isConnected) return
  examples.value = elements.map((element) => ({ element, graphs: paths[element.dataset.paths!] }))
  examples.value.forEach(addButton)
  followScroll()
  if (!current.value) show(examples.value[0])
})

/** Every example with paths says how many there are, and opens the panel on small screens. */
function addButton(example: Example) {
  if (example.element.querySelector('.show-paths')) return
  // Code that can never run is drawn, but it is neither a step nor a way out.
  const reachable = example.graphs
    .flatMap(({ nodes, edges }) => nodes.map(([kind], index) => ({ kind, isEnd: !edges.some(([from]) => from === index) })))
    .filter(({ kind }) => kind !== 'dead')
  const steps = reachable.length
  const ways = reachable.filter(({ isEnd }) => isEnd).length
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'show-paths'
  button.append(
    Object.assign(document.createElement('span'), { textContent: `${steps} steps, ${ways} ${ways === 1 ? 'way' : 'ways'} out` }),
    Object.assign(document.createElement('span'), { textContent: 'Show the paths' }),
  )
  button.onclick = async (event) => {
    show(example)
    opener = button
    if (!isBeside()) {
      // The sheet covers the lower part of the screen, so bring the code above it.
      window.scrollBy({ top: example.element.getBoundingClientRect().top - 66 })
      open.value = true
    } else if (event.detail) {
      return // A mouse is there already.
    }
    await nextTick()
    panel.value?.querySelector<HTMLElement>('.graphs')?.focus({ preventScroll: true })
  }
  example.element.append(button)
  example.element.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'mouse' && isBeside()) show(example)
  })
}

const isBeside = () => window.matchMedia('(min-width: 1241px)').matches

function show(example?: Example) {
  if (example === current.value) return
  point(-1, -1)
  current.value?.element.classList.remove('paths-shown')
  current.value = example
  example?.element.classList.add('paths-shown')
  if (panel.value) panel.value.querySelector('.graphs')!.scrollTop = 0
}

function close() {
  open.value = false
  point(-1, -1)
  opener?.focus()
}

/** Lights a step and the code it came from. */
function point(graph: number, node: number) {
  removeMarks()
  removeMarks = () => {}
  Object.assign(pointed, { graph, node })
  if (node < 0 || !current.value) return
  const code = current.value.element.querySelector<HTMLElement>('pre code')
  if (code) removeMarks = markSpans(code, current.value.graphs[graph].nodes[node][4])
}

/** Beside the text, the panel shows the example nearest to where one reads. */
let scheduled = 0
function followScroll() {
  if (scheduled || !examples.value.length) return
  scheduled = window.setTimeout(() => {
    scheduled = 0
    if (!isBeside() || panel.value?.matches(':hover, :focus-within')) return
    const line = window.innerHeight * 0.38
    const distance = ({ element }: Example) => {
      const { top, bottom } = element.getBoundingClientRect()
      return top <= line && bottom >= line ? 0 : Math.min(Math.abs(top - line), Math.abs(bottom - line))
    }
    const nearest = examples.value.reduce((a, b) => (distance(b) < distance(a) ? b : a), examples.value[0])
    if (nearest && distance(nearest) < 320) show(nearest)
  }, 120)
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && (open.value || panel.value?.matches(':focus-within'))) close()
}

onMounted(() => {
  window.addEventListener('scroll', followScroll, { passive: true })
  window.addEventListener('keydown', onKeydown)
})
onUnmounted(() => {
  window.clearTimeout(scheduled)
  window.removeEventListener('scroll', followScroll)
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <aside v-show="examples.length" ref="panel" class="path-panel" :class="{ open }" aria-label="Paths through the example">
    <button class="close" type="button" @click="close">Close</button>
    <p>Every path through the example, as the compiler sees it. Point at a step to find it in the code.</p>
    <div class="graphs" tabindex="-1" role="group" aria-label="Steps" @pointerleave="point(-1, -1)">
      <figure v-for="(graph, g) in drawings" :key="`${current?.element.dataset.paths}-${g}`">
        <figcaption>{{ graph.name || 'This block' }}</figcaption>
        <svg
          :viewBox="`${graph.left} -20 ${graph.width} ${graph.height}`"
          :width="graph.width"
          :height="graph.height"
          role="group"
          :aria-label="`Paths through ${graph.name || 'this block'}`"
        >
          <template v-for="(edge, e) in graph.edges" :key="e">
            <path :d="edge.path" :class="{ on: pointed.graph === g && (pointed.node === edge.from || pointed.node === edge.to) }" />
            <text v-if="edge.reason" class="reason" :x="edge.x" :y="edge.y">{{ edge.reason }}</text>
          </template>
          <g
            v-for="(node, n) in graph.nodes"
            :key="n"
            :class="[node.kind, { on: pointed.graph === g && pointed.node === n }]"
            :transform="`translate(${node.x} ${node.y})`"
            tabindex="0"
            role="img"
            :aria-label="node.description"
            @pointerenter="point(g, n)"
            @click="point(g, n)"
            @focus="point(g, n)"
            @blur="point(-1, -1)"
          >
            <rect :x="-node.width / 2" y="-15" :width="node.width" height="30" rx="3" />
            <text y="4.5">{{ node.label }}</text>
          </g>
        </svg>
      </figure>
    </div>
  </aside>
</template>

<style scoped>
.path-panel {
  position: sticky;
  top: 58px;
  display: flex;
  flex-direction: column;
  height: calc(100vh - 58px);
  padding: 18px max(18px, 2vw) 0 8px;
}

p {
  font-size: 14.5px;
  line-height: 1.45;
  color: var(--dim);
}

.close {
  display: none;
}

.graphs {
  flex: 1;
  padding: 14px 0 30px;
  overflow: auto;
  outline: 0;
  scrollbar-width: thin;
  scrollbar-color: #2c3646 transparent;
}

figure {
  margin: 0 0 22px;
}

figcaption {
  margin-bottom: 8px;
  font: 400 14px var(--vp-font-family-mono);
}

svg {
  max-width: 100%;
  height: auto;
  overflow: visible;
}

path {
  fill: none;
  stroke: #5f7090;
  stroke-width: 1.2;
}

path.on {
  stroke: var(--hot);
  stroke-width: 2;
}

rect {
  fill: #0c1220;
  stroke: #46567a;
}

text {
  font: 400 12.5px var(--vp-font-family-mono);
  fill: #d7e0ee;
  text-anchor: middle;
}

.reason {
  font-size: 11.5px;
  fill: #8f9bad;
  paint-order: stroke;
  stroke: var(--space);
  stroke-width: 5px;
}

.fail rect {
  stroke: rgb(255 106 43 / 55%);
}

.return rect {
  fill: #17233d;
  stroke: var(--ice);
}

.dead rect {
  stroke-dasharray: 3 3;
}

g {
  outline: 0;
}

g.on rect {
  fill: var(--hot);
  stroke: var(--hot);
}

g.on text {
  fill: #0b0300;
}

@media (max-width: 1240px) {
  .path-panel {
    position: fixed;
    inset: auto 0 0;
    z-index: 15;
    height: 62vh;
    padding: 6px 18px 0;
    background: #080c14;
    box-shadow: 0 -1px var(--hot);
    visibility: hidden;
    transform: translateY(101%);
    transition: transform 0.3s, visibility 0.3s;
  }

  .path-panel.open {
    visibility: visible;
    transform: none;
    transition: transform 0.3s;
  }

  .close {
    display: inline-flex;
    align-items: center;
    align-self: flex-end;
    min-height: 44px;
  }
}
</style>
