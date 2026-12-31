// Check shift changes, physical greetings, clear standing space and a return visit.
import { forecourt } from './forecourt.mjs'
import { posts } from '../src/world/city/neighbours.ts'
import { walks } from '../src/world/city/pavements.ts'

const hz = Number(process.argv[2] ?? 60)
await forecourt(hz, async (page, shot) => {
  await page.setViewportSize({ width: 996, height: 600 })
  console.log('places', await page.evaluate(spots => {
    const { g, input, wait, need, stand, town } = bay
    bot.clean()
    input.use('keys')
    g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
    g.play('roam')
    wait(.38)
    const east = town.life.east
    const shown = () => east.people.filter(n => n.actor.shown)
    const staff = name => shown().find(n => n.post?.name === name)
    need(!shown().length, 'populated the East Bank from the west')
    need(!east.clear({ x: 628.6, z: -26.23 }, 0), 'probe passed through the information desk')
    const blocked = spots.filter(p => !east.clear(p, 0))
    need(!blocked.length, 'obstacles at ' + JSON.stringify(blocked.slice(0, 10)))
    Object.assign(bay, { east, shown, staff })
    stand(631.55, -25.8, -.86)
    const reader = staff('Reader'), librarian = staff('Librarian')
    need(reader && librarian, 'missing library staff ' + shown().map(n => n.post?.name))
    bay.uniform = JSON.stringify(librarian.actor.who.look)
    return { spots: spots.length, cast: shown().length, public: shown().filter(n => n.post?.civic).length }
  }, [...posts.flatMap(p => p.stops), ...walks.corners.map(({ x, z }) => ({ x, z }))]))
  await shot('library-staff')
  console.log('walking', await page.evaluate(() => {
    const { stand, wait, shown, need, staff } = bay
    stand(664.827, -6.716, -2.36)
    need(staff('Gallery guide'), 'empty gallery')
    const walkers = shown().filter(n => n.link).map(n => [n, n.actor.at.clone()])
    wait(2.6)
    const moved = walkers.filter(([n, p]) => n.actor.up && n.actor.at.distanceTo(p) > 1.15).length
    need(moved >= 8, 'stationary ' + moved + '/' + walkers.length)
    return [moved, walkers.length]
  }))
  await shot('gallery-staff')
  for (const [label, x, z, angle, name] of [
    ['school-staff', 897.75, -58.1, -.32, 'Teacher'],
    ['park-people', 847.2, -1, 2.47, 'Birdwatcher'],
    ['market-people', 248.5, -25.3, .06, 'Market shopper'],
    ['square-fans', 344, 7.38, -.18, 'Yellow supporter'],
  ]) {
    await page.evaluate(([x, z, angle, name]) => {
      const { stand, need, staff, wait } = bay
      stand(x, z, angle)
      wait(.44)
      need(staff(name), 'missing ' + name)
    }, [x, z, angle, name])
    await shot(label)
  }
  await page.evaluate(() => {
    const { stand, staff, wait, tap, need, until } = bay
    stand(850, -1.08, Math.PI)
    const watcher = staff('Birdwatcher').actor
    wait(.61)
    tap('KeyH')
    until(() => !!watcher.reply, 1.18, 'no response from camera user')
    wait(.46)
    need(watcher.reply && watcher.fig.limbs.outL > 1.6, 'returned to filming before waving')
  })
  console.log('return', await page.evaluate(() => {
    const { g, stand, wait, shown, staff, need, tap, until } = bay
    stand(631.55, -25.8, -.86)
    const n = staff('Librarian')
    need(n && JSON.stringify(n.actor.who.look) === bay.uniform, 'new librarian on return')
    need(shown().filter(m => m.post === n.post).length === 1, 'duplicate librarian')
    stand(629.7, -27.55, -Math.PI / 2)
    const a = n.actor, facing = () => bay.town.life.company(g.walker.pos, g.walker.yaw)
    wait(.4)
    need(facing().wave === a, 'cannot wave ' + JSON.stringify([g.walker.pos, a.at, a.act, a.yaw, a.fig.prop]))
    tap('KeyH')
    until(() => !!a.reply, 1.2, 'no answer to wave')
    wait(.31)
    bay.librarian = a
    return [a.act, a.reply?.age, a.fig.limbs.outL]
  }))
  await shot('library-wave')
  await page.evaluate(() => {
    const { g, staff, stand, wait, need, librarian, tap, until, east } = bay
    wait(1.4)
    need(bay.town.life.company(g.walker.pos, g.walker.yaw).pickup === librarian, 'no lift target')
    // A large build can refuse the first attempt. Use a light build
    // for the carry check, regardless of who got the shift.
    Object.assign(librarian.who.look, { tall: 1.1, wide: 1.23, belly: .88 })
    tap('KeyG')
    until(() => g.state.fling.foot.carry?.phase === 'strain', 1.6, 'missing heavy reaction')
    wait(1)
    need(!librarian.held && librarian.up, 'lifted too much')
    Object.assign(librarian.who.look, { tall: .92, wide: .91, belly: .1 })
    tap('KeyG')
    until(() => g.moment.carrying, 2, 'no lift')
    east.fill(librarian.at.clone().set(1020, 1, 90), true)
    need(librarian.held === 'lifted' && staff('Librarian')?.actor === librarian, 'recycled the carried person')
    tap('KeyG')
    wait(2.5)
    need(!librarian.held && librarian.up, 'never let go')
    stand(6, 8)
    wait(.6)
    g.setting({ time: 'night', weather: 'clear' })
    wait(.6)
    stand(661, -28.79, -.665)
    need(staff('Desk officer') && !staff('Teacher') && !staff('Librarian') && !staff('Police officer'), 'no night shift')
  })
  await shot('night-watch')
})
