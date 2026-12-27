import type { DefaultTheme } from 'vitepress/theme'
import { useData } from 'vitepress'
import { computed } from 'vue'

export interface Link {
  text: string
  link: string
}

export interface Section {
  title: string
  base: string
  links: Link[]
}

/** The sections and links of `themeConfig.sidebar`, and where the current page is among them. */
export function useNavigation() {
  const { page, theme } = useData<DefaultTheme.Config>()

  const sections = computed<Section[]>(() =>
    Object.entries(theme.value.sidebar as Record<string, DefaultTheme.SidebarItem[]>).map(([base, groups]) => ({
      title: groups[0].text!,
      base,
      links: groups.flatMap((group) => group.items as Link[]),
    })),
  )
  const path = computed(() => '/' + page.value.relativePath.replace(/(^|\/)index\.md$/, '$1').replace(/\.md$/, ''))
  const section = computed(() => sections.value.find(({ base }) => path.value.startsWith(base)))
  const position = computed(() => section.value?.links.findIndex(({ link }) => link === path.value) ?? -1)
  const neighbor = (step: number) => computed(() =>
    position.value < 0 ? undefined : section.value?.links[position.value + step])

  return { sections, section, path, previous: neighbor(-1), next: neighbor(1) }
}
