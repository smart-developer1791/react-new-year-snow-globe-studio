import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Euler,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Shape,
  SphereGeometry,
  Vector3,
  type Material,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import {
  deckRadius,
  exteriorRoof,
  groundHeight,
  seeded,
  type House,
  type Layout,
} from '../globe/layouts.ts'
import type { Vec3 } from './camera.ts'

class Batches {
  private parts = new Map<Material, BufferGeometry[]>()
  private matrix = new Matrix4()
  private position = new Vector3()
  private scale = new Vector3()
  private rotation = new Quaternion()
  private euler = new Euler()

  add(material: Material, source: BufferGeometry, position: Vec3, scale: Vec3 = [1, 1, 1], yaw = 0) {
    const geometry = source.index ? source.toNonIndexed() : source.clone()
    this.matrix.compose(
      this.position.fromArray(position),
      this.rotation.setFromEuler(this.euler.set(0, yaw, 0)),
      this.scale.fromArray(scale),
    )
    geometry.deleteAttribute('uv')
    geometry.applyMatrix4(this.matrix)
    const group = this.parts.get(material) ?? []
    group.push(geometry)
    this.parts.set(material, group)
  }

  build() {
    const group = new Group()
    for (const [material, parts] of this.parts) {
      const geometry = mergeGeometries(parts)
      parts.forEach((item) => item.dispose())
      if (!geometry) continue
      const mesh = new Mesh(geometry, material)
      mesh.castShadow = true
      mesh.receiveShadow = true
      group.add(mesh)
    }
    return group
  }
}

