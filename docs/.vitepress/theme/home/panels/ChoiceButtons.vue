<script setup lang="ts" generic="Value extends string">
defineProps<{ choices: { value: Value; text: string }[] }>()
const selected = defineModel<Value>({ required: true })
</script>

<template>
  <div class="choices">
    <button
      v-for="{ value, text } in choices"
      :key="value"
      type="button"
      :aria-pressed="value === selected"
      @click="selected = value"
    >{{ text }}</button>
  </div>
</template>
