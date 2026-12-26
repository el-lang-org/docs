<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue'
import type { PanelProps } from './props'

const props = defineProps<PanelProps>()
const last = props.data.proofs.length - 1

const selected = ref(last)
const proof = computed(() => {
  const [operation, ms, conditions] = props.data.proofs[selected.value]
  return { operation, conditions, time: ms < 1000 ? `${ms.toFixed(1)} ms` : `${(ms / 1000).toFixed(2)} s` }
})

watchEffect(() => {
  const column = selected.value
  props.stage?.paint('arithmetic', (scene) => scene.select(column))
})

defineExpose({ scrub: (position: number) => (selected.value = Math.round(position * last)) })
</script>

<template>
  <p>
    Each column is one operation and the time Z3 took to prove it for every input, on a log scale. Point along the row
    to read one.
  </p>
  <input v-model.number="selected" type="range" min="0" :max="last" aria-label="Operation" :aria-valuetext="`${proof.operation}, ${proof.time}`">
  <div class="output">
    <b>{{ proof.operation }}</b>
    <div>{{ proof.conditions }} conditions, solved in {{ proof.time }}</div>
  </div>
</template>
