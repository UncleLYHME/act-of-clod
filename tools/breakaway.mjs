// A short pull is reversible. The next one is not. Keep playing all
// the way through taking another nozzle and relighting escaped fuel.
import { forecourt } from './forecourt.mjs'
const hz = Number(process.argv[2] ?? 60)
await forecourt(hz, async (page, shot) => {
  await page.evaluate(() => {
    const { start, need, tap, wait, input, until, g } = bay
    const { p, f } = bay.first = start({ z: -12 })
    tap()
    wait(1.36)
    input.press('KeyS')
    until(() => f.pull.load > .39, 4, 'no pull')
    const first = g.walker.pos.clone()
    wait(.19)
    need(first.distanceTo(g.walker.pos) < .08 && f.busy && !p.leak.active, 'no resistance')
    input.release('KeyS')
    wait(.48)
    need(!f.pull.load && p.held, 'load at rest')
    input.press('KeyW')
    wait(.42)
    input.release('KeyW')
    wait(.27)
    need(g.walker.pos.distanceTo(first) > .59, 'cannot back off')
    tap('KeyQ')
    input.press('KeyS')
    until(() => f.pull.load > .64, 2.1, 'no second pull')
    need(g.rig.reveal > .9 && Math.abs(p.nozzle.position.clone().project(g.camera).x) < .94, 'tug out of view')
    need(p.held && f.hint.includes('snap') && f.tricks.pouring, 'no warning')
  })
  await shot('hose-tight')
  await page.evaluate(() => {
    const { first: { p, f, tank }, input, wait, until, need, town, g } = bay
    until(() => p.leak.active, .79, 'did not tear')
    input.release('KeyS')
    const { trail } = town.station
    need(!p.held && !f.busy && !p.ready && p.intact && !trail.view.stream.visible, 'handle left in hand')
    need(!tank.litres && town.station.open && town.station.pumps.filter(p => p.ready).length === 3, 'other pump or tank affected')
    bay.separated = p.nozzle.position.clone()
    bay.here = g.walker.pos.clone()
    wait(.21)
    need(p.leak.fitting.visible && p.leak.jet.object.visible && p.leak.end.tip.distanceTo(p.nozzle.position) > 1, 'no recoil')
  })
  await shot('hose-break')
  await page.evaluate(() => {
    const { here, first: { p }, separated, wait, need, town, g } = bay
    wait(1.6)
    need(p.nozzle.position.distanceTo(separated) > .53 && p.nozzle.position.y < .25 && p.nozzle.visible, 'handle did not land')
    need(g.walker.pos.distanceTo(here) > .1 && p.leak.active, 'player still restrained')
    // Stay nearby so the shot shows both the torn end and the puddles.
    const { fuel } = town.station.trail
    bay.litres = p.sold
    bay.old = p.leak.end.tip.clone()
    need(fuel.patches.some(q => q.spray), 'spray did not wet the ground')
    g.rig.pitch = -.33
    g.rig.yaw = Math.atan2(p.outlet.x - g.walker.pos.x, g.walker.pos.z - p.outlet.z)
    wait(.65)
  })
  await shot('hose-spray')
  await page.evaluate(() => {
    const { first: { p, tank }, tap, wait, need, town, g, stand, old, litres, start } = bay
    const { fuel } = town.station.trail
    const other = town.station.pumps.find(a => a.number === 1)
    const foot = stand(other.rack.x + .57, other.rack.z, -Math.PI / 2)
    tap()
    wait(2)
    need(other.held && foot.fuel.busy && other.sold === 0, 'lost working pump')
    tap()
    wait(5.2)
    need(p.leak.active && p.sold > litres + 20 && !tank.litres && p.leak.end.tip.distanceTo(old) > .45, 'spray ran out')
    need(fuel.patches.length <= 160 && fuel.patches.filter(q => q.spray).length > 13, 'pool or no spread')
    const patch = fuel.patches.find(q => q.spray)
    town.station.trail.flash(patch.at, 0)
    wait(.13)
    need(fuel.burning && patch.started, 'jet is decorative')
    if (p.intact) g.state.fling.first(p.thing, 11)
    wait(.25)
    const last = p.sold
    wait(.4)
    need(!p.leak.active && !p.leak.fitting.visible && !p.leak.jet.object.visible && p.sold === last && !p.ready, 'leak survived pump')
    start()
    need(!fuel.patches.length && !p.leak.active && !p.sold && p.nozzle.position.equals(p.rack) && p.ready, 'reset')
  })
})
console.log('PASS at ' + hz + ' Hz. Resistance, easing off, snap while pouring, recoil, persistent spray, ignition and reset.')
