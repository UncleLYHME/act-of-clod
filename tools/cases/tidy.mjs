// Nothing is left over from the last time, and nothing breaks that was only touched.
import { chainMultiplier } from '../../src/rules/claim.ts'

const NEED = `const { game, step, THREE } = clod, need = (ok, what) => { if (!ok) throw new Error(what) }, { town, physics } = game, { life } = town, { director, traffic, residents, lights, regulars, notices } = life
  const start = (id) => { const e = director.all.find((x) => x.id === id); for (let i = 0; i < 12; i++) if (director.start(e)) return e; throw new Error(id + ' would not start') }
  /** Keeps a fling going, out of the way of all of it. */
  const run = (n, each) => { for (let i = 0; i < n; i++) { if (game.state.kind === 'flight') { bot.last.settled = bot.last.quiet = 0; bot.last.time = 5; game.ragdoll.move(new THREE.Vector3(-60, 60, 60)) } step(1, 1 / 60, false); each?.(i) } }
  const aloft = () => bot.fling({ pull: 0.3, pitch: 0.5 })
  const hit = (thing, speed, limb = game.ragdoll.all[0]) => bot.hit(thing, speed, limb);`

export default [
  {
    name: 'tidy-street',
    // a new town has nothing of the last one going on in it
    js: `(() => { ${NEED}
      const moods = () => [...lights.circuits.values()].map((c) => c.mood).join()
      life.reset()
      const usual = moods()
      aloft()
      const chase = start('chase'), fire = start('fire'), { suite } = fire.home
      run(150)
      need(director.now.length === 2 && chase.van.driving && lights.mood(suite) === 'fire' && traffic.pulled > 0, 'nothing going on')
      life.reset()
      need(!director.now.length && !traffic.guests.length && !(traffic.pulled > 0), 'still going on: ' + [director.now.length, traffic.guests.length, traffic.pulled])
      for (const c of [chase.van, chase.police]) need(!c.driving && c.thing.state === 'gone', c.thing.name + ' is still there')
      need(moods() === usual, 'the lights are different')
      return true
    })()`,
  },
  {
    name: 'tidy-window',
    // a fire keeps them at the window whatever their alarm clock says, and then they go back to what they were doing
    js: `(() => { ${NEED}
      aloft()
      const fire = start('fire'), { suite } = fire.home, us = residents.people.filter((p) => p.suite === suite)
      need(us.length, 'nobody in')
      const p = us[0], { before } = p, plan = { left: 0.5, stops: before.stops, mood: 'on' }
      p.plan = plan
      for (let i = 0; i < 90; i++) residents.life(1 / 60)
      need(p.stops[0].act === 'hail' && p.plan === plan && lights.mood(suite) === 'fire', 'got up in the middle of a fire')
      // nobody has a row in a room that is on fire
      const all = director.stage.homes; director.stage.homes = [fire.home]
      try { need(!director.start(director.all.find((e) => e.id === 'quarrel')), 'a quarrel in the same room') } finally { director.stage.homes = all }
      director.stop()
      need(us.every((q) => !q.before && q.stops[0]?.act !== 'hail') && p.stops === before.stops && p.i === before.i, 'still at the window')
      for (let i = 0; i < 90; i++) residents.life(1 / 60)
      need(!p.plan, 'never got up at all')
      return { in: us.length }
    })()`,
  },
  {
    name: 'tidy-stalls',
    // a bang at one stall is nothing to the one at the far end of town
    js: `(() => { ${NEED}
      game.play('single'); run(10)
      const [here, , ...far] = regulars.stalls
      need(regulars.stalls.every((s) => s.post.actor.up), 'closed')
      regulars.scare(here.post.actor.at.clone(), 4); run(60)
      need(here.post.actor.act === 'cower', 'took no notice: ' + here.post.actor.act)
      need(far.every((s) => s.post.actor.act !== 'cower'), 'the whole market ducked')
      run(240); need(here.post.actor.act !== 'cower', 'never got over it')
      return true
    })()`,
  },
  {
    name: 'tidy-sign',
    // a reset in the middle of changing a sign does not leave half of it up
    js: `(() => { ${NEED}
      const b = town.site.boards.get('Welcome banner'), { write } = b
      let up = null, turning
      b.write = (lines, roll) => { up = lines; turning = roll; write(lines, roll) }
      try {
        game.play('single'); notices.news('Nothing has happened')
        const starting = notices.now.get('Welcome banner')
        for (let i = 0; i < 60 && !(notices.flipping?.name === 'Welcome banner' && notices.flipping.left === 3); i++) run(1)
        need(up && up.join() !== notices.now.get('Welcome banner').join(), 'not half way: ' + up)
        need(up.join() === starting.join() && turning?.progress === .5, 'old lettering lost during turn')
        need(turning.next.join() === 'BREAKING NEWS,NOTHING HAS HAPPENED', 'garbled news')
        // and back to what it said this morning, which is as far as it gets
        run(60); notices.queue.push({ name: 'Welcome banner', to: b.lines })
        for (let i = 0; i < 60 && !(notices.flipping?.name === 'Welcome banner' && notices.flipping.left === 3); i++) run(1)
        need(notices.now.get('Welcome banner') === b.lines && up.join() !== b.lines.join(), 'not half way back: ' + up)
        life.reset()
        need(!turning && up.join() === notices.now.get('Welcome banner').join(), 'left as it was: ' + up)
        run(120); need(up.every((l) => b.lines.includes(l)), 'somebody else has been at it: ' + up)
      } finally { b.write = write }
      return up
    })()`,
  },
  {
    name: 'tidy-foot',
    // the van crashes, whatever has become of the police, and the robbers still have to get out
    js: `(() => { ${NEED}
      aloft()
      const chase = start('chase'), { van, police } = chase
      run(20); if (police.driving) police.leave()
      chase.mode.late = 1e9; chase.mode.crash = Infinity
      van.thing.loosen(); run(2)
      need(chase.mode.kind === 'foot' && director.now.includes(chase), 'over before anybody got out')
      run(90)
      need(chase.robbers.length === 2, chase.robbers.length + ' robbers')
      return true
    })()`,
  },
  {
    name: 'tidy-ducks',
    // Keep the family clear of parked cars and the furniture on both pavements.
    js: `(() => { ${NEED}
      game.play('single'); traffic.most = 0; for (const d of traffic.drivers) d.car.leave()
      run(5)
      const ducks = director.all.find((e) => e.id === 'ducks'), parked = physics.things.filter((t) => t.state === 'home' && t.spec.nature === 'loose' && !t.spec.offstage && Math.abs(t.home.p.x) < 8)
      // people kick cones about as well, so it goes by what the ducks touch
      const touched = () => { const out = []; for (const d of ducks.ducks) for (const c of d.colliders) physics.world.contactPairsWith(c, (o) => physics.world.contactPair(c, o, (m) => { const t = physics.ownerOf(o)?.thing; if (m.numContacts() && parked.includes(t)) out.push(t.name) })); return out }
      need(parked.length > 6, 'nothing in the street')
      // Fixed cabinets don't report contacts with a kinematic duck. Her bill
      // also reaches beyond her collider. Follow the foremost vertex as she walks.
      const head = ducks.birds[0].body, vertices = head.geometry.getAttribute('position')
      const bill = new THREE.Vector3(), tip = new THREE.Vector3()
      for (let i = 0; i < vertices.count; i++) if (vertices.getZ(i) > bill.z) bill.fromBufferAttribute(vertices, i)
      let rows = [0]
      for (let k = 0; k < rows.length; k++) for (const east of [false, true]) {
        need(ducks.begin({ pick: (l) => (rows = l)[k], chance: () => east }), 'would not go')
        while (ducks.step(1 / 60)) {
          step(1, 1 / 60, false)
          const hits = touched()
          ducks.ducks[0].sync()
          physics.world.intersectionsWithPoint(head.localToWorld(tip.copy(bill)), c => {
            const t = physics.ownerOf(c)?.thing
            if (t?.spec.nature === 'bolted' && t.state === 'home') hits.push(t.name)
            return true
          })
          need(!hits.length, 'at ' + rows[k] + ' they walk into ' + hits)
        }
        ducks.end(); step(30, 1 / 60, false)
      }
      need(rows.length > 2, 'always the same place')
      return { rows, parked: parked.length }
    })()`,
  },
  ...[false, true].map(loose => ({
    name: loose ? 'tidy-crossing-blast' : 'tidy-crossing',
    // A pedestrian has kicked a cone into the road since they set out.
    js: `(() => { ${NEED}
      game.play('single'); traffic.most = 0; for (const d of traffic.drivers) d.car.leave()
      run(5)
      const ducks = director.all.find(e => e.id === 'ducks')
      const cone = physics.things.find(t => t.name === 'Traffic cone' && t.home.p.z > 23 && t.home.p.z < 24)
      need(ducks.begin({ pick: rows => rows[1], chance: () => true }), 'would not cross')
      let closest = Infinity, together = Infinity, warden = Infinity, turn = 0, frames = 0
      const headings = ducks.ducks.map(d => d.body.rotation())
      while (ducks.step(1 / 60)) {
        need(++frames < 1200, 'stuck in the road')
        if (frames === 240) {
          if (${loose}) cone.loosen()
          cone.body.setTranslation({ x: 2, y: 0.33, z: 24.94 }, true)
        }
        step(1, 1 / 60, false)
        const at = ducks.ducks.map(d => d.body.translation())
        for (const [i, p] of at.entries()) {
          const q = ducks.ducks[i].body.rotation(), prev = headings[i]
          turn = Math.max(turn, 2 * Math.acos(Math.min(1, Math.abs(q.y * prev.y + q.w * prev.w))))
          headings[i] = q
          const guard = ducks.warden.actor.at
          warden = Math.min(warden, Math.hypot(p.x - guard.x, p.z - guard.z))
          for (const q of at.slice(i + 1)) together = Math.min(together, Math.hypot(q.x - p.x, q.z - p.z))
          if (frames >= 240) closest = Math.min(closest, Math.hypot(p.x - 2, p.z - 24.94) - (i ? .215 : .4))
        }
      }
      need(closest > .17, 'no clearance for the cone: ' + closest)
      need(together > .43, 'ducklings on top of one another: ' + together)
      need(warden > .72, 'through the warden: ' + warden)
      need(turn < .25, 'snapped sideways: ' + turn)
      need(ducks.ducks.every(d => d.state === 'home' && d.body.translation().x > 5), 'someone left behind')
      ducks.end()
      return { closest, together, warden, turn, frames }
    })()`,
  })),
  {
    name: 'tidy-tower',
    // first the hat, then the rest: both come down, and it is one tower on the claim
    js: `(() => { ${NEED}
      aloft()
      const f = bot.last, roof = physics.things.find((t) => t.name === 'Tower roof'), blocks = physics.things.filter((t) => t.name === 'Clock tower').sort((a, b) => a.home.p.y - b.home.p.y)
      hit(roof, 30); run(90)
      need(roof.state !== 'home' && blocks[0].state === 'home', 'that was not only the hat')
      hit(blocks[0], 30); run(90)
      need(blocks.every((t) => t.state !== 'home'), 'the rest is hanging in the air: ' + blocks.map((t) => t.state))
      const paid = f.claim.lines.filter((l) => l.text.includes('all of it')).length
      need(paid === 1 && f.felled === 1, 'one tower, and ' + [paid, f.felled] + ' on the claim')
      game.retry()
      need([roof, ...blocks].every((t) => t.state === 'home'), 'not put back')
      // both in the same moment pays as much as one of them
      const chain = ${JSON.stringify(Array.from({ length: 60 }, (_, n) => chainMultiplier(n)))}, pay = (list, theirs) => { aloft(); for (const t of list) bot.last.blame.during(t !== theirs, () => hit(t, 30)); run(90); const l = bot.last.claim.lines.filter((x) => x.text.includes('all of it')), n = bot.last.felled; game.retry(); need(l.length === 1 && n === 1, 'in one go: ' + [l.length, n]); return l[0].amount / chain[l[0].chain] }
      const one = pay([blocks[0]]), both = pay([roof, blocks[0]])
      need(both > one * 0.8, 'paid ' + both + ' instead of ' + one)
      // and so does the roof, if somebody else has the rest of it down at the same time
      const shared = pay([roof, blocks[0]], blocks[0])
      need(shared > one * 0.8, 'paid ' + shared + ' instead of ' + one + ' for a share in it')
      return true
    })()`,
  },
  {
    name: 'tidy-ruin',
    // a building that comes down from the top, a storey at a time, is paid for every time
    js: `(() => { ${NEED}
      aloft()
      const hotel = town.buildings.find((b) => b.spec.name === 'Hotel Precarious'), { floors } = hotel.structure.grid
      for (let top = floors; top > floors - 3; top--) { hotel.fall(top - 1, top); run(20) }
      const paid = bot.last.claim.lines.filter((l) => l.text.includes('the rest of it')).length
      need(paid === 2 && bot.last.felled === 1, 'paid for ' + paid + ' of 2, and ' + bot.last.felled + ' buildings')
      game.retry()
      return paid
    })()`,
  },
  {
    name: 'tidy-touch',
    // half a sign that was brushed stays up with the other half, and a telephone box that was brushed still puts people through
    js: `(() => { ${NEED}
      const halves = new Map(), out = []
      for (const t of physics.things) if (t.spec.tally?.what === 'signs' && t.spec.nature === 'bolted') halves.set(t.spec.tally.id, [...(halves.get(t.spec.tally.id) ?? []), t])
      const pairs = [...halves.values()].filter((l) => l.length === 2)
      need(pairs.length > 5, pairs.length + ' signs')
      aloft()
      // with a hand, not with all of them
      const hand = [...game.ragdoll.all].sort((a, b) => a.mass - b.mass)[0]
      let brushed = 0
      for (const [a, b] of pairs) { hit(a, 3, hand); if (a.state === 'home') brushed++; run(90); need((a.state === 'home') === (b.state === 'home'), a.name + ' came apart: ' + [a.state, b.state]) }
      need(brushed > 5, 'no light touch at all')
      const [a, b] = pairs.find(([x]) => x.state === 'home')
      hit(a, 30); run(120); need(a.state !== 'home' && b.state !== 'home', 'a real blow leaves half of it up: ' + [a.state, b.state])
      game.retry(); aloft()
      const box = physics.things.find((t) => t.name === 'Telephone box')
      hit(box, 3); run(5); need(!clod.save.secrets.includes('phone'), 'put through by a touch')
      hit(box, 9); run(5); need(clod.save.secrets.includes('phone'), 'out of order')
      return { signs: pairs.length, brushed }
    })()`,
  },
  {
    name: 'tidy-grip',
    // nobody holds on to what is no longer there, and nobody is cured by the way back to the menu
    js: `(() => { ${NEED}
      aloft()
      const { ragdoll } = game, f = bot.last, t = physics.things.find((x) => x.name === 'The number 9 tram')
      bot.finish(); game.toMenu(); aloft()
      ragdoll.move(new THREE.Vector3().copy(t.body.translation()).setY(3.4)); ragdoll.launch(new THREE.Vector3())
      clod.input.press('ShiftLeft')
      for (let i = 0; i < 60 && !ragdoll.gripping; i++) step(1, 1 / 60, false)
      const held = ragdoll.gripping
      need(held, 'nothing to hold on to')
      held.remove(); step(2, 1 / 60, false)
      need(ragdoll.gripping !== held, 'still holding on to ' + held.name)
      clod.input.keys.clear()
      bot.last.claim.hurt.set('head', 6); bot.me().wear = {}
      need(game.state.kind === 'flight', 'over too soon'); game.toMenu()
      need(bot.me().wear.head > 0, 'cured by the menu')
      return { held: held.name }
    })()`,
  },
]
