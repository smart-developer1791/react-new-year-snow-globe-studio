import { useEffect, useRef, useState } from 'react'
import { Code, ExternalLink, FolderOpen, Redo2, Undo2 } from 'lucide-react'
import { presetProject, type Project } from './globe/model.ts'
import { makeScript, testPage } from './studio/export.ts'
import { commit, history, redo, undo } from './studio/history.ts'
import { restoreProject, saveProject } from './studio/project.ts'
import { Controls } from './ui/Controls.tsx'
import { EmbedDialog, ProjectDialog } from './ui/Dialogs.tsx'
import { Preview } from './ui/Preview.tsx'

export default function App() {
  const [edits, setEdits] = useState(() => history(restoreProject()))
  const [dialog, setDialog] = useState<'project' | 'embed'>()
  const [notice, setNotice] = useState('')
  const [testing, setTesting] = useState(false)
  const recentEdit = useRef<{ key: keyof Project; timestamp: number } | undefined>(undefined)
  const project = edits.present

  useEffect(() => {
    saveProject(project)
  }, [project])
  useEffect(() => {
    if (!notice) return
    const timeout = setTimeout(() => setNotice(''), 3500)
    return () => clearTimeout(timeout)
  }, [notice])

  function navigateHistory(direction: 'undo' | 'redo') {
    recentEdit.current = undefined
    setEdits(direction === 'undo' ? undo : redo)
  }

  useEffect(() => {
    function keyboard(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.key.toLowerCase() !== 'z') return
      if (
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable ||
          event.target.matches('input:not([type=range]), textarea, select'))
      )
        return
      event.preventDefault()
      navigateHistory(event.shiftKey ? 'redo' : 'undo')
    }
    document.addEventListener('keydown', keyboard)
    return () => document.removeEventListener('keydown', keyboard)
  }, [])

  function setProject(next: Project) {
    recentEdit.current = undefined
    setEdits((current) => commit(current, next))
  }

  function edit<K extends keyof Project>(key: K, value: Project[K]) {
    const timestamp = performance.now()
    const previous = recentEdit.current
    const combine = previous?.key === key && timestamp - previous.timestamp < 650
    recentEdit.current = { key, timestamp }
    setEdits((current) => {
      if (current.present[key] === value) return current
      const present = { ...current.present, [key]: value }
      if (combine && current.past.length && !current.future.length) return { ...current, present }
      return commit(current, present)
    })
  }

  async function testEmbed() {
    const tab = window.open('about:blank', '_blank')
    if (!tab) {
      setNotice('Allow popups or download the test HTML from Embed.')
      return
    }
    tab.opener = null
    tab.document.title = 'Snow globe embed test'
    tab.document.body.textContent = 'Preparing the test page…'
    setTesting(true)
    try {
      const code = await makeScript(project)
      const url = URL.createObjectURL(new Blob([testPage(code)], { type: 'text/html' }))
      tab.location.replace(url)
      setTimeout(() => URL.revokeObjectURL(url), 30_000)
    } catch (error) {
      tab.close()
      setNotice(error instanceof Error ? error.message : 'The test page could not be opened.')
    } finally {
      setTesting(false)
    }
  }

  const close = () => setDialog(undefined)
  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <img className="brand-mark" alt="" src={import.meta.env.BASE_URL + 'favicon.svg'} />
            <span>New Year Snow Globe Studio</span>
          </div>
          <div className="top-actions" role="group" aria-label="Studio actions">
            <div className="history" role="group" aria-label="History">
              <button
                type="button"
                className="icon-button"
                title="Undo"
                aria-label="Undo"
                disabled={!edits.past.length}
                onClick={() => navigateHistory('undo')}
              >
                <Undo2 size={17} />
              </button>
              <button
                type="button"
                className="icon-button"
                title="Redo"
                aria-label="Redo"
                disabled={!edits.future.length}
                onClick={() => navigateHistory('redo')}
              >
                <Redo2 size={17} />
              </button>
            </div>
            <button type="button" className="button top-button" onClick={() => setDialog('project')}>
              <FolderOpen size={16} /> Project
            </button>
            <button
              type="button"
              className="button top-button"
              disabled={testing}
              onClick={() => void testEmbed()}
            >
              <ExternalLink size={16} /> Test embed
            </button>
            <button type="button" className="button outline top-button" onClick={() => setDialog('embed')}>
              <Code size={17} /> Embed
            </button>
          </div>
        </div>
      </header>
      <main className="studio">
        <Preview project={project} notify={setNotice} />
        <Controls project={project} update={edit} choose={(scene) => setProject(presetProject(scene))} />
      </main>
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
      {dialog === 'project' && <ProjectDialog project={project} close={close} load={setProject} />}
      {dialog === 'embed' && <EmbedDialog project={project} close={close} />}
    </>
  )
}
