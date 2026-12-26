<script setup lang="ts">
import CodeSnippet from './CodeSnippet.vue'
import type { PanelProps } from './props'

defineProps<PanelProps>()
</script>

<template>
  <CodeSnippet :lines="data.code.types" />
</template>
