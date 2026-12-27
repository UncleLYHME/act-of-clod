// The weather has to do what it says on the button, and stop when asked.
export default [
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
