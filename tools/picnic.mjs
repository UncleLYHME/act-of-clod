// Physical place settings, the candle gag and a run through a picnic in a car.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const portrait = process.argv.includes('--portrait')
const { page, browser, errors } = await open('?manual&q=low&blank', portrait ?
  { width: 368, height: 800 } : { width: 896, height: 504 })
try {
  const report = await page.evaluate(() => {
    const { game: g, step, input, camera, THREE: T } = clod
    const { physics, town, walker } = g, { picnic } = town.districts
    const { cake, meals } = picnic
    const match = meals.find(m => m.game)
    const { game: draughts } = match
    const { x, z } = cake.home.p
    const sounds = [], play = g.sound.play.bind(g.sound)
    g.sound.play = (cue, opts) => { sounds.push(cue); play(cue, opts) }
    const need = (ok, err) => { if (!ok) throw Error(err + ' · ' + JSON.stringify(walker.pos)) }
    let hz = 60
    const wait = (n = 1) => step(n, 1 / hz, false)
    const tap = key => { input.press(key); input.release(key) }
    function fresh() {
      bot.clean()
      g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
      g.play('roam')
      town.life.wild = false
      town.life.traffic.most = 0
      for (const d of town.life.traffic.drivers) d.car.leave()
      wait(8)
      sounds.length = 0
    }
    fresh()
    const guests = meals.flatMap(m => m.guests)
    const all = meals.flatMap(m => [m.bench, ...m.plates])
    const bodies = physics.world.bodies.len()
    const reset = () => {
      need(all.every(t => !t.displaced && !t.knocked), 'setting did not reset')
      need(guests.every(g => g.actor.up && g.actor.fig.seated), 'empty seats')
      need(cake.spec.object.children.every(c => c.visible), 'no candles')
      need(draughts.set.visible && draughts.loose.every(({ part }) => part.state === 'gone'), 'counters not reset')
      need(physics.world.bodies.len() === bodies, 'restart created new bodies')
    }
    reset()
    const surface = new T.Vector3()
    need(new Set(meals.map(m => m.place.stop)).size === 4 && guests.length >= 20, 'missed a park')
    let gap = Infinity
    for (const m of meals) {
      const { bench, place } = m
      need(picnic.underRoof(surface.copy(bench.home.p).setY(1.4)) === !!place.stripe, 'wrong shelter')
      need(!picnic.underRoof(surface.setY(3.6)), 'shelter above a parasol')
      for (const { actor } of m.guests) {
        for (const a of actor.thing.colliders) for (const c of bench.colliders) {
          const distance = a.contactCollider(c, .1)?.distance ?? 1
          gap = Math.min(gap, distance)
          need(distance >= -.001, 'sitter inside bench · ' + [place.x, place.z, distance])
        }
      }
      for (const t of m.plates) for (const c of bench.colliders)
        need((t.colliders[0].contactCollider(c, .1)?.distance ?? 1) >= -.001, 'plate sunk into bench · ' + t.name)
    }

    const runs = []
    for (const speed of [30, 60, 120]) {
      hz = speed
      fresh()
      g.stroll(new T.Vector3(x, .85, z - .78), Math.PI, false, () => {})
      wait(hz)
      const candle = cake.spec.object.children[1]
      const was = candle.rotation.z
      wait(hz / 6)
      need(Math.abs(was - candle.rotation.z) > .0001, 'still flame')
      need(document.querySelector('.tally').textContent.includes('birthday'), 'missing party prompt')
      const point = cake.home.p.clone().project(camera)
      const player = walker.pos.clone().setY(cake.home.p.y).project(camera)
      need(Math.abs(point.x) < .9 && Math.abs(point.y) < .83 && Math.abs(point.x - player.x) > .11,
        'player obscures cake · ' + [point.x, point.y, player.x])
      tap('KeyQ')
      wait(hz / 2)
      need(!picnic.hint(walker.pos) && cake.state === 'loose' && !candle.visible, 'cake still on table')
      need(sounds.includes('splat') && sounds.includes('roar'), 'silent party')
      wait(hz / 2)
      const cheering = guests.filter(g => g.actor.act === 'cheer').length
      need(cheering >= 3, 'where are the guests?')
      const distance = cake.home.p.distanceTo(cake.body.translation())
      need(distance > .6 && guests.every(g => g.actor.at.distanceToSquared(cake.home.p) < 100 || g.actor.act !== 'cheer'),
        'missed the cake or unrelated park started cheering')
      runs.push({ hz, distance, cheering, separation: Math.abs(point.x - player.x) })
    }

    // Approach an end on foot. The hand may strike the item itself
    // or the timber edge, which tosses low items into the air.
    function approach(m, side) {
      const { bench } = m
      const near = new T.Vector3(2.06 * side, 0, 0).applyQuaternion(bench.home.q).add(bench.home.p)
      g.stroll(near.setY(.85), -side * Math.PI / 2 - bench.spec.ry, false, () => {})
      wait(36)
      input.press('KeyW')
      wait(24)
      input.release('KeyW')
      wait(29)
      sounds.length = 0
    }
    hz = 60
    fresh()
    reset()
    approach(match, 1)
    const { kings, board, loose } = draughts
    const boardX = board.home.p.clone().project(camera).x
    const playerX = walker.pos.clone().setY(board.home.p.y).project(camera).x
    need(Math.abs(boardX) < .89 && Math.abs(boardX - playerX) > .12, 'board behind player')
    const moves = [0, 0]
    for (let i = 0; i < 340; i++) {
      const was = kings.map(k => k.position.x)
      wait()
      const delta = kings.map((k, j) => Math.abs(k.position.x - was[j]))
      need(delta[0] * delta[1] === 0 && Math.max(...delta) < .006, 'moving together or skipping squares')
      for (const [j, d] of delta.entries()) if (d > 0) {
        moves[j] += d
        need(match.guests[j].actor.fig.limbs.waist > .2, 'counter moving without its player')
      }
    }
    need(moves.every(d => d > .06) && sounds.includes('tick'), 'missing a turn')
    tap('KeyQ')
    wait(22)
    need(board.knocked && board.state === 'loose' && !draughts.set.visible && sounds.includes('clatter'), 'board untouched')
    const credited = t => g.state.fling.blame.mine(t) && g.state.fling.claim.touched.has(t.id)
    need(credited(board), 'lost the board from the chain')
    const airborne = loose.filter(({ part }) => part.moving && part.body.translation().y > .91).length
    need(airborne >= 9 && loose.length === 14 && match.bench.state === 'home', 'counters stayed put · ' + airborne)
    const stop = draughts.clock
    wait(44)
    need(draughts.clock === stop && match.guests.every(({ actor }) => actor.act === 'argue'), 'playing on an empty board')
    const tosses = []
    for (const [i, side, sound] of [[0, -1, 'splat'], [2, 1, 'splat'], [9, 1, 'paper']]) {
      const m = meals[i], t = m.plates[0]
      approach(m, side)
      tap('KeyQ')
      wait(18)
      need(t.knocked && t.state === 'loose' && sounds.includes(sound) && m.bench.state === 'home', 'missed ' + t.name)
      need(credited(t), 'lost ' + t.name + ' from the chain')
      need(m.plates.slice(1).every(p => p.state === 'home') && m.guests.some(g => g.actor.act === 'duck'), 'no local reaction')
      tosses.push(t.name)
    }

    fresh()
    reset()
    hz = 120
    tap('KeyC')
    bot.transfer(true)
    const car = g.state.fling.foot.drive.car
    const meal = meals.find(m => m.plates.includes(cake))
    const cargo = [...meal.plates, ...meal.guests.map(g => g.actor.thing)]
    const neighbours = meals.filter(m => m !== meal && m.place.stop === 2).flatMap(m => m.guests)
    car.body.setTranslation({ x: x + 8, y: .71, z: 110.14 }, true)
    car.body.setRotation(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), -Math.PI / 2), true)
    car.body.setLinvel({ x: -17, y: 0, z: 0 }, true)
    wait(105)
    need(car.body.translation().x < x - 4 && meals.every(m => m.warning < 0), 'passers-by disturbed the party')
    car.body.setTranslation({ x, y: .714, z: z - 9.4 }, true)
    car.body.setRotation(new T.Quaternion(), true)
    car.body.setLinvel(new T.Vector3(), true)
    car.body.setAngvel(new T.Vector3(), true)
    wait(42)
    car.body.setLinvel({ x: 0, y: 0, z: 14.6 }, true)
    wait(27)
    need(!meal.spilled && meal.guests.every(g => g.actor.act === 'duck') && sounds.includes('oi'), 'no warning before impact')
    need(neighbours.every(g => g.actor.act !== 'duck'), 'ducked too early')
    let ticks = 27
    while (ticks < hz && !meal.spilled) { wait(); ticks++ }
    need(meal.spilled && meal.bench.state === 'loose', 'vanished impact')
    // Inspect before the car or the bench gets a second chance to hit them.
    need(cargo.every(credited), 'lost crash credit for ' + cargo.filter(t => !credited(t)).map(t => t.name))
    wait(hz - ticks)
    need(meal.plates.every(t => t.state !== 'home') && !cake.spec.object.children[1].visible, 'airborne settings')
    need(meal.guests.every(g => !g.actor.up && !g.actor.fig.seated), 'sitters hovering')
    need(sounds.includes('splat') && sounds.includes('clatter') && sounds.includes('yelp'), 'silent crash')
    need(!meals.some(m => m.place.stop !== 2 && m.spilled), 'hit a distant table')
    const witnesses = neighbours.filter(g => g.actor.up && g.actor.act === 'duck').length
    need(witnesses >= 2 && meals.every(m => m.place.stop === 2 || m.warning < 0), 'witnesses ignored the debris')
    const thrown = meal.bench.home.p.distanceTo(meal.bench.body.translation())
    const progress = car.body.translation().z - (z - 9.4)
    need(thrown > 1 && progress > 7.6, 'stopped against a guest · ' + [thrown, progress])
    wait(54)
    need(neighbours.some(g => g.actor.up && g.actor.act === 'gawp'), 'missed the aftermath')
    fresh()
    town.site.events.unprompted(() => meal.bench.loosen())
    wait(4)
    need(meal.spilled && cargo.every(t => t.knocked && !g.state.fling.blame.mine(t) &&
      !g.state.fling.claim.touched.has(t.id)), 'charged for someone else’s picnic')
    town.reset()
    wait(4)
    reset()
    return { guests: guests.length, tables: meals.length, gap, runs, moves, airborne, tosses, witnesses, thrown, progress }
  })
  assert.deepEqual(errors, [])
  console.log(report)
} finally { await browser.close() }
