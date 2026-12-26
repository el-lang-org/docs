<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue'
import type { PanelProps } from './props'
import ChoiceButtons from './ChoiceButtons.vue'
import { along } from './walk'

const props = defineProps<PanelProps>()
const { area } = props.data

const choices = [
  ...Object.entries(area.runs).map(([value, { input }]) => ({ value, text: input })),
  { value: 'missing', text: 'Delete the :point arm' },
]
const choice = ref('circle')
const run = computed(() => area.runs[choice.value])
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
  <div v-html="data.code.match" />
  <ChoiceButtons v-model="choice" :choices="choices" />
  <div class="output" role="status">
    <template v-if="!run">
      <div><b>error[E2126]</b>: non-exhaustive match</div>
      <i>help: add the missing cases or a wildcard/binding catch-all arm</i>
    </template>
    <template v-else-if="run.result === null">The program stops: <b>integer overflow</b></template>
    <template v-else>area({{ run.input }}) is <b>{{ run.result }}</b></template>
  </div>
</template>
