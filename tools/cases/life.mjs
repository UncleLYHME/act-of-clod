import { makeRng } from '../../src/core/math.ts'

// The town minding its own business: people in, people out, traffic, a fountain with a temper, and things nobody planned.
const EVENTS = ['chase', 'robbery', 'robot', 'fire', 'quarrel', 'ducks', 'funrun', 'cheese', 'party', 'powercut']
const SETUP = `const { game, step, THREE, camera } = clod, life = game.town.life, { director, traffic, streets, residents, lights } = life
  const start = (id) => { const e = director.all.find((x) => x.id === id); for (let i = 0; i < 12; i++) if (director.start(e)) return e; throw new Error(id + ' would not start') }
  const { hit } = bot
  const run = (seconds, each) => { for (let i = 0; i < seconds * 60; i++) { step(1, 1 / 60, false); if (i % 6 === 0) { life.draw(0.1, camera); each?.(i / 60) } } }
  /** Keep a fling going for as long as the test needs one. */
  const aloft = () => { bot.fling({ pull: 0.2, pitch: 0.5 }); bot.last.settled = 0 }
  const tangled = () => { const t = traffic.fleet.tangles(); if (t.length) throw new Error('inside each other: ' + t.map((x) => x.join(' + ')).join(', ')) }`
/** What the player gets for joining in, and how they do it. */
const JOIN = {
  chase: ["hit(e.van.thing)", 'arrest'], robbery: ['hit(e.thief.actor.thing)', 'arrest'], robot: ['hit(e.thing)', 'robot'], fire: ["bot.last.teleport(e.home.suite.at.clone(), new THREE.Vector3(0, 0, 0)); step(3, 1 / 60, false)", 'rescue'], cheese: ['hit(e.wheel)', 'cheese'],
}

