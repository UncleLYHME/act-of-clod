// A blast in reach of both the coach and a street-level lift. Neither
// should turn into loose debris and leave doors opening onto empty space.
import { forecourt } from './forecourt.mjs'
import { rider } from './rail-rider.mjs'

await forecourt(60, async page => {
  await rider(page)
  console.log('blast', await page.evaluate(() => {
    const { p, w, g, main, T, lines, wait, until, walk, stand, need } = bay
    const lift = main.platforms[0].lift, { x, z } = lines[0].stops[0].lift
    const blast = new T.Vector3(x, 4, z - 3.48)
    const f = g.state.fling, n = f.blasted
    f.explode(blast, .55)
    wait(.51)
    need(f.blasted > n, 'no blast')
    const cars = [main.body, lift.body]
    for (const car of cars) {
      need(car.home.p.distanceTo(blast) < 11, 'blast missed ' + car.name)
      need(car.state === 'home' && car.body.isKinematic(), car.name + ' detached at ' + car.state)
    }
    stand(x, z - 3, Math.PI)
    walk(x, z)
    until(() => lift.floor === 1 && lift.door === 1, 7, 'no upper landing')
    need(w.underfoot === lift.body && Math.abs(lift.body.body.translation().y - lines[0].floor) < .01,
      'lift opened into empty shaft')
    walk(x, z - 3.1)
    bay.board(main, 0)
    walk(x, lines[0].axis)
    until(() => main.run.position > x + 15, 12, 'train never left')
    need(w.underfoot === main.body && main.aboard(p) && Math.abs(p.x - main.body.body.translation().x) < .5,
      'train departed without the coach')
    return cars.map(o => o.name)
  }))
})
