import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ACTS, type Act } from '../src/life/acts.ts'
import { Expression } from '../src/life/expression.ts'

test('mouth and brows stay on the face across every change of activity', () => {
  const face = new Expression()
  for (const act of Object.keys(ACTS) as Act[]) {
    for (let frame = 0; frame < 240; frame++) {
      face.react(act, frame / 60, 1 / 60)
      assert.ok(face.open >= 0 && face.open <= 1, act)
      assert.ok(Math.abs(face.smile) <= 1 && Math.abs(face.brows) <= 1, act)
    }
  }
})

test('speech has pauses and a shout eases back to a resting face at the same rate across frame rates', () => {
  const face = new Expression(), speech: number[] = []
  for (let i = 0; i < 180; i++) {
    face.react('chat', i / 60, 1 / 60)
    if (i > 30) speech.push(face.open)
  }
  assert.ok(Math.min(...speech) < .04 && Math.max(...speech) > .5)
  face.react('gawp', 0, 1)
  assert.ok(face.open > .8 && face.brows > .8 && face.smile < 0)
  const start = { ...face }
  face.react('stand', 0, 0)
  assert.deepEqual({ ...face }, start)
  face.react('stand', 0, .1)
  assert.ok(face.open > 0 && face.open < .2)
  const quick = Object.assign(new Expression(), start)
  for (let i = 0; i < 12; i++) quick.react('stand', i / 120, 1 / 120)
  for (const key of ['open', 'smile', 'brows'] as const) assert.ok(Math.abs(quick[key] - face[key]) < 1e-6)
})
