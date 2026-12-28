// The same timing window by hand at 30, 60 and 120 Hz. Get there
// under normal movement controls and sample the pointer on input.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'
import { STRIKER } from '../src/world/fair/striker.ts'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 980, height: 564 })
try {
  const result = await page.evaluate(({ x, z, target, rise, rail, marks }) => {
    bot.clean()
    const { game: g, input, step, camera, THREE: T } = clod
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    const { striker } = g.town, { run, cursor } = striker, foot = g.walker
    const sound = g.sound.play.bind(g.sound), { events } = striker.s, pay = events.reward
    const bonuses = [], bells = []
    events.reward = (title, amount) => { if (title === 'Strong arm') bonuses.push(amount); pay(title, amount) }
    g.sound.play = (effect, cue) => { if (effect === 'toll') bells.push(cue.at.y); sound(effect, cue) }
    let hz = 60
    const wait = (n = 1) => step(n, 1 / hz, false)
    const need = (ok, msg) => {
      if (!ok) throw Error(msg + ' ' + JSON.stringify({ hz, hero: foot.pos, feet: foot.floor?.name,
        y: run.y, best: run.best, score: run.score, bells, bonuses, pointer: cursor.position.x }))
    }
    const smack = () => { input.press('KeyQ'); input.release('KeyQ') }
    const near = () => run.pointer(striker.dial)
    const align = (f) => {
      for (let j = 0; j < hz * 4; j++) {
        if (f(near())) return
        wait()
      }
      need(false, 'cannot time a smack')
    }
    const round = (win) => {
      // A late hit on green would miss if judged on contact.
      align(v => win ? v > target - .084 && v < target : v < -.895)
      const pressed = cursor.position.x, hits = bells.length
      smack()
      let latched = false, peak = 0, shake = 0, bar = 0
      for (let j = 0; j < hz * 2; j++) {
        wait()
        if (latched && !run.busy) break
        latched ||= run.busy
        need(Math.abs(pressed - cursor.position.x) < .001, 'pointer jumped while the arm was winding up')
        need(!run.busy || j / hz > .12, 'launched before hand contact')
        peak = Math.max(run.y, peak)
        bar = Math.max(run.lever, bar)
        shake = Math.max(shake, Math.abs(run.gong))
      }
      need(latched && !run.busy && bar > .43 && run.score > 0 && run.y === 0, 'failed to reset')
      need(win ? shake > .23 && peak > rise - .14 && run.score === marks : !shake && peak < rise && run.score < marks, 'bad peak')
      need(bells.length === hits + Number(win), 'clapper hit count')
      return run.score
    }
    wait(8)
    g.stroll(new T.Vector3(x, .09, z - 7.25), Math.PI, false, () => {})
    wait(31)
    input.press('KeyW')
    wait(103)
    input.release('KeyW')
    wait(39)
    need(foot.floor?.name === 'High striker' && striker.hint(foot.pos) === 'Smack on green', 'missed the pad')
    camera.updateMatrixWorld()
    for (const p of [new T.Vector3(x, rail + rise, z - .377), new T.Vector3(x, .95, z - 1)]) {
      p.project(camera)
      need(Math.abs(p.x) < .8 && Math.abs(p.y) < .93, 'striker out of frame')
    }
    // Same rig, portrait canvas. Neither hand nor bell can go off screen.
    const aspect = camera.aspect
    camera.aspect = .53
    camera.updateProjectionMatrix()
    wait(65)
    camera.updateMatrixWorld()
    for (const p of [new T.Vector3(x, rail + rise, z - .377), new T.Vector3(x, .95, z - 1)]) {
      p.project(camera)
      need(Math.abs(p.x) < .93 && Math.abs(p.y) < .95, 'striker out of frame in portrait')
    }
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    wait(63)
    const scores = [round(false), round(true)]
    hz = 30
    scores.push(round(false), round(true))
    hz = 120
    scores.push(round(true))
    need(bonuses.join() === '2000' && run.best === marks, 'repeat prize or missed best')
    g.stroll(new T.Vector3(x, .09, z - 2.536), Math.PI, false, () => {})
    wait(16)
    smack()
    wait(87)
    need(!run.busy && !run.y && bells.length === 3, 'phantom contact')
    g.stroll(new T.Vector3(x, .1, z - 3), Math.PI, false, () => {})
    wait(20)
    input.press('KeyW')
    wait(84)
    input.release('KeyW')
    wait(12)
    // Looking up at the bell puts the player's palm on the upper rim.
    g.rig.pitch = .37
    g.rig.idle = 0
    smack()
    wait(38)
    need(run.busy && run.y > 0, 'looking up at the bell missed the pad')
    g.town.reset()
    wait()
    need(!run.busy && !run.y && !run.best && !run.score && !striker.peak.visible, 'stale score')
    return { scores, bells, bonuses }
  }, STRIKER)
  assert.deepEqual(errors, [])
  console.log('PASS', result)
} finally { await browser.close() }
