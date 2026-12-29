import assert from 'node:assert/strict'
import { test } from 'node:test'
import { normalize, presetProject } from '../src/globe/model.ts'
import { startMarker } from '../src/runtime/integration.ts'
import { embedSnippet, testPage, withSettings } from '../src/studio/export.ts'
import { packProject, unpackProject } from '../src/studio/project.ts'

test('the editable JSON keeps the scene and all user controls', () => {
  const project = {
    ...presetProject('grove'),
    title: 'Blue Hour',
    glass: '#aabbcc',
    tint: 72,
    density: 1000,
    windows: false,
    stand: '#446677',
    flakeSize: 130,
  }
  assert.deepEqual(unpackProject(packProject(project)), project)
  assert.throws(() => unpackProject('{"format":"new-year-snow-globe","version":2,"project":{}}'))
})

test('unsupported imported values are normalized within the editor limits', () => {
  const result = normalize({
    scene: 'other',
    density: 90000,
    fallSpeed: -13,
    flakeSize: 113,
    glass: 'gray',
  })
  assert.equal(result.scene, 'lodge')
  assert.equal(result.density, 1500)
  assert.equal(result.fallSpeed, 15)
  assert.equal(result.flakeSize, 115)
  assert.equal(result.glass, presetProject().glass)
})

test('standalone exports contain the chosen settings and mount safely on a host page', () => {
  const project = { ...presetProject('village'), title: '<New Year & Snow>' }
  const runtime = 'var NewYearSnowGlobe = {};' + startMarker + '{});'
  const widget = withSettings(runtime, project)
  assert.match(widget, /\\u003cNew Year & Snow>/)
  assert.match(widget, /"scene":"village"/)
  const html = testPage(widget)
  assert.ok(html.includes('new-year-snow-globe:shake'))
  assert.ok(html.includes('data-target="#snow-globe-mount"'))
  assert.doesNotMatch(html, /<script[^>]+src=/)
  assert.match(embedSnippet('/snow/globe.js', 'my-snow'), /data-target="#my-snow"/)
  assert.throws(() => embedSnippet('/snow/globe.js', '#my-snow'))
  assert.throws(() => embedSnippet('ftp://example.invalid/globe.js', 'my-snow'))
})
