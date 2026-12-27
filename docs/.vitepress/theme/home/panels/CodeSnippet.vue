<script setup lang="ts">
import type { Line } from '../home.data.mjs'

defineProps<{
  lines: Line[]
  /** The lines that a picture's lit path runs through, counted from 1. */
  lit?: number[]
}>()
</script>

<template>
  <pre class="snippet"><code><span
    v-for="({ kind, html }, i) in lines"
    :key="i"
    :class="[kind, { lit: lit?.includes(i + 1) }]"
    v-html="html"
  /></code></pre>
</template>
