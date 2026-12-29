import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Code, Copy, Download, FileUp, X } from 'lucide-react'
import type { Project } from '../globe/model.ts'
import { scriptFile } from '../runtime/integration.ts'
import { embedSnippet, makeScript, scriptPath, targetId, testPage } from '../studio/export.ts'
import { downloadText } from '../studio/file.ts'
import { packProject, unpackProject } from '../studio/project.ts'

function Modal({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal()
  }, [])
  return (
    <dialog
      ref={dialog}
      onClose={close}
      aria-labelledby="dialog-title"
      className="dialog"
      onClick={(event) => {
        if (event.target === dialog.current) dialog.current.close()
      }}
    >
      <div className="dialog-content">
        <header className="dialog-header">
          <h2 id="dialog-title">{title}</h2>
          <button
            className="icon-button"
            type="button"
            aria-label="Close dialog"
            onClick={() => dialog.current?.close()}
          >
            <X size={21} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

type DialogProps = { project: Project; close: () => void }

export function ProjectDialog({
  project,
  close,
  load,
}: DialogProps & {
  load: (project: Project) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')

  async function read(file?: File) {
    if (!file) return
    try {
      load(unpackProject(await file.text()))
      close()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The project could not be opened.')
    }
  }

  return (
    <Modal title="Project files" close={close}>
      <p className="dialog-note">Keep an editable JSON file with your scene, snow settings, and finish.</p>
      <div className="dialog-actions">
        <button
          className="button primary"
          type="button"
          onClick={() => downloadText(packProject(project), 'application/json', 'snow-globe-project.json')}
        >
          <Download size={17} /> Download JSON
        </button>
        <button className="button" type="button" onClick={() => input.current?.click()}>
          <FileUp size={17} /> Open JSON
        </button>
        <input
          ref={input}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(event) => {
            void read(event.target.files?.[0])
            event.target.value = ''
          }}
        />
      </div>
      {message && (
        <p className="dialog-note" role="status">
          {message}
        </p>
      )}
    </Modal>
  )
}

export function EmbedDialog({ project, close }: DialogProps) {
  const [source, setSource] = useState(scriptPath)
  const [target, setTarget] = useState(targetId)
  const [status, setStatus] = useState('')
  const [pending, setPending] = useState(false)
  let snippet = ''
  let problem = ''
  try {
    snippet = embedSnippet(source, target)
  } catch (error) {
    problem = (error as Error).message
  }

  async function save(format: 'js' | 'html') {
    setPending(true)
    setStatus('')
    try {
      const code = await makeScript(project)
      if (format === 'js') downloadText(code, 'text/javascript', scriptFile)
      else downloadText(testPage(code), 'text/html', 'snow-globe-embed-test.html')
      setStatus(format === 'js' ? 'Downloaded the widget.' : 'Downloaded the offline test page.')
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'The widget could not be exported.')
    } finally {
      setPending(false)
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(snippet)
      setStatus('Copied the embed code.')
    } catch {
      setStatus('Select and copy the embed code from the field.')
    }
  }

  return (
    <Modal title="Embed the snow globe" close={close}>
      <p className="dialog-note">
        Upload the script to your website, then paste this code where the box should appear.
      </p>
      <div className="embed-fields">
        <label className="field">
          <span>Script path or URL</span>
          <input value={source} onChange={(event) => setSource(event.target.value)} />
        </label>
        <label className="field">
          <span>Element ID</span>
          <input value={target} onChange={(event) => setTarget(event.target.value)} />
        </label>
      </div>
      <textarea
        className="snippet"
        aria-label="Embed code"
        rows={3}
        readOnly
        value={snippet}
        onFocus={(event) => event.currentTarget.select()}
      />
      {problem && <p className="dialog-note">{problem}</p>}
      <div className="dialog-actions">
        <button type="button" className="button primary" disabled={pending} onClick={() => void save('js')}>
          <Code size={17} /> Download JS
        </button>
        <button type="button" className="button" disabled={!snippet} onClick={() => void copy()}>
          <Copy size={17} /> Copy code
        </button>
        <button type="button" className="button" disabled={pending} onClick={() => void save('html')}>
          <Download size={17} /> Download test HTML
        </button>
      </div>
      {status && (
        <p className="dialog-note" role="status">
          {status}
        </p>
      )}
    </Modal>
  )
}
