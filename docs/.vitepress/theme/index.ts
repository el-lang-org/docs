import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme-without-fonts'
import SiteLayout from './SiteLayout.vue'
import './fonts.css'
import './style.css'

export default {
  extends: DefaultTheme,
  Layout: SiteLayout,
} satisfies Theme
