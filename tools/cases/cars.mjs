// What happens to the glass, and who was sitting behind it.
export default [
  {
    name: 'cars-land',
    js: `(() => {
      // a real landing on a real car, and then a new one in its place
      const { game } = clod, cabins = game.town.site.cabins
      game.play('single')
      clod.step(5, 1 / 60, false)
      const before = cabins.tally(), rig = [...cabins.rigs.values()].find((r) => r.thing.home.p.x === 4 && Math.abs(r.thing.home.p.z - 9) < 0.1)
      if (before.whole !== before.windows || before.people < 12) throw new Error('not ready: ' + JSON.stringify(before))
      const p = rig.thing.home.p, gone = () => rig.windows.filter((w) => w.broken >= 1).length
      const hit = bot.hunt([p.x, 1.4, p.z], () => gone() > 0)
      const cubes = game.town.site.particles.kinds.cube.mesh.count
      if (!cubes) throw new Error('no little cubes')
      const paid = bot.last.claim.lines.filter((l) => /window|Windscreen/.test(l.text)).length
      if (!paid) throw new Error('nobody paid for the glass')
      if (rig.riders.some((r) => r.who && r.fright <= 0 && r.fig.shown)) throw new Error('nobody inside noticed')
      const broken = gone()
      game.retry()
      clod.step(5, 1 / 60, false)
      const after = cabins.tally()
      if (after.whole !== after.windows) throw new Error('not mended: ' + JSON.stringify(after))
      return { ...hit, broken, cubes, paid, people: before.people }
    })()`,
  },
  {
    name: 'cars-glass',
    js: `(() => {
      // the windscreen cracks and stays, the sides go to pieces, and only near the knock
      const { game, THREE } = clod, cabins = game.town.site.cabins
      bot.fling({ yaw: 0.4, pitch: 0.7 })
      const rig = [...cabins.rigs.values()].find((r) => r.windows.length === 6 && r.thing.state === 'home' && r.thing.spec.nature !== 'moved'), t = rig.thing
      const knock = (local, speed) => {
        const at = new THREE.Vector3(...local).applyQuaternion(new THREE.Quaternion().copy(t.body.rotation())).add(t.body.translation())
        cabins.strike(t, { speed, at, v: new THREE.Vector3(0, -speed, 0), by: null })
        return rig.windows.map((w) => +w.broken.toFixed(2))
      }
      const touch = knock([0, 0.7, 0.5], 2)
      if (touch.some(Boolean)) throw new Error('broke at a touch')
      const web = knock([0, 0.64, 0.51], 5)
      if (!(web[0] > 0 && web[0] < 1) || web.slice(1).some(Boolean)) throw new Error('windscreen: ' + web)
      const side = knock([0.8, 0.6, -0.8], 6)
      if (side[0] !== web[0] || !side.slice(1).some((x) => x === 1) || side.slice(1).some((x) => x > 0 && x < 1)) throw new Error('sides: ' + side)
      const out = knock([0, 0.64, 0.51], 25)
      if (out[0] !== 1) throw new Error('windscreen still in: ' + out)
      return { web, side, out }
    })()`,
  },
  {
    name: 'cars-people',
    js: `(() => {
      // whoever drives is in the driving seat, and the one who gets out is the one who was in
      const { game } = clod, { cabins } = game.town.site
      game.play('single')
      let seen = 0
      for (let i = 0; i < 60; i++) {
        clod.step(20, 1 / 60, false)
        for (const r of cabins.rigs.values()) if (r.thing.state === 'home' && r.thing.spec.nature === 'moved' && !['Getaway van', 'The police car'].includes(r.thing.spec.name)) {
          seen++
          if (!r.riders.find((x) => x.seat.drives).who) throw new Error('nobody is driving ' + r.thing.spec.name)
        }
      }
      // Both front seats are reserved for entry in every playable car.
      // The fireworks van can have a driver but is sometimes empty.
      for (const car of game.town.parked) {
        const front = cabins.rigs.get(car).riders.slice(0, 2)
        if (front.some(r => r.who)) throw new Error('front seat occupied in ' + car.name)
      }
      const rig = [...cabins.rigs.values()].find(r => r.thing.name === 'Fireworks van')
      if (!rig || !seen) throw new Error('missing van or traffic')
      // Board a driver explicitly before asking that same person to leave.
      cabins.board(rig.thing)
      const driver = rig.riders.find(r => r.seat.drives), { who } = driver
      if (!who || cabins.out(rig.thing) !== who || driver.who) throw new Error('wrong driver')
      if (cabins.out(rig.thing)) throw new Error('got out twice')
      return { seen, parked: game.town.parked.length }
    })()`,
  },
]
