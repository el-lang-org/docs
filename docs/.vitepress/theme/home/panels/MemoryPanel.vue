<script setup lang="ts">
import CodeSnippet from './CodeSnippet.vue'
import type { PanelProps } from './props'

const { data } = defineProps<PanelProps>()
const states = data.stackStates.reduce((a, b) => a + b, 0).toLocaleString('en-US')
</script>

<template>
  <CodeSnippet :lines="data.code.memory" />
  <p>
    The shape is every way, in {{ states }} states, that a stack passes from an actor that ended to a new one. No two
    actors ever write on the same stack.
  </p>
  <small>From el's own model of its stack pool: 3 workers, 4 actors, 1 pooled stack.</small>
</template>
