import type { SceneKey } from './model.ts'

export const glassRadius = 1.86
export const glassCenter = 0.27
export const deckHeight = -1.08
export const baseBottom = -1.86
export const deckRadius = Math.sqrt(glassRadius ** 2 - (deckHeight - glassCenter) ** 2)

export type House = {
  x: number
  z: number
  width: number
  depth: number
  wall: number
  rise: number
  color: string
  roof: string
}
export type Fir = { x: number; z: number; height: number; spread: number }
export type Layout = { houses: House[]; trees: Fir[]; trail: [number, number][]; seed: number }

const cottage: House = {
  x: -0.06,
  z: 0.02,
  width: 1.06,
  depth: 0.75,
  wall: 0.63,
  rise: 0.48,
  color: '#573839',
  roof: '#583448',
}

export const layouts: Record<SceneKey, Layout> = {
  lodge: {
    seed: 3462,
    houses: [cottage],
    trees: [
      { x: -0.86, z: -0.22, height: 1.34, spread: 0.37 },
      { x: -0.66, z: -0.74, height: 1.0, spread: 0.31 },
      { x: 0.57, z: -0.61, height: 1.26, spread: 0.34 },
      { x: 0.87, z: 0.27, height: 1.15, spread: 0.32 },
      { x: -0.82, z: 0.62, height: 0.6, spread: 0.23 },
      { x: 0.55, z: 0.66, height: 0.51, spread: 0.18 },
    ],
    trail: [
      [-0.04, 0.4],
      [0.05, 0.56],
      [0.15, 0.74],
      [0.07, 0.91],
      [-0.1, 1.1],
    ],
  },
  grove: {
    seed: 5967,
    houses: [
      {
        x: -0.29,
        z: 0.09,
        width: 0.56,
        depth: 0.55,
        wall: 0.38,
        rise: 0.4,
        color: '#425755',
        roof: '#233e4e',
      },
    ],
    trees: [
      { x: -0.61, z: -0.57, height: 1.36, spread: 0.36 },
      { x: 0.19, z: -0.61, height: 1.57, spread: 0.41 },
      { x: 0.73, z: -0.25, height: 1.37, spread: 0.38 },
      { x: 0.59, z: 0.37, height: 1.14, spread: 0.36 },
      { x: -0.78, z: 0.43, height: 0.82, spread: 0.29 },
      { x: 0.84, z: 0.66, height: 0.63, spread: 0.22 },
      { x: -0.1, z: -0.87, height: 0.91, spread: 0.24 },
    ],
    trail: [
      [-0.3, 0.39],
      [-0.17, 0.53],
      [0.1, 0.7],
      [0.2, 0.87],
      [0.13, 1.09],
    ],
  },
  village: {
    seed: 5724,
    houses: [
      {
        x: -0.53,
        z: -0.06,
        width: 0.65,
        depth: 0.66,
        wall: 0.74,
        rise: 0.44,
        color: '#6d424a',
        roof: '#59415c',
      },
      {
        x: 0.28,
        z: -0.4,
        width: 0.61,
        depth: 0.67,
        wall: 0.95,
        rise: 0.42,
        color: '#494f70',
        roof: '#463c57',
      },
      {
        x: 0.48,
        z: 0.45,
        width: 0.55,
        depth: 0.48,
        wall: 0.47,
        rise: 0.27,
        color: '#58605c',
        roof: '#493c56',
      },
    ],
    trees: [
      { x: -0.78, z: -0.65, height: 1.14, spread: 0.33 },
      { x: 0.86, z: -0.48, height: 1.02, spread: 0.29 },
      { x: -0.76, z: 0.6, height: 0.74, spread: 0.23 },
      { x: -0.4, z: 0.78, height: 0.53, spread: 0.2 },
      { x: 0.94, z: 0.45, height: 0.54, spread: 0.19 },
    ],
    trail: [
      [-0.55, 0.28],
      [-0.34, 0.42],
      [-0.08, 0.57],
      [-0.01, 0.81],
      [-0.12, 1.09],
    ],
  },
}

export function groundHeight(x: number, z: number) {
  const dome = Math.max(0, 1 - (x * x + z * z) / (deckRadius * deckRadius))
  return deckHeight + 0.075 + dome * (0.085 + 0.031 * Math.cos(5 * x + z) + 0.022 * Math.sin(7 * z - x))
}

export function exteriorRoof(house: House) {
  return {
    halfWidth: house.width / 2 + 0.075,
    halfDepth: house.depth / 2 + 0.075,
    eaves: groundHeight(house.x, house.z) + house.wall - 0.045,
    rise: house.rise + 0.045,
  }
}

export function surfaceHeight(layout: Layout, x: number, z: number) {
  let height = groundHeight(x, z)
  for (const house of layout.houses) {
    if (Math.abs(x - house.x) > house.width / 2 + 0.075 || Math.abs(z - house.z) > house.depth / 2 + 0.075)
      continue
    const roof = exteriorRoof(house)
    const onSlope = roof.eaves + roof.rise * (1 - Math.abs(x - house.x) / roof.halfWidth)
    height = Math.max(height, onSlope + 0.058)
  }
  return height
}

export function seeded(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}
