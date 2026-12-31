import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix4, Scene, Vector3 } from 'three'
import { Kit } from '../src/gfx/kit.ts'
import { TIERS } from '../src/gfx/tier.ts'
import { RAPIER } from '../src/physics/physics.ts'
import { furnishing } from '../src/world/city/contents.ts'
import { farmersMarket } from '../src/world/city/farmers.ts'
import { Lights } from '../src/world/city/lights.ts'
import { room, signs } from './city-site.ts'

await RAPIER.init()
signs()

test('Fast graphics keeps open stalls, bandstand instruments and crossing signals visible down the street', async t => {
  const { s } = room(t), goods = new Kit(false), keys = new Map<number, string>()
  const add = goods.of.bind(goods)
  goods.of = (...args) => {
    const id = add(...args)
    keys.set(id, args[0])
    return id
  }
  Object.assign(s, { goods })
  farmersMarket(s)
  furnishing(s, 'upright', [248, .073, -32], 0)
  const lights = new Lights(s)
  await goods.finish(new Scene())
  lights.reset()
  const eye = new Vector3(248, 1, 32), pose = new Matrix4()
  goods.care = TIERS.low
  goods.view(eye)
  const shown = (name: string) => [...keys].filter(([id, key]) =>
    key.startsWith(name) && goods.attachment(id, eye, Infinity, pose)).length
  assert.equal(shown('fit-Coffee bar'), 1)
  assert.equal(shown('east-upright'), 1)
  assert.ok(lights.schools.length)
  const buttons = lights.schools.length * 2
  assert.equal(shown('fit-School crossing'), buttons)
  assert.equal(shown('control-school-stop'), buttons)
  assert.equal(shown('control-school-walk'), 0)
  lights.schools[0]!.call()
  lights.step(.01, () => false)
  assert.equal(shown('control-school-wait'), 2)
  lights.step(3, () => false)
  assert.equal(shown('control-school-walk'), 2)
  assert.equal(shown('control-school-stop'), buttons - 2)
  assert.equal(shown('control-school-wait'), 0)
})
