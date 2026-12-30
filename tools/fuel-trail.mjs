// node tools/fuel-trail.mjs [60] — the same hose supplies a trail and a tank.
import { forecourt } from './forecourt.mjs'

const hz = Number(process.argv[2] ?? 60)
await forecourt(hz, async (page, shot) => {
  await page.evaluate(() => {
    const { start, tap, wait, move, need, g, input, town } = bay
    const trail = town.station.trail
    const take = (options = {}, use = tap) => {
      const stop = start({ z: -13, ...options })
      need(!trail.fuel.patches.length && !trail.fuel.burning && !trail.view.paint.mesh.visible, 'town reset left fuel')
      use()
      wait(1.25)
      need(stop.f.pour === 'Pour' && !stop.f.tricks.canLight, 'cannot pour or offered to light dry ground')
      return stop
    }
    bay.take = take
    const { f, p, tank, foot } = bay.test = take()
    g.rig.pitch = -.47
    move('KeyS', .53)
    tap('KeyQ')
    wait(.5)
    need(trail.fuel.patches.length === 1 && p.sold > .5 && tank.empty && f.pour === 'Stop', 'no puddle or charged the tank')
    need(trail.view.stream.visible && !foot.smack.busy && !foot.drive.car, 'no jet or smack through nozzle')
    tap('KeyX')
    need(!trail.fuel.burning && !foot.smack.busy, 'lit while pouring')
    input.press('KeyA')
    wait(.87)
  })
  await shot('trail-pour')
  await page.evaluate(() => {
    const { g, input, move, need, tap, wait, town, test: { p, f } } = bay
    const { fuel, view } = town.station.trail
    input.release('KeyA')
    wait(.2)
    tap('MouseLeft')
    wait(.41)
    const first = bay.first = [...fuel.patches], reading = p.sold
    need(first.length > 7 && f.tricks.canLight && !view.stream.visible && view.paint.mesh.visible, 'broken pour or no light')
    move('KeyA', .65)
    need(!f.tricks.canLight && p.sold === reading, 'dry gap had a light prompt or consumed fuel')
    tap('KeyQ')
    move('KeyA', .47)
    tap('KeyQ')
    wait(5.4)
    need(fuel.patches.length > first.length + 3 && f.tricks.canLight && !fuel.burning, 'no second stroke')
    need(document.querySelector('.keys').textContent.includes('Light trail'), 'fuel controls faded')
    need(p.held && !g.guide.recovery.offer && !f.action, 'can drop nozzle from afar')
    const { people } = town.life.streets
    const end = fuel.patches.at(-1).at
    const witness = (c, dx) => {
      c.feet.reset()
      c.actor.cast(c.actor.who, end.clone().setY(g.walker.pos.y).setX(end.x - dx), Math.PI / 2, 'Onlooker')
      c.mind = { kind: 'idle', act: 'stand', left: 10, prop: null }
      c.think = 10
      return c
    }
    const close = witness(people[0], 2.4), far = witness(people[1], 8)
    wait(.15)
    need(close.mind.kind === 'idle' && far.mind.kind === 'idle', 'panic before ignition')
    tap('KeyX')
    need(f.tricks.striking && !fuel.burning, 'lit before the boot arrived')
    wait(.83)
    need(fuel.burning && view.fire.visible && view.glow.visible && town.busy, 'no fire in the world')
    need(close.mind.kind === 'flee' && far.mind.kind === 'idle', 'bystanders ignored a fire or fled too soon')
  })
  await shot('trail-light')
  await page.evaluate(() => {
    const { first, g, need, wait, tap, move, start, town, test: { f, p, tank } } = bay
    const { fuel, view } = town.station.trail
    wait(3.7)
    need(!fuel.burning && !view.glow.visible && !view.fire.visible && !f.tricks.canLight, 'expired flames or spent patch still live')
    need(first.every(p => p.lit === Infinity) && fuel.patches.slice(first.length).every(p => p.started), 'crossed a gap or stopped short')
    need(p.held && tank.empty && !g.state.fling.blasted && town.station.pumps.every(p => p.intact), 'a dry pump blew up')
    // Back to the very first end of the line, then relight during a real town reset.
    move('KeyD', 1.53)
    wait(.28)
    need(f.tricks.canLight, 'cannot come back for a separate stroke')
    tap('KeyX')
    wait(.6)
    need(fuel.burning && first.some(p => p.started), 'did not start from other end')
    g.play('roam')
    wait(.23)
    need(!p.held && !p.sold && !fuel.burning && !fuel.patches.length && !view.fire.visible &&
      !view.paint.mesh.visible && !view.glow.visible && !view.stream.visible, 'flame or fuel leaked through restart')
    // Pour some, fill a little and hang the handle back up. The sale
    // includes both. The amount added to the tank must count only one.
    const current = bay.mixed = start()
    tap()
    wait(1.25)
    tap('KeyQ')
    wait(.61)
    tap('KeyQ')
    const poured = current.p.sold
    move('KeyS', .43)
    need(current.f.action === 'Fill' && poured > 0, 'lost filler after pouring')
    tap()
    wait(1.48)
    tap('KeyQ')
    need(current.f.action === 'Stop' && !current.f.pour && !view.stream.visible, 'poured out of the cap')
    tap()
    wait(.6)
    need(current.f.hint.includes(current.tank.litres.toFixed(1) + ' L added') &&
      Math.abs(current.p.sold - poured - current.tank.litres) < .0001, 'puddle counted in tank')
    move('KeyW', .38)
    tap()
    wait(1.25)
    need(current.p.ready && !current.f.busy && current.f.tricks.canLight && fuel.patches.length > 0, 'hang-up erased spill')
    tap('KeyX')
    wait(.66)
    const fling = g.state.fling
    need(!current.p.intact && fling.claim.touched.has(current.p.thing.id) && fling.claim.total > 0, 'no credit for pump')
    wait(1.36)
    need(fling.blasted > 0 && fling.claim.bestChain > 1, 'no chain from lit pump')
  })
  await shot('trail-chain')
  await page.evaluate(() => {
    const { take, wait, move, tap, need, town, g, pad, pressB, T } = bay
    const { fuel, view } = town.station.trail
    const gamepad = take({ device: 'pad', pump: 3 }, pressB)
    const press = n => {
      pad.buttons[n].pressed = true
      wait()
      pad.buttons[n].pressed = false
      wait()
    }
    move('KeyS', .61)
    press(4)
    wait(.32)
    move('KeyD', .49)
    press(4)
    wait(.24)
    need(gamepad.f.tricks.canLight && gamepad.p.held && !gamepad.foot.smack.busy, 'pad LB')
    press(11)
    wait(.73)
    need(fuel.burning && !gamepad.foot.smack.busy, 'pad RS did not light')
    // Roll a braked hatchback towards the same line twice. At the
    // lower speed it stops short. At the higher speed a wheel crosses.
    for (const speed of [6.5, 9.6]) {
      const { car, p } = take({ z: -26.92, yaw: 0, fuel: 8 })
      const fling = g.state.fling
      move('KeyS', .58)
      tap('KeyQ')
      wait(.46)
      move('KeyS', .86)
      tap('KeyQ')
      wait(.32)
      tap('KeyX')
      wait(.79)
      bay.input.press('KeyS')
      wait(.22)
      need(fuel.burning && !car.spec.burning() && !fling.claim.touched.has(car.id), 'car lit before contact')
      car.body.setLinvel({ x: 0, y: 0, z: speed }, true)
      wait(.23)
      bay.input.release('KeyS')
      wait(.53)
      need(p.held && !fling.blasted, 'car hit player or skipped ignition delay')
      need(car.spec.burning() === (speed > 8) && fling.claim.touched.has(car.id) === (speed > 8), 'car crossed at ' + speed)
      wait(1.53)
      need(!!fling.blasted === (speed > 8), 'wrong car exploded')
    }
    const lost = take()
    tap('KeyQ')
    wait(.4)
    const sale = lost.p.sold
    need(view.stream.visible && sale > 0, 'no flow before break')
    g.state.fling.first(lost.p.thing, 9)
    wait(.15)
    need(!lost.f.busy && !view.stream.visible && lost.p.sold === sale && !lost.p.nozzle.visible, 'broken pump kept pouring')
    wait(.95)
    need(fuel.burning && fuel.patches.some(p => p.started && p.mine), 'pump blast left the spill unlit')
    // Ignite through the world's accident path while the claimant is
    // innocent. Carry that attribution through the pump's delayed blast.
    const other = take()
    tap('KeyQ')
    wait(.64)
    tap('KeyQ')
    wait(.35)
    const fling = g.state.fling
    town.site.events.unprompted(() => town.station.trail.flash(fuel.patches[0].at, .3))
    wait(.4)
    need(!other.p.intact && !fling.claim.touched.has(other.p.thing.id), 'billed for an accident')
    wait(1.25)
    need(!fling.blasted, 'delayed unprompted blast became ours')
    // The tantrum starts below the chest. When the player is lying
    // down, that puts the blast origin inside the pavement itself.
    const down = take()
    move('KeyS', 1.23)
    tap('KeyQ')
    wait(.55)
    tap('KeyQ')
    wait(.34)
    const fallen = g.state.fling
    fallen.flatten()
    wait(.67)
    const at = g.ragdoll.position(new T.Vector3())
    need(!down.p.held && fallen.canTantrum && at.y < .8 && !fuel.burning, 'not down beside a wet patch')
    tap('KeyF')
    wait(.16)
    need(fallen.blasted && fuel.burning && fuel.patches[0].mine, 'tantrum blocked by the paving')
  })

  const button = name => page.locator('.thumb.' + name)
  for (const [width, height] of [[320, 568], [568, 320]]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => {
      const { start, buttons, need } = bay
      bay.phone = start({ device: 'touch', z: -13 })
      need(!buttons().some(b => ['Pour', 'Light'].includes(b)), 'dry touch action')
    })
    await button('board').tap()
    await page.evaluate(() => {
      const { wait, move, need, buttons } = bay
      wait(1.3)
      move('KeyS', .6)
      need(buttons().includes('Pour') && !buttons().includes('Return'), 'touch away from rack')
    })
    await button('smack').tap()
    await page.evaluate(() => {
      const { wait, move, need, buttons } = bay
      wait(.41)
      move('KeyD', .94)
      need(buttons().includes('Stop') && !buttons().some(b => /Light|Smack|Kick|Jump|Gas|Exit|Hook/.test(b)), 'touch pouring')
    })
    await button('smack').tap()
    await page.evaluate(() => {
      const { wait, need, buttons } = bay
      wait(.52)
      need(buttons().includes('Light') && buttons().includes('Pour'), 'light action not shown')
    })
    await shot('trail-ready-' + width)
    await button('kick').tap()
    await page.evaluate(() => {
      bay.wait(1.17)
      bay.need(bay.town.station.trail.fuel.burning && bay.phone.p.held, 'touch did not ignite')
    })
    await shot('trail-burning-' + width)
  }
})
console.log('PASS at ' + hz + ' Hz. Pour, meter, gap, spark, reset, pump, rolling cars, attribution, pad and phone.')
