// Line up at all four carts. Follow the hand, the catch and the
// condiments, miss a serving, then knock a cart over at full speed.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 862, height: 502 })
try {
  const result = await page.evaluate(() => {
    bot.clean()
    const { game: g, step, input, THREE: T } = clod
    const wait = (n = 1, hz = 60) => step(n, 1 / hz, false)
    const tap = key => { input.press(key); input.release(key) }
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    wait(10)
    const { town, ragdoll: rag } = g, { carts } = town
    const play = g.sound.play.bind(g.sound), heard = []
    g.sound.play = (name, cue) => {
      if (['clatter', 'bite', 'sizzle', 'denied', 'squeak'].includes(name)) heard.push(name)
      play(name, cue)
    }
    const need = (ok, why) => {
      if (!ok) throw Error(why + JSON.stringify({ at: g.walker.pos, heard, mood: carts.mood }))
    }
    const stand = (c, x, z = 1.128) => {
      const p = new T.Vector3(x, -.623, z).applyQuaternion(c.cart.home.q).add(c.cart.home.p)
      g.stroll(p, -c.ry, false, () => {})
      wait(42)
      heard.length = 0
    }
    const stock = c => c.grill.filter(p => p.roll.visible).length
    const clean = c => stock(c) === 4 && !c.lunch.bite.visible && !c.lunch.mood &&
      c.grill.every(p => p.food.state === 'gone' && !p.lever.rotation.x && p.roll.children.every(d => !d.visible)) &&
      c.pumps.every(p => p.sauce.state === 'gone' && p.bottle.visible && p.bottle.scale.y === 1 && p.jet.every(d => !d.visible))
    const catches = []
    need(carts.stalls.length === 4, 'missing cart')
    const awnings = town.buildings.flatMap(b => b.shell.signs)
      .filter(s => s.spec.name.endsWith(' awning')).map(s => new T.Box3().setFromObject(s.spec.object, true))
    need(awnings.length > 0, 'no awnings to check')
    for (const [i, c] of carts.stalls.entries()) {
      const canopy = new T.Box3().setFromObject(c.shade, true)
      need(!awnings.some(a => a.intersectsBox(canopy)), 'awning over cart ' + i)
      const hz = [30, 60, 120, 60][i], z = [.926, 1.122, 1.338, 1.253][i]
      const tray = c.grill[1], groups = tray.food.colliders[0].collisionGroups()
      stand(c, tray.lever.position.x, z)
      need(clean(c) && carts.hint(g.walker.pos).includes('flip'), 'not ready')
      tap('KeyQ')
      let swung = false, released = false, caught = false, error = Infinity
      for (let j = 0; j < hz; j++) {
        wait(1, hz)
        if (j < hz * .115) need(stock(c) === 4 && !tray.lever.rotation.x, 'early serving')
        if (tray.lever.rotation.x > .23) swung = true
        if (tray.food.state !== 'gone') released = true
        if (c.lunch.bite.visible) caught = true
        const hand = c.local(rag.hand('L', new T.Vector3()))
        error = Math.min(error, hand.distanceTo(new T.Vector3(tray.lever.position.x, .49, .57)))
      }
      need(swung && released && caught && stock(c) === 3 && error < .112, 'miss ' + [i, swung, released, caught, error])
      need(heard.includes('clatter') && heard.includes('bite') && !carts.mood && tray.food.colliders[0].collisionGroups() === groups, 'finish')
      catches.push({ hz, z, error })
    }

    town.reset()
    for (const c of carts.stalls) for (const [i, p] of c.pumps.entries()) {
      stand(c, p.key.position.x)
      need(carts.hint(g.walker.pos)?.includes(i ? 'mustard' : 'ketchup'), 'wrong button')
      tap('KeyQ')
      wait(18)
      need(p.jet.some(d => d.visible) && p.bottle.scale.y < .81 && c.pumps[1 - i].bottle.scale.y === 1, 'pump')
      wait(26)
      need(p.jet.every(d => !d.visible) && c.grill[3].roll.children[i].visible && heard.includes('sizzle') && heard.includes('squeak'), 'no dressing')
    }
    const c = carts.stalls.find(c => c.cart.home.p.x > 10)
    stand(c, -.194)
    tap('KeyQ')
    wait(25)
    need(c.lunch.bite.visible && c.lunch.bite.children.every(d => d.visible), 'lost the toppings')
    need(g.state.fling.marks.has('lunch') && g.state.fling.claim.total > 0, 'missed bonus')
    wait(34)
    // The furthest lever flings the next available roll past the player.
    stand(c, .117)
    tap('KeyQ')
    wait(72)
    const missed = c.grill[2].food
    need(stock(c) === 2 && !heard.includes('bite') && missed.state !== 'gone' && missed.body.translation().y < .32, 'miss')
    for (let i = 0; i < 3; i++) {
      tap('KeyQ')
      wait(36)
    }
    need(!stock(c) && heard.includes('denied') && carts.hint(g.walker.pos).includes('Sold out'), 'stock')
    town.reset()
    stand(c, -.413)
    const collider = c.grill[2].food.colliders[0], groups = collider.collisionGroups()
    tap('KeyQ')
    wait(17)
    need(collider.collisionGroups() !== groups, 'no release')
    town.reset()
    wait(50)
    need(clean(c) && collider.collisionGroups() === groups, 'reset in flight')
    stand(c, .532)
    tap('KeyQ')
    wait(20)
    town.reset()
    wait(40)
    need(clean(c) && !heard.includes('sizzle'), 'reset during jet')
    // An idle sway to the other side mustn't ruin the next catch.
    // Move along the same counter without starting a fresh claim.
    const paid = [], reward = town.site.events.reward
    town.site.events.reward = (name, amount) => {
      if (name === 'With everything') paid.push(amount)
      reward(name, amount)
    }
    stand(c, .532)
    for (const x of [.532, .825, -.194, .532, .825, -.413]) {
      g.walker.start(new T.Vector3(10.48 - x, .89, 146.219), 0, false)
      wait(33)
      tap('KeyQ')
      wait(55)
    }
    need(stock(c) === 2 && paid.length === 1 && heard.filter(e => e === 'bite').length === 2, 'second catch')
    town.reset()
    stand(c, -.413, 1.756)
    input.press('Space')
    wait(4)
    tap('KeyQ')
    wait(15)
    need(stock(c) === 4 && Math.abs(c.shade.rotation.x) > .006, 'canopy hit a lever')
    input.release('Space')
    wait(64)
    need(!c.shade.rotation.x && clean(c), 'canopy never settled')
    town.reset()
    stand(c, -.413)
    const car = town.parked.find(t => t.spec.axles)
    tap('KeyQ')
    wait(16)
    need(c.lunch.food, 'not in transit')
    car.body.setTranslation(new T.Vector3(6.83, .74, 147.31), true)
    car.body.setRotation(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI / 2), true)
    car.body.setLinvel(new T.Vector3(17, 0, 0), true)
    wait(6)
    need(c.cart.displaced && !stock(c) && c.pumps.every(p => p.sauce.state !== 'gone'), 'mid-serve crash')
    wait(50)
    need(!c.lunch.mood && !heard.includes('bite') && collider.collisionGroups() === groups, 'late catch')
    town.reset()
    stand(c, 0, 3.82)
    tap('KeyF')
    wait(6)
    rag.move(new T.Vector3(10.47, 1.12, 144.93))
    rag.launch(new T.Vector3(0, 1.86, 14.7))
    wait(34)
    const loose = [...c.grill.map(g => g.food), ...c.pumps.map(p => p.sauce)].filter(t => t.state !== 'gone')
    need(c.cart.displaced && !stock(c) && loose.length === 6 && c.pumps.every(p => !p.bottle.visible), 'missing spill')
    town.reset()
    need(carts.stalls.every(clean), 'stock not restored')
    return { catches, paid, spill: loose.length }
  })
  assert.deepEqual(errors, [])
  console.log('PASS', result)
} finally { await browser.close() }
