import { layouts } from '../globe/layouts.ts'
import { clamp, type Project } from '../globe/model.ts'
import { SnowField } from '../globe/snow.ts'
import { initialPose, type Renderer } from './camera.ts'
import { createCanvas } from './canvas.ts'
import { createWebGL } from './webgl.ts'

export type Phase = 'Ready to shake' | 'Snow drifting' | 'Snow settled' | 'Still snow'
export type Stage = ReturnType<typeof mountStage>

export function mountStage(host: HTMLElement, initial: Project, report: (phase: Phase) => void) {
  let project = initial
  let layout = layouts[project.scene]
  let snow = new SnowField(layout, project.density)
  const pose = { ...initialPose }
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let renderer: Renderer
  let frame = 0
  let visible = true
  let stopped = false
  let previous: number | undefined
  let pulse = 0
  let grip: { id: number; x: number; y: number; tilt: number; lifted: boolean } | undefined
  let returnToLevel = false
  snow.scatter()

  function install(surface: Renderer, mode: 'webgl' | 'canvas') {
    renderer = surface
    surface.canvas.setAttribute('aria-hidden', 'true')
    host.dataset.renderer = mode
    host.replaceChildren(surface.canvas)
  }

  function schedule() {
    if (!frame && !stopped && visible && !document.hidden) frame = requestAnimationFrame(paint)
  }

  function fallback() {
    renderer?.canvas.removeEventListener('webglcontextlost', loseContext)
    renderer?.destroy()
    install(createCanvas(), 'canvas')
  }

  function loseContext(event: Event) {
    event.preventDefault()
    fallback()
    schedule()
  }

  const canvas = document.createElement('canvas')
  try {
    const context = canvas.getContext('webgl2', { alpha: true, antialias: true })
    if (!context) throw new Error('WebGL 2 is unavailable.')
    install(createWebGL(canvas, context), 'webgl')
    canvas.addEventListener('webglcontextlost', loseContext)
  } catch {
    fallback()
  }

  function draw(width: number, height: number, ratio: number, transparent = false) {
    const display = { ...pose, roll: pose.roll + Math.sin(pulse * 22) * pulse * 0.21 }
    const scene = { project, layout, snow, pose: display, size: { width, height, ratio } }
    try {
      renderer.paint(scene, transparent)
    } catch (error) {
      if (host.dataset.renderer !== 'webgl') throw error
      fallback()
      renderer.paint(scene, transparent)
    }
  }

  function paint(now: number) {
    frame = 0
    const dt = previous === undefined ? 0 : Math.min(0.035, (now - previous) / 1000)
    pulse = Math.max(0, pulse - dt * 1.65)
    if (returnToLevel) {
      pose.roll = initialPose.roll + (pose.roll - initialPose.roll) * Math.exp(-dt * 4.6)
      if (Math.abs(pose.roll - initialPose.roll) < 0.001) {
        pose.roll = initialPose.roll
        returnToLevel = false
      }
    }
    const settling = snow.active
    if (settling && !snow.step(dt, project.fallSpeed / 100, pose.yaw, pose.roll)) report('Snow settled')
    const { clientWidth, clientHeight } = host
    if (clientWidth && clientHeight) draw(clientWidth, clientHeight, Math.min(1.7, devicePixelRatio))

    if (snow.active || pulse || returnToLevel) {
      previous = now
      schedule()
    } else {
      previous = undefined
    }
  }

  function updateVisibility() {
    previous = undefined
    if (!visible || document.hidden) {
      cancelAnimationFrame(frame)
      frame = 0
    } else schedule()
  }

  function settle() {
    pulse = 0
    snow.settle()
    report('Snow settled')
    schedule()
  }

  function shake() {
    if (motion.matches) {
      snow.scatter()
      report('Still snow')
    } else {
      snow.shake(project.power / 100)
      pulse = Math.min(0.82, 0.27 + project.power / 170)
      report('Snow drifting')
    }
    schedule()
  }

  function resetView() {
    Object.assign(pose, initialPose)
    pulse = 0
    returnToLevel = false
    schedule()
  }

  function startDrag(event: PointerEvent) {
    if (event.button !== 0 || !event.isPrimary) return
    grip = { id: event.pointerId, x: event.clientX, y: event.clientY, tilt: pose.roll, lifted: false }
    host.setPointerCapture(event.pointerId)
    host.dataset.dragging = 'true'
    returnToLevel = false
  }

  function drag(event: PointerEvent) {
    if (!grip || grip.id !== event.pointerId) return
    pose.yaw = (pose.yaw + (event.clientX - grip.x) * 0.009) % (2 * Math.PI)
    pose.roll = clamp(grip.tilt - (event.clientY - grip.y) * 0.005, -0.36, 0.36)
    grip.x = event.clientX
    if (!motion.matches && !grip.lifted && Math.abs(event.clientY - grip.y) > 18) {
      grip.lifted = true
      snow.shake(0.2)
      report('Snow drifting')
    }
    schedule()
  }

  function stopDrag(event: PointerEvent) {
    if (event.pointerId !== grip?.id) return
    grip = undefined
    delete host.dataset.dragging
    if (!motion.matches && pose.roll !== initialPose.roll) {
      returnToLevel = true
      schedule()
    }
  }

  function keyboard(event: KeyboardEvent) {
    switch (event.key) {
      case 'ArrowLeft':
        pose.yaw -= 0.14
        break
      case 'ArrowRight':
        pose.yaw += 0.14
        break
      case 'ArrowUp':
        pose.roll = clamp(pose.roll + 0.075, -0.36, 0.36)
        break
      case 'ArrowDown':
        pose.roll = clamp(pose.roll - 0.075, -0.36, 0.36)
        break
      case 'Home':
        resetView()
        break
      default:
        return
    }
    event.preventDefault()
    schedule()
  }

  function motionChanged() {
    if (!motion.matches) return
    pulse = 0
    returnToLevel = false
    if (snow.active) {
      snow.scatter()
      report('Still snow')
    }
    schedule()
  }

  const resize = new ResizeObserver(schedule)
  resize.observe(host)
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    updateVisibility()
  })
  observer.observe(host)
  document.addEventListener('visibilitychange', updateVisibility)
  motion.addEventListener('change', motionChanged)
  host.addEventListener('pointerdown', startDrag)
  host.addEventListener('pointermove', drag)
  host.addEventListener('lostpointercapture', stopDrag)
  host.addEventListener('keydown', keyboard)
  schedule()

  return {
    shake,
    settle,
    resetView,
    update(next: Project) {
      if (project.scene !== next.scene || project.density !== next.density) {
        layout = layouts[next.scene]
        snow = new SnowField(layout, next.density)
        snow.scatter()
        pulse = 0
        report('Ready to shake')
      }
      project = next
      schedule()
    },
    snapshot() {
      return new Promise<Blob>((resolve, reject) => {
        draw(1440, 1440, 1, true)
        renderer.canvas.toBlob((blob) => {
          if (blob) resolve(blob)
          else reject(new Error('The preview could not be saved.'))
        }, 'image/png')
        schedule()
      })
    },
    destroy() {
      stopped = true
      cancelAnimationFrame(frame)
      resize.disconnect()
      observer.disconnect()
      document.removeEventListener('visibilitychange', updateVisibility)
      motion.removeEventListener('change', motionChanged)
      host.removeEventListener('pointerdown', startDrag)
      host.removeEventListener('pointermove', drag)
      host.removeEventListener('lostpointercapture', stopDrag)
      host.removeEventListener('keydown', keyboard)
      renderer.canvas.removeEventListener('webglcontextlost', loseContext)
      renderer.destroy()
      delete host.dataset.renderer
      delete host.dataset.dragging
    },
  }
}
