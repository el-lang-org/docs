<script setup lang="ts">
import { computed, shallowRef, watchEffect } from 'vue'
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
  <p>
    Values in a message can never change, so two actors have nothing to fight over. On the left, two threads share a
    variable: {{ sharedVariable.nodes.length }} states, and one ending has lost an add. On the right, two actors each
    send a message to a counter: {{ messages.nodes.length }} states, and all of them end at 2.
  </p>
  <div class="choices">
    <button type="button" @click="orders = [walk(sharedVariable), walk(messages)]">Run one order</button>
    <button type="button" @click="orders = []">Clear</button>
  </div>
  <div class="output" role="status">
    <template v-if="orders.length">
      <div><i>Shared:</i> {{ orders[0].steps.join(', ') }}, <b>{{ endings[0] }}</b></div>
      <div><i>el:</i> {{ orders[1].steps.join(', ') }}, <b>{{ endings[1] }}</b></div>
    </template>
  </div>
  <small>Two small models written for this page. They don't come from el's own tests.</small>
</template>
