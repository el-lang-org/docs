<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue'
import CodeSnippet from './CodeSnippet.vue'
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
  <CodeSnippet :lines="data.code.arithmetic" />
  <p>
    Z3 proved {{ data.proofs.length }} operations for every input, but not <code>**</code>. Each column is one of them.
  </p>
  <input v-model.number="selected" type="range" min="0" :max="last" aria-label="Operation" :aria-valuetext="`${proof.operation}, ${proof.time}`">
  <div class="output"><b>{{ proof.operation }}</b> {{ proof.conditions }} conditions, proved in {{ proof.time }}</div>
</template>
