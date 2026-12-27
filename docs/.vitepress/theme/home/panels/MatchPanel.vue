<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue'
import type { PanelProps } from './props'
import ChoiceButtons from './ChoiceButtons.vue'
import CodeSnippet from './CodeSnippet.vue'
import { along } from './walk'

const props = defineProps<PanelProps>()
const { area } = props.data

const choices = [
  ...Object.entries(area.runs).map(([value, { input }]) => ({ value, text: input })),
  { value: 'missing', text: 'Delete the :point arm' },
]
const choice = ref('circle')
const run = computed(() => area.runs[choice.value])
/** The arm that each run takes, as a line of the snippet. */
const arms: Record<string, number> = { circle: 3, rect: 4, point: 5, large: 4 }
/** The step that only the `:point` arm leads to. */
const pointArm = area.edges.find(([, , reason]) => reason === ':point')![1]

watchEffect(() => {
  const path = run.value?.path
  props.stage?.paint('match', (scene) => {
    scene.paint([path ? along(area, path) : { nodes: new Set([pointArm]), edges: new Set() }])
    if (!path) area.edges.forEach(([from, to], i) => (from === pointArm || to === pointArm) && scene.hideEdge(0, i))
  })
})
</script>

<template>
  <CodeSnippet v-if="run" :lines="data.code.match" :lit="[arms[choice]]" />
  <CodeSnippet v-else :lines="data.code.matchMissing" />
  <ChoiceButtons v-model="choice" :choices="choices" />
  <div role="status">
    <CodeSnippet v-if="run" class="call" :lines="run.call" />
  </div>
</template>
