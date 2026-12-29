export const sceneNames = {
  lodge: 'Alpine Lodge',
  grove: 'Silver Pine Grove',
  village: 'Midnight Village',
}

export type SceneKey = keyof typeof sceneNames
export type Project = {
  title: string
  scene: SceneKey
  density: number
  flakeSize: number
  fallSpeed: number
  power: number
  glass: string
  tint: number
  stand: string
  windows: boolean
  engraving: boolean
}

export const limits = {
  density: { min: 180, max: 1500, step: 20 },
  flakeSize: { min: 50, max: 160, step: 5 },
  fallSpeed: { min: 15, max: 100, step: 1 },
  power: { min: 20, max: 100, step: 1 },
  tint: { min: 0, max: 75, step: 1 },
}

export function presetProject(scene: SceneKey = 'lodge'): Project {
  const finishes = {
    lodge: { glass: '#a3cdf2', stand: '#986744', density: 660, tint: 29, fallSpeed: 43 },
    grove: { glass: '#a3e2d9', stand: '#526a71', density: 540, tint: 36, fallSpeed: 33 },
    village: { glass: '#b7acf8', stand: '#765578', density: 900, tint: 35, fallSpeed: 54 },
  }
  return {
    ...finishes[scene],
    title: sceneNames[scene],
    scene,
    flakeSize: 85,
    power: 64,
    windows: true,
    engraving: true,
  }
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function range(value: unknown, key: keyof typeof limits, fallback: number) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  const { min, max, step } = limits[key]
  return clamp(min + Math.round((value - min) / step) * step, min, max)
}

function color(value: unknown, fallback: string) {
  return typeof value === 'string' && /^#[a-f0-9]{6}$/i.test(value) ? value.toLowerCase() : fallback
}

export function normalize(value: unknown): Project {
  const input = typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}
  const scene =
    typeof input.scene === 'string' && Object.hasOwn(sceneNames, input.scene)
      ? (input.scene as SceneKey)
      : 'lodge'
  const defaults = presetProject(scene)
  const title =
    typeof input.title === 'string'
      ? Array.from(input.title.replace(/\s+/gu, ' ').trim()).slice(0, 46).join('')
      : ''
  return {
    title: title || defaults.title,
    scene,
    density: range(input.density, 'density', defaults.density),
    flakeSize: range(input.flakeSize, 'flakeSize', defaults.flakeSize),
    fallSpeed: range(input.fallSpeed, 'fallSpeed', defaults.fallSpeed),
    power: range(input.power, 'power', defaults.power),
    tint: range(input.tint, 'tint', defaults.tint),
    glass: color(input.glass, defaults.glass),
    stand: color(input.stand, defaults.stand),
    windows: input.windows !== false,
    engraving: input.engraving !== false,
  }
}
