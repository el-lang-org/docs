<script setup lang="ts">
import { useData, withBase } from 'vitepress'
import DocPage from './docs/DocPage.vue'
import { homePage } from './home-page'
import SiteHeader from './SiteHeader.vue'

const { frontmatter, page } = useData()

function focusContent() {
  document.getElementById('content')?.focus()
}
</script>

<template>
  <a class="skip-link" href="#content" @click="focusContent">Skip to content</a>
  <SiteHeader />
  <main v-if="page.isNotFound" id="content" class="not-found" tabindex="-1">
    <h1>Page not found</h1>
    <p>This address leads nowhere. Try the search, or start from the <a :href="withBase('/')">home page</a>.</p>
  </main>
  <component :is="homePage()" v-else-if="frontmatter.layout === 'home'" />
  <DocPage v-else />
</template>
