import {
  baseBottom,
  deckHeight,
  deckRadius,
  exteriorRoof,
  glassCenter,
  glassRadius,
  groundHeight,
  type Fir,
  type House,
} from '../globe/layouts.ts'
import type { Project } from '../globe/model.ts'
import { projector, viewScale, type Renderer, type Vec3 } from './camera.ts'

type Context = CanvasRenderingContext2D
type Projector = ReturnType<typeof projector>

function polygon(context: Context, points: Vec3[], color: string) {
  context.beginPath()
  points.forEach(([x, y], index) => {
    if (index === 0) context.moveTo(x, y)
    else context.lineTo(x, y)
  })
  context.closePath()
  context.fillStyle = color
  context.fill()
}

function cottage(context: Context, house: House, project: Projector, lights: boolean) {
  const { x, z, width, depth, wall } = house
  const y = groundHeight(x, z)
  const roof = exteriorRoof(house)
  const front = depth / 2
  const side = width / 2
  const faces: { polygon: Vec3[]; color: string; depth: number; trim?: () => void }[] = []
  function add(points: Vec3[], color: string, trim?: () => void) {
    const screen = points.map(([dx, dy, dz]) => project(x + dx, dy, z + dz))
    const depth = screen.reduce((total, point) => total + point[2], 0) / screen.length
    faces.push({ polygon: screen, color, depth, trim })
  }
  function windowAt(dx: number, dz: number, angle: -1 | 1) {
    const cx = x + dx
    const cz = z + dz
    const top = y + wall * 0.69
    const bottom = y + wall * 0.42
    const pane = width * 0.085
    polygon(
      context,
      [
        project(cx - pane, top, cz),
        project(cx + pane, top, cz),
        project(cx + pane, bottom, cz),
        project(cx - pane, bottom, cz),
      ],
      lights ? '#ffca76' : '#596473',
    )
    const [s0, s1] = [project(cx, top, cz + angle * 0.003), project(cx, bottom, cz + angle * 0.003)]
    context.beginPath()
    context.moveTo(s0[0], s0[1])
    context.lineTo(s1[0], s1[1])
    context.strokeStyle = '#743f32'
    context.lineWidth = Math.max(1, Math.abs(s1[1] - s0[1]) * 0.075)
    context.stroke()
  }
  for (const sign of [-1, 1] as const) {
    const faceZ = front * sign
    add(
      [
        [-side, y, faceZ],
        [side, y, faceZ],
        [side, roof.eaves + 0.05, faceZ],
        [0, roof.eaves + roof.rise, faceZ],
        [-side, roof.eaves + 0.05, faceZ],
      ],
      house.color,
      () => {
        for (let plank = 0.07; plank < wall - 0.02; plank += 0.073) {
          const a = project(x - side, y + plank, z + faceZ)
          const b = project(x + side, y + plank, z + faceZ)
          context.beginPath()
          context.moveTo(a[0], a[1])
          context.lineTo(b[0], b[1])
          context.strokeStyle = '#1c172636'
          context.lineWidth = 1
          context.stroke()
        }
        windowAt(-side * 0.61, faceZ, sign)
        windowAt(side * 0.61, faceZ, sign)
        if (sign > 0) {
          const t = y + wall * 0.61
          const w = width * 0.118
          polygon(
            context,
            [
              project(x - w, y, z + faceZ),
              project(x + w, y, z + faceZ),
              project(x + w, t, z + faceZ),
              project(x - w, t, z + faceZ),
            ],
            '#352635',
          )
        }
      },
    )
    add(
      [
        [side * sign, y, -front],
        [side * sign, y, front],
        [side * sign, roof.eaves + 0.06, front],
        [side * sign, roof.eaves + 0.06, -front],
      ],
      sign === -1 ? house.color : '#3d3347',
    )
    const tail = roof.halfWidth * sign
    const edge = roof.halfDepth
    add(
      [
        [tail, roof.eaves - 0.054, -edge],
        [tail, roof.eaves - 0.054, edge],
        [0, roof.eaves + roof.rise - 0.027, edge],
        [0, roof.eaves + roof.rise - 0.027, -edge],
      ],
      house.roof,
    )
    add(
      [
        [tail, roof.eaves + 0.027, -edge],
        [tail, roof.eaves + 0.027, edge],
        [0, roof.eaves + roof.rise + 0.057, edge],
        [0, roof.eaves + roof.rise + 0.057, -edge],
      ],
      sign === -1 ? '#f0f3ff' : '#acc9e2',
    )
  }
  for (const face of faces.sort((a, b) => a.depth - b.depth)) {
    polygon(context, face.polygon, face.color)
    face.trim?.()
  }
}

