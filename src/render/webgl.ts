import {
  ACESFilmicToneMapping,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DynamicDrawUsage,
  Group,
  HemisphereLight,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OrthographicCamera,
  PCFShadowMap,
  Points,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  Vector2,
  WebGLRenderer,
} from 'three'
import {
  baseBottom,
  deckHeight,
  deckRadius,
  glassCenter,
  glassRadius,
  type Layout,
} from '../globe/layouts.ts'
import type { SnowField } from '../globe/snow.ts'
import { pitch, targetHeight, viewScale, type Renderer } from './camera.ts'
import { buildMiniature, disposeMiniature } from './miniature.ts'

function shellMaterial() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { glass: { value: new Color() }, tint: { value: 0 } },
    vertexShader: `
      varying vec3 surface;
      void main() {
        surface = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 glass;
      uniform float tint;
      varying vec3 surface;
      void main() {
        vec3 n = normalize(surface);
        vec3 r = reflect(vec3(0., 0., -1.), n);
        float angle = clamp(n.z, 0., 1.);
        float fresnel = pow(1. - angle, 2.45);
        float bevel = exp(-pow(abs((angle - .15) / .064), 2.)) * .19;
        float key = exp(-pow(abs((r.x + .61 + r.y * .17) / .16), 2.)
                        -pow(abs((r.y - .37) / .51), 4.)) * smoothstep(.01, .37, r.z);
        float edge = exp(-pow(abs((r.x - .73) / .11), 2.) - pow(abs((r.y - .27) / .61), 4.))
                      * smoothstep(-.30, .30, r.z);
        float upper = pow(max(0., dot(r, normalize(vec3(-.25, .92, .57)))), 16.);
        float glare = key * .59 + edge * .41 + upper * .22;
        vec3 ink = mix(glass, vec3(.83, .92, 1.), clamp(fresnel * .58 + glare * 2.3, 0., 1.));
        float alpha = min(.86, .011 + tint * .12 + fresnel * .48 + bevel + glare);
        gl_FragColor = vec4(ink, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
}

function flakeMaterial() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { width: { value: 1 } },
    vertexShader: `
      attribute float size;
      uniform float width;
      varying float glint;
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        gl_PointSize = clamp(size * width, 1., 11.);
        glint = min(.98, .36 + size * .42);
      }
    `,
    fragmentShader: `
      varying float glint;
      void main() {
        vec2 p = gl_PointCoord * 2. - 1.;
        float shape = 1. - smoothstep(.26, 1., length(p * vec2(.85, 1.15)));
        if (shape < .025) discard;
        gl_FragColor = vec4(.83, .94, 1., glint * shape);
        #include <colorspace_fragment>
      }
    `,
  })
}

function profile(points: [number, number][]) {
  return new LatheGeometry(
    points.map(([x, y]) => new Vector2(x, y)),
    96,
  )
}

function writePlaque(canvas: HTMLCanvasElement, title: string) {
  const context = canvas.getContext('2d')!
  const { width, height } = canvas
  context.clearRect(0, 0, width, height)
  const lacquer = context.createLinearGradient(0, 0, 0, height)
  lacquer.addColorStop(0, '#4b352d')
  lacquer.addColorStop(0.55, '#292022')
  lacquer.addColorStop(1, '#1d1923')
  context.fillStyle = lacquer
  context.beginPath()
  context.roundRect(16, 14, width - 32, height - 28, 29)
  context.fill()
  context.lineWidth = 6
  context.strokeStyle = '#d1a26d'
  context.stroke()
  context.lineWidth = 2
  context.strokeStyle = '#e9c394'
  context.beginPath()
  context.roundRect(27, 24, width - 54, height - 48, 22)
  context.stroke()
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillStyle = '#ffe5ab'
  context.font = '54px Georgia, serif'
  context.fillText(title, width / 2, height * 0.53, width - 118)
  for (const x of [49, width - 49]) {
    context.beginPath()
    context.arc(x, height / 2, 6, 0, Math.PI * 2)
    context.fill()
  }
}

export function createWebGL(canvas: HTMLCanvasElement, context: WebGL2RenderingContext): Renderer {
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  renderer.setClearColor(0, 0)
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.09
  renderer.shadowMap.enabled = true
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.type = PCFShadowMap

  const scene = new Scene()
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 30)
  camera.position.set(0, targetHeight + 10 * Math.sin(pitch), 10 * Math.cos(pitch))
  camera.lookAt(0, targetHeight, 0)
  scene.add(new HemisphereLight('#dbeaff', '#625161', 2.0))
  const key = new DirectionalLight('#fff0d4', 2.82)
  key.position.set(-4, 7, 5)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  Object.assign(key.shadow.camera, { left: -3.1, right: 3.1, top: 3.1, bottom: -3.1, near: 0.5, far: 18 })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias = 0.022
  key.shadow.bias = -0.0004
  scene.add(key)
  const rim = new DirectionalLight('#83bfff', 1.77)
  rim.position.set(4, 3.2, -3.7)
  scene.add(rim)
  const front = new DirectionalLight('#e6ecff', 0.62)
  front.position.set(2, 0, 6)
  scene.add(front)

  const globe = new Group()
  globe.rotation.order = 'ZYX'
  scene.add(globe)
  const glass = shellMaterial()
  const shell = new Mesh(
    new SphereGeometry(
      glassRadius,
      96,
      64,
      0,
      Math.PI * 2,
      0,
      Math.acos((deckHeight - glassCenter) / glassRadius),
    ),
    glass,
  )
  shell.position.y = glassCenter
  shell.renderOrder = 8
  globe.add(shell)
  const metal = new MeshStandardMaterial({ metalness: 0.48, roughness: 0.34 })
  const edgeMetal = new MeshStandardMaterial({ color: '#b38255', metalness: 0.57, roughness: 0.29 })
  const stand = new Mesh(
    profile([
      [0.005, baseBottom],
      [1.32, baseBottom],
      [1.38, -1.834],
      [1.4, -1.784],
      [1.375, -1.728],
      [1.29, -1.685],
      [1.275, -1.61],
      [1.252, -1.42],
      [1.249, -1.27],
      [1.33, -1.205],
      [1.344, -1.148],
      [1.322, -1.1],
      [deckRadius + 0.014, -1.068],
      [0.002, -1.068],
    ]),
    metal,
  )
  stand.receiveShadow = true
  globe.add(stand)
  const upperBand = new Mesh(
    profile([
      [1.318, -1.189],
      [1.349, -1.169],
      [1.349, -1.145],
      [1.328, -1.121],
    ]),
    edgeMetal,
  )
  const lowerBand = new Mesh(
    profile([
      [1.383, -1.787],
      [1.412, -1.772],
      [1.41, -1.747],
      [1.389, -1.73],
    ]),
    edgeMetal,
  )
  globe.add(upperBand, lowerBand)

  const plaqueCanvas = document.createElement('canvas')
  plaqueCanvas.width = 700
  plaqueCanvas.height = 158
  const plaqueTexture = new CanvasTexture(plaqueCanvas)
  plaqueTexture.colorSpace = SRGBColorSpace
  plaqueTexture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
  const plaque = new Mesh(
    new CylinderGeometry(1.268, 1.292, 0.29, 44, 1, true, -0.49, 0.98),
    new MeshBasicMaterial({ map: plaqueTexture, transparent: true, depthWrite: false, toneMapped: false }),
  )
  plaque.position.y = -1.484
  plaque.renderOrder = 4
  globe.add(plaque)

  const flakes = new Points(new BufferGeometry(), flakeMaterial())
  flakes.frustumCulled = false
  flakes.renderOrder = 5
  globe.add(flakes)

  let previousLayout: Layout | undefined
  let miniature: ReturnType<typeof buildMiniature> | undefined
  let previousSnow: SnowField | undefined
  let title = ''
  let yaw = NaN
  let roll = NaN

  return {
    canvas,
    paint({ project, layout, snow, pose, size }) {
      if (previousLayout !== layout) {
        if (miniature) {
          globe.remove(miniature.group)
          disposeMiniature(miniature.group)
        }
        miniature = buildMiniature(layout)
        globe.add(miniature.group)
        previousLayout = layout
        renderer.shadowMap.needsUpdate = true
      }
      if (previousSnow !== snow) {
        flakes.geometry.dispose()
        flakes.geometry = new BufferGeometry()
        flakes.geometry.setAttribute(
          'position',
          new BufferAttribute(snow.positions, 3).setUsage(DynamicDrawUsage),
        )
        flakes.geometry.setAttribute('size', new BufferAttribute(snow.sizes, 1))
        previousSnow = snow
      }
      flakes.geometry.getAttribute('position').needsUpdate = true
      const scale = viewScale(size)
      flakes.material.uniforms.width.value = (0.032 * scale * size.ratio * project.flakeSize) / 100
      if (yaw !== pose.yaw || roll !== pose.roll) {
        globe.rotation.set(0, pose.yaw, pose.roll, 'ZYX')
        renderer.shadowMap.needsUpdate = true
        yaw = pose.yaw
        roll = pose.roll
      }

      metal.color.set(project.stand)
      glass.uniforms.glass.value.set(project.glass)
      glass.uniforms.tint.value = project.tint / 75
      if (miniature) {
        miniature.windows.color.set(project.windows ? '#e8a659' : '#334152')
        miniature.windows.emissiveIntensity = project.windows ? 1.15 : 0
      }
      plaque.visible = project.engraving
      if (title !== project.title) {
        writePlaque(plaqueCanvas, project.title)
        plaqueTexture.needsUpdate = true
        title = project.title
      }

      const { width, height, ratio } = size
      if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio)
      if (canvas.width !== Math.floor(width * ratio) || canvas.height !== Math.floor(height * ratio)) {
        renderer.setSize(width, height, false)
      }
      const horizontal = width / (2 * scale)
      const vertical = height / (2 * scale)
      if (camera.right !== horizontal || camera.top !== vertical) {
        Object.assign(camera, { left: -horizontal, right: horizontal, top: vertical, bottom: -vertical })
        camera.updateProjectionMatrix()
      }
      renderer.render(scene, camera)
    },
    destroy() {
      if (miniature) {
        globe.remove(miniature.group)
        disposeMiniature(miniature.group)
      }
      for (const mesh of [shell, stand, upperBand, lowerBand, plaque, flakes]) mesh.geometry.dispose()
      ;[glass, metal, edgeMetal, plaque.material, flakes.material].forEach((material) => material.dispose())
      plaqueTexture.dispose()
      key.shadow.dispose()
      renderer.dispose()
      canvas.remove()
    },
  }
}
