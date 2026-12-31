import assert from 'node:assert/strict'
import type { TestContext } from 'node:test'
import { Quaternion, Scene, Vector3 } from 'three'
import type { FlingWorld } from '../src/game/fling.ts'
import { Batch } from '../src/gfx/batch.ts'
import { Physics, STEP } from '../src/physics/physics.ts'
import { Thing, type ThingSpec } from '../src/physics/thing.ts'
import type { Customer } from '../src/world/city/machine.ts'
import type { Site } from '../src/world/context.ts'
import { Fixtures } from '../src/world/fixtures.ts'

const blank = () => {}

export function room(t: TestContext) {
  const physics = new Physics(), { world } = physics
  t.after(() => world.free())
  const fixtures = new Fixtures(), scene = new Scene(), scenery = new Batch()
  const items: { key: string; shown: boolean; pos: Vector3; q: Quaternion }[] = []
  const goods = {
    of(key: string, _make: unknown, p: number[]) {
      return items.push({ key, shown: true, pos: new Vector3(...p), q: new Quaternion() }) - 1
    },
    place(id: number, p: Vector3, q: Quaternion) { items[id]!.pos.copy(p); items[id]!.q.copy(q) },
    home(id: number) { items[id]!.shown = true },
    show(id: number, on: boolean) { items[id]!.shown = on },
  }
  const add = (spec: ThingSpec) => {
    const thing = new Thing(physics, spec)
    physics.add(thing)
    return thing
  }
  const guest: Customer = { wear: {}, say: blank, taste: () => assert.fail() }
  const eye = new Vector3(), sound = { play: blank }
  const s = { goods, fixtures, lamps: [], scene, scenery, sound, eye, physics, add, particles: { burst: blank }, time: 0 } as unknown as Site
  const pos = new Vector3(), walker = { pos, grounded: true }
  const w = { walker, physics, town: { fixtures } } as unknown as FlingWorld
  function tick(seconds: number) {
    for (let i = 0; i < Math.round(seconds / STEP); ++i) fixtures.step(STEP)
  }
  return { s, w, pos, add, world, guest, tick, fixtures, items, eye }
}

// Lettering is exercised in the game. Only blank sign geometry is
// needed in the physics harness below.
export function signs() {
  const ctx = { fillRect: blank, strokeRect: blank, fillText: blank, save: blank, restore: blank, translate: blank, measureText: () => ({ width: 10 }),
    getImageData: (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8Array(w * h * 4) }) }
  Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => ctx }) } })
}
