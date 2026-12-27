<script setup lang="ts">
import { withBase } from 'vitepress'
import { onMounted, onUnmounted, ref, shallowRef, watch, type Component } from 'vue'
import { useNavigation } from '../navigation'
import { features, HEADLINE, SCHEDULER, TAGLINE, type FeatureKey } from './features'
import { data } from './home.data.mjs'
import ActorsPanel from './panels/ActorsPanel.vue'
import ArithmeticPanel from './panels/ArithmeticPanel.vue'
import ChecksPanel from './panels/ChecksPanel.vue'
import CodeSnippet from './panels/CodeSnippet.vue'
import ErrorsPanel from './panels/ErrorsPanel.vue'
import ImmutablePanel from './panels/ImmutablePanel.vue'
import MatchPanel from './panels/MatchPanel.vue'
import MemoryPanel from './panels/MemoryPanel.vue'
import PropertyPanel from './panels/PropertyPanel.vue'
import TasksPanel from './panels/TasksPanel.vue'
import TypesPanel from './panels/TypesPanel.vue'
import { isNarrow } from './stage/camera'
import type { SceneKey, Stage } from './stage/stage'
import { loadStates, type States } from './states'
import './home.css'

const panels: Partial<Record<FeatureKey, Component>> = {
  immutable: ImmutablePanel,
  match: MatchPanel,
  memory: MemoryPanel,
  errors: ErrorsPanel,
  arithmetic: ArithmeticPanel,
  checks: ChecksPanel,
  property: PropertyPanel,
  types: TypesPanel,
}
const { sections } = useNavigation()
const counts = { states: SCHEDULER.states.toLocaleString('en-US'), steps: SCHEDULER.steps.toLocaleString('en-US') }

const canvas = ref<HTMLCanvasElement>()
const labels = ref<HTMLElement>()
const index = ref<HTMLElement>()
const hero = ref<HTMLElement>()
const featureElements = ref<HTMLElement[]>([])
/** The panels that the picture can talk to. */
const live: { actors?: InstanceType<typeof ActorsPanel> } & Partial<Record<string, { scrub?(position: number): void }>> = {}

const stage = shallowRef<Stage>()
const states = shallowRef<States>()
const statesFailed = ref(false)
const taskGroup = ref<'race' | 'all'>('race')
/** The feature in view, or -1 above the first. */
const current = ref(-1)
const isAtTop = ref(true)
const showsFeatureLinks = ref(false)
const canMove = ref(false)
const isPaused = ref(false)

function sceneOf(feature: number): SceneKey {
  const key = features[feature]?.key ?? 'actors'
  return key === 'actors' ? 'scheduler' : key === 'tasks' ? taskGroup.value : key
}

/** Finds the two sections being read between, and how far along one is. */
function follow() {
  const narrow = isNarrow()
  const height = window.innerHeight
  const line = height * (narrow ? 0.72 : 0.5)
  const middles = [hero.value!, ...featureElements.value].map((element, i) => {
    const { top, height: length } = element.getBoundingClientRect()
    return top + (narrow ? height * (i ? 0.66 : 0.5) : length / 2)
  })
  const from = Math.max(0, middles.findLastIndex((middle) => middle < line))
  const to = Math.min(from + 1, middles.length - 1)
  const along = to > from ? (line - middles[from]) / (middles[to] - middles[from]) : 0
  // Each picture holds still for a while before it becomes the next.
  const progress = Math.max(0, Math.min(1, (along - 0.3) / 0.4))

  const indexTop = index.value!.getBoundingClientRect().top
  current.value = (progress < 0.5 ? from : to) - 1
  isAtTop.value = from === 0 && progress < 0.02
  showsFeatureLinks.value = current.value >= 0 && indexTop > height * 0.8
  stage.value?.setVisible(indexTop > 0)
  stage.value?.move(sceneOf(from - 1), sceneOf(to - 1), progress, features[current.value]?.key)
}

function pick(state: number) {
  live.actors?.start(state)
  if (current.value < 0) document.getElementById('actors')?.scrollIntoView({ behavior: stage.value?.moves ? 'smooth' : 'auto' })
}