function tree(context: Context, fir: Fir, project: Projector) {
  const { x, z, height, spread } = fir
  const y = groundHeight(x, z)
  polygon(
    context,
    [
      project(x - 0.036, y, z),
      project(x + 0.036, y, z),
      project(x + 0.025, y + height * 0.32, z),
      project(x - 0.025, y + height * 0.32, z),
    ],
    '#654034',
  )
  for (let layer = 0; layer < 5; layer++) {
    const foot = y + height * (0.15 + layer * 0.139)
    const top = foot + height * (0.44 - layer * 0.037)
    const width = spread * (1 - layer * 0.151)
    const left = project(x - width, foot, z)
    const right = project(x + width, foot, z)
    const end = project(x, foot - height * 0.048, z + width * 0.28)
    const tip = project(x, top, z)
    polygon(context, [left, end, right, tip], layer % 2 === 0 ? '#215050' : '#2c6661')
    const snow = foot + height * 0.065
    polygon(
      context,
      [
        project(x - width * 0.83, snow, z),
        project(x - width * 0.23, snow - height * 0.034, z),
        project(x + width * 0.19, snow - height * 0.061, z),
        project(x + width * 0.79, snow, z),
        project(x, top + 0.026, z),
      ],
      layer > 1 ? '#dfedf9' : '#bcdbe6',
    )
  }
}

function stand(
  context: Context,
  project: Project,
  pose: { roll: number; yaw: number },
  point: Projector,
  scale: number,
) {
  const center = point(0, (deckHeight + baseBottom) / 2, 0)
  const radius = scale * 1.39
  const half = (scale * (deckHeight - baseBottom)) / 2
  const ellipse = scale * 0.19
  context.save()
  context.translate(center[0], center[1])
  context.rotate(-pose.roll)

  const brass = context.createLinearGradient(-radius, 0, radius, 0)
  brass.addColorStop(0, '#2f2536')
  brass.addColorStop(0.24, project.stand)
  brass.addColorStop(0.42, '#d1aa86')
  brass.addColorStop(0.54, project.stand)
  brass.addColorStop(1, '#302438')
  context.fillStyle = brass
  context.beginPath()
  context.ellipse(0, -half, radius * 0.95, ellipse, 0, Math.PI, 0)
  context.lineTo(radius, half)
  context.ellipse(0, half, radius, ellipse, 0, 0, Math.PI)
  context.closePath()
  context.fill()
  context.strokeStyle = '#e0b487'
  context.lineWidth = Math.max(1.2, scale * 0.033)
  for (const [cy, rx] of [
    [-half + 1, radius * 0.954],
    [half - scale * 0.06, radius * 0.992],
  ]) {
    context.beginPath()
    context.ellipse(0, cy, rx, ellipse, 0, 0, Math.PI)
    context.stroke()
  }

  if (project.engraving && Math.cos(pose.yaw) > 0.3) {
    const x = Math.sin(pose.yaw) * radius * 0.72
    const width = Math.min(radius * 0.98, radius * 0.98 * Math.cos(pose.yaw))
    const height = scale * 0.27
    context.beginPath()
    context.roundRect(x - width / 2, -height / 2 + ellipse * 0.69, width, height, scale * 0.034)
    context.fillStyle = '#2c2230'
    context.fill()
    context.lineWidth = Math.max(1, scale * 0.014)
    context.strokeStyle = '#dfb985'
    context.stroke()
    context.font = scale * 0.122 + 'px Georgia, serif'
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillStyle = '#ffe0a7'
    context.fillText(project.title, x, ellipse * 0.71, width * 0.86)
  }
  context.restore()
}

