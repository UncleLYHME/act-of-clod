import { forecourt } from './forecourt.mjs'

const hz = Number(process.argv[2] ?? 60)
await forecourt(hz, async (page, shot) => {
  await page.setViewportSize({ width: 953, height: 570 })
  await page.evaluate(() => {
    const { g, input, stand, wait, town, hz } = bay
    bot.clean()
    g.setting({ time: 'day', weather: 'clear' })
    input.use('keys')
    g.play('roam')
    wait(.42)
    bay.shuttle = town.east.shuttle
    bay.foot = stand(213.4, -67, -1.484)
    wait(.32)
    bay.log = () => [g.walker.pos, g.walker.underfoot?.name, g.rig.heading, bay.shuttle.route.position, bay.shuttle.route.stopped]
    bay.go = (heading, ready, seconds, label) => {
      g.rig.onFoot(g.walker.pos, heading)
      wait(.22)
      input.press('KeyW')
      for (let i = 0; i < seconds * hz && !ready(); ++i) wait()
      input.release('KeyW')
      bay.need(ready(), label + ' ' + JSON.stringify(bay.log()))
      wait(.35)
    }
  })
  await shot('landing')
  console.log(await page.evaluate(() => {
    const { go, g, need, shuttle, wait } = bay
    go(-Math.PI / 2, () => g.walker.pos.x < 188.38, 10, 'east ramp')
    need(g.walker.pos.y > 1.9, 'below jetty ' + JSON.stringify(bay.log()))
    wait(.22)
    return [g.walker.pos, shuttle.route.position]
  }))
  await shot('pier')
  console.log(await page.evaluate(() => {
    const { go, g, need, shuttle } = bay
    go(0, () => g.walker.pos.z < -69.56, 3.5, 'boarding')
    need(g.walker.underfoot === shuttle.boat, 'missed deck ' + JSON.stringify(bay.log()))
    return bay.log()
  }))
  await shot('across')
  console.log(await page.evaluate(() => {
    const { go, g, wait, shuttle, need, until } = bay
    const r = shuttle.route
    until(() => r.moving, 3.3, 'not moving')
    wait(5)
    need(g.walker.underfoot === shuttle.boat && Math.abs(g.walker.pos.x - r.position) < .56,
      'not riding ' + JSON.stringify(bay.log()))
    until(() => !r.moving, 8, 'missed dock')
    need(r.bank === -1 && g.walker.pos.x < 146.6 && g.walker.pos.y > 1.9, 'west pier ' + JSON.stringify(bay.log()))
    go(Math.PI, () => g.walker.pos.z > -67.49, 3, 'walk ashore')
    go(-Math.PI / 2, () => g.walker.pos.x < 124, 9, 'west ramp')
    return bay.log()
  }))
  await shot('embankment')
  await page.evaluate(() => {
    const { stand, need, wait, until, tap, shuttle } = bay
    const { route: r } = shuttle
    const foot = stand(202.98, -68.76, -Math.PI / 2)
    bay.foot = foot
    need(foot.visit.focus?.machine?.verb === 'Call', 'no call prompt ' + JSON.stringify(bay.log()))
    tap()
    until(() => r.moving, 3.2, 'did not leave when called')
    wait(2)
    need(!foot.visit.focus?.machine?.verb, 'repeat calls')
  })
  await shot('summon')
  await page.evaluate(() => {
    const { g, go, tap, wait, until, need, shuttle, foot } = bay
    const r = shuttle.route
    until(() => !r.moving, 11, 'empty taxi did not arrive')
    need(r.bank === 1 && !foot.visit.focus?.machine?.verb, 'call box remained on')
    go(Math.PI, () => g.walker.pos.z >= -67.14, 2, 'reach east path')
    go(-Math.PI / 2, () => g.walker.pos.x < 188.38, 7, 'return to pier')
    go(0, () => g.walker.pos.z < -69.8, 3, 'boarding again')
    go(-Math.PI / 2, () => g.walker.pos.x < r.position - 1.74, 2, 'step into aisle')
    g.rig.onFoot(g.walker.pos, 0)
    wait(.17)
    const seat = foot.visit.focus
    // A knock loud enough to register on a claim need not break the boat.
    g.state.fling.first(shuttle.boat, 7)
    wait(.08)
    need(foot.visit.focus === seat && seat?.thing === shuttle.boat && seat.kind === 'seat', 'no boat seat ' + JSON.stringify(bay.log()))
    tap()
    wait(2.3)
    need(foot.sitting?.settled && r.position < 187.5 && !r.stopped, 'rider stopped taxi ' + JSON.stringify(bay.log()))
    need(g.walker.pos.distanceTo(seat.at) < .12, 'slipped off seat')
  })
  await shot('passenger')
  await page.evaluate(() => {
    const { g, tap, wait, until, need, shuttle, foot } = bay
    const r = shuttle.route
    wait(2)
    need(Math.abs(g.walker.pos.x - r.position + 1.95) < .01, 'left seat in transit')
    tap()
    wait(1.37)
    need(!foot.sitting && g.walker.underfoot === shuttle.boat, 'cannot rise ' + JSON.stringify(bay.log()))
    until(() => !r.moving, 10, 'not moored')
    need(r.bank === -1 && g.walker.underfoot === shuttle.boat, 'failed to land')
    until(() => r.moving, 7, 'return leg')
    until(() => !r.moving, 14, 'did not return east')
    need(r.bank === 1 && g.walker.underfoot === shuttle.boat, 'lost on return')
    g.rig.onFoot(g.walker.pos, Math.PI)
    wait(.28)
    need(foot.visit.focus?.thing === shuttle.boat, 'missing seat on return')
    tap()
    wait(1)
    need(foot.sitting?.settled, 'cannot sit while moored')
    tap()
    wait(.8)
    need(!foot.sitting && g.walker.underfoot === shuttle.boat, 'cannot get up after landing')
    const caller = bay.stand(131.08, -68.76, Math.PI / 2)
    need(caller.visit.focus?.machine?.verb === 'Call', 'west call panel')
    tap()
    until(() => r.moving, 4, 'west call ignored')
    shuttle.boat.loosen()
    wait(.28)
    need(!r.moving && r.call(1) === 'closed', 'wreck still operating')
    g.town.reset()
    wait(.28)
    need(r.bank === 1 && shuttle.boat.state === 'home' && !r.stopped, 'boat missing after reset')
    const trip = bay.stand(188.14, -67, 0)
    g.walker.start(new bay.T.Vector3(189.95, 1.09, -69.94), Math.PI, false)
    g.rig.onFoot(g.walker.pos, 0)
    wait(.32)
    const seat = trip.visit.focus
    need(seat?.thing === shuttle.boat, 'missing bench after reset')
    tap()
    wait(4)
    need(trip.sitting?.settled && r.moving, 'not on way')
    const x = r.position
    g.state.fling.claim.feat('Taxi check', 32)
    g.retry()
    wait(2.25)
    const hips = g.ragdoll.limbs.pelvis.body.translation()
    need(g.state.kind === 'claim' && r.position < x - 3, 'no claim in transit')
    need(Math.abs(hips.x - seat.at.x) < .015 && Math.abs(hips.y - seat.at.y - .106) < .015, 'passenger left behind in claim')
  })
  console.log('Both banks, ramps, shore call and seating OK at', hz)
})
