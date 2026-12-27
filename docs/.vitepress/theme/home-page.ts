import { defineAsyncComponent, type Component } from 'vue'

const load = () => import('./home/HomePage.vue')
const later = defineAsyncComponent(load)
let loaded: Component | undefined

/** Only the home page needs its code, so other pages don't load it. */
export const homePage = () => loaded ?? later

/** Run before the route shows, so that the page has its full height when its scroll position is restored. */
export async function loadHomePage() {
  loaded = (await load()).default
}
