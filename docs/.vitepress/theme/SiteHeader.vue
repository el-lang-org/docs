<script setup lang="ts">
import { onContentUpdated, useData, withBase } from 'vitepress'
import type { DefaultTheme } from 'vitepress/theme'
import { VPNavBarSearch } from 'vitepress/theme-without-fonts'
import { computed, ref } from 'vue'
import { useNavigation, type Link } from './navigation'

const { theme } = useData<DefaultTheme.Config>()
const { sections, section, path } = useNavigation()
const links = computed(() => theme.value.nav as Link[])

// A native dialog keeps the keyboard inside the menu and closes on Escape.
const menu = ref<HTMLDialogElement>()
onContentUpdated(() => menu.value?.close())
</script>

<template>
  <header class="site-header">
    <a class="logo" :href="withBase('/')" aria-label="EL home">el</a>
    <nav class="site-links" aria-label="Main">
      <a
        v-for="item in links"
        :key="item.link"
        :href="withBase(item.link)"
        :aria-current="section && item.link.startsWith(section.base) ? 'true' : undefined"
      >{{ item.text }}</a>
    </nav>
    <VPNavBarSearch />
    <button class="menu-button" type="button" @click="menu?.showModal()">Menu</button>
    <dialog ref="menu" class="menu" aria-label="All pages">
      <button class="menu-close" type="button" @click="menu?.close()">Close</button>
      <details v-for="group in sections" :key="group.base" :open="group === section">
        <summary>{{ group.title }}</summary>
        <a
          v-for="item in group.links"
          :key="item.link"
          :href="withBase(item.link)"
          :aria-current="item.link === path ? 'page' : undefined"
          @click="menu?.close()"
        >{{ item.text }}</a>
      </details>
    </dialog>
  </header>
</template>

<style scoped>
.site-header {
  position: fixed;
  inset: 0 0 auto;
  z-index: 20;
  display: flex;
  gap: 26px;
  align-items: center;
  height: 58px;
  padding: 0 var(--edge);
  font-size: 15.5px;
  background: linear-gradient(var(--space) 60%, transparent);
}

a,
button {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  font: inherit;
  color: #aab5c5;
}

a:hover,
button:hover,
.site-links a[aria-current] {
  color: #fff;
}

.logo {
  margin-right: auto;
  font-size: 25px;
  font-weight: 600;
  letter-spacing: -0.06em;
  color: var(--ink);
}

.site-links {
  display: flex;
  gap: 26px;
}

.menu-button {
  display: none;
}

.menu {
  width: min(420px, 100vw);
  max-width: none;
  height: 100dvh;
  max-height: none;
  margin: 0 0 0 auto;
  padding: 8px 18px 40px;
  overflow: auto;
  border: 0;
  color: var(--ink);
  background: #0a0f1a;
}

.menu::backdrop {
  background: rgb(2 3 6 / 85%);
}

.menu-close {
  display: flex;
  margin-left: auto;
}

summary {
  padding: 12px 0;
  font-size: 22px;
  letter-spacing: -0.02em;
  cursor: pointer;
}

details {
  border-top: 1px solid var(--line);
}

details a {
  display: flex;
}

details a:last-child {
  margin-bottom: 14px;
}

details a[aria-current] {
  color: var(--hot);
}

@media (max-width: 820px) {
  .site-header {
    gap: 18px;
  }

  .site-links {
    display: none;
  }

  .menu-button {
    display: inline-flex;
  }
}
</style>
