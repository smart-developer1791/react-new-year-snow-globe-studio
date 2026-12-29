import { normalize } from '../globe/model.ts'
import { mountStage, type Stage } from '../render/stage.ts'

const css = `
:host{display:block;color:#eaf2ff;font:14px/1.45 system-ui,sans-serif}
*,*::before,*::after{box-sizing:border-box}
figure{margin:0;min-width:0;background:#111b2d;border:1px solid #293d59;border-radius:13px;overflow:hidden}
figcaption{padding:10px 14px;font-weight:650;overflow-wrap:anywhere;border-bottom:1px solid #293d59}
.scene{width:100%;height:clamp(195px,68cqi,510px);min-height:195px;touch-action:pan-y;cursor:grab;
  background:radial-gradient(ellipse at 49% 39%,#32466b 0%,#1d2b4a 42%,#0b1425 94%)}
.viewport{container-type:inline-size}
canvas{display:block;width:100%;height:100%}
.scene[data-dragging]{cursor:grabbing}
.toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 11px;padding:10px 14px;border-top:1px solid #293d59}
button{color:#152237;background:#b9daf5;padding:7px 11px;border:0;border-radius:6px;cursor:pointer;font:inherit;font-weight:700}
.secondary{background:#1b2b45;color:#dbe8f9;border:1px solid #3c5371}
button:disabled{opacity:.55;cursor:default}
.phase{font-size:12px;color:#b1c2da}
:focus-visible{outline:2px solid #d5ef66;outline-offset:-2px}
`

export function mountGlobe(element: HTMLElement, config: unknown, nonce?: string) {
  const project = normalize(config)
  const shadow = element.attachShadow({ mode: 'open' })
  const style = document.createElement('style')
  if (nonce) style.nonce = nonce
  style.textContent = css
  const frame = document.createElement('figure')
  const title = document.createElement('figcaption')
  title.textContent = project.title
  const viewport = document.createElement('div')
  viewport.className = 'viewport'
  const host = document.createElement('div')
  host.className = 'scene'
  host.tabIndex = 0
  host.setAttribute('role', 'group')
  host.setAttribute('aria-label', 'Snow globe preview. Drag or use arrow keys to turn and tilt the globe.')
  const toolbar = document.createElement('div')
  toolbar.className = 'toolbar'
  const shake = document.createElement('button')
  shake.type = 'button'
  shake.textContent = 'Shake globe'
  shake.disabled = true
  const settle = document.createElement('button')
  settle.type = 'button'
  settle.className = 'secondary'
  settle.textContent = 'Settle snow'
  settle.disabled = true
  const phase = document.createElement('span')
  phase.className = 'phase'
  phase.setAttribute('role', 'status')
  phase.textContent = 'Waiting for the preview'
  viewport.append(host)
  toolbar.append(shake, settle, phase)
  frame.append(title, viewport, toolbar)
  shadow.append(style, frame)

  let stage: Stage | undefined
  let shakes = 0
  shake.addEventListener('click', () => {
    if (!stage) return
    stage.shake()
    shakes++
    const detail = { title: project.title, scene: project.scene, shakes }
    element.dispatchEvent(new CustomEvent('new-year-snow-globe:shake', { detail, bubbles: true }))
  })
  settle.addEventListener('click', () => stage?.settle())

  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return
      observer.disconnect()
      try {
        stage = mountStage(host, project, (message) => {
          phase.textContent = message
        })
        phase.textContent = 'Ready to shake'
        shake.disabled = false
        settle.disabled = false
      } catch {
        phase.textContent = 'The preview could not be loaded.'
      }
    },
    { rootMargin: '150px' },
  )
  observer.observe(host)

  return {
    destroy() {
      observer.disconnect()
      stage?.destroy()
      shadow.replaceChildren()
    },
  }
}
