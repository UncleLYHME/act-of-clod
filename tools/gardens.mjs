// Through all six gates in rain, then take the tools off the bench,
// start a mower and smash a real hole through the pitched glass roof.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 928, height: 516 })
try {
  const result = await page.evaluate(() => {
    bot.clean()
    const { game: g, step, input, THREE: T, camera } = clod
    const wait = (n = 1) => step(n, 1 / 60, false)
    const tap = k => { input.press(k); input.release(k) }
    g.setting({ mode: 'roam', time: 'day', weather: 'rain' })
    g.play('roam')
    wait(12)
    const { gardens, doors } = g.town, w = g.walker, p = w.pos, events = []
    const play = g.sound.play.bind(g.sound)
    g.sound.play = (e, o) => {
      if (o?.at && p.distanceTo(o.at) < 4) events.push(e)
      play(e, o)
    }
    const need = (ok, why) => {
      if (!ok) throw Error(why + ' ' + JSON.stringify({ p, events, total: g.state.fling.claim.total, yaw: g.rig.yaw }))
    }
    const start = (at, yaw = 0) => {
      g.stroll(at, yaw, false, () => {})
      wait(37)
      events.length = 0
      return g.state.fling
    }
    const gates = [...gardens.sheds, ...gardens.glazed]
    let visits = 0, lens = 0
    for (const door of gates) for (const face of [1, -1]) {
      g.town.reset()
      wait(4)
      const inv = door.home.q.clone().invert(), depth = () => p.clone().sub(door.home.p).applyQuaternion(inv).z
      const at = new T.Vector3(0, 0, face * 1.14).applyQuaternion(door.home.q).add(door.home.p).setY(.1)
      const fling = start(at, (face === 1 ? 0 : Math.PI) - door.spec.ry), d = fling.foot.doorway
      const last = camera.position.clone()
      const one = () => {
        wait()
        lens = Math.max(lens, last.distanceTo(camera.position))
        last.copy(camera.position)
      }
      need(!fling.marks.has('glasshouse'), 'Standing at a handle counted as opening it')
      need(d.action === 'Open' && d.nearby === door, door.name + ' missing latch')
      tap('KeyC')
      for (let i = 0; i < 19; i++) one()
      input.press('KeyW')
      for (let n = 0; n < 180 && face * depth() > -.51; n++) one()
      input.release('KeyW')
      for (let i = 0; i < 6; i++) one()
      need(d.action === 'Close' && face * depth() < -.49 && gardens.inside(p) === (face > 0), 'Threshold')
      tap('KeyC')
      let held = 0
      for (let i = 0; i < 245 && doors.swing(door); i++) {
        one()
        if (doors.swing(door)?.closing && g.ragdoll.reach?.curl === 1 && d.touch?.door === door) held++
      }
      const sounds = events.filter(e => ['latch', 'hinge', 'shut', 'glass'].includes(e))
      need(!door.stirred && held > (face === 1 ? 42 : 3) && !fling.claim.total && sounds.join() === 'latch,hinge,shut', 'Close ' + door.name)
      need(fling.marks.has('glasshouse') === gardens.glazed.includes(door), 'Wrong garden door')
      visits++
    }

    const t = g.physics.things, up = new T.Vector3(0, 1, 0), down = new T.Vector3(0, -1, 0)
    const kit = gardens.mowers.find(m => m.mower.home.p.x === 30)
    const { mower, starter, wheels } = kit
    start(new T.Vector3(30, .2, 42.09))
    tap('KeyQ')
    wait(8)
    need(!kit.rev && !starter.rotation.y, 'Started before the hand arrived')
    wait(12)
    need(kit.rev > .8 && events.includes('putter') && starter.rotation.y > 1 && Math.abs(wheels[0].rotation.x) > .001, 'No start')
    let tilt = 0
    for (let j = 0; j < 80; j++) {
      const q = new T.Quaternion().copy(mower.body.rotation())
      tilt = Math.max(tilt, up.clone().applyQuaternion(q).angleTo(up))
      wait()
    }
    need(!mower.knocked && !kit.rev && tilt < .34, 'Mower flipped ' + tilt)
    start(new T.Vector3(28, .18, 40.67))
    tap('KeyQ')
    wait(27)
    need(events.includes('splash') && t.some(o => o.name === 'Watering can' && o.knocked), 'No spill')

    // Aim between rafters. The old test point sat on the centre truss.
    const below = new T.Vector3(36.75, 1.62, 33.4125)
    const roof = () => g.physics.world.castRay({ origin: below, dir: up, pointAt: () => below }, 2.5, true)
    const hit = roof(), glass = t.find(o => o.body.handle === hit?.collider.parent()?.handle)
    need(glass?.name === 'Greenhouse roof' && Math.abs(hit.timeOfImpact - 1.198) < .022 && gardens.inside(below), 'Missing roof')
    g.state.fling.shatter(glass, down)
    wait(3)
    need(!roof() && !gardens.inside(below) && gardens.inside(below.clone().setX(39.27)), 'Shelter did not follow broken glass')
    below.z = 33
    need(g.physics.ownerOf(roof().collider).thing.name === 'Greenhouse frame', 'Missing centre truss')
    below.z = 32.5875
    need(roof() && gardens.inside(below), 'Lost neighbouring light')
    below.z = 33.4125
    g.town.reset()
    wait(4)
    need(roof() && gardens.inside(below) && !starter.rotation.y && !wheels[0].rotation.x && !mower.displaced, 'Reset')
    const a = gates[0].home.p, shed = t.find(o => o.name === 'Garden shed' && o.home.p.distanceTo(a) < 3)
    const edge = shed.home.p.clone().add(new T.Vector3(1.37, 2.33, 0))
    const centre = shed.home.p.clone().setY(2.63)
    const cover = [gardens.inside(edge), gardens.inside(edge.setY(2.77)), gardens.inside(centre)]
    const { crash } = g.state.fling.foot.then
    crash('shinL', shed, 3, new T.Vector3(3, 0, 0))
    const standing = gates[0].state === 'home' && !shed.knocked && shed.state === 'home'
    crash('pelvis', shed, 11, new T.Vector3(11, 0, 0))
    need(standing && gates[0].state === 'loose' && shed.state === 'loose' && !gardens.inside(centre), 'Hinges ' + [standing, gates[0].state, shed.state, cover])
    need(cover.join() === 'true,false,true', 'Rain at the eaves ' + cover)
    g.town.reset()
    wait(4)
    need(gates[0].state === 'home' && gardens.inside(centre), 'Roof reset')
    return { visits, lens, tilt }
  })
  assert.deepEqual(errors, [])
  assert.equal(result.visits, 12)
  assert.ok(result.lens < .35)
  console.log('PASS', result)
} finally {
  await browser.close()
}
