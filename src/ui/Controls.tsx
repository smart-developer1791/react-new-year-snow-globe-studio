import { useState } from 'react'
import { Check } from 'lucide-react'
import { limits, sceneNames, type Project, type SceneKey } from '../globe/model.ts'

type Change = <K extends keyof Project>(field: K, value: Project[K]) => void

const snowControls = [
  { field: 'density', label: 'Flake count', unit: '' },
  { field: 'flakeSize', label: 'Flake size', unit: '%' },
  { field: 'fallSpeed', label: 'Settling speed', unit: '%' },
  { field: 'power', label: 'Shake strength', unit: '%' },
] as const

const scenes = Object.keys(sceneNames) as SceneKey[]

function Slider({
  field,
  label,
  value,
  unit,
  onChange,
}: {
  field: keyof typeof limits
  label: string
  value: number
  unit: string
  onChange: (value: number) => void
}) {
  const id = 'slider-' + field
  return (
    <div className="slider">
      <div className="slider-label">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id}>
          {value}
          {unit}
        </output>
      </div>
      <input
        id={id}
        type="range"
        {...limits[field]}
        value={value}
        aria-valuetext={value + unit}
        onChange={(event) => onChange(event.target.valueAsNumber)}
      />
    </div>
  )
}

export function Controls({
  project,
  update,
  choose,
}: {
  project: Project
  update: Change
  choose: (scene: SceneKey) => void
}) {
  const [tab, select] = useState<'scene' | 'snow' | 'finish'>('scene')
  return (
    <aside className="controls" aria-label="Globe settings">
      <div className="switcher" role="group" aria-label="Setting groups">
        <button type="button" aria-pressed={tab === 'scene'} onClick={() => select('scene')}>
          Scene
        </button>
        <button type="button" aria-pressed={tab === 'snow'} onClick={() => select('snow')}>
          Snow
        </button>
        <button type="button" aria-pressed={tab === 'finish'} onClick={() => select('finish')}>
          Finish
        </button>
      </div>
      <div className="panel-stack">
        <section className="control-panel" aria-labelledby="scenes-title" inert={tab !== 'scene'}>
          <h2 id="scenes-title">Winter scenes</h2>
          <div className="preset-list">
            {scenes.map((scene) => (
              <button
                className="preset-button"
                type="button"
                key={scene}
                data-scene={scene}
                aria-pressed={project.scene === scene}
                onClick={() => choose(scene)}
              >
                <img
                  className="preset-thumb"
                  alt=""
                  width={180}
                  height={116}
                  src={import.meta.env.BASE_URL + 'scenes/' + scene + '.webp'}
                />
                <span>{sceneNames[scene]}</span>
                {project.scene === scene && <Check size={17} className="preset-check" />}
              </button>
            ))}
          </div>
          <label className="switch">
            <input
              type="checkbox"
              checked={project.windows}
              onChange={(event) => update('windows', event.target.checked)}
            />
            <span>Light the windows</span>
          </label>
        </section>

        <section className="control-panel" aria-labelledby="snow-title" inert={tab !== 'snow'}>
          <h2 id="snow-title">Snow in motion</h2>
          {snowControls.map(({ field, label, unit }) => (
            <Slider
              key={field}
              field={field}
              label={label}
              unit={unit}
              value={project[field]}
              onChange={(value) => update(field, value)}
            />
          ))}
        </section>

        <section className="control-panel" aria-labelledby="finish-title" inert={tab !== 'finish'}>
          <h2 id="finish-title">Glass &amp; stand</h2>
          <div className="colors">
            <label className="color-control">
              <input
                aria-label="Glass color"
                type="color"
                value={project.glass}
                onChange={(event) => update('glass', event.target.value)}
              />
              <span>Glass tint</span>
            </label>
            <label className="color-control">
              <input
                aria-label="Stand color"
                type="color"
                value={project.stand}
                onChange={(event) => update('stand', event.target.value)}
              />
              <span>Stand color</span>
            </label>
          </div>
          <Slider
            field="tint"
            label="Tint intensity"
            unit="%"
            value={project.tint}
            onChange={(value) => update('tint', value)}
          />
          <label className="field">
            <span>Globe name</span>
            <input
              type="text"
              maxLength={46}
              value={project.title}
              onChange={(event) => update('title', event.target.value)}
              placeholder="Winter globe"
            />
          </label>
          <label className="switch">
            <input
              type="checkbox"
              checked={project.engraving}
              onChange={(event) => update('engraving', event.target.checked)}
            />
            <span>Show the nameplate</span>
          </label>
        </section>
      </div>
    </aside>
  )
}
