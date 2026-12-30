// Measure actual skinned palms against the moving steering wheel badge,
// and listen for the double blast at the point of contact.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 896, height: 504 })
try {
  const report = await page.evaluate(() => {
    const { game: g, step, input, THREE: T } = clod
    const { walker, town } = g
    const tap = code => { input.press(code); input.release(code) }
    const play = g.sound.play.bind(g.sound)
    const check = (ok, why) => { if (!ok) throw Error(why) }
    let heard = 0, frames = 0, slip = 0, gap = 0, roll = 0
    g.sound.play = (cue, options) => {
      if (cue === 'horn' && options?.at === walker.pos) heard++
      play(cue, options)
    }
    const v = new T.Vector3(), hand = new T.Vector3(), q = new T.Quaternion(), from = new T.Quaternion(), inverse = new T.Matrix4()
    for (const van of [false, true]) for (const hz of [30, 60, 120]) {
      bot.clean()
      g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
      g.play('roam')
      town.life.traffic.most = 0
      for (const d of town.life.traffic.drivers) d.car.leave()
      if (van) {
        const { home } = town.parked.find(t => t.spec.axles.truck)
        const dir = v.set(1, 0, 0).applyQuaternion(home.q)
        const kerb = new T.Vector3(-1.68, 0, .72).applyQuaternion(home.q).add(home.p)
        g.stroll(kerb, Math.atan2(dir.x, -dir.z), false, () => {})
      }
      const advance = (n = 1) => step(n, 1 / hz, false)
      advance(hz / 3)
      tap('KeyC'); advance(); bot.transfer(true)
      tap('KeyV'); advance(15)
      const { drive } = g.state.fling.foot, { car } = drive
      const { spokes, button } = town.site.cabins.rigs.get(car).dashboard
      const { R, L } = g.doll.hands
      check(g.rig.driverView.active && car.spec.axles.truck === van, 'driver view')
      for (const key of ['KeyA', 'KeyD']) {
        input.press(key)
        advance(hz / 2)
        R.getWorldQuaternion(from)
        const before = heard
        let pushes = 0, pressed = false
        tap('KeyF')
        for (let i = 0; i < hz; i++) {
          if (i === Math.floor(.24 * hz)) input.release(key)
          const last = heard
          advance()
          frames++
          check(R.visible && L.visible, 'missing hand')
          button.updateWorldMatrix(true, false)
          const depth = button.position.z
          if (heard > last) check(depth > .0046 && drive.honk.reach === 1, 'sound before contact')
          if (depth < .0006) pressed = false
          if (depth > .0048 && !pressed) { pushes++; pressed = true }
          R.getWorldQuaternion(q)
          roll = Math.max(roll, from.angleTo(q) * hz)
          from.copy(q)
          const rim = v.set(.125, 0, 0).applyMatrix4(spokes.matrixWorld)
          slip = Math.max(slip, L.getWorldPosition(hand).distanceTo(rim))
          if (!drive.honk.reach) {
            rim.set(-.125, 0, 0).applyMatrix4(spokes.matrixWorld)
            slip = Math.max(slip, R.getWorldPosition(hand).distanceTo(rim))
          }
          if (pressed) {
            const positions = R.geometry.attributes.position
            inverse.copy(button.matrixWorld).invert().multiply(R.matrixWorld)
            let nearest = -Infinity
            for (let j = 0; j < positions.count; ++j) {
              v.fromBufferAttribute(positions, j).applyMatrix4(inverse)
              if (Math.hypot(v.x, v.y) < .031) nearest = Math.max(nearest, v.z + .034)
            }
            gap = Math.max(gap, Math.abs(nearest))
          }
        }
        check(heard === before + 1 && pushes === 2 && !button.position.z && !drive.honk.reach, 'lost tap or release')
      }
      // Keep the parked car in a clear spot to isolate the two hand
      // actions. Use the same shock as a hard stop against the barrier.
      const wear = car.spec.axles.wear
      const shock = () => { wear.reset(); wear.strike(0, 21, 0, 1) }
      for (const early of [true, false]) {
        const before = heard
        if (early) { tap('KeyF'); advance(Math.round(hz * .58)) }
        shock()
        let lifted = false
        for (let i = 0; i < 1.45 * hz; ++i) {
          if (!early && i === Math.round(.14 * hz)) tap('KeyF')
          advance()
          spokes.updateWorldMatrix(true, false)
          const left = L.getWorldPosition(hand).distanceTo(v.set(.125, 0, 0).applyMatrix4(spokes.matrixWorld))
          const right = R.getWorldPosition(hand).distanceTo(v.set(-.125, 0, 0).applyMatrix4(spokes.matrixWorld))
          check(Math.min(left, right) < .00005, 'both hands left the rim')
          lifted ||= left > .1
        }
        check(lifted !== early && heard === before + 1, 'mistimed or dropped horn on impact')
      }
      shock()
      advance(Math.ceil(hz * .14))
      tap('KeyF')
      advance()
      const sounds = heard
      tap('KeyC'); advance()
      tap('KeyC'); advance()
      check(drive.busy && !drive.transfer && wear.flinch > 0 && drive.release === wear.flinch, 'exit jumped over the returning palm')
      advance(Math.ceil(hz * .36))
      check(drive.transfer?.leaving && !drive.release, 'exit input lost')
      bot.transfer(false)
      check(!drive.car && heard === sounds, 'deferred horn played after exit')
      wear.reset()
      advance(hz / 3)
      tap('KeyC'); advance(); bot.transfer(true)
      const before = heard
      tap('KeyF')
      advance(Math.round(hz * .08))
      tap('KeyC'); advance()
      tap('KeyC'); advance()
      bot.transfer(false)
      check(!drive.car && !button.position.z && heard === before, 'cancelled tap sounded after exit')

      // The belt catches the driver. A roll still releases the badge.
      advance(hz / 3)
      tap('KeyC'); advance(); bot.transfer(true)
      check(drive.car === car, 'could not reboard')
      tap('KeyF'); advance(Math.ceil(hz * .22))
      check(drive.honk.down && heard === before + 1, 'missed first tap')
      advance(Math.ceil(hz * .36))
      tap('KeyF'); advance()
      check(drive.honk.down && heard === before + 2, 'missed second tap')
      car.body.setTranslation(car.home.p.clone().add(new T.Vector3(0, .6, 0)), true)
      car.body.setRotation(car.home.q.clone().multiply(q.setFromAxisAngle(new T.Vector3(0, 0, 1), Math.PI)), true)
      advance(8)
      check(drive.car === car && !drive.honk.reach && !drive.honk.down && !button.position.z, 'lost driver or stuck horn after rollover')
    }
    check(slip < .00005 && gap < .002 && roll < 32, JSON.stringify({ slip, gap, roll }))
    return { heard, frames, slip, gap, roll }
  })
  assert.deepEqual(errors, [])
  console.log('PASS horn', report)
} finally { await browser.close() }
