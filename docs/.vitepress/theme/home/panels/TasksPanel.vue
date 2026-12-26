<script setup lang="ts">
import { computed, shallowRef, watch, watchEffect } from 'vue'
import type { PanelProps } from './props'
import ChoiceButtons from './ChoiceButtons.vue'
import { walk } from './walk'

const props = defineProps<PanelProps>()
const kind = defineModel<'race' | 'all'>({ required: true })

const choices = [{ value: 'race' as const, text: 'Task.race' }, { value: 'all' as const, text: 'Task.all' }]
const group = computed(() => props.data.models[kind.value])
const endings = computed(() => group.value.nodes.filter(([, , ending]) => ending !== null).length)
const order = shallowRef<ReturnType<typeof walk>>()
watch(kind, () => (order.value = undefined))

watchEffect(() => {
  const { nodes } = group.value
  const lit = order.value ? [order.value] : []
  props.stage?.paint(kind.value, (scene) => scene.paint(lit, (_, node) => nodes[node][2] !== null))
})
</script>

<template>
  <ChoiceButtons v-model="kind" :choices="choices" />
  <div class="choices">
    <button type="button" @click="order = walk(group)">Run one order</button>
  </div>
  <div class="output" role="status">
    <template v-if="order"><div v-for="step in order.steps" :key="step">{{ step }}</div></template>
    <template v-else>{{ group.nodes.length }} states, {{ endings }} ways to end, <b>nothing left running</b> in any</template>
  </div>
  <small>
    A model of the group code in Task, written for this page, with three tasks. Orders that differ only inside the
    runtime are left out.
  </small>
</template>
