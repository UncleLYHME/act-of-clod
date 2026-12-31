// The weather has to do what it says on the button, and stop when asked.
import { DEPTH, rim } from '../../src/world/city/extent.ts'
import { STUDIO } from '../../src/world/layout.ts'

export default [
  {
    name: 'weather-ridge',
    js: `(() => {
      // Look at the same patch of western paint through two depths of
      // fog and from the summit. Leave out the intervening buildings.
      const { game, renderer, THREE: T } = clod
      game.sky.set('day', 'clear')
      const dome = game.scene.getObjectByName('Painted sky')
      const sky = dome.clone(), camera = clod.camera.clone(), scene = new T.Scene()
      sky.onBeforeRender = dome.onBeforeRender
      scene.add(sky)
      scene.fog = game.scene.fog.clone()
      const gl = renderer.getContext(), rgb = new Uint8Array(4)
      camera.clearViewOffset()
      camera.fov = 14
      camera.far = 2200
      camera.updateProjectionMatrix()
      const sample = (at, near, far, lamp = false) => {
        scene.fog.near = near
        scene.fog.far = far
        camera.position.set(...at)
        camera.lookAt(lamp ? camera.position.clone().add(sky.material.uniforms.sun.value) : new T.Vector3(-128, 18, -20))
        renderer.render(scene, camera)
        gl.readPixels(gl.drawingBufferWidth >> 1, gl.drawingBufferHeight >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, rgb)
        return rgb[0] + rgb[1] + rgb[2]
      }
      const field = [-42, 18, -20], peak = [1228, 57, -88]
      const clear = sample(field, 95, 520), fog = sample(field, 5, 64), far = sample(peak, 230, 1002)
      const high = sample(peak, 230, 1002, true), home = sample([0, 4, -20], 95, 520, true)
      const again = sample(field, 95, 520)
      const out = { clear, fog, far, high, home, again }
      if (clear < 80 || fog < clear + 100 || far < clear + 100 || high < 740 || home < 740 || Math.abs(clear - again) > 3)
        throw Error('lost the ridge or sun ' + JSON.stringify(out))
      const width = gl.drawingBufferWidth, row = new Uint8Array(width * 4)
      const strip = () => {
        renderer.render(scene, camera)
        gl.readPixels(0, gl.drawingBufferHeight >> 1, width, 1, gl.RGBA, gl.UNSIGNED_BYTE, row)
        return Array.from({ length: width }, (_, i) => row[i*4] + row[i*4+1] + row[i*4+2])
      }
      // Look up from the summit towards the last wedges of the ceiling.
      // Brush strokes should only be visible if we fly right up to it.
      camera.position.set(...peak)
      camera.lookAt(new T.Vector3(1212, 79, -84))
      const above = strip()
      camera.position.y = 12
      const below = strip()
      camera.position.y = 74
      const close = strip()
      const change = samples => Math.max(...samples.map((n, i) => Math.abs(n - below[i])))
      out.ceiling = [change(above), change(close)]
      if (out.ceiling[0] > 4 || out.ceiling[1] < 10) throw Error('ceiling above lookout ' + out.ceiling)
      // Scan a 40 m strip of the north wall from 17 m away. Moving
      // sideways should leave each narrow joint at the same world X.
      camera.fov = Math.atan(10 / 17) * 360 / Math.PI
      camera.aspect = 2
      camera.updateProjectionMatrix()
      const joints = (x, z = ${STUDIO.z - DEPTH}, nx = 0, nz = -1) => {
        camera.position.set(x - 17 * nx, 22, z - 17 * nz)
        camera.lookAt(new T.Vector3(x, 22, z))
        const light = strip()
        const cutoff = .89 * Math.max(...light), found = []
        for (let i = 0; i < width; i++) if (light[i] < cutoff) {
          const start = i
          while (i < width && light[i] < cutoff) ++i
          if (40 * (i - start) / width > .55) throw Error('stretched panel at ' + x)
          found.push(20 * (i + start) / width - 20)
        }
        return found
      }
      const left = joints(904), right = joints(907)
      const shared = left.filter(x => x > -16.5 && x < 19.5)
      if (left.length < 2 || right.length < 2 || Math.abs(left[1] - left[0] - 16) > .5 || !shared.length ||
        shared.some(x => !right.some(y => Math.abs(x - y - 3) <= .25))) throw Error('lost or sliding seams ' + [left, right])
      // Face the curved eastern shoulder squarely. An angular projection
      // here would leave as much as 80 m between neighbouring joints.
      const [a, b] = ${JSON.stringify([rim(60, 1), rim(61, 1)])}
      const span = Math.hypot(b.x - a.x, b.z - a.z)
      const bend = joints((a.x + b.x) / 2, (a.z + b.z) / 2, (a.z - b.z) / span, (b.x - a.x) / span)
      if (bend.length < 2 || Math.abs(bend[1] - bend[0] - 16) > 1) throw Error('stretched corner ' + bend)
      out.joints = { left, right, bend }
      return out
    })()`,
  },
  {
    name: 'weather-slide',
    js: `(() => {
      const { game, step, THREE } = clod
      // Start south of the crossing. Sliding into a tram or a van measures
      // the traffic schedule instead of the grip of the road.
      const start = 32
      const slide = (weather) => {
        if (game.state.kind !== 'menu') game.toMenu()
        game.setting({ mode: 'single', time: 'day', weather })
        bot.fling({ yaw: 0, pitch: 0.05 })
        const { traffic } = game.town.life
        traffic.most = 0
        for (const d of traffic.drivers) d.car.leave()
        const { ragdoll } = game
        ragdoll.release()
        ragdoll.move(new THREE.Vector3(0, 1.2, start))
        ragdoll.launch(new THREE.Vector3(0, 0, -11))
        step(150, 1 / 60, false)
        return start - bot.pos()[2]
      }
      // A slightly different landing changes which limbs meet the asphalt.
      const usual = (weather) => [slide(weather), slide(weather), slide(weather)].sort((a, b) => a - b)[1]
      const far = { clear: usual('clear'), rain: usual('rain'), snow: usual('snow') }
      if (!(far.rain > far.clear + 1 && far.snow > far.rain)) throw new Error('not slippery: ' + JSON.stringify(far))
      return far
    })()`,
  },
  {
    name: 'weather-storm',
    js: `(() => {
      const { game, step } = clod, sun = game.sky.sun
      game.setting({ mode: 'single', time: 'night', weather: 'storm' })
      const calm = sun.intensity
      // a hotel can take half a minute to finish falling over; a fling is called off at 80 s
      let strikes = 0, bright = 0, longest = 0
      for (let i = 0; i < 3; i++) {
        bot.fling({ yaw: 0.02 * i, pitch: 0.7 })
        const f = bot.last
        for (let n = 0; n < 4900 && game.state.kind === 'flight'; n++) { step(1, 1 / 60, false); bright = Math.max(bright, sun.intensity); longest = Math.max(longest, n) }
        if (game.state.kind === 'flight') throw new Error('a storm that never lets go')
        strikes += f.blasted
        game.toMenu()
      }
      if (!strikes || bright < calm * 1.5) throw new Error('no lightning: ' + [strikes, bright, calm])
      if (Math.abs(sun.intensity - calm) > 0.01) throw new Error('somebody left the lights on')
      game.setting({ mode: 'single', time: 'day', weather: 'clear' })
      if (game.climate.noise) throw new Error('still raining')
      return { strikes, longest }
    })()`,
  },
  {
    name: 'weather-hidden',
    js: `(async () => {
      // a hidden tab stands still, so nothing may be left sounding, and it has to come back. That it does stand still is up to tools/real.mjs
      const { game, step } = clod, { sound } = game, out = {}
      let hidden = false
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
      const turn = (away) => { hidden = away; document.dispatchEvent(new Event('visibilitychange')) }
      const level = (d) => +d.level.gain.value.toFixed(4)
      const loud = () => { const { air, tape } = sound.studio; return Math.max(...[air.rush, air.whistle, air.flap, air.rain, tape.rub, tape.hum].map(level)) }
      // by the clock of the sound, which is late on a busy machine
      const wait = async (frames) => {
        let n = 0
        for (const until = sound.live.currentTime + 1; sound.live.currentTime < until;) {
          if (++n > 1000) throw new Error('the sound never started: ' + sound.live.state)
          if (frames) step(1, 1 / 60, false)
          await new Promise((r) => setTimeout(r, 30))
        }
      }
      // what: the one that has to be heard again. The rain would cover for a wind that never came back
      const leave = async (name, what) => {
        const heard = () => level(sound.studio.air[what])
        await wait(true)
        const before = heard()
        turn(true)
        await wait(false)
        const away = loud()
        turn(false)
        document.querySelector('[data-digit="1"]')?.click()
        await wait(true)
        const back = heard()
        out[name] = { before, away, back }
        if (before < 0.03 || away > 0.001 || back < 0.03) throw new Error(name + ' ' + JSON.stringify(out[name]))
      }
      try {
        // before the first click there is nothing to turn down, and no reason to start
        const had = sound.live
        turn(true)
        turn(false)
        if (sound.live !== had) throw new Error('started by itself')
        sound.wake()
        game.setting({ mode: 'single', time: 'day', weather: 'storm' })
        await leave('menu', 'rain')
        bot.fling({ yaw: 0, pitch: 0.7 })
        await leave('flight', 'rush')
      } finally {
        delete document.hidden
        await sound.live?.close()
        sound.live = sound.studio = sound.voice = null
        // times by a clock that is gone
        sound.last.clear()
        sound.playing = []
      }
      return out
    })()`,
  },
]
