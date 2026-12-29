import { useEffect, useRef, useState } from 'react'
import { Camera, Move, RotateCcw, Snowflake } from 'lucide-react'
import type { Project } from '../globe/model.ts'
import type { Phase, Stage } from '../render/stage.ts'
import { download } from '../studio/file.ts'

export function Preview({ project, notify }: { project: Project; notify: (message: string) => void }) {
  const host = useRef<HTMLDivElement>(null)
  const stage = useRef<Stage | null>(null)
  const latest = useRef(project)
  const [phase, report] = useState<Phase>('Ready to shake')
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  latest.current = project

  useEffect(() => {
    let cancelled = false
    import('../render/stage.ts')
      .then(({ mountStage }) => {
        if (cancelled || !host.current) return
        stage.current = mountStage(host.current, latest.current, report)
        setReady(true)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
      stage.current?.destroy()
      stage.current = null
    }
  }, [])

  useEffect(() => stage.current?.update(project), [project])

  async function snapshot() {
    if (!stage.current) return
    try {
      download(await stage.current.snapshot(), 'snow-globe.png')
      notify('Downloaded a transparent PNG.')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'The PNG could not be saved.')
    }
  }

  return (
    <section className="workbench" aria-labelledby="studio-title">
      <div className="stage-shell">
        <div className="stage-header">
          <h1 id="studio-title">{project.title || 'Untitled globe'}</h1>
          <button
            type="button"
            className="icon-button reset-view"
            aria-label="Reset view"
            title="Reset view"
            disabled={!ready}
            onClick={() => stage.current?.resetView()}
          >
            <RotateCcw size={19} />
          </button>
        </div>
        <div
          className="stage-scene"
          ref={host}
          tabIndex={0}
          role="group"
          aria-label="Snow globe preview. Drag or use arrow keys to turn and tilt the globe."
        />
        {!ready && (
          <p className="stage-message" role="status">
            {failed ? 'The preview could not be loaded.' : 'Preparing the scene…'}
          </p>
        )}
        <span className="stage-hint">
          <Move size={14} /> Drag to turn or tilt
        </span>
      </div>
      <div className="stage-toolbar">
        <button
          className="button primary shake"
          type="button"
          disabled={!ready}
          onClick={() => stage.current?.shake()}
        >
          <Snowflake size={18} /> Shake globe
        </button>
        <button
          className="button secondary"
          type="button"
          disabled={!ready}
          onClick={() => stage.current?.settle()}
        >
          Settle snow
        </button>
        <span className="phase" role="status">
          {ready ? phase : 'Loading scene'}
        </span>
        <button
          className="button secondary save-frame"
          type="button"
          disabled={!ready}
          onClick={() => void snapshot()}
        >
          <Camera size={17} /> Snapshot PNG
        </button>
      </div>
    </section>
  )
}
