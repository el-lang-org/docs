<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue'
import CodeSnippet from './CodeSnippet.vue'
import type { PanelProps } from './props'

const props = defineProps<PanelProps>()
const { shrink } = props.data

/** Opens on the smallest input that fails, which `el test` reports. */
const selected = ref(shrink.findLastIndex(({ passes }) => !passes))
const run = computed(() => shrink[selected.value])

watchEffect(() => {
  const index = selected.value
  props.stage?.paint('property', (scene) => (scene.highlight = scene.graphs[0].points[index]))
})

defineExpose({ scrub: (position: number) => (selected.value = Math.round(position * (shrink.length - 1))) })
</script>

<template>
  <CodeSnippet :lines="data.code.property" />
  <input v-model.number="selected" type="range" min="0" :max="shrink.length - 1" aria-label="Run" :aria-valuetext="`Run ${selected + 1}, ${run.passes ? 'passes' : 'fails'}`">
  <div class="output">
    <i># run {{ selected + 1 }} of {{ shrink.length }}</i>
    <div>{{ run.input.slice(0, 190) }} <template v-if="run.passes">passes</template><b v-else>fails</b></div>
  </div>
</template>
