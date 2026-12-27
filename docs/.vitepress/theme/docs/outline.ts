import { onContentUpdated, useData } from 'vitepress'
import { computed, onMounted, onUnmounted, ref } from 'vue'

export interface Heading {
  id: string
  text: string
  level: number
}

/** The headings of the open page, and the one being read. */
export function useOutline() {
  const { page } = useData()
  const headings = computed<Heading[]>(() =>
    page.value.headers.flatMap((header) => [header, ...header.children]).map(({ slug, title, level }) => ({ id: slug, text: title, level })))
  const active = ref('')

  function track() {
    const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2
    const isPassed = ({ id }: Heading) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < 160
    active.value = (atEnd && window.scrollY > 0 ? headings.value.at(-1) : headings.value.findLast(isPassed))?.id ?? ''
  }

  onContentUpdated(track)
  onMounted(() => window.addEventListener('scroll', track, { passive: true }))
  onUnmounted(() => window.removeEventListener('scroll', track))
  return { headings, active }
}