export default [
  {
    name: 'life-gaze',
    // people at their windows look at whoever flies past, without twitching, and then go back to what they were doing
    js: `(() => {
      ${SETUP}
      aloft()
      const p = residents.people.find((q) => { const s = q.stops[q.i]; return s?.window && !q.walking && !s.on && !['gawp', 'point'].includes(s.act) && q.actor.up })
      if (!p) throw new Error('nobody at a window')
      const { actor, suite } = p, s = p.stops[p.i], out = [Math.sin(suite.yaw), Math.cos(suite.yaw)], side = [out[1], -out[0]], real = actor.do.bind(actor), log = []
      p.wait = 1e9
      // outside, looking in
      const eye = camera.clone(false)
      eye.clearViewOffset()
      eye.position.set(actor.at.x + out[0] * 5, actor.at.y + 1, actor.at.z + out[1] * 5)
      eye.lookAt(actor.at)
      eye.updateMatrixWorld()
      let jumps = 0
      actor.do = (act, from) => { if (act !== actor.act) jumps++; real(act, from) }
      const pass = (far, off, seconds) => {
        const you = new THREE.Vector3(actor.at.x + out[0] * far + side[0] * off, actor.at.y, actor.at.z + out[1] * far + side[1] * off)
        jumps = 0
        // straight to the people, or the sling would have to throw somebody at exactly this window
        residents.site.events.claimant = () => you
        for (let i = 0; i < seconds * 60; i++) residents.update(1 / 60, eye)
        const to = Math.atan2(you.x - actor.at.x, you.z - actor.at.z), miss = Math.abs(Math.atan2(Math.sin(to - actor.yaw), Math.cos(to - actor.yaw)))
        log.push({ far, act: actor.act, jumps, miss: +miss.toFixed(2) })
        return log.at(-1)
      }
      const claimant = residents.site.events.claimant
      try {
        for (const [far, act] of [[9, 'gawp'], [18, 'point']]) { const r = pass(far, 5, 2); if (r.act !== act || r.jumps > 1 || r.miss > 0.1) throw new Error(s.act + ': ' + JSON.stringify(log)) }
        const r = pass(60, 0, 2)
        if (r.act !== s.act || r.jumps > 1) throw new Error('did not go back to it: ' + JSON.stringify(log))
      } finally {
        delete actor.do
        residents.site.events.claimant = claimant
      }
      return log
    })()`,
  },
  {
    name: 'life-rooms',
    // nobody stands about, the lights are all different, and no two evenings are the same
    js: `(() => {
      ${SETUP}
      life.wild = true
      game.setting({ mode: 'single', time: 'night', weather: 'clear' })
      const suites = director.stage.homes.map((h) => h.suite)
      const look = () => residents.people.map((p) => p.actor.at.toArray().map((v) => v.toFixed(1)).join()).join(' ')
      const evening = () => { life.reset(); director.on = false; const acts = residents.tally(), moods = {}; for (const s of suites) { const m = lights.mood(s); moods[m] = (moods[m] ?? 0) + 1 } return { acts, moods, first: look() } }
      const a = evening()
      for (const w of ['people', 'walking']) if (a.acts[w] < 60) throw new Error('only ' + a.acts[w] + ' ' + w)
      if (Object.keys(a.acts.acts).length < 15) throw new Error('everybody is doing the same: ' + JSON.stringify(a.acts.acts))
      if (Object.keys(a.moods).length < 6) throw new Error('all the lights are alike: ' + JSON.stringify(a.moods))
      // stand where most of them can be seen
      camera.position.set(0, 9, -10); camera.lookAt(0, 6, -60); camera.updateMatrixWorld()
      const were = residents.people.map((p) => p.actor.at.clone())
      for (let i = 0; i < 400; i++) life.draw(1 / 30, camera)
      const moved = residents.people.filter((p, i) => were[i] && p.actor.at.distanceTo(were[i]) > 0.5).length
      if (moved < 25) throw new Error('only ' + moved + ' of them went anywhere')
      const b = evening()
      if (a.first === b.first || JSON.stringify(a.moods) === JSON.stringify(b.moods)) throw new Error('same evening twice')
      return { ...a.acts, acts: Object.keys(a.acts.acts).length, moods: a.moods, moved }
    })()`,
  },
  {
    name: 'life-unseen',
    // whoever is out of the picture carries on, and is in the right place, in the middle of something, the moment anybody looks or drops in
    js: `(() => {
      ${SETUP}
      const need = (ok, what) => { if (!ok) throw new Error(what) }, body = (p) => p.actor.thing.body.translation(), odd = (p) => Math.abs(p.actor.fig.limbs.armL) > 9
      const look = (y) => { camera.position.set(0, 9, -10); camera.lookAt(0, y, -60); camera.updateMatrixWorld() }
      look(900)
      life.draw(1 / 30, camera)
      const { people } = residents, were = people.map((p) => p.actor.at.clone())
      for (const p of people) p.actor.fig.limbs.armL = 99
      for (let i = 0; i < 400; i++) life.draw(1 / 30, camera)
      const moved = people.filter((p, i) => were[i] && p.actor.at.distanceTo(were[i]) > 0.5).length, posed = people.filter((p) => !odd(p)).length
      need(moved > 60, 'only ' + moved + ' of them went anywhere')
      need(posed < 20, posed + ' of them posed for nobody')
      need(people.every((p) => p.actor.at.distanceTo(body(p)) < 0.01), 'left their bodies behind')
      look(6)
      life.draw(1 / 60, camera)
      const seen = people.filter((p) => life.indoors.sees(p.actor.fig.p))
      need(seen.length > 4 && !seen.some(odd), seen.filter(odd).length + ' of ' + seen.length + ' caught out')
      // a step that takes somebody into the picture, and they are drawn at the end of it
      const { live } = residents, q = people.find((o) => !life.indoors.sees(o.actor.fig.p) && o.actor.up), home = q.actor.at.clone()
      q.actor.fig.limbs.armL = 99
      q.last = -9
      residents.live = (o) => { if (o === q) { o.actor.at.set(0, 7, -40); o.actor.place() } }
      try { life.draw(1 / 60, camera) } finally { residents.live = live }
      need(life.indoors.sees(q.actor.fig.p) && !odd(q), 'walked in without a pose')
      q.actor.at.copy(home)
      q.actor.place()
      // through the wall, to somebody nobody has looked at yet
      aloft(); step(5, 1 / 60, false)
      const p = people.find((q) => !life.indoors.sees(q.actor.fig.p) && q.actor.up && q.stops.length > 1 && q.suite.at.y > 4)
      bot.last.teleport(p.suite.at.clone(), new THREE.Vector3(0, 0, 0)); step(2, 1 / 60, false)
      need(p.scare > 0, 'did not notice somebody coming through the wall')
      need(!p.actor.up || p.actor.at.distanceTo(body(p)) < 0.01, 'not where they look')
      const money = bot.last.claim.total
      if (p.actor.up) hit(p.actor.thing)
      need(p.actor.thing.state === 'loose' && bot.last.claim.total > money, 'went straight through them')
      return { moved, posed, seen: seen.length }
    })()`,
  },
  {
    name: 'life-standing',
    // Use the same placement as the residents, even in vacant flats. The
    // washer in Crumbs used to press its owner through the wall into the hall.
    js: `(() => {
      ${SETUP}
      let working = 0, washer = false
      for (const s of residents.suites) for (const g of s.goods) {
        const { put } = g
        if (!['washer', 'desk', 'cooler', 'fridge', 'coffee', 'whiteboard', 'oven'].includes(put.key)) continue
        const stop = residents.at(s, g, [6, 16])
        const laundry = s.room.name === 'Smart home, sulking' && put.key === 'washer'
        if (laundry && (!stop || stop.z >= put.z || Math.cos(put.turn) < 0.99)) throw new Error('standing behind the washer')
        if (!stop) continue
        const { x, z, yaw } = stop, dx = put.x - x, dz = z - put.z, facing = yaw - s.yaw
        if (Math.abs(x) > s.w / 2 - 0.61 || z < 0.61 || z > s.deep - 0.61 || !residents.floor(s).empty(x, z))
          throw new Error('blocked at ' + s.name + ' ' + put.key)
        if (dx * Math.sin(facing) + dz * Math.cos(facing) < Math.hypot(dx, dz) - 0.001)
          throw new Error('looking away at ' + s.name)
        working++
        if (laundry) washer = true
      }
      if (!washer || working < 60) throw new Error('missing jobs')
      return { working, washer }
    })()`,
  },
  {
    name: 'life-frontage',
    // A frightened passer-by must turn along the shopfront, even between ray checks.
    js: `(() => {
      ${SETUP}
      game.play('single'); step(4, 1 / 60, false)
      const b = game.town.buildings.find(b => b.spec.name === '2 Excess Avenue')
      const door = b.shell.doors.find(d => d.outside).thing.home.p
      const c = streets.people.find(c => c.actor.up), { actor, feet } = c
      actor.at.set(b.spec.x - 1.1, 1.01, door.z - 1.6)
      actor.yaw = Math.PI / 2
      actor.place()
      feet.speed = 5
      const origin = actor.at.clone()
      const p = origin.clone().add(new THREE.Vector3(6, 0, 0.5))
      for (let i = 0; i < 110; i++) {
        feet.go(p.x, p.z, 5, 'flee', 1 / 60)
        if (b.near(actor.at.x, actor.at.z, 0.17)) throw new Error('walked into a shop wall at ' + JSON.stringify(actor.at))
      }
      if (origin.distanceTo(actor.at) < 1) throw new Error('running on the spot')
      return actor.at.toArray()
    })()`,
  },
  {
    name: 'life-streets',
    // they get about, they get up again, and they do not hang around for a second helping
    js: `(() => {
      ${SETUP}
      game.play('single')
      const from = streets.people.map((c) => c.actor.at.clone())
      run(12)
      const moved = streets.people.filter((c, i) => c.actor.at.distanceTo(from[i]) > 2).length
      if (moved < streets.people.length * 0.5) throw new Error('only ' + moved + ' of ' + streets.people.length + ' have moved')
      if (new Set(streets.people.map((c) => JSON.stringify(c.actor.who))).size < streets.people.length) throw new Error('twins')
      aloft()
      const c = streets.people.find((q) => q.actor.up)
      hit(c.actor.thing)
      if (c.actor.up) throw new Error('did not notice being hit')
      let up = 0
      run(14, (t) => { if (!up && c.actor.up) up = t })
      if (!up) throw new Error('never got up')
      return { moved, up: +up.toFixed(1), tally: streets.tally() }
    })()`,
  },
  {
    name: 'life-traffic',
    // cars get where they are going without ever being in the same place as another car
    js: `(() => {
      ${SETUP}
      life.wild = true
      let sum = 0, n = 0
      for (let r = 0; r < 2; r++) {
        life.reset(); director.on = false
        game.play('single')
        run(22, () => { tangled(); const on = traffic.drivers.filter((d) => d.car.driving); sum += on.reduce((a, d) => a + d.car.v, 0) / Math.max(1, on.length); n++ })
        game.toMenu()
      }
      if (sum / n < 2.5) throw new Error('gridlock: ' + (sum / n).toFixed(1) + ' m/s')
      return { speed: +(sum / n).toFixed(1) }
    })()`,
  },
  {
    name: 'life-wet',
    // everybody takes it easy in the rain, and that goes for whoever turns up later as well
    js: `(() => {
      ${SETUP}
      game.setting({ mode: 'single', time: 'day', weather: 'rain' }); life.reset(); director.on = false
      game.play('single')
      const out = new Set(traffic.drivers.filter((d) => !d.car.driving))
      let came = 0
      run(40, () => { for (const d of traffic.drivers) if (!d.car.driving) out.add(d); else if (out.delete(d)) { came++; if (d.pace > 11.5 * 0.8) throw new Error('late, and in a hurry: ' + d.pace) } })
      if (came < 5) throw new Error('only ' + came + ' turned up')
      return { came }
    })()`,
  },
  {
    name: 'life-fountain',
    // wait for it
    js: `(() => {
      ${SETUP}
      const { spout } = game.town
      bot.fling({ pull: 0.2, pitch: 0.4 })
      const r = game.ragdoll
      // a new one: the end of the last one is no use to anybody
      for (const going of [true, false]) for (let i = 0; i < 1200 && spout.erupting === going; i++) { bot.last.settled = bot.last.quiet = 0; step(1, 1 / 60, false) }
      r.move(new THREE.Vector3(0, 1.6, -58.8)); r.launch(new THREE.Vector3(0, 0, 0))
      let top = 0
      for (let i = 0; i < 150; i++) { step(1, 1 / 60, false); top = Math.max(top, bot.pos()[1]) }
      if (!bot.last.marks.has('geyser') || top < 7) throw new Error('damp at best: ' + top)
      return { top }
    })()`,
  },
  {
    name: 'life-hours',
    // who is up, who is out and who is driving depends on the clock and the weather
    js: `(() => {
      ${SETUP}
      const suites = director.stage.homes.map((h) => h.suite)
      const count = (time, weather) => {
        game.setting({ mode: 'single', time, weather }); life.reset()
        const acts = residents.tally().acts
        return { out: streets.people.filter((c) => c.actor.shown).length, cars: traffic.most, asleep: acts.sleep ?? 0, dark: suites.filter((s) => lights.mood(s) === 'off').length, typing: acts.type ?? 0 }
      }
      const seen = { morning: count('morning', 'clear'), day: count('day', 'clear'), sunset: count('sunset', 'clear'), night: count('night', 'clear'), rain: count('day', 'rain'), storm: count('day', 'storm') }
      const need = (ok, what) => { if (!ok) throw new Error(what + ': ' + JSON.stringify(seen)) }
      need(seen.day.out > seen.sunset.out && seen.sunset.out > seen.night.out, 'the streets are as busy at night as by day')
      need(seen.day.out > seen.rain.out && seen.rain.out > seen.storm.out && seen.storm.out >= 3, 'nobody minds the weather')
      need(seen.night.cars < seen.day.cars && seen.storm.cars < seen.day.cars, 'everybody is driving')
      need(seen.night.asleep > seen.day.asleep * 1.4 && seen.morning.asleep > seen.day.asleep * 1.4 && seen.night.dark > seen.day.dark * 1.4, 'nobody sleeps')
      need(seen.day.typing > seen.night.typing, 'everybody works nights')
      // and in the morning they get up
      game.setting({ mode: 'single', time: 'morning', weather: 'clear' }); life.reset()
      const abed = residents.tally().acts.sleep, dawn = residents.dawn.length, early = streets.people.filter((c) => c.actor.shown).length
      camera.position.set(0, 9, 30)
      for (let i = 0; i < 1200; i++) { life.draw(0.05, camera); streets.drift(0.05) }
      const still = residents.tally().acts.sleep, later = streets.people.filter((c) => c.actor.shown).length
      if (still > abed * 0.75 || later <= early) throw new Error('nobody got up: ' + [abed, still, early, later])
      if (dawn - residents.dawn.length < 20) throw new Error('no lights came on: ' + dawn)
      return { ...seen, gotUp: abed - still, litUp: dawn - residents.dawn.length, cameOut: later - early }
    })()`,
  },
  {
    name: 'life-hoist',
    // it goes up, it comes down quicker, and there is always another one
    js: `(() => {
      ${SETUP}
      const { hoist } = life, y = () => hoist.thing.body.translation().y
      life.wild = true
      aloft()
      hoist.cast(true); hoist.thing.body.setTranslation({ ...hoist.thing.body.translation(), y: 4 }, true); hoist.job = { kind: 'up' }; hoist.luck = 1e9; hoist.slack = 10
      run(2); const low = y(); run(6)
      if (y() < low + 0.8) throw new Error('not going anywhere: ' + low + ' to ' + y())
      if (hoist.crew.filter((p) => p.actor.act === 'haul').length < 2) throw new Error('hauling itself')
      hoist.slack = 4; run(6)
      hoist.snap()
      let down = 0
      run(5, (t) => { if (!down && hoist.thing.state === 'gone') down = t })
      if (!down) throw new Error('did not break')
      // the next one could go as well, so catch it when it arrives
      for (let i = 0; i < 30 && hoist.thing.state === 'gone'; i++) run(1)
      if (hoist.thing.state === 'gone') throw new Error('out of pianos')
      hoist.luck = 1e9
      hoist.slack = 6; run(4)
      if (game.state.kind !== 'flight') { game.toMenu(); aloft() }
      hit(hoist.thing)
      if (!bot.last.marks.has('piano') || hoist.tied) throw new Error('nobody can knock it down')
      return { low: +low.toFixed(1), down }
    })()`,
  },
  {
    name: 'life-glass',
    // drivers do not see it until it is too late
    js: `(() => {
      ${SETUP}
      const { glaziers: g } = life
      let t = 0
      const stopped = []
      // one of them may have to stop for something else, but not one after the other
      for (let k = 0; k < 4 && !t; k++) {
        if (k) game.toMenu()
        game.play('single')
        run(4)
        const find = () => traffic.drivers.find((q) => q.car.driving && q.car.v > 5 && !q.hold && !/Learner/.test(q.car.thing.name) && !stopped.includes(q.car.thing.name) && (Math.abs(q.car.at.z) > 14 || Math.abs(q.car.at.x) > 24))
        let d = find()
        for (let i = 0; i < 60 && !d; i++) { run(0.5); d = find() }
        if (!d) throw new Error('no traffic')
        const { at, spot } = d.car, x = at.x + Math.sin(spot.yaw) * 7, z = at.z + Math.cos(spot.yaw) * 7, cx = Math.cos(spot.yaw), cz = -Math.sin(spot.yaw)
        // they may have dropped it while we waited
        g.cast(life.site.rng, false)
        const smash = g.smash
        let by = false
        // dropping it by themselves does not count
        g.smash = (v, car) => { by = !!car; smash.call(g, v, car) }
        g.trail = []; g.push(x - cx * 1.95, z - cz * 1.95); g.push(x + cx * 1.95, z + cz * 1.95); g.s = 3.75; g.plan = () => {}
        try {
          g.pose(...g.ends(g.s), 0); g.sheet.appear(g.at)
          for (let i = 1; i <= 240 && g.sheet.state === 'home'; i++) { step(1, 1 / 60, false); if (by && g.sheet.state !== 'home') t = i }
        } finally { delete g.plan; delete g.smash }
        if (!t) stopped.push(d.car.thing.name)
      }
      if (!t) throw new Error('nobody drove into it: ' + stopped.join(', '))
      if (g.crew.some((p) => !p.actor.up)) throw new Error('drove through the glaziers as well')
      let again = 0
      run(60, (s) => { if (!again && g.sheet.state === 'home') again = s })
      if (!again) throw new Error('that really was the last one')
      // they may well drop this one too, and then they stand about for a while
      let went = 0, was = g.at.clone()
      for (let i = 0; i < 6 && went < 5; i++) run(10, () => { if (g.job.kind === 'carry') went += g.at.distanceTo(was); was.copy(g.at) })
      if (went < 5) throw new Error('not going anywhere: ' + went)
      return { smashed: +(t / 60).toFixed(1), again }
    })()`,
  },
  {
    name: 'life-airship',
    // it gets about, and never through anything
    js: `(() => {
      ${SETUP}
      const { airship } = game.town.movers, seen = [], before = airship.site.rng
      life.wild = true
      try {
        // The first flight used to cut through the clock roof after 18.5 seconds.
        for (const [seed, hz] of [[42, 60], [42, 120], [42, 30], [453, 60], [332, 60], [174, 60], [3408, 60], [1908, 60]]) {
          airship.site.rng = (${makeRng})(seed)
          airship.cast(true)
          const box = new THREE.Box3()
          let stopped = 0
          for (let i = 0; i < hz * 40; i++) {
            airship.step(1 / hz)
            stopped = airship.v < .05 ? stopped + 1 : 0
            if (stopped > 5 * hz) throw new Error('flight ' + seed + ' stalled by the clock')
            if (i % Math.round(hz / 4)) continue
            box.expandByPoint(airship.at)
            if (airship.hits(airship.at, 0, 0)) throw new Error('flight ' + seed + ' at ' + hz + ' Hz inside something at ' + airship.at.toArray().map(Math.round))
          }
          seen.push(Math.round(box.getSize(new THREE.Vector3()).length()))
        }
      } finally { airship.site.rng = before }
      if (Math.min(...seen) < 10) throw new Error('back and forth: ' + seen)
      return { seen }
    })()`,
  },
  {
    name: 'life-trees',
    // the weather gets to them, and it all grows back
    js: `(() => {
      ${SETUP}
      const { trees } = life.site
      for (const tree of trees.all) for (const b of game.town.buildings) {
        const p = b.local(tree.thing.home.p), { w, d } = b.spec
        const gap = Math.hypot(Math.max(0, Math.abs(p.x) - w / 2), Math.max(0, Math.abs(p.z + d / 2) - d / 2))
        if (gap < tree.size * 2.35) throw new Error('tree canopy in ' + b.spec.name + ' at ' + tree.thing.home.p.toArray())
      }
      life.wild = true
      const under = (weather, secs) => {
        game.setting({ mode: 'single', time: 'day', weather }); life.reset()
        let lean = 0
        const before = trees.tally().bare
        for (let i = 0; i < secs * 20; i++) { life.draw(0.05, camera); lean = Math.max(lean, trees.tally().lean) }
        return { before, bare: trees.tally().bare, lean }
      }
      const seen = { clear: under('clear', 8), storm: under('storm', 40), snow: under('snow', 4), after: under('clear', 1) }
      const need = (ok, what) => { if (!ok) throw new Error(what + ': ' + JSON.stringify(seen)) }
      need(seen.clear.bare === 0 && seen.after.bare === 0, 'lost its leaves on a nice day')
      need(seen.storm.lean > seen.clear.lean * 3, 'does not mind a storm')
      need(seen.storm.before === 0 && seen.storm.bare > 10, 'leaves are glued on')
      need(seen.snow.before > 10 && seen.snow.before < trees.all.length, 'not winter')
      return seen
    })()`,
  },
  {
    name: 'life-signs',
    // signs keep up with the weather, the news and you, and go back to normal when asked
    js: `(() => {
      ${SETUP}
      const { notices } = life, said = () => notices.tally().join()
      life.wild = false
      game.setting({ mode: 'single', time: 'day', weather: 'clear' }); life.reset()
      const plain = said()
      life.wild = true
      const seen = new Set()
      for (const weather of ['clear', 'rain', 'snow', 'fog', 'storm']) { game.setting({ mode: 'single', time: 'day', weather }); life.reset(); seen.add(said()) }
      if (seen.size < 5) throw new Error('says the same whatever the weather')
      const was = said()
      for (let i = 0; i < 60 * 40; i++) notices.step(1 / 60, true)
      if (said() === was) throw new Error('nobody updates them')
      notices.news('Goose elected mayor')
      for (let i = 0; i < 120; i++) notices.step(1 / 60, true)
      if (!said().includes('GOOSE ELECTED MAYOR')) throw new Error('missed the news')
      for (let i = 0; i < 60 * 25; i++) notices.step(1 / 60, true)
      if (said().includes('GOOSE ELECTED MAYOR')) throw new Error('old news')
      life.wild = false; life.reset()
      if (said() !== plain) throw new Error('did not go back')
      return { boards: life.site.boards.size }
    })()`,
  },
  {
    name: 'life-robot-grip',
    // A sapling weighs less than a street light but takes more force to uproot.
    js: `(() => {
      ${SETUP}
      aloft()
      const robot = start('robot')
      const swipe = name => {
        const t = game.physics.things.find(t => t.name === name && t.mass <= 60 && t.state === 'home')
        robot.at.copy(t.body.translation()).setY(1.55)
        robot.route.length = 0
        robot.step(1 / 6)
        return t
      }
      const tree = swipe('Protected tree')
      if (tree.state !== 'home') throw new Error('uprooted the tree')
      const lamp = swipe('Lamp post'), { x, y, z } = lamp.body.linvel()
      if (lamp.state !== 'loose' || !(Math.hypot(x, z) > 6 && y > 6)) throw new Error('bad throw from directly underneath')
      return [tree.spec.grip, lamp.spec.grip]
    })()`,
  },
  ...EVENTS.map((id) => ({
    name: `life-event-${id}`,
    // starts, ends, leaves nobody inside a car, pays whoever joins in, and is all gone after a reset
    js: `(() => {
      ${SETUP}
      bot.fling({ pull: 0.2 }); game.retry()
      const before = bot.census()
      let secs = 0
      let e = start('${id}')
      // a chase behind a tram takes a while
      for (let i = 0; i < 8 && !secs; i++) run(10, (t) => { tangled(); if (!secs && !director.now.length) secs = i * 10 + t })
      if (!secs) throw new Error('still going after 80 seconds, ' + game.state.kind + ', ' + director.now.map((x) => x.id) + ', clock ' + life.site.time.toFixed(0))
      ${JOIN[id] ? `
      // whoever drives into it first gets the blame
      game.retry(); aloft(); for (const d of traffic.drivers) d.car.leave(); e = start('${id}'); step(20, 1 / 60, false)
      const money = bot.last.claim.total
      ${JOIN[id][0]}
      if (!bot.last.marks.has('${JOIN[id][1]}') || bot.last.claim.total <= money) throw new Error('nothing for joining in')` : 'game.retry(); aloft(); start(\'' + id + '\')'}
      step(90, 1 / 60, false)
      game.retry()
      if (director.now.length) throw new Error('survived the reset')
      const after = bot.census()
      if (after !== before) throw new Error('reset: ' + before + ' became ' + after)
      return { secs: +secs.toFixed(1) }
    })()`,
  })),
  {
    name: 'life-soak',
    // a few flings in a town with a mind of its own: they all end, and the news is never the same
    js: `(() => {
      ${SETUP}
      life.wild = true
      const seen = [], begin = director.start.bind(director)
      director.start = (e) => { const ok = begin(e); if (ok) seen.push(e.id); return ok }
      const took = []
      for (let i = 0; i < 4; i++) {
        if (game.state.kind !== 'menu') game.toMenu()
        bot.fling({ yaw: [-0.2, 0, 0.3, 0.1][i], pitch: 0.2, pull: 0.8 })
        const r = bot.finish()
        if (r.state !== 'claim') throw new Error('fling ' + i + ' never ended')
        took.push(r.seconds)
      }
      delete director.start
      if (new Set(seen).size < 4) throw new Error('quiet night: ' + seen)
      return { took, seen }
    })()`,
  },
]
