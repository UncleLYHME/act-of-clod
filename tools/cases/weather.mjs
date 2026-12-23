// The weather has to do what it says on the button, and stop when asked.
export default [
  {
    name: 'weather-slide',
    js: `(() => {
      const { game, step, THREE } = clod
      // the same shove along the road, four kinds of day
      const slide = (weather) => {
        if (game.state.kind !== 'menu') game.toMenu()
        game.setting({ mode: 'single', time: 'day', weather })
        bot.fling({ yaw: 0, pitch: 0.05 })
        const { ragdoll } = game
        ragdoll.release()
        ragdoll.move(new THREE.Vector3(0, 1.2, 2))
        ragdoll.launch(new THREE.Vector3(0, 0, -11))
        step(150, 1 / 60, false)
        return Math.abs(bot.pos()[2] - 2)
      }
      // the middle one of three: now and then somebody is in the way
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
]
