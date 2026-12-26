<script setup lang="ts">
import type { PanelProps } from './props'

defineProps<PanelProps>()
</script>

<template>
  <div v-html="data.code.types" />
  <p>One function in the source, two in the program. Each is as direct as if you had written it for that type.</p>
</template>
