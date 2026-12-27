<script setup lang="ts">
import CodeSnippet from './CodeSnippet.vue'
import type { PanelProps } from './props'

defineProps<PanelProps>()
</script>

<template>
  <CodeSnippet :lines="data.code.checks" />
  <div v-if="stage?.moves" class="choices">
    <button type="button" @click="stage.playChecks()">Run both at a tenth of the speed</button>
  </div>
</template>
