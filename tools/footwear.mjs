// Follow each piece of kit through a run, a jump and a change of movement.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'
import { TREAD } from '../src/audio/tread.ts'
import { FIELD } from '../src/world/football.ts'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 768, height: 432 })
try {
  const data = await page.evaluate(({ z, sounds }) => {
    bot.clean()
    const { game: g, input, step, THREE: T } = clod
    const w = g.walker, town = g.town, box = new T.Box3()
    const tap = k => { input.press(k); input.release(k) }
    const wait = (n = 1, hz = 60) => step(n, 1 / hz, false)
    const go = (pos, yaw) => { g.stroll(pos, yaw, false, () => {}); wait(24) }
    const street = () => go(new T.Vector3(0, .12, 28), 0)
    const wear = (id, feet) => {
      g.save.outfit = id
      g.me.worn = { feet }
      g.tryOn(g.me.worn)
      g.play('roam')
      town.life.traffic.most = 0
      for (const driver of town.life.traffic.drivers) driver.car.leave()
      wait(8)
    }
    const check = (yes, what) => {
      if (!yes) throw Error(what + ' ' + JSON.stringify([g.doll.worn.feet, w.pos, w.grounded, w.soles?.glide, w.soles?.pair[0].pressure]))
    }
    g.setting({ time: 'day', weather: 'clear' })
    const kits = [['gary', 'skates'], ['dusty', 'springs'], ['nana', 'slippers'], ['unit', 'flippers']]
    const cues = [], play = g.sound.play.bind(g.sound)
    g.sound.play = (name, o) => {
      if (name === 'step') cues.push(o?.step)
      play(name, o)
    }
    const runs = []
    for (const [who, feet] of kits) {
      wear(who, feet)
      street()
      cues.length = 0
      const pair = ['shinL', 'shinR'].map(p => g.doll.feet[p].children.at(-1))
      check(w.soles?.kind === feet && pair.every(m => m?.visible), 'missing accessory')
      const sole = j => {
        pair[j].updateWorldMatrix(true, false)
        return box.setFromObject(pair[j], true).min.y - .02
      }
      const idle = Math.max(Math.abs(sole(0)), Math.abs(sole(1)))
      check(idle < .007, 'floating at rest ' + idle)
      const spinning = pair[0].children[0]
      let both = 0, rotation = 0, low = 0, contacts = 0, swing = 0, bend = 0
      const initial = spinning.rotation.x
      input.press('KeyW')
      for (let i = 0; i < 110; i++) {
        const before = spinning.rotation.x
        if (i === 68) input.press('ShiftLeft')
        wait()
        const angle = spinning.rotation.x - before
        rotation += Math.atan2(Math.sin(angle), Math.cos(angle))
        bend = Math.max(bend, Math.abs(spinning.rotation.x - initial))
        let down = Infinity
        for (const j of [0, 1]) {
          const height = sole(j)
          down = Math.min(down, height)
          low = Math.min(low, height)
          swing = Math.max(swing, height)
          if (Math.abs(height) < .006) contacts++
        }
        if (w.soles.glide > .97) both = Math.max(both, down)
      }
      input.release('KeyW')
      input.release('ShiftLeft')
      check(cues.filter(k => k === sounds[feet]).length >= 2, 'wrong footfall ' + cues)
      check(w.on && low > -.012 && swing > .017 && contacts > 20, 'missed pavement ' + [low, swing, contacts])
      if (feet === 'skates') {
        check(rotation > 77 && w.soles.glide > .95, 'not rolling ' + rotation)
        check(both < .008, 'both skates lifted on a glide ' + both)
      }
      if (feet === 'flippers' || feet === 'slippers') check(bend > .096, 'frozen trim')
      wait(40)
      check(w.soles.glide < .01, 'coasting at rest')
      const rest = w.pos.y
      tap('Space')
      let apex = 0, longest = 0, compressed = Infinity, buried = 0
      for (let i = 0; i < 145; i++) {
        wait()
        apex = Math.max(apex, w.pos.y - rest)
        buried = Math.min(buried, sole(0), sole(1))
        longest = Math.max(longest, w.soles.pair[0].height)
        if (i > 20 && w.grounded) compressed = Math.min(compressed, w.soles.pair[0].height)
      }
      check(apex > 1 && w.grounded && w.on && buried > -.026, 'bad landing ' + [apex, buried])
      if (feet === 'springs') check(longest > .219 && compressed < .102 && apex > 2.3, 'spring travel')
      runs.push({ feet, contacts, rotation: +rotation.toFixed(2), apex: +apex.toFixed(2),
        low: Math.round(low * 1000), landing: Math.round(buried * 1000), idle: Math.round(idle * 1000) })
      go(new T.Vector3(.73, .03, z - .12), -Math.PI / 2)
      const still = spinning.rotation.x
      tap('KeyQ')
      let earth = Infinity, kick = 0, swept = 0
      for (let i = 0; i < 16; i++) {
        wait()
        earth = Math.min(earth, sole(0) + .02)
        kick = Math.max(kick, w.soles.pair[0].swing)
        if (feet === 'skates') swept = Math.max(swept, Math.abs(spinning.rotation.x - still))
      }
      check(town.pitch.ball.body.linvel().x < -15, 'could not kick')
      check(earth > -.009 && kick > .99 && swept < .13, 'bad swing ' + [earth, kick, swept])
    }

    const van = town.parked.find(c => c.spec.axles?.truck), trips = []
    for (const [who, feet] of kits.slice(0, 2)) {
      wear(who, feet)
      const pos = new T.Vector3(1.68, 0, .72).applyQuaternion(van.home.q).add(van.home.p)
      const way = new T.Vector3(-1, 0, 0).applyQuaternion(van.home.q)
      go(pos, Math.atan2(way.x, -way.z))
      const d = g.state.fling.foot.drive
      check(d.nearby === van, 'no door')
      let count = 0, miss = 0
      for (const exit of [false, true]) {
        tap('KeyC'); wait()
        tap('KeyC'); wait()
        check(d.transfer, 'no transfer')
        for (let i = 0; d.transfer && i < 290; i++, wait()) {
          const { progress, path } = d.transfer
          if (progress < .448 || progress > .513) continue
          const shoe = g.doll.feet[path.door.side === 1 ? 'shinR' : 'shinL']
          const at = shoe.localToWorld(new T.Vector3(0, -.071 - w.soles.sole, .042))
          miss = Math.max(miss, Math.abs(path.door.step.worldToLocal(at).y))
          count++
        }
        wait(14)
        check(exit ? w.on && !d.car : d.car === van, 'transfer stalled')
      }
      check(count >= 6 && miss < .009, 'missed the board ' + [count, miss])
      trips.push({ feet, frames: count, mm: +(miss * 1000).toFixed(2) })
    }
    // Wheels should roll across the van, not at the speed of the train.
    wear('gary', 'skates')
    const train = town.railway, deck = train.van.body
    const { x, z: platform } = deck.home.p
    go(new T.Vector3(x - 6.34, .1, platform), Math.PI / 2)
    input.press('KeyW')
    for (let i = 0; i < 180 && w.pos.x < x + .08; ++i) wait()
    input.release('KeyW')
    wait(17)
    check(w.floor === deck, 'missed the train')
    tap('KeyQ')
    const truck = g.doll.feet.shinL.children.at(-1).children[0]
    let turn = 0, frames = 0
    for (let i = 0; i < 530; ++i) {
      const before = truck.rotation.x
      wait()
      if (train.run.phase !== 'rolling' || train.run.distance < 3) continue
      check(w.floor === deck, 'left the van')
      const angle = truck.rotation.x - before
      turn += Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle)))
      frames++
    }
    check(frames > 250 && turn < 3, 'wheels spun on the train ' + [frames, turn])
    // Turn along the track, hop and release the stick in the air. The
    // wheels should retain only their speed relative to the running board.
    input.press('KeyD')
    wait(5, 120)
    const angle = () => truck.rotation.x
    const delta = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))
    let prev = angle()
    wait(1, 120)
    let velocity = delta(angle(), prev), inAir = 0
    tap('Space')
    for (let i = 0; i < 150; i++) {
      if (i === 1) input.release('KeyD')
      prev = angle()
      wait(1, 120)
      if (w.grounded) break
      inAir++
      const speed = delta(angle(), prev)
      check(w.soles.pair[0].floor === deck.body && !w.soles.pair[0].pressure, 'lost the deck when jumping')
      check(Math.abs(speed - velocity * Math.exp(-.95 / 120)) < .0001, 'wheel caught the deck in midair')
      velocity = speed
    }
    check(inAir > 85 && w.grounded && w.floor === deck, 'missed moving jump ' + inAir)
    return { runs, trips, turn, frames, inAir }
  }, { z: FIELD.z, sounds: TREAD })
  console.table(data.runs)
  console.table(data.trips)
  console.log(data.frames, data.turn, data.inAir)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
