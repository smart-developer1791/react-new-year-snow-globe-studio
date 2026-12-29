import { normalize, type Project } from '../globe/model.ts'
import { scriptFile, startMarker } from '../runtime/integration.ts'

export const scriptPath = '/assets/' + scriptFile
export const targetId = 'new-year-snow-globe'

export function embedSnippet(source: string, id: string) {
  const path = source.trim()
  if (!path || /[\s"'<>\\]/.test(path) || /^[#?]/.test(path)) {
    throw new Error('Enter a script path or an HTTP(S) URL.')
  }
  let url: URL
  try {
    url = new URL(path, 'https://example.invalid/')
  } catch {
    throw new Error('The script address is invalid.')
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:')
    throw new Error('Use an HTTP(S) URL or a relative path.')
  if (!/^[a-zA-Z][\w-]{0,69}$/.test(id))
    throw new Error(
      'Start the element ID with a letter and use only letters, numbers, dashes, or underscores.',
    )
  return (
    '<div id="' +
    id +
    '"></div>\n<script defer src="' +
    path.replace(/&/g, '&amp;') +
    '" data-target="#' +
    id +
    '"></script>'
  )
}

export function withSettings(source: string, project: Project) {
  const runtime = source.trimEnd()
  const marker = runtime.lastIndexOf(startMarker)
  if (marker === -1 || !runtime.endsWith(');')) throw new Error('The snow globe widget is incomplete.')
  return (
    runtime.slice(0, marker) +
    startMarker +
    JSON.stringify(normalize(project)).replace(/</g, '\\u003c') +
    ');\n'
  )
}

export async function makeScript(project: Project) {
  const response = await fetch(import.meta.env.BASE_URL + scriptFile)
  if (!response.ok) throw new Error('The snow globe widget could not be loaded.')
  return withSettings(await response.text(), project)
}

export function testPage(script: string) {
  return [
    '<!doctype html><html lang="en"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<title>Snow globe embed test</title>',
    '<style>',
    '*{box-sizing:border-box}body{margin:0;color:#233447;background:#e8eef5;font:15px/1.5 system-ui,sans-serif}',
    'main{max-width:870px;margin:auto;padding:16px 13px 22px}h1{font-size:1.35rem;margin:0 0 7px}',
    'details{margin:10px 0}summary{cursor:pointer}#narrow:checked~#snow-globe-mount{max-width:310px;margin-inline:auto}',
    '</style></head><body><main>',
    '<h1>Snow globe embed test</h1>',
    '<input id="narrow" type="checkbox"><label for="narrow"> Use a narrow container</label>',
    '<details><summary>Test a control on the host page</summary><p>This section belongs to the host page.</p></details>',
    '<p role="status" id="receipt">The host is waiting for a widget event.</p>',
    '<div id="snow-globe-mount"></div>',
    '</main><script>',
    "document.addEventListener('new-year-snow-globe:shake', function (event) {",
    "  document.getElementById('receipt').textContent = event.detail.title + ' · shake ' + event.detail.shakes + '.';",
    '});',
    '</script>',
    '<script data-target="#snow-globe-mount">' + script.replace(/<\/script/gi, '<\\/script') + '</script>',
    '</body></html>',
  ].join('\n')
}
