import assert from 'node:assert/strict'
import test from 'node:test'
import { Boarding } from '../src/actor/boarding.ts'
import { clears, swingDoor } from '../src/actor/car-doorway.ts'
import type { Sound } from '../src/audio/sound.ts'
import { Physics, RAPIER } from '../src/physics/physics.ts'
import { Thing } from '../src/physics/thing.ts'
import { carSpec } from '../src/world/vehicles.ts'

await RAPIER.init()

function cab() {
  const physics = new Physics()
  const car = new Thing(physics, carSpec([-9, 0, -153], Math.PI / 2, 0xe8b23c, true))
  const door = car.spec.axles!.doors.find(d => d.side > 0)!
  const path = new Boarding(door, car.spec.cabin!.seats[1]!.at, -.68, false)
  return { physics, car, door, path }
}

test('the passenger can step out of the sweep, a second obstacle still blocks the taxi door', () => {
  const { physics, car, path } = cab()
  const block = () => new Thing(physics, {
    name: 'Queuing', cover: 'people', nature: 'moved', value: 0, mass: 24,
    at: [-8.99, .85, -154.32], shapes: [{ kind: 'post', r: .27, h: 1.25 }],
  })
  const rider = block()
  physics.world.step()
  assert.ok(clears(physics, car, path, rider))
  assert.equal(clears(physics, car, path), false)
  path.arc = 1.36
  block()
  physics.world.step()
  assert.equal(clears(physics, car, path, rider), false)
  physics.world.free()
})

test('both journeys through the door have one latch click and one slam at every frame rate', () => {
  const { physics, car, door, path } = cab()
  for (const hz of [30, 60, 120]) for (const leaving of [false, true]) {
    const heard: string[] = []
    const sound = { play: (cue: string) => { heard.push(cue) } } as unknown as Sound
    let t = leaving ? path.end : path.begin
    let high = 0, lifted = false
    for (let frame = 0; frame < 3 * hz; frame++) {
      t = swingDoor(sound, car, path, t, leaving, 1 / hz)
      high = Math.max(high, door.angle)
      if ((leaving ? door.release : door.pull) > .1) lifted = true
    }
    assert.ok(lifted && high > 1.3)
    assert.equal(door.angle, 0)
    assert.equal(door.release + door.pull, 0)
    assert.deepEqual(heard.filter(cue => cue !== 'step' && cue !== 'thud'), ['latch', 'carShut'])
    assert.equal(heard.includes('thud'), !leaving)
    assert.equal(t, leaving ? path.begin : path.end)
  }
  physics.world.free()
})
