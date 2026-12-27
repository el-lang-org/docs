import type { Point } from './scene'

export interface Viewport {
  width: number
  height: number
  /** On narrow screens the picture sits above the words instead of beside them. */
  isNarrow: boolean
}

/** The distance from the camera to the middle of the picture is the last entry of its matrix. */
export const DISTANCE = 15

const NEAR = 0.1
const FAR = 20

/** A column-major matrix that turns the picture, then shifts it clear of the words. */
export function cameraMatrix({ width, height, isNarrow }: Viewport, yaw: number, pitch: number) {
  const aspect = width / height
  const zoom = isNarrow ? 1.9 : 1.75
  const [shiftX, shiftY] = isNarrow ? [0, 0.43] : [0.36, 0]
  const distance = isNarrow ? Math.max(3.1, (1.275 * zoom) / aspect) : Math.max(2.5, (2.12 * zoom) / aspect)
  const [cosYaw, sinYaw] = [Math.cos(yaw), Math.sin(yaw)]
  const [cosPitch, sinPitch] = [Math.cos(pitch), Math.sin(pitch)]
  const right = [cosYaw, 0, sinYaw]
  const up = [sinYaw * sinPitch, cosPitch, -cosYaw * sinPitch]
  const back = [-sinYaw * cosPitch, sinPitch, cosYaw * cosPitch]
  const depthScale = (FAR + NEAR) / (NEAR - FAR)
  const depthShift = (2 * FAR * NEAR) / (NEAR - FAR)

  const matrix = new Float32Array(16)
  for (let axis = 0; axis < 3; axis++) {
    const w = -back[axis]
    matrix[axis * 4] = (zoom / aspect) * right[axis] + shiftX * w
    matrix[axis * 4 + 1] = zoom * up[axis] + shiftY * w
    matrix[axis * 4 + 2] = depthScale * back[axis]
    matrix[axis * 4 + 3] = w
  }
  matrix[12] = shiftX * distance
  matrix[13] = shiftY * distance
  matrix[14] = -depthScale * distance + depthShift
  matrix[DISTANCE] = distance
  return matrix
}

/** Where a point lands on the screen, in pixels, and how far away it is. */
export function project([x, y, z]: Point, matrix: Float32Array, { width, height }: Viewport) {
  const at = (row: number) => matrix[row] * x + matrix[row + 4] * y + matrix[row + 8] * z + matrix[row + 12]
  const distance = at(3)
  return { x: (at(0) / distance / 2 + 0.5) * width, y: (0.5 - at(1) / distance / 2) * height, distance }
}

/** Phones, held either way: the picture is above the text and not beside it. Matches the rules in home.css. */
export const isNarrow = () => window.matchMedia('(max-width: 820px), (max-height: 500px)').matches
