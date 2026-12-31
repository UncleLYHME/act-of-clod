// Start shifts at the real driver's door. Only the distance between
// stops is skipped here. --drive in the longer tests covers the roads.
import { forecourt } from './forecourt.mjs'

await forecourt(Number(process.argv[2] ?? 60), async (page, shot) => {
  await page.setViewportSize({ width: 1024, height: 592 })
  await page.evaluate(() => {
    const { g, town, T, stand, need, wait, tap, until, park } = bay
    const { taxi, ices, post } = town.districts, { guide } = g
    const start = (car, job) => {
      bot.clean()
      g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
      g.play('roam')
      town.life.wild = false
      town.life.traffic.most = 0
      for (const d of town.life.traffic.drivers) d.car.leave()
      wait(.5)
      const p = job.destinationFor(null, car.home.p).clone()
      const dir = new T.Vector3(1, 0, 0).applyQuaternion(car.body.rotation())
      const { drive } = stand(p.x, p.z, Math.atan2(dir.x, -dir.z))
      need(drive.nearby === car, 'missed handle for ' + car.name)
      tap('KeyC')
      bot.transfer(true)
      wait(.5)
      need(drive.car === car && guide.vehicle === car && guide.driveUp, 'missed driver seat')
    }
    bay.pickup = i => {
      const cabs = town.parked.filter(c => c.spec.axles?.meter && c.home.p.x > 200)
      const car = cabs[i]
      start(car, taxi)
      const point = car.body.translation()
      const near = [...taxi.riders.keys()].sort((a, b) => a.aim.distanceTo(point) - b.aim.distanceTo(point))[0]
      need(guide.target?.symbol === 'taxi' && taxi.current === near && near.street && guide.trail.metres > 0, 'distant pickup')
      const door = car.spec.axles.doors.find(d => d.side > 0)
      const seat = town.site.cabins.rigs.get(car).riders[1]
      const who = taxi.riders.get(near).actor.who
      park(car, near.x, near.z, near.yaw)
      until(() => taxi.serviceBay === near, 1.5, 'missed bay')
      tap('KeyF')
      until(() => door.angle > .9, 3.5, 'door stayed closed')
      wait(.25)
      bay.finish = () => {
        until(() => !taxi.busy, 4, 'never closed door')
        need(seat.who === who && taxi.hired === car && taxi.current !== near && !door.angle && guide.trail.metres > 0,
          'wrong passenger or route')
        return [near.name, taxi.current.name]
      }
    }
    bay.cone = () => {
      start(ices.van, ices)
      const stop = [...ices.buyers.keys()].find(r => r.name === 'Splash Park')
      park(ices.van, stop.x, stop.z, stop.yaw)
      until(() => ices.serviceBay === stop, 2, 'no serving window')
      tap('KeyF')
      until(() => ices.scoop.visible && ices.shop.shutters[1].rotation.x, 3, 'missing soft serve')
      wait(.48)
      bay.finish = () => {
        until(() => !ices.serving, 5, 'order never filled')
        need(ices.buyers.get(stop).fig.prop === 'cornet' && ices.progress === '1/4', 'lost cone')
      }
    }
    bay.box = () => {
      start(post.van, post)
      for (const b of post.boxes.slice(0, 10)) {
        need(post.current === b, 'wrong number')
        if (b !== post.boxes[0]) park(post.van, b.aim.x, b.aim.z, Math.atan2(b.out.z, -b.out.x))
        wait(.66)
        until(() => post.atStop, 1, 'missed stop ' + b.name)
        tap('KeyF')
        until(() => post.firing, .3, 'no mail at ' + b.name + ' · ' + document.querySelector('.tally').textContent)
        if (b === post.boxes[9]) {
          wait(.47)
          need(post.letters.every(l => l.visible), 'no letters')
          bay.finish = () => {
            until(() => !post.firing && b.tick.visible, 2, 'no collection')
            need(b.tick.visible && post.progress === 'Round 2 · 5/5', 'plate or payment')
          }
        } else until(() => !post.firing, 2, 'stuck flap')
      }
    }
  })
  const checkMap = async job => {
    await page.keyboard.press('m')
    const note = await page.evaluate(job => {
      const { g, town, wait, need } = bay
      wait(.12)
      const stop = town.districts[job].current
      const pinned = document.querySelector('.city-map .directory [aria-pressed=true] em')
      need(g.guide.target?.symbol === job && stop && pinned?.textContent === 'Next · ' + stop.name,
        'lost the next ' + job + ' stop on the city map ' + [pinned?.textContent, stop?.name])
      need(g.guide.driveUp && g.guide.trail, 'missing directions to ' + stop.name)
      return pinned.textContent
    }, job)
    await shot('jobs-' + job)
    await page.keyboard.press('m')
    await page.evaluate(() => bay.wait(.18))
    console.log(job, note)
  }
  for (const i of [0, 1]) {
    await page.evaluate(i => bay.pickup(i), i)
    await shot('city-boarding-' + i)
    console.log(await page.evaluate(() => bay.finish()))
    await checkMap('taxi')
  }
  for (const item of ['cone', 'box']) {
    await page.evaluate(item => bay[item](), item)
    await shot('city-' + item)
    await page.evaluate(() => bay.finish())
    await checkMap(item === 'cone' ? 'ices' : 'post')
  }
})
