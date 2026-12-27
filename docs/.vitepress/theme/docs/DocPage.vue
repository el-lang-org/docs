<script setup lang="ts">
import { onContentUpdated, useData, withBase } from 'vitepress'
import { nextTick, ref, watch } from 'vue'
import { useNavigation } from '../navigation'
import OutlineLinks from './OutlineLinks.vue'
import PathPanel from './PathPanel.vue'
import { useOutline } from './outline'

const { frontmatter } = useData()
const { section, path, previous, next } = useNavigation()
const { headings, active } = useOutline()

const sidebar = ref<HTMLElement>()

/** Scrolls the sidebar, and not the page, so that a link in it stays in view. */
async function reveal(link: string) {
  await nextTick()
  const target = sidebar.value?.querySelector<HTMLElement>(link)
  if (!target) return
  const top = target.getBoundingClientRect().top - sidebar.value!.getBoundingClientRect().top
  if (top < 60 || top > sidebar.value!.clientHeight - 80) sidebar.value!.scrollTop += top - 260
}

onContentUpdated(() => reveal('[aria-current=page]'))
watch(active, () => reveal('[aria-current=true]'))
</script>

<template>
  <div class="doc-page" :class="{ 'has-paths': frontmatter.hasPaths }">
    <nav ref="sidebar" class="sidebar" :aria-label="section?.title">
      <h2>{{ section?.title }}</h2>
      <template v-for="item in section?.links" :key="item.link">
        <a class="page-link" :href="withBase(item.link)" :aria-current="item.link === path ? 'page' : undefined">{{ item.text }}</a>
        <OutlineLinks v-if="item.link === path" :headings="headings" :active="active" />
      </template>
    </nav>

    <main id="content" class="article" tabindex="-1">
      <p class="section-title">{{ section?.title }}</p>
      <details v-if="headings.length" class="page-outline">
        <summary>On this page</summary>
        <OutlineLinks :headings="headings" :active="active" />
      </details>
      <Content class="vp-doc" />
      <nav v-if="previous || next" class="neighbors" aria-label="Next and previous pages">
        <a v-if="previous" :href="withBase(previous.link)"><small>Previous</small>{{ previous.text }}</a>
        <a v-if="next" class="next" :href="withBase(next.link)"><small>Next</small>{{ next.text }}</a>
      </nav>
    </main>

    <PathPanel />
  </div>
</template>

<style scoped>
.doc-page {
  display: grid;
  grid-template-columns: 230px minmax(0, 1fr);
  max-width: 1760px;
  min-height: 100vh;
  margin: auto;
}

/* A third column where examples have paths. The page's own HTML decides, so nothing moves as it loads. */
.doc-page.has-paths {
  grid-template-columns: 230px minmax(0, 1fr) minmax(360px, 30vw);
}

.sidebar {
  position: sticky;
  top: 58px;
  height: calc(100vh - 58px);
  padding: 22px 10px 40px var(--edge);
  overflow: auto;
  scrollbar-width: thin;
  scrollbar-color: #2c3646 transparent;
}

.sidebar h2 {
  margin-bottom: 8px;
  font-size: 15px;
  color: var(--dim);
}

.page-link {
  display: flex;
  align-items: center;
  min-height: 36px;
  font-size: 15.5px;
  line-height: 1.25;
  color: #aab5c5;
}

.page-link:hover {
  color: #fff;
}

.page-link[aria-current] {
  color: var(--hot);
}

.article {
  justify-self: center;
  width: 100%;
  max-width: 900px;
  padding: 94px clamp(24px, 4vw, 72px) 120px;
  outline: 0;
}

.section-title {
  color: var(--dim);
}

.page-outline {
  display: none;
}

.neighbors {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  margin-top: 70px;
  font-size: 24px;
  letter-spacing: -0.03em;
}

.neighbors a:hover {
  color: var(--hot);
}

.neighbors small {
  display: block;
  font-size: 14.5px;
  letter-spacing: 0;
  color: var(--dim);
}

.next {
  margin-left: auto;
}

@media (max-width: 1240px) {
  .doc-page.has-paths {
    grid-template-columns: 210px minmax(0, 1fr);
  }
}

@media (max-width: 820px) {
  .doc-page,
  .doc-page.has-paths {
    grid-template-columns: minmax(0, 1fr);
  }

  .sidebar {
    display: none;
  }

  .article {
    padding: 82px 18px 90px;
  }

  .page-outline {
    display: block;
    margin: 10px 0 0;
    border-block: 1px solid var(--line);
  }

  .page-outline summary {
    padding: 12px 0;
    cursor: pointer;
  }

  .page-outline .outline {
    padding-bottom: 14px;
  }
}
</style>
