<script setup lang="ts">
import { computed, shallowRef, watchEffect } from 'vue'
import CodeSnippet from './CodeSnippet.vue'
import type { PanelProps } from './props'
import { walk } from './walk'

const props = defineProps<PanelProps>()
const { sharedVariable, messages } = props.data.models

const orders = shallowRef<ReturnType<typeof walk>[]>([])
const endings = computed(() => orders.value.map(({ end }, i) => [sharedVariable, messages][i].nodes[end][2]))
const lostUpdates = new Set(sharedVariable.nodes.flatMap(([, , ending], i) => (ending === 'ends at 1' ? [i] : [])))

watchEffect(() => {
  const lit = orders.value.length ? orders.value : [{ nodes: lostUpdates, edges: new Set<number>() }]
  props.stage?.paint('immutable', (scene) => scene.paint(lit))
})
</script>

<template>
  <CodeSnippet :lines="data.code.immutable" />
  <p>
    Left: two threads share a variable, and one ending has lost an add. Right: two actors each send a message to
    <code>sum</code>, and every ending is 2.
  </p>
  <div class="choices">
    <button type="button" @click="orders = [walk(sharedVariable), walk(messages)]">Run one order</button>
    <button type="button" @click="orders = []">Clear</button>
  </div>
  <div class="output" role="status">
    <template v-if="orders.length">
      <div><i>Threads:</i> {{ orders[0].steps.join(', ') }}, <b>{{ endings[0] }}</b></div>
      <div><i>Actors:</i> {{ orders[1].steps.join(', ') }}, <b>{{ endings[1] }}</b></div>
    </template>
  </div>
  <small>Two small models written for this page, not el's own tests.</small>
</template>
