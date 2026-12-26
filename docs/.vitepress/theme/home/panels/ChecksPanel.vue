<script setup lang="ts">
import type { PanelProps } from './props'

defineProps<PanelProps>()
</script>

<template>
  <div v-if="stage?.moves" class="choices">
    <button type="button" @click="stage.playChecks()">Run both at a tenth of the speed</button>
  </div>
</template>
