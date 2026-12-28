// Walk in from the track through the gap in the barrels. A single
// press travels across both wings, including the fans with phones.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'
import { STUNT } from '../src/world/layout.ts'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 980, height: 564 })
try {
  const result = await page.evaluate(({ x, lip }) => {
    bot.clean()
    const { game: g, input, step, camera, THREE: T } = clod
    g.setting({ time: 'day', weather: 'rain' })
    g.play('roam')
    const { stunts: { stand }, site: s } = g.town
    const foot = g.walker, wait = (n = 1) => step(n, 1 / 60, false)
    const need = (ok, msg) => {
      if (!ok) throw Error(msg + ' ' + JSON.stringify({ at: foot.pos, feet: foot.floor?.name, yaw: g.rig.yaw, heard }))
    }
    const walk = (key, n) => { input.press(key); wait(n); input.release(key); wait(19) }
    const start = (x, z) => { g.stroll(new T.Vector3(x, .13, z), -Math.PI / 2, false, () => {}); wait(48) }
    const hit = () => { input.press('KeyQ'); input.release('KeyQ') }
    const sound = g.sound.play.bind(g.sound), heard = []
    g.sound.play = (fx, cue) => {
      if (cue?.at?.x < -109 && ['horn', 'roar'].includes(fx)) heard.push(fx)
      sound(fx, cue)
    }
    wait(10)
    const z = lip - 5.5
    start(x - 3.1, z)
    walk('KeyW', 148)
    need(foot.floor?.name === 'Grandstand' && foot.pos.y > 2.13 && foot.grounded, 'blocked aisle')
    const top = foot.pos.y
    const covered = g.town.sheltered(foot.pos) && foot.grip === 1 && !g.town.sheltered(foot.pos.clone().setY(5.18))
    walk('KeyS', 156)
    need(foot.pos.x > x - 3.3 && foot.pos.y < .91 && foot.grounded, 'missed the return to the road')

    const exposed = !g.town.sheltered(foot.pos) && foot.grip < .95
    const { at, button } = stand.horn
    start(x - 2.24, at.z)
    walk('KeyW', 62)
    need(stand.hint(foot.pos)?.includes('Smack'), 'missing prompt')
    need(Math.abs(g.rig.heading + Math.PI / 2) < .02, 'aim changed')
    camera.updateMatrixWorld()
    const cap = at.clone().setX(at.x + .34).project(camera)
    need(cap.x > .07 && cap.x < .69 && Math.abs(cap.y) < .7, 'button behind the player')
    const first = new Map()
    let push = 0, raised = 0
    hit()
    for (let i = 0; i < 200; i++) {
      if (i === 54) hit()
      wait()
      if (i < 8) need(!heard.length && !button.position.z, 'before contact')
      push = Math.max(push, -button.position.z)
      for (const f of stand.fans) {
        if (f.fig.limbs.armR > 2.2 && !first.has(f)) first.set(f, i)
      }
      raised = Math.max(raised, stand.fans.filter(f => f.fig.limbs.armR > 2.2).length)
    }
    need(heard.join() === 'horn,roar' && push > .072 && !button.position.z, 'double press or stuck cap')
    need(first.size === 17 && raised < 12 && raised >= 3, 'missing wave')
    const fans = [...first.keys()].sort((a, b) => a.at.z - b.at.z)
    for (let i = 1; i < fans.length; i++) need(first.get(fans[i]) >= first.get(fans[i - 1]) - 2, 'out of sequence')
    need(fans.every(f => f.act !== 'cheer'), 'crowd did not settle')
    need(covered && exposed, 'shelter should end at the roof edge')
    const lens = () => {
      const dir = camera.getWorldDirection(new T.Vector3())
      return Math.atan2(dir.x, -dir.z)
    }
    const initial = lens()
    walk('KeyJ', 8)
    wait(59)
    const turn = lens() - initial
    need(Math.abs(turn + Math.PI / 10) < .041, 'look left turned by ' + turn)
    hit()
    wait(40)
    need(heard.join() === 'horn,roar,horn,roar', 'no second wave after taking control')
    // Start a fresh turn just as the horn goes out of reach. A full
    // offset released on that frame turns faster than the look keys.
    input.press('KeyS')
    for (let i = 0; i < 81 && at.distanceTo(foot.pos) < 2.47; i++) wait()
    need(at.distanceTo(foot.pos) < 2.6, 'missed the edge')
    input.press('KeyJ')
    let bearing = lens(), turned = 0
    for (let i = 0; i < 15; i++) {
      wait()
      const now = lens(), arc = now - bearing
      const change = Math.atan2(Math.sin(arc), Math.cos(arc))
      need(change < .006, 'look left went right ' + change + ' at ' + at.distanceTo(foot.pos))
      turned += change
      bearing = now
    }
    input.release('KeyJ')
    input.release('KeyS')
    need(at.distanceTo(foot.pos) > 2.8 && turned < -.31, 'lost the turn at the exit ' + turned)
    wait(111)
    const rest = lens() - g.rig.yaw
    need(Math.abs(Math.atan2(Math.sin(rest), Math.cos(rest))) < .053, 'offset stuck on the road')
    g.toMenu()
    g.play('roam')
    wait(20)
    start(x - 5.5, at.z)
    need(!button.position.z && stand.fans.every(f => f.up && f.act !== 'cheer'), 'stale wave')
    const straight = lens()
    walk('KeyI', 7)
    wait(41)
    need(Math.abs(lens() - straight) < .04, 'looking up swung sideways')
    g.rig.calm = true
    wait(84)
    need(Math.abs(camera.position.z - foot.pos.z) < .08, 'unwanted turn in reduced motion')
    return { top, raised, responders: first.size, push, heard }
  }, STUNT)
  assert.deepEqual(errors, [])
  console.log('Grandstand', result)
} finally { await browser.close() }
