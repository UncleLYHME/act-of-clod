// Drive both directions over each deck and run the pedestrian approaches.
// Keep other road users off the test lane so any bump comes from the road.
import { visitCustoms } from './visit-customs.mjs'
import { BRIDGES } from '../src/world/city/avenues.ts'

const hz = Number(process.argv[2] ?? 60)
await visitCustoms(hz, async ({ page, shot }) => {
  await page.evaluate(() => {
    bay.visit()
    const { need, wait, drive, car, park, input, g, hz } = bay
    bay.cross = (z, side) => {
      const lane = z - side * 1.94
      park(car, side > 0 ? 88 : 242, lane, side * Math.PI / 2)
      wait(.42)
      const sample = []
      let pitch = 0, speed = 0, air = 0, lift = 0, drift = 0
      input.press('KeyW')
      for (let i = 0; i < hz * 14; i++) {
        wait()
        const p = car.body.translation(), v = car.body.linvel()
        if (i % Math.round(hz / 5) === 0) sample.push([p.x, p.y, p.z, v.x].map(n => +n.toFixed(2)))
        pitch = Math.max(pitch, Math.abs(car.body.angvel().z))
        speed = Math.max(speed, Math.abs(v.x))
        air = Math.max(air, drive.hung)
        lift = Math.max(lift, p.y)
        drift = Math.max(drift, Math.abs(p.z - lane))
        if ((p.x - (side > 0 ? 242 : 88)) * side > 0 || drive.car !== car) break
      }
      input.release('KeyW')
      const { x } = car.body.translation()
      const evidence = JSON.stringify({ z, side, air, lift, pitch, drift, speed, sample })
      need(drive.car === car && (x - (side > 0 ? 242 : 88)) * side > 0, 'lost the road ' + evidence)
      need(lift > 3 && lift < 4.2 && air < .11 && drift < .95 && speed > 15, 'rough crossing ' + evidence)
      clod.step(0)
      need(Math.abs(g.camera.position.x - x) < 20, 'chase camera left behind')
      return { z, side, air, lift, drift, speed }
    }
  })
  for (const z of BRIDGES) for (const side of [1, -1])
    console.log('drive', await page.evaluate(([z, side]) => bay.cross(z, side), [z, side]))
  if (process.env.DRIVE_ONLY) return
  await page.evaluate(() => {
    const { start, input, g, stand, need, wait, hz } = bay
    start()
    bay.walk = (z, side) => {
      const at = z - side * 4.95
      stand(side > 0 ? 101 : 233, at, side * Math.PI / 2)
      input.press('KeyW')
      input.press('ShiftLeft')
      let lift = 0
      for (let i = 0; i < 34 * hz; ++i) {
        wait()
        const p = g.walker.pos
        lift = Math.max(lift, p.y)
        if ((p.x - (side > 0 ? 229 : 105)) * side > 0) break
      }
      input.release('ShiftLeft')
      input.release('KeyW')
      const p = g.walker.pos
      need((p.x - (side > 0 ? 229 : 105)) * side > 0 && Math.abs(p.z - at) < .48 && lift > 3,
        'pavement blocked ' + JSON.stringify({ z, side, p, lift }))
      return { z, side, lift }
    }
  })
  for (const z of BRIDGES) for (const side of [1, -1]) {
    console.log('walk', await page.evaluate(([z, side]) => bay.walk(z, side), [z, side]))
    if (side < 0) await shot('bridge-' + z)
  }
})