function terrain() {
  const edges = 72
  const bands = 10
  const vertices: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  const light = new Color('#e7f2fd')
  const shade = new Color('#b5cbe4')
  const tone = new Color()
  for (let band = 0; band <= bands; band++) {
    for (let step = 0; step < edges; step++) {
      const angle = (2 * Math.PI * step) / edges
      const radius = (band / bands) * (deckRadius - 0.028)
      const x = Math.cos(angle) * radius
      const z = Math.sin(angle) * radius
      vertices.push(x, groundHeight(x, z), z)
      const mix = 0.095 + 0.065 * Math.cos(angle * 2 + 0.75) + (band / bands) * 0.26
      colors.push(...tone.copy(light).lerp(shade, mix).toArray())
      if (band === bands) continue
      const a = band * edges + step
      const b = band * edges + ((step + 1) % edges)
      indices.push(a, b, a + edges, b, b + edges, a + edges)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const mesh = new Mesh(geometry, new MeshStandardMaterial({ vertexColors: true, roughness: 0.93 }))
  mesh.receiveShadow = true
  return mesh
}

function snowRoof(house: House, offset: number) {
  const roof = exteriorRoof(house)
  const vertices: number[] = []
  const indices: number[] = []
  const rows = 12
  const cols = 8
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= cols; column++) {
      const along = (row / rows) * 2 - 1
      const fromRidge = (column / cols) * 2 - 1
      const edge = Math.abs(fromRidge)
      const ripple = Math.sin(row * 0.98 + offset) * 0.013 + Math.cos(row * 0.71 - offset) * 0.01
      const x = fromRidge * (roof.halfWidth + 0.016 + ripple * edge ** 3)
      const z = along * (roof.halfDepth + 0.016 + 0.016 * Math.sin(column * 0.92 + offset))
      const bank = 0.049 + 0.016 * Math.cos(row * 0.57 - column * 0.63 + offset) - 0.021 * edge ** 8
      vertices.push(x, roof.eaves + roof.rise * (1 - edge) + bank, z)
      if (row === rows || column === cols) continue
      const a = row * (cols + 1) + column
      indices.push(a, a + cols + 1, a + 1, a + 1, a + cols + 1, a + cols + 2)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function extrude(profile: [number, number][], depth: number) {
  const shape = new Shape()
  profile.forEach(([x, y], index) => {
    if (index === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  })
  shape.closePath()
  return new ExtrudeGeometry(shape, { depth, bevelEnabled: false })
}

function firTier(phase: number, snow: boolean) {
  const edges = 36
  const bands = 5
  const positions: number[] = []
  const indices: number[] = []
  for (let band = 0; band <= bands; band++) {
    for (let step = 0; step < edges; step++) {
      const angle = (2 * Math.PI * step) / edges
      const branch = 0.77 + 0.17 * Math.cos(angle * 7 + phase) + 0.085 * Math.sin(angle * 13 + phase * 0.8)
      const snowline = 0.24 + 0.18 * Math.sin(angle * 5 + phase) + 0.075 * Math.cos(angle * 9)
      const start = snow ? snowline : 0
      const t = start + ((1 - start) * band) / bands
      const width = Math.pow(Math.max(0, 1 - t), 1.53) * branch * (snow ? 1.045 : 1)
      const droop = Math.sin(angle * 11 + phase) * 0.14 + Math.cos(angle * 5 - phase) * 0.13
      const height = t + droop * (1 - t) ** 2 + (snow ? 0.038 : 0)
      positions.push(width * Math.cos(angle), height, width * Math.sin(angle))
      if (band === bands) continue
      const a = band * edges + step
      const b = band * edges + ((step + 1) % edges)
      indices.push(a, a + edges, b, b, a + edges, b + edges)
    }
  }
  if (!snow) {
    const center = positions.length / 3
    positions.push(0, -0.01, 0)
    for (let step = 0; step < edges; step++) indices.push(step, (step + 1) % edges, center)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

export function buildMiniature(layout: Layout) {
  const batch = new Batches()
  const snowCaps: Mesh[] = []
  const random = seeded(layout.seed)
  const box = new BoxGeometry()
  const trunk = new CylinderGeometry(0.8, 1, 1, 8)
  const rounded = new SphereGeometry(1, 12, 8)
  const paintedWood = new MeshStandardMaterial({ color: '#402d34', roughness: 0.92 })
  const windowFrame = new MeshStandardMaterial({ color: '#b59479', roughness: 0.86 })
  const windows = new MeshStandardMaterial({
    color: '#e8a659',
    emissive: '#ff980e',
    emissiveIntensity: 1.15,
    roughness: 0.57,
  })
  const roofSnow = new MeshStandardMaterial({ color: '#edf4ff', roughness: 0.92 })
  const branchSnow = new MeshStandardMaterial({ color: '#c4e3ef', roughness: 0.94 })
  const needles = ['#18443e', '#1c5450', '#26595a'].map(
    (color) => new MeshStandardMaterial({ color, roughness: 0.94 }),
  )
  const branches = [0, 1.9, 3.4].map((phase) => ({
    foliage: firTier(phase, false),
    snow: firTier(phase, true),
  }))
  const stones = new MeshStandardMaterial({ color: '#a4b8cb', roughness: 0.95 })

  function windowAt(x: number, y: number, z: number, width: number, height: number, yaw = 0) {
    const nx = Math.sin(yaw)
    const nz = Math.cos(yaw)
    batch.add(paintedWood, box, [x, y, z], [width + 0.042, height + 0.038, 0.034], yaw)
    batch.add(windows, box, [x + nx * 0.022, y, z + nz * 0.022], [width, height, 0.025], yaw)
    batch.add(windowFrame, box, [x + nx * 0.038, y, z + nz * 0.038], [0.018, height, 0.014], yaw)
    batch.add(windowFrame, box, [x + nx * 0.038, y, z + nz * 0.038], [width, 0.018, 0.014], yaw)
  }

  for (const [index, house] of layout.houses.entries()) {
    const { x, z, width, depth, wall } = house
    const base = groundHeight(x, z)
    const roof = exteriorRoof(house)
    const wood = new MeshStandardMaterial({ color: house.color, roughness: 0.95 })
    const trim = new MeshStandardMaterial({
      color: new Color(house.color).multiplyScalar(0.64),
      roughness: 0.94,
    })
    const roofPaint = new MeshStandardMaterial({ color: house.roof, roughness: 0.91 })
    batch.add(paintedWood, box, [x, base, z], [width + 0.045, 0.12, depth + 0.04])
    batch.add(wood, box, [x, base + wall / 2, z], [width, wall, depth])
    for (let y = 0.095; y < wall - 0.025; y += 0.081) {
      batch.add(trim, box, [x, base + y, z], [width + 0.009, 0.009, depth + 0.009])
    }
    const gable = extrude(
      [
        [-width / 2, 0],
        [0, roof.rise - 0.078],
        [width / 2, 0],
      ],
      depth,
    )
    batch.add(wood, gable, [x, base + wall - 0.014, z - depth / 2])
    gable.dispose()
    const { halfWidth: w, halfDepth: d, rise } = roof
    const roofing = extrude(
      [
        [-w, -0.032],
        [0, rise - 0.034],
        [w, -0.032],
        [w, 0],
        [0, rise],
        [-w, 0],
      ],
      2 * d,
    )
    batch.add(roofPaint, roofing, [x, roof.eaves, z - d])
    roofing.dispose()
    const snow = new Mesh(snowRoof(house, index + layout.seed), roofSnow)
    snow.position.set(x, 0, z)
    snow.castShadow = true
    snow.receiveShadow = true
    snowCaps.push(snow)

    const entrance = Math.min(wall * 0.61, 0.38)
    const front = z + depth / 2
    batch.add(paintedWood, box, [x, base + entrance / 2, front + 0.019], [width * 0.235, entrance, 0.06])
    batch.add(
      windowFrame,
      box,
      [x + width * 0.052, base + entrance * 0.44, front + 0.057],
      [0.028, 0.023, 0.017],
    )
    batch.add(stones, box, [x, base + 0.007, front + 0.067], [width * 0.3, 0.055, 0.15])
    const glaze = Math.max(0.103, width * 0.169)
    for (const side of [-1, 1]) {
      windowAt(x + side * width * 0.3, base + wall * 0.57, front + 0.013, glaze, wall * 0.29)
      windowAt(
        x + side * (width / 2 + 0.012),
        base + wall * 0.55,
        z + depth * 0.13,
        depth * 0.3,
        wall * 0.3,
        (side * Math.PI) / 2,
      )
    }
    windowAt(x, roof.eaves + rise * 0.29, front + 0.004, 0.098, 0.12)
    if (wall > 0.6) {
      const chimneyX = x - width * 0.24
      const chimneyY = roof.eaves + rise * 0.58
      batch.add(trim, box, [chimneyX, chimneyY + 0.124, z - depth * 0.12], [0.13, 0.27, 0.14])
      batch.add(roofSnow, box, [chimneyX, chimneyY + 0.27, z - depth * 0.12], [0.165, 0.042, 0.17])
    }
  }

  for (const tree of layout.trees) {
    const { x, z, height, spread } = tree
    const ground = groundHeight(x, z)
    batch.add(paintedWood, trunk, [x, ground + height * 0.13, z], [0.061, height * 0.31, 0.061])
    for (let layer = 0; layer < 6; layer++) {
      const start = height * (0.15 + layer * 0.115)
      const full = height * (0.53 - layer * 0.047)
      const width = spread * (1 - layer * 0.124)
      const turn = random() * Math.PI
      const drift = (random() - 0.5) * 0.026
      const pattern = branches[layer % branches.length]
      const position: Vec3 = [x + drift, ground + start, z]
      const scale: Vec3 = [width, full, width]
      batch.add(needles[layer % needles.length], pattern.foliage, position, scale, turn)
      batch.add(layer < 2 ? branchSnow : roofSnow, pattern.snow, position, scale, turn)
    }
  }
  for (const [index, [x, z]] of layout.trail.entries()) {
    const y = groundHeight(x, z) + 0.008
    batch.add(
      stones,
      rounded,
      [x, y, z],
      [0.048 + random() * 0.04, 0.011, 0.031 + random() * 0.026],
      index * 0.76,
    )
    batch.add(roofSnow, rounded, [x + 0.099, y + 0.009, z + 0.032], [0.045, 0.018, 0.033])
  }
  for (const geometry of [box, trunk, rounded]) geometry.dispose()
  for (const { foliage, snow } of branches) {
    foliage.dispose()
    snow.dispose()
  }

  const group = batch.build()
  group.add(terrain(), ...snowCaps)
  return { group, windows }
}

export function disposeMiniature(group: Group) {
  const materials = new Set<Material>()
  group.traverse((object) => {
    if (!(object instanceof Mesh)) return
    object.geometry.dispose()
    if (Array.isArray(object.material)) object.material.forEach((material) => materials.add(material))
    else materials.add(object.material)
  })
  materials.forEach((material) => material.dispose())
}
