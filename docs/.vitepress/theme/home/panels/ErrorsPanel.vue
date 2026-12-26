<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue'
import type { PanelProps } from './props'
import ChoiceButtons from './ChoiceButtons.vue'
import CodeSnippet from './CodeSnippet.vue'
import { along } from './walk'

const props = defineProps<PanelProps>()
const { quarter } = props.data

const choices = ['12', '6', '7'].map((value) => ({ value, text: `quarter(${value})` }))
const choice = ref('12')
const run = computed(() => quarter.runs[choice.value])
/** The lines of `half` that each run returns from. */
const returns: Record<string, number[]> = { 12: [5], 6: [5, 7], 7: [7] }

watchEffect(() => {
  const lit = along(quarter, run.value.path)
  props.stage?.paint('errors', (scene) => scene.paint([lit]))
})
</script>

<template>
  <CodeSnippet :lines="data.code.errors" :lit="returns[choice]" />
  <ChoiceButtons v-model="choice" :choices="choices" />
  <div role="status">
    <CodeSnippet class="call" :lines="run.call" />
  </div>
</template>