export function createCanvas(): Renderer {
  const canvas = document.createElement('canvas')
  const surface = canvas.getContext('2d')
  if (!surface) throw new Error('Canvas 2D is unavailable.')
  const context = surface

  return {
    canvas,
    paint({ project, layout, snow, pose, size }, transparent) {
      const pxWidth = Math.round(size.width * size.ratio)
      const pxHeight = Math.round(size.height * size.ratio)
      if (canvas.width !== pxWidth || canvas.height !== pxHeight) {
        canvas.width = pxWidth
        canvas.height = pxHeight
      }
      context.setTransform(size.ratio, 0, 0, size.ratio, 0, 0)
      context.clearRect(0, 0, size.width, size.height)
      const point = projector(size, pose)
      const scale = viewScale(size)
      const [x, y] = point(0, glassCenter, 0)
      const r = scale * glassRadius

      if (!transparent) {
        const bottom = point(0, baseBottom, 0)
        context.save()
        context.translate(bottom[0], bottom[1])
        context.scale(r, r * 0.19)
        const shadow = context.createRadialGradient(0, 0, 0, 0, 0, 1)
        shadow.addColorStop(0, '#010715ac')
        shadow.addColorStop(1, '#01071500')
        context.fillStyle = shadow
        context.fillRect(-1, -1, 2, 2)
        context.restore()
      }

      context.save()
      context.beginPath()
      context.arc(x, y, r, 0, Math.PI * 2)
      context.clip()
      const fog = context.createRadialGradient(x, y - r * 0.25, r * 0.22, x, y, r)
      fog.addColorStop(0, project.glass + '06')
      fog.addColorStop(0.76, project.glass + '1a')
      fog.addColorStop(1, project.glass + '61')
      context.fillStyle = fog
      context.globalAlpha = 0.28 + (0.72 * project.tint) / 75
      context.fillRect(x - r, y - r, r * 2, r * 2)
      context.globalAlpha = 1

      const rim: Vec3[] = []
      for (let i = 0; i < 80; i++) {
        const a = (i * Math.PI) / 40
        const radius = deckRadius - 0.025
        rim.push(
          point(
            radius * Math.cos(a),
            groundHeight(radius * Math.cos(a), radius * Math.sin(a)),
            radius * Math.sin(a),
          ),
        )
      }
      polygon(context, rim, '#c7def4')

      function flakes(foreground: boolean) {
        context.fillStyle = '#edf7ff'
        for (let i = 0; i < snow.count; i++) {
          const offset = i * 3
          const p = point(snow.positions[offset], snow.positions[offset + 1], snow.positions[offset + 2])
          if (p[2] >= 0.22 !== foreground) continue
          const radius = (scale * 0.014 * snow.sizes[i] * project.flakeSize) / 100
          context.globalAlpha = Math.min(0.95, 0.45 + snow.sizes[i] * 0.36)
          context.beginPath()
          context.ellipse(p[0], p[1], radius * 0.86, radius * 0.7, 0.4, 0, Math.PI * 2)
          context.fill()
        }
        context.globalAlpha = 1
      }

      flakes(false)
      const miniatures = [
        ...layout.trees.map((fir) => ({
          depth: point(fir.x, groundHeight(fir.x, fir.z), fir.z)[2],
          draw: () => tree(context, fir, point),
        })),
        ...layout.houses.map((house) => ({
          depth: point(house.x, groundHeight(house.x, house.z), house.z)[2],
          draw: () => cottage(context, house, point, project.windows),
        })),
      ]
      for (const [nx, nz] of layout.trail) {
        const place = point(nx, groundHeight(nx, nz) + 0.008, nz)
        context.beginPath()
        context.ellipse(place[0], place[1], scale * 0.054, scale * 0.018, -0.42, 0, Math.PI * 2)
        context.fillStyle = '#9db1c7'
        context.fill()
      }
      miniatures.sort((a, b) => a.depth - b.depth).forEach((item) => item.draw())
      flakes(true)

      const shine = context.createLinearGradient(x - r, y - r, x + r * 0.51, y + r)
      shine.addColorStop(0, '#f4f9ffdf')
      shine.addColorStop(0.48, '#afdbff27')
      shine.addColorStop(1, project.glass + 'a4')
      context.lineWidth = Math.max(2, r * 0.034)
      context.strokeStyle = shine
      context.beginPath()
      context.arc(x, y, r - context.lineWidth / 2, 0, Math.PI * 2)
      context.stroke()
      context.beginPath()
      context.moveTo(x - r * 0.78, y - r * 0.31)
      context.bezierCurveTo(
        x - r * 0.65,
        y - r * 0.84,
        x - r * 0.24,
        y - r * 0.96,
        x - r * 0.04,
        y - r * 0.91,
      )
      context.strokeStyle = '#d5edff8d'
      context.lineCap = 'round'
      context.lineWidth = Math.max(2, r * 0.028)
      context.stroke()
      context.restore()
      stand(context, project, pose, point, scale)
    },
    destroy() {
      canvas.remove()
    },
  }
}