let isMounted = false
onMounted(async () => {
  isMounted = true
  window.addEventListener('scroll', follow, { passive: true })
  window.addEventListener('resize', follow)
  follow()
  loadStates(data.steps).then((loaded) => (states.value = loaded), () => (statesFailed.value = true))
  const { Stage } = await import('./stage/stage')
  if (!isMounted) return
  stage.value = new Stage(canvas.value!, labels.value!, data, { pick, scrub: (scene, position) => live[scene]?.scrub?.(position) })
  canMove.value = stage.value.canMove
  follow()
})
onUnmounted(() => {
  isMounted = false
  window.removeEventListener('scroll', follow)
  window.removeEventListener('resize', follow)
  stage.value?.destroy()
})
watch([stage, states], () => states.value && stage.value?.setStates(states.value))
watch(taskGroup, follow)
watch(isPaused, (paused) => stage.value?.setPaused(paused))
</script>

<template>
  <div class="home">
    <canvas ref="canvas" class="stage" role="img" aria-label="A picture of each feature's states. The text beside it says what it shows." />
    <div ref="labels" class="stage-labels" aria-hidden="true" />
    <nav class="feature-links" :class="{ shown: showsFeatureLinks }" aria-label="Features">
      <a v-for="({ key, name }, i) in features" :key="key" :href="`#${key}`" :aria-current="i === current ? 'step' : undefined">{{ name }}</a>
    </nav>

    <main id="content" tabindex="-1">
      <section ref="hero" class="feature hero">
        <div class="panel">
          <h1>{{ HEADLINE }}</h1>
          <p>{{ TAGLINE }}</p>
          <a class="read-more" :href="withBase('/getting-started/')">Get started</a>
          <CodeSnippet :lines="data.code.hero" />
          <div v-if="!statesFailed" class="caption" :class="{ hidden: !isAtTop }">
            The shape is every state of one model of el's scheduler, all {{ counts.states }}. Drag to turn it, or pick a point to
            step through it.
            <button v-if="canMove" type="button" @click="isPaused = !isPaused">{{ isPaused ? 'Let it move' : 'Stop the motion' }}</button>
          </div>
        </div>
      </section>

      <section v-for="feature in features" :key="feature.key" ref="featureElements" class="feature">
        <span :id="feature.key" class="anchor" />
        <div class="panel">
          <h2>{{ feature.name }}</h2>
          <ActorsPanel v-if="feature.key === 'actors'" :ref="(panel: any) => (live.actors = panel ?? undefined)" :data="data" :stage="stage" :states="states" :failed="statesFailed" />
          <TasksPanel v-else-if="feature.key === 'tasks'" v-model="taskGroup" :data="data" :stage="stage" />
          <component :is="panels[feature.key]" v-else :ref="(panel: any) => (live[feature.key] = panel ?? undefined)" :data="data" :stage="stage" />
          <small v-if="feature.conditions">{{ feature.conditions }}</small>
          <a v-if="feature.link" class="read-more" :href="withBase(feature.link)">Read more<span class="visually-hidden"> about {{ feature.name }}</span></a>
        </div>
      </section>

      <section ref="index" class="all-pages">
        <h2>The rest of the documentation</h2>
        <div class="groups">
          <section v-for="section in sections" :key="section.base" :class="{ large: section.links.length > 30 }">
            <h3>{{ section.title }}</h3>
            <ul>
              <li v-for="{ text, link } in section.links" :key="link"><a :href="withBase(link)">{{ text }}</a></li>
            </ul>
          </section>
        </div>
        <footer>
          <p>
            The cloud is every state of the hand-over model in el's own tests: 2 processors, 3 workers, 2 actors,
            {{ counts.states }} states and {{ counts.steps }} steps. States that share more steps sit closer together. Blue: only processor 0 is in a
            blocking call or being handed over. Orange: only processor 1. The graphs of functions come from el's
            compiler, and each run through them was worked out from its output.
          </p>
          <a href="https://github.com/el-lang-org/docs">Docs on GitHub</a>
        </footer>
      </section>
    </main>
  </div>
</template>
