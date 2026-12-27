<script setup lang="ts">
import { computed, shallowRef, watch, watchEffect } from 'vue'
import type { PanelProps } from './props'
import ChoiceButtons from './ChoiceButtons.vue'
import CodeSnippet from './CodeSnippet.vue'
import { walk } from './walk'

const props = defineProps<PanelProps>()
const kind = defineModel<'race' | 'all'>({ required: true })

const choices = [{ value: 'race' as const, text: 'Task.race' }, { value: 'all' as const, text: 'Task.all' }]
const group = computed(() => props.data.models[kind.value])
const endings = computed(() => group.value.nodes.filter(([, , ending]) => ending !== null).length)
const order = shallowRef<ReturnType<typeof walk>>()
/** What the snippet prints after the order shown, where task 1 gives 1, task 2 gives 2 and task 3 gives 3. */
const printed = computed(() => {
  const ending = order.value && group.value.nodes[order.value.end][2]
  if (kind.value === 'race') return ending?.match(/\d/)?.[0]
  return ending ? '[1, 2, 3]' : 'the reason, from report'
})
watch(kind, () => (order.value = undefined))

watchEffect(() => {
  const { nodes } = group.value
  const lit = order.value ? [order.value] : []
  props.stage?.paint(kind.value, (scene) => scene.paint(lit, (_, node) => nodes[node][2] !== null))
})
</script>

<template>
  <CodeSnippet :lines="data.code[kind]" />
  <p>Neither returns while a task that it started still runs.</p>
  <ChoiceButtons v-model="kind" :choices="choices" />
  <div class="choices">
    <button type="button" @click="order = walk(group)">Run one order</button>
  </div>
  <div class="output" role="status">
    <template v-if="order">
      <div v-for="step in order.steps" :key="step"><i># {{ step }}</i></div>
      <b>{{ printed }}</b>
    </template>
    <template v-else>{{ group.nodes.length }} states, {{ endings }} ways to end</template>
  </div>
  <small>A model written for this page, with three tasks. Orders that differ only inside the runtime are left out.</small>
</template>
