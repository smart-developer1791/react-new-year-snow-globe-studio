import { deckRadius, glassCenter, glassRadius, seeded, surfaceHeight, type Layout } from './layouts.ts'

export const snowRadius = glassRadius - 0.052

export class SnowField {
  readonly positions: Float32Array
  readonly sizes: Float32Array
  readonly count: number
  active = false
  private readonly speed: Float32Array
  private readonly random: () => number
  private readonly layout: Layout
  private gust = 0
  private time = 0

  constructor(layout: Layout, count: number) {
    this.layout = layout
    this.count = count
    this.positions = new Float32Array(count * 3)
    this.speed = new Float32Array(count * 3)
    this.sizes = new Float32Array(count)
    this.random = seeded(layout.seed)
    for (let index = 0; index < count; index++) {
      const angle = this.random() * Math.PI * 2
      const spread = Math.sqrt(this.random()) * (deckRadius - 0.1)
      this.positions[index * 3] = Math.cos(angle) * spread
      this.positions[index * 3 + 2] = Math.sin(angle) * spread
      this.sizes[index] = 0.57 + 0.8 * this.random()
    }
    this.settle()
  }

  scatter() {
    this.active = false
    this.speed.fill(0)
    for (let index = 0; index < this.count; index++) {
      const offset = index * 3
      const high = glassCenter + (this.random() * 1.88 - 0.95) * snowRadius
      const area = Math.sqrt(snowRadius ** 2 - (high - glassCenter) ** 2) * 0.96
      const radius = Math.sqrt(this.random()) * area
      const angle = this.random() * Math.PI * 2
      const x = Math.fround(Math.cos(angle) * radius)
      const z = Math.fround(Math.sin(angle) * radius)
      const support = surfaceHeight(this.layout, x, z) + 0.014
      this.positions[offset] = x
      this.positions[offset + 1] = Math.max(high, support)
      this.positions[offset + 2] = z
    }
  }

  shake(power: number) {
    this.active = true
    this.time = 0
    this.gust = 0.22 + power * 0.78
    const lift = 0.92 + 2.8 * power
    for (let index = 0; index < this.count; index++) {
      const offset = index * 3
      const x = this.positions[offset]
      const z = this.positions[offset + 2]
      this.speed[offset] = -z * this.gust + (this.random() - 0.5) * 2.0
      this.speed[offset + 1] = 0.35 + lift * this.random() ** 0.73
      this.speed[offset + 2] = x * this.gust + (this.random() - 0.5) * 2.0
    }
  }

  settle() {
    this.active = false
    this.gust = 0
    this.speed.fill(0)
    const maximum = deckRadius - 0.045
    for (let offset = 0; offset < this.positions.length; offset += 3) {
      let x = this.positions[offset]
      let z = this.positions[offset + 2]
      const radius = Math.hypot(x, z)
      if (radius > maximum) {
        x *= maximum / radius
        z *= maximum / radius
      }
      this.positions[offset] = x
      this.positions[offset + 1] = surfaceHeight(this.layout, x, z) + 0.014
      this.positions[offset + 2] = z
    }
  }

  step(dt: number, fallSpeed: number, yaw: number, roll: number) {
    if (!this.active) return false
    this.time += dt
    this.gust *= Math.exp(-dt * 0.86)
    const relaxation = 1 - Math.exp(-dt * 2.7)
    const fall = 0.29 + fallSpeed * 0.92
    const downX = -Math.sin(roll) * Math.cos(yaw) * fall
    const downY = -Math.cos(roll) * fall
    const downZ = -Math.sin(roll) * Math.sin(yaw) * fall
    let airborne = false

    for (let index = 0; index < this.count; index++) {
      const offset = index * 3
      const oldX = this.positions[offset]
      const oldY = this.positions[offset + 1]
      const oldZ = this.positions[offset + 2]
      const phase = index * 0.42 + this.time * 2.4
      const weight = this.sizes[index]
      const flowX = downX * weight - oldZ * this.gust * 1.23 + Math.sin(phase + oldY) * 0.26 * this.gust
      const flowY = downY * weight + Math.sin(phase * 0.73 + oldX) * 0.27 * this.gust
      const flowZ = downZ * weight + oldX * this.gust * 1.23 + Math.cos(phase + oldY) * 0.26 * this.gust
      let vx = this.speed[offset] + (flowX - this.speed[offset]) * relaxation
      let vy = this.speed[offset + 1] + (flowY - this.speed[offset + 1]) * relaxation
      let vz = this.speed[offset + 2] + (flowZ - this.speed[offset + 2]) * relaxation

      let x = oldX + vx * dt
      let y = oldY + vy * dt
      let z = oldZ + vz * dt
      const radius = Math.hypot(x, y - glassCenter, z)
      if (radius > snowRadius) {
        const nx = x / radius
        const ny = (y - glassCenter) / radius
        const nz = z / radius
        x = nx * snowRadius
        y = glassCenter + ny * snowRadius
        z = nz * snowRadius
        const bounce = Math.max(0, vx * nx + vy * ny + vz * nz) * 1.28
        vx -= bounce * nx
        vy -= bounce * ny
        vz -= bounce * nz
      }
      // Check the coordinates stored in the buffer, including at a roof's vertical edge.
      x = Math.fround(x)
      z = Math.fround(z)
      let floor = surfaceHeight(this.layout, x, z) + 0.014
      if (y < floor && oldY < floor - 0.095) {
        x = oldX
        z = oldZ
        vx *= -0.24
        vz *= -0.24
        floor = surfaceHeight(this.layout, x, z) + 0.014
      }
      if (y < floor) {
        y = floor
        vy = Math.max(0, vy) * 0.23
        vx *= 0.7
        vz *= 0.7
      }
      airborne ||= y > floor + 0.042
      this.positions[offset] = x
      this.positions[offset + 1] = y
      this.positions[offset + 2] = z
      this.speed[offset] = vx
      this.speed[offset + 1] = vy
      this.speed[offset + 2] = vz
    }
    if ((!airborne && this.gust < 0.035) || this.time > 16) this.settle()
    return this.active
  }
}
