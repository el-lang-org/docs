<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watchEffect } from 'vue'
import ChoiceButtons from './ChoiceButtons.vue'
import CodeSnippet from './CodeSnippet.vue'
import type { PanelProps } from './props'
import type { States, Step } from '../states'

const props = defineProps<PanelProps & { states?: States; failed: boolean }>()

const views = [
  { value: 'code' as const, text: 'The code' },
  { value: 'model' as const, text: 'Step through the scheduler' },
]
const view = ref<'code' | 'model'>('code')
const trail = ref([0])
const showsBug = ref(false)
const current = computed(() => trail.value.at(-1)!)
const exits = computed(() => props.states?.steps(current.value) ?? [])
/** Said aloud after each step. */
const news = ref('')
const list = ref<HTMLElement>()
const facts = computed(() => props.states?.describe(current.value) ?? [])

watchEffect(() => props.stage?.follow(trail.value))

let timer = 0
const stop = () => window.clearInterval(timer)
onUnmounted(stop)

function start(state: number) {
  stop()
  view.value = 'model'
  showsBug.value = false
  trail.value = [state]
}

function step(to: number) {
  trail.value = [...trail.value, to]
}

/** Takes the step someone pressed. The next state may have fewer steps, so its button may be gone. */
async function press({ to, thread, text }: Step) {
  stop()
  step(to)
  news.value = `${thread} ${text}. Now ${exits.value.length || 'no'} next steps.`
  await nextTick()
  if (document.activeElement === document.body) (list.value?.querySelector('button') ?? list.value)?.focus()
}

/** Takes one step that leads somewhere new. */
function wander() {
  const fresh = exits.value.filter(({ to }) => !trail.value.includes(to))
  if (!fresh.length) return false
  step(fresh[Math.floor(Math.random() * fresh.length)].to)
  return true
}

function runToEnd() {
  stop()
  showsBug.value = false
  if (props.stage?.moves) timer = window.setInterval(() => wander() || stop(), 170)
  else while (wander());
}

function showBug() {
  stop()
  showsBug.value = true
}

defineExpose({ start })
</script>

<template>
  <ChoiceButtons v-model="view" :choices="views" />
  <CodeSnippet v-if="view === 'code'" :lines="data.code.actors" />
  <template v-else>
    <p>
      Every order in which a worker can hand its processor over during a blocking call. No two workers ever run one
      processor.
    </p>
    <template v-if="showsBug">
      <dl class="facts">
        <dt>The change</dt>
        <dd>A worker checks that it still owns its processor and takes it back in two steps instead of one.</dd>
        <dt>Found</dt>
        <dd>After {{ data.handoverBug.length }} steps, two workers run one processor.</dd>
      </dl>
      <ol class="steps" tabindex="0" aria-label="Steps to the bug">
        <li v-for="([thread, text], i) in data.handoverBug" :key="i"><b>{{ thread }}</b>{{ text }}</li>
      </ol>
    </template>
    <template v-else-if="states">
      <dl class="facts">
        <dt>State</dt>
        <dd>{{ current.toLocaleString('en-US') }}, step {{ states.depth(current) }} from the start</dd>
        <template v-for="[name, value] in facts" :key="name">
          <dt>{{ name }}</dt>
          <dd>{{ value }}</dd>
        </template>
      </dl>
      <p class="visually-hidden" role="status">{{ news }}</p>
      <div ref="list" class="steps" tabindex="-1">
        <button v-for="(exit, i) in exits" :key="i" type="button" @click="press(exit)">
          <b>{{ exit.thread }}</b>{{ exit.text }}
        </button>
        <p v-if="!exits.length">Both actors have ended. Nothing is left to do.</p>
      </div>
    </template>
    <p v-else-if="failed">The states didn't load, so there is nothing to step through. Reload the page to try again.</p>
    <div class="choices">
      <button type="button" :disabled="!states" @click="start(0)">Start again</button>
      <button type="button" :disabled="!states" @click="runToEnd">Run to the end</button>
      <button type="button" @click="showBug">Show a bug it catches</button>
    </div>
  </template>
</template>
