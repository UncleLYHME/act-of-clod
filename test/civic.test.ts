import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { Quaternion, Scene, Vector3 } from 'three'
import type { FlingWorld } from '../src/game/fling.ts'
import { closestFixture } from '../src/game/sitting.ts'
import { Batch } from '../src/gfx/batch.ts'
import { Physics, RAPIER, STEP } from '../src/physics/physics.ts'
import { Thing, type ThingSpec } from '../src/physics/thing.ts'
import { STREETS } from '../src/world/city/avenues.ts'
import { overlaps, pavement, point } from '../src/world/city/blocks.ts'
import { councilDesk, lectern } from '../src/world/city/carpentry.ts'
import { civicShell } from '../src/world/city/civic.ts'
import { chamber, speakersCorner } from '../src/world/city/council.ts'
import { hangGallery } from '../src/world/city/gallery.ts'
import { kinetic } from '../src/world/city/kinetics.ts'
import type { Customer } from '../src/world/city/machine.ts'
import { cadetTest, precinct } from '../src/world/city/precinct.ts'
import { woodcut } from '../src/world/city/prints.ts'
import { classrooms } from '../src/world/city/school.ts'
import { classArt, lockers, pupilDesk } from '../src/world/city/schoolkit.ts'
import { council, gallery, police, school } from '../src/world/city/venues.ts'
import type { Site } from '../src/world/context.ts'
import { Fixtures } from '../src/world/fixtures.ts'

await RAPIER.init()

// Lettering is exercised in the game. Only blank sign geometry is
// needed in the physics harness below.
const blank = () => {}
const ctx = { fillRect: blank, fillText: blank, save: blank, restore: blank, translate: blank, measureText: () => ({ width: 10 }),
  getImageData: (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8Array(w * h * 4) }) }
Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => ctx }) } })

function room(t: TestContext) {
  const physics = new Physics(), { world } = physics
  t.after(() => world.free())
  const fixtures = new Fixtures(), scene = new Scene(), scenery = new Batch()
  const items: { key: string; shown: boolean; pos: Vector3; q: Quaternion }[] = []
  const goods = {
    of(key: string, _make: unknown, p: number[]) {
      return items.push({ key, shown: true, pos: new Vector3(...p), q: new Quaternion() }) - 1
    },
    place(id: number, p: Vector3, q: Quaternion) { items[id]!.pos.copy(p); items[id]!.q.copy(q) },
    show(id: number, on: boolean) { items[id]!.shown = on },
  }
  const add = (spec: ThingSpec) => {
    const thing = new Thing(physics, spec)
    physics.add(thing)
    return thing
  }
  const guest: Customer = { wear: {}, say: blank, taste: () => assert.fail() }
  const eye = new Vector3(), sound = { play: blank }
  const s = { goods, fixtures, scene, scenery, sound, eye, physics, add, time: 0 } as unknown as Site
  const pos = new Vector3(), walker = { pos, grounded: true }
  const w = { walker, physics, town: { fixtures } } as unknown as FlingWorld
  function tick(seconds: number) {
    for (let i = 0; i < Math.round(seconds / STEP); ++i) fixtures.step(STEP)
  }
  return { s, w, pos, add, world, guest, tick, fixtures, items, eye }
}

test('front walks and all civic walls clear the streets, near and far meshes share the same openings', () => {
  for (const venue of [council, gallery, police, school]) {
    assert.deepEqual(STREETS.filter(way => overlaps(pavement(way), venue)), [])
    const shell = civicShell(venue)
    assert.ok(shell.windows.length >= 6)
    for (const draft of [true, false]) {
      const b = new Batch()
      assert.deepEqual(civicShell(venue, b, draft), shell)
      const geo = b.bake()
      geo.computeBoundingBox()
      assert.ok(geo.boundingBox!.max.y > venue.height)
    }
    for (const e of venue === school ? [-1, 1] : [1]) {
      assert.equal(shell.shapes.some(sh => sh.kind === 'box' && sh.at && Math.abs(sh.at[0]) < sh.half[0] + .715 &&
        sh.at[1] - sh.half[1] < 2.48 && Math.abs(sh.at[2] - e * venue.d / 2) < sh.half[2] + .11), false, venue.name)
    }
  }
})

