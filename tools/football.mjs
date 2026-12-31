// Play from the centre spot with normal inputs. Then shoot from out of
// bounds, knock down a frame and have the town score without the player.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'
import { FIELD, SCHOOL_FIELD } from '../src/world/football.ts'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 960, height: 540 })
try {
  const field = process.argv.includes('school') ? { ...FIELD, ...SCHOOL_FIELD } : { ...FIELD, x: 0 }
  const report = await page.evaluate(({ z, length, x: centre }) => {
    const { game: g, input, step, THREE: T } = clod, w = g.walker, pitch = centre ? g.town.schoolPitch : g.town.pitch, ball = pitch.ball
    const advance = (n = 1) => step(n, 1 / 60, false)
    const tap = code => { input.press(code); input.release(code) }
    const need = (ok, text) => { if (!ok) throw Error(text + ' ' + JSON.stringify({ at: w.pos, ball: ball.body.translation(), score: pitch.score })) }
    const start = (x, side, bias = 0, at = z) => {
      g.stroll(new T.Vector3(centre + x, .03, at), side * Math.PI / 2 + bias, false, () => {})
      advance(42)
      return g.state.fling
    }
    const score = () => pitch.score.join('–')
    const where = () => new T.Vector3().copy(ball.body.translation())
    const sounds = [], play = g.sound.play.bind(g.sound)
    g.sound.play = (k, c) => { if (k === 'roar' || k === 'kick' || k === 'whistle') sounds.push(k); play(k, c) }
    bot.clean()
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    advance(8)
    const results = []
    const left = start(-3.32, 1)
    input.press('KeyW')
    advance(42)
    input.release('KeyW')
    advance(20)
    need(left.foot.aim(g.rig.heading) !== undefined, 'cannot line up from a walk')
    const here = where()
    tap('KeyQ')
    advance(8)
    need(left.foot.smack.boot && where().distanceTo(here) < .02 && !left.foot.smack.reach, 'no wind-up')
    tap('KeyQ')
    advance(6)
    need(ball.body.linvel().x > 16 && Math.abs(ball.body.linvel().z) < .32, 'bad shot')
    advance(68)
    need(score() === '1–0' && left.marks.has('goal'), 'no score')
    if (centre) need(g.town.pitch.score.every(n => !n) && !g.town.pitch.guide.visible, 'played on both pitches')
    else need(pitch.fans.some(f => f.act === 'cheer') && pitch.fans.some(f => f.act === 'slump'), 'nobody noticed')
    need(sounds.includes('kick') && sounds.includes('whistle') && sounds.includes('roar'), 'quiet goal')
    need(left.claim.total >= 2500 && !left.claim.hurt.size, 'wrong claim')
    results.push([score(), left.claim.total])
    advance(159)
    need(pitch.inPlay && where().distanceTo(here) < .04, 'no restart')
    const before = left.claim.total
    tap('KeyX') // The on-foot kick also drives a ball at your feet.
    advance(227)
    need(score() === '2–0' && before === left.claim.total, 'repeat score paid again')
    const opposite = start(.73, -1, 0, z - .12)
    tap('KeyQ')
    advance(11)
    need(opposite.foot.smack.boot?.left && ball.body.linvel().x < -17, 'did not use the left boot')
    advance(214)
    need(score() === '2–1' && opposite.marks.has('goal'), 'missed at the other end')
    results.push([score(), opposite.claim.total])
    const miss = start(-.69, 1, .42)
    tap('KeyQ')
    advance(38)
    need(where().z - z > 2.6, 'shot did not follow aim')
    advance(282)
    need(score() === '2–1' && pitch.inPlay && where().distanceTo(here) < .04 && !miss.marks.has('goal'), 'miss not cleared')
    const bystander = start(0, 1, 0, z + 4)
    const send = (x, dx) => {
      ball.appear(new T.Vector3(centre + x, .74, z))
      ball.body.setLinvel({ x: dx, y: .5, z: 0 }, true)
    }
    send(length - 2, 16)
    advance(186)
    need(score() === '3–1' && !bystander.marks.has('goal') && bystander.claim.total === 0, 'claimed somebody else’s goal')
    send(-length - 3, 14)
    advance(200)
    need(score() === '3–1', 'through the net from behind')
    pitch.goals[1].frame.remove()
    send(length - 2, 14)
    advance(178)
    need(score() === '3–1' && pitch.inPlay, 'goal without a frame')
    g.town.reset()
    advance(20)
    need(score() === '0–0' && pitch.inPlay && pitch.goals.every(g => g.frame.state === 'home'), 'failed to reset')
    const dribble = start(-2, 1)
    input.press('KeyW')
    advance(63)
    input.release('KeyW')
    advance(3)
    need(where().x - centre > 1.2 && dribble.foot && !dribble.claim.hurt.size, 'unable to dribble')
    const distance = +(where().x - centre).toFixed(2)
    g.town.reset()
    advance(4)
    const sprint = start(-3.5, 1)
    input.press('ShiftLeft')
    input.press('KeyW')
    for (let i = 0; i < 45 && sprint.foot.aim(g.rig.heading) === undefined; i++) advance()
    tap('KeyQ')
    advance(13)
    const speed = ball.body.linvel().x
    need(speed > 21 && !sprint.claim.hurt.size, 'dribbled away during the backswing')
    input.release('ShiftLeft')
    input.release('KeyW')
    advance(80)
    need(score() === '1–0', 'missed the running shot')
    // Stand on the spot until play resumes. No overlap or respawn impact.
    start(0, 1)
    advance(134)
    need(pitch.inPlay && Math.abs(where().distanceTo(here) - .84) < .04, 'served inside a player')
    for (const offset of [0, 2.02, -2.02]) {
      start(length + (offset ? -.55 : .7), -1, 0, z + offset)
      need(!g.rig.reveal, 'camera outside net')
      input.press('KeyW')
      advance(116)
      input.release('KeyW')
      advance(32)
      need(g.rig.reveal === 1 && clod.camera.position.distanceTo(w.pos) > 4, 'camera stuck in goal')
    }
    return { results, cheers: sounds.filter(s => s === 'roar').length, dribble: distance, sprint: +speed.toFixed(2) }
  }, field)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(({ length, z, post, x }) => {
    const { camera, game: g, step, THREE: T } = clod
    g.town.reset()
    g.stroll(new T.Vector3(x - .76, .03, z), Math.PI / 2, false, () => {})
    step(74, 1 / 60, true)
    camera.updateMatrixWorld()
    const ball = new T.Vector3().copy((x ? g.town.schoolPitch : g.town.pitch).ball.body.translation()).project(camera)
    const player = g.walker.pos.clone().project(camera)
    if (camera.aspect > .5 || Math.abs(player.x - ball.x) < .148 || Math.abs(player.x) > .81) {
      throw Error('portrait hides the ball ' + JSON.stringify([camera.aspect, player, ball]))
    }
    for (const e of [-1, 1]) {
      const p = new T.Vector3(x + length, 0, z + e * post).project(camera)
      if (Math.abs(p.x) > 1 || Math.abs(p.y) > 1) throw Error('post outside portrait ' + JSON.stringify(p))
    }
  }, field)
  if (process.env.OUT) await page.screenshot({ path: process.env.OUT + '/' + (field.x ? 'school' : 'west') + '-goal.png' })
  assert.deepEqual(errors, [])
  console.log('PASS', report)
} finally { await browser.close() }
