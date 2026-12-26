<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue'
import type { PanelProps } from './props'
import ChoiceButtons from './ChoiceButtons.vue'
import { along } from './walk'

const props = defineProps<PanelProps>()
const { quarter } = props.data

const choices = ['12', '6', '7'].map((value) => ({ value, text: `quarter(${value})` }))
const choice = ref('12')
const run = computed(() => quarter.runs[choice.value])

watchEffect(() => {
  const lit = along(quarter, run.value.path)
  props.stage?.paint('errors', (scene) => scene.paint([lit]))
})
</script>

<template>
  <div v-html="data.code.errors" />
  <ChoiceButtons v-model="choice" :choices="choices" />
  <div class="output" role="status">
    <div v-for="([input, result], i) in run.calls" :key="i">half({{ input }}) is {{ result }}</div>
    <div>quarter({{ choice }}) is <b>{{ run.result }}</b></div>
  </div>
</template>
