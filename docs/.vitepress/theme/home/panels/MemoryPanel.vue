<script setup lang="ts">
import type { PanelProps } from './props'

const { data } = defineProps<PanelProps>()
const states = data.stackStates.reduce((a, b) => a + b, 0).toLocaleString('en-US')
</script>

<template>
  <p>
    That holds below the language too. An actor that ends gives its stack back, and another actor gets it. These are
    all {{ states }} states of that hand-over, one layer for each step. In none of them can one actor write on a stack
    that another is using.
  </p>
  <small>From el's own model of its stack pool: 3 workers, 4 actors, 1 pooled stack.</small>
</template>
