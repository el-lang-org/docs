import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme-without-fonts'
import { loadHomePage } from './home-page'
import SiteLayout from './SiteLayout.vue'
import './fonts.css'
import './style.css'

export default {
  extends: DefaultTheme,
  Layout: SiteLayout,
  enhanceApp({ router, siteData }) {
    router.onBeforePageLoad = async (to) => {
      const path = new URL(to, 'http://site').pathname.replace(/index(\.html)?$/, '')
      if (path === siteData.value.base) await loadHomePage()
    }
  },
} satisfies Theme