test('desk, lectern, lockers and display dimensions match their allotted space', () => {
  for (const [build, w, h, d] of [[councilDesk, 7.48, 1.43, 1.08], [lectern, 1.12, 1.61, .84],
    [lockers, 2.48, 1.94, .53], [classArt, 3.68, 1.56, .085], [pupilDesk, 1.16, .882, .68]] as const) {
    for (const draft of [true, false]) {
      const b = new Batch()
      build(b, draft)
      const geo = b.bake()
      geo.computeBoundingBox()
      const { min, max } = geo.boundingBox!
      assert.ok(min.x >= -w / 2 - .002 && max.x <= w / 2 + .002 && min.y >= -.002 && max.y <= h + .002 &&
        min.z >= -d / 2 - .002 && max.z <= d / 2 + .002, build.name + ' ' + JSON.stringify([draft, min, max]))
    }
  }
  for (const n of [0, 1, 2]) {
    const b = new Batch()
    kinetic(b, n)
    const points = b.bake().getAttribute('position')
    for (let i = 0; i < points.count; ++i) {
      assert.ok(points.getY(i) >= -.001 && points.getY(i) < 1.84)
      assert.ok(Math.hypot(points.getX(i), points.getZ(i)) <= .83)
    }
  }
  for (let n = 0; n < 8; n++) {
    const b = new Batch()
    woodcut(b, n)
    const p = b.bake().getAttribute('position')
    for (let i = 0; i < p.count; i++) if (p.getZ(i) > .064) {
      assert.ok(Math.abs(p.getX(i)) <= 1.675 && Math.abs(p.getY(i)) <= 1.069, 'beyond frame ' + n)
    }
  }
})

test('a continuous route from each threshold reaches every seat, switch and featured book', t => {
  const body = new RAPIER.Capsule(.56, .302), q = new Quaternion()
  const missing: string[] = []
  for (const [v, build] of [[council, chamber], [gallery, hangGallery], [police, precinct], [school, classrooms]] as const) {
    const { s, w, pos, world, add, fixtures } = room(t)
    add({ nature: 'fixed', cover: 'building', at: [v.x, 0, v.z], ry: v.ry, shapes: civicShell(v).shapes, value: 0, name: v.name })
    build(s)
    world.step()
    const left = new Set(fixtures.all)
    assert.ok(left.size > 5 && fixtures.all.some(f => f.machine))
    const grid = .2, width = Math.floor((v.w / 2 - .59) / grid), depth = Math.floor((v.d / 2 - .58) / grid)
    const cells = new Uint8Array((width * 2 + 1) * (depth * 2 + 1))
    const queue: [number, number][] = [[0, depth]]
    for (const [x, z] of queue) {
      if (Math.abs(x) > width || Math.abs(z) > depth) continue
      const k = x + width + (z + depth) * (width * 2 + 1)
      if (cells[k]) continue
      cells[k] = 1
      const p = point(v, x * grid, z * grid)
      if (world.intersectionWithShape(pos.set(p.x, .91, p.z), q, body)) continue
      for (const f of left) {
        // Exterior bell checked from the square below.
        if (f.machine?.tip === 'City bell') continue
        const dx = f.at.x - pos.x, dz = f.at.z - pos.z
        if (dx * dx + dz * dz <= (f.machine ? .614 : 1.244) ** 2 && closestFixture(w, Math.atan2(dx, -dz)) === f) left.delete(f)
      }
      queue.push([x - 1, z], [x + 1, z], [x, z - 1], [x, z + 1])
    }
    for (const f of left) {
      if (f.machine?.tip === 'City bell') {
        pos.set(f.at.x, .91, f.at.z - .54)
        if (!world.intersectionWithShape(pos, q, body) && closestFixture(w, Math.PI) === f) continue
      }
      missing.push(v.use + ' ' + f.thing.name + ' ' + [f.at.x.toFixed(2), f.at.z.toFixed(2)])
    }
  }
  assert.deepEqual(missing, [])
})

