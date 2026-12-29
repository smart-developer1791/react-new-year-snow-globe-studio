import type { Layout } from '../globe/layouts.ts'
import type { Project } from '../globe/model.ts'
import type { SnowField } from '../globe/snow.ts'

export type Vec3 = [number, number, number]
export type Pose = { yaw: number; roll: number }
export type Size = { width: number; height: number; ratio: number }
export type Renderer = {
  canvas: HTMLCanvasElement
  paint: (
    scene: { project: Project; layout: Layout; snow: SnowField; pose: Pose; size: Size },
    transparent?: boolean,
  ) => void
  destroy: () => void
}

export const initialPose = { yaw: -0.29, roll: -0.035 }
export const targetHeight = 0.13
export const pitch = 0.155

export function viewScale({ width, height }: Size) {
  return Math.min(width / 4.65, height / 4.66)
}

export function projector(size: Size, { yaw, roll }: Pose) {
  const scale = viewScale(size)
  const [cosYaw, sinYaw] = [Math.cos(yaw), Math.sin(yaw)]
  const [cosRoll, sinRoll] = [Math.cos(roll), Math.sin(roll)]
  const [cosPitch, sinPitch] = [Math.cos(pitch), Math.sin(pitch)]
  return (x: number, y: number, z: number): Vec3 => {
    const spunX = cosYaw * x + sinYaw * z
    const spunZ = -sinYaw * x + cosYaw * z
    const worldX = cosRoll * spunX - sinRoll * y
    const worldY = sinRoll * spunX + cosRoll * y - targetHeight
    return [
      size.width / 2 + worldX * scale,
      size.height / 2 - (cosPitch * worldY - sinPitch * spunZ) * scale,
      sinPitch * worldY + cosPitch * spunZ,
    ]
  }
}
