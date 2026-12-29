import assert from 'node:assert/strict'
import { test } from 'node:test'
import { glassCenter, groundHeight, layouts, surfaceHeight } from '../src/globe/layouts.ts'
import { SnowField, snowRadius } from '../src/globe/snow.ts'

function* coordinates(field: SnowField) {
  for (let offset = 0; offset < field.positions.length; offset += 3) {
    yield [field.positions[offset], field.positions[offset + 1], field.positions[offset + 2]]
  }
}

test('the same scene and input produce a repeatable snow field', () => {
  const first = new SnowField(layouts.lodge, 320)
  const second = new SnowField(layouts.lodge, 320)
  for (const field of [first, second]) {
    field.scatter()
    field.shake(0.68)
    for (let frame = 0; frame < 60; frame++) field.step(1 / 60, 0.46, 0.22, -0.17)
  }
  assert.deepEqual(first.positions, second.positions)
  assert.deepEqual(first.sizes, second.sizes)
  assert.equal(first.positions.length, 3 * first.count)
})

test('shaking lifts snow from the bed and settling collects some on roof slopes', () => {
  const layout = layouts.lodge
  const field = new SnowField(layout, 660)
  assert.equal(field.active, false)
  field.shake(0.85)
  for (let frame = 0; frame < 36; frame++) assert.equal(field.step(1 / 60, 0.5, 0, 0), true)
  let airborne = 0
  for (const [x, y, z] of coordinates(field)) {
    if (y > surfaceHeight(layout, x, z) + 0.12) airborne++
  }
  assert.ok(airborne > field.count * 0.5)
  let steps = 36
  while (field.step(1 / 60, 0.5, 0, 0)) steps++
  assert.ok(steps < 965)
  let onRoof = 0
  for (const [x, y, z] of coordinates(field)) {
    const floor = surfaceHeight(layout, x, z)
    assert.ok(Math.abs(y - floor - 0.014) < 0.000001)
    if (floor > groundHeight(x, z) + 0.12) onRoof++
  }
  assert.ok(onRoof > 10)
})

test('shell projection never pushes a flake beneath a roof edge', () => {
  const layout = layouts.village
  const field = new SnowField(layout, 1500)
  field.scatter()
  for (const speed of [1, 0.15]) {
    field.shake(1)
    let frames = 0
    do {
      for (const [x, y, z] of coordinates(field)) {
        const distance = Math.hypot(x, y - glassCenter, z)
        assert.ok(distance < snowRadius + 0.000001)
        assert.ok(y > surfaceHeight(layout, x, z) + 0.013999)
      }
      frames++
      assert.ok(frames <= 964)
    } while (field.step(1 / 60, speed, -1.34, 0.34))
  }
})

test('tilt rotates gravity through the globe and changes the resting distribution', () => {
  const layout = layouts.grove
  const mean = (roll: number) => {
    const field = new SnowField(layout, 440)
    field.scatter()
    field.shake(0.65)
    for (let step = 0; step < 300; step++) field.step(1 / 60, 0.57, 0, roll)
    let total = 0
    for (const [x] of coordinates(field)) total += x
    return total / field.count
  }
  assert.ok(mean(-0.29) - mean(0.29) > 0.3)
})

test('a still snapshot changes the snow positions and leaves the simulation paused', () => {
  const field = new SnowField(layouts.grove, 200)
  field.scatter()
  const frozen = field.positions.slice()
  assert.equal(field.step(1 / 60, 0.6, 0, 0), false)
  assert.deepEqual(field.positions, frozen)
  field.scatter()
  assert.notDeepEqual(field.positions, frozen)
})