test('one quiz answer at a time, grading, retake and mid-test reset', t => {
  const { s, tick, guest, fixtures, items } = room(t)
  let last = ''
  const buttons = cadetTest(s, rows => { last = rows.join(' ') })
  for (const [i, answer] of [0, 1, 1, 0, 0, 1, 0].entries()) {
    assert.match(last, new RegExp((i + 1) + ' / 7'))
    buttons[answer]!.use(guest)
    assert.ok(buttons.every(m => !m.verb))
    assert.match(last, /^CORRECT/)
    tick(1.93)
  }
  assert.match(last, /BADGE EARNED 7 out of 7/)
  const prize = items.find(g => g.key === 'control-cadet badge')!
  assert.ok(prize.shown)
  tick(3.8)
  buttons[1]!.use(guest)
  assert.match(last, /^WRONG/)
  buttons[0]!.thing.reset()
  assert.equal(prize.shown, false)
  assert.equal(fixtures.running.size, 0)
  assert.deepEqual(buttons.map(m => m.verb), ['True', 'False'])
  assert.match(last, /1 \/ 7/)
})

test('the clerk retains the result, and a town reset clears it', t => {
  const { s, tick, guest, items } = room(t)
  let last = ''
  const mic = speakersCorner(s, rows => { last = rows.join(' ') })
  mic.use(guest)
  assert.match(last, /bell on every duck/)
  tick(3.3)
  assert.match(last, /3 AGAINST/)
  assert.equal(items.filter(g => g.key === 'vote-0' && g.shown).length, 1)
  mic.use(guest)
  tick(1.65)
  mic.thing.reset()
  tick(3)
  assert.match(last, /PUBLIC COMMENT/)
  assert.ok(items.every(g => !g.key.startsWith('vote') || !g.shown))
  assert.equal(mic.verb, 'Speak')
  mic.use(guest)
  tick(1.652)
  assert.ok(items.some(g => g.key.startsWith('vote') && g.shown))
  mic.thing.loosen()
  tick(.08)
  assert.match(last, /PUBLIC COMMENT/)
  assert.ok(items.every(g => !g.key.startsWith('vote') || !g.shown))
})

test('interrupted chalk can finish the drawing and a displaced plinth cuts the motor', t => {
  const { s, tick, guest, items, fixtures, eye } = room(t)
  classrooms(s)
  const machine = (name: string) => fixtures.all.find(f => f.machine?.tip === name)!.machine!
  const chalk = machine('Blackboard')
  const lines = () => items.filter(o => o.key.startsWith('control-cat-') && o.shown).length
  chalk.use(guest)
  tick(.671)
  chalk.release()
  const old = lines()
  assert.ok(old >= 5 && old < 8)
  assert.equal(chalk.verb, 'Draw')
  chalk.use(guest)
  tick(2.4)
  assert.equal(lines(), 20)
  chalk.use(guest)
  assert.equal(lines(), 0)
  const m = machine('Solar system')
  eye.copy(m.at)
  m.use(guest)
  tick(.55)
  const art = items.find(o => o.key.startsWith('control-kinetic'))!
  const angle = art.q.clone()
  assert.ok(angle.y > .19)
  m.thing.knocked = true
  tick(.33)
  assert.equal(m.verb, undefined)
  assert.deepEqual(art.q, angle)
  m.thing.reset()
  assert.equal(m.verb, 'Spin')
  assert.equal(art.q.y, 0)
})

test('the bell clears its partition', t => {
  const { s, items, fixtures, guest } = room(t)
  classrooms(s)
  const recess = fixtures.all.find(f => f.machine?.tip === 'Recess bell')!.machine!
  const bell = items.find(g => g.key === 'control-bell body')!
  recess.use(guest)
  const p = new Vector3()
  for (let i = 0; i < 2 / STEP; i++) {
    fixtures.step(STEP)
    for (const side of [-1, 1]) {
      p.set(0, -1.092, side * .57).applyQuaternion(bell.q).add(bell.pos)
      assert.ok(p.x < school.x + 4.245, 'lip crossed into the wall at ' + p.x)
    }
  }
})

test('clock hands agree', t => {
  const { s, eye, items } = room(t)
  const tick = chamber(s), dial = items.filter(g => g.key.startsWith('hall-hand'))
  eye.copy(dial[0]!.pos)
  const back = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI)
  for (const t of [0, 9.235, 185.4, 18241.077]) {
    s.time = t
    tick()
    const [hour, minute, second] = dial.map(g => back.clone().multiply(g.q))
    const turns = (q: Quaternion) => Math.atan2(q.z, q.w) / Math.PI
    const close = (a: number) => Math.abs(a - Math.round(a)) < .00001
    assert.ok(close(12 * turns(hour!) - turns(minute!)))
    assert.ok(close(60 * turns(minute!) - turns(second!)))
  }
})
