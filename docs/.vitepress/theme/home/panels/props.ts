import type { HomeData } from '../home.data.mjs'
import type { Stage } from '../stage/stage'

/** What the home page hands to every panel. The stage is there once the picture has loaded. */
export interface PanelProps {
  data: HomeData
  stage?: Stage
}
