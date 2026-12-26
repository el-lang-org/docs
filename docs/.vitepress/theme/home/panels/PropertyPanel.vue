<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue'
import type { PanelProps } from './props'

const props = defineProps<PanelProps>()
const { shrink } = props.data
const firstFailure = shrink.findIndex(({ passes }) => !passes)

const selected = ref(firstFailure)
const run = computed(() => shrink[selected.value])

watchEffect(() => {
  const index = selected.value
  props.stage?.paint('property', (scene) => (scene.highlight = scene.graphs[0].points[index]))
})

defineExpose({ scrub: (position: number) => (selected.value = Math.round(position * (shrink.length - 1))) })
</script>

<template>
  <p>
    Here a test joins fields with a comma and splits them again. Input {{ firstFailure + 1 }} broke it. Each point is
    one run, and its height is the size of the input.
  </p>
  <input v-model.number="selected" type="range" min="0" :max="shrink.length - 1" aria-label="Run" :aria-valuetext="`Run ${selected + 1}, ${run.passes ? 'passes' : 'fails'}`">
  <div class="output">
    <i>Run {{ selected + 1 }}</i>
    <div>{{ run.input.slice(0, 190) }}</div>
    <div v-if="run.passes">passes</div>
    <b v-else>fails</b>
  </div>
</template>
