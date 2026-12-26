<script setup lang="ts">
import type { Heading } from './outline'

defineProps<{ headings: Heading[]; active: string }>()

function focusHeading(id: string) {
  document.getElementById(id)?.focus({ preventScroll: true })
}
</script>

<template>
  <div class="outline">
    <a
      v-for="{ id, text, level } in headings"
      :key="id"
      :href="`#${id}`"
      :class="{ nested: level === 3 }"
      :aria-current="id === active ? 'true' : undefined"
      @click="focusHeading(id)"
    >{{ text }}</a>
  </div>
</template>

<style scoped>
a {
  position: relative;
  display: block;
  padding: 5px 0 5px 16px;
  font-size: 14.5px;
  line-height: 1.3;
  overflow-wrap: anywhere;
  color: #aab5c5;
}

.nested {
  padding-left: 28px;
}

a::before {
  content: '';
  position: absolute;
  inset: 0 auto 0 0;
  width: 1px;
  background: rgb(255 255 255 / 17%);
}

a::after {
  content: '';
  position: absolute;
  top: 12px;
  left: -2.5px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #46526a;
}

.nested::after {
  display: none;
}

a:hover,
a[aria-current] {
  color: #fff;
}

a[aria-current]::after {
  display: block;
  background: var(--hot);
  box-shadow: 0 0 10px var(--hot);
}
</style>
