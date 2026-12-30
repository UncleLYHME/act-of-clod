// Runs inside the page. Plays through the same input packet a person uses.
window.bot = {
  /** Start a mode, aim and let go. Angles in radians, pull 0..1. */
  fling({ mode = 'single', yaw = 0, pitch = 0.2, pull = 1 } = {}) {
    const { game, input, step } = clod
    if (game.state.kind === 'menu') game.play(mode)
    step(2, 1 / 60, false)
    game.sling.yaw = yaw
    game.sling.pitch = pitch
    input.button = true
    for (let i = 0; i < 400 && game.sling.pull < pull; i++) step(1, 1 / 60, false)
    input.button = false
    step(1, 1 / 60, false)
    bot.last = game.state.fling
    return game.state.kind
  },
  pos: () => clod.game.ragdoll.position(new clod.THREE.Vector3()).toArray().map((v) => +v.toFixed(1)),
  /** Step until the claim form is up. Returns what happened. The game calls a fling off after 80 of its own seconds, which take longer in slow motion, so nobody gives up before that. */
  finish() {
    const { game, step } = clod
    const f = bot.last
    let n = 0
    while (game.state.kind === 'flight' && f.time < 82 && n++ < 15000) step(1, 1 / 60, false)
    return { state: game.state.kind, seconds: +(n / 60).toFixed(1), total: f.claim.total, lines: f.claim.lines.length, chain: f.claim.bestChain, hurt: f.claim.hurt.size, marks: [...f.marks], at: bot.pos() }
  },
}
/** Angles that would hit a point if nothing were in the way. Lobs over things when `high`. */
bot.aim = ([x, y, z], pull = 1, high = false) => {
  const speed = (13 + 35 * pull) * clod.game.sling.boost, G = 14
  let best = null
  for (let pitch = -0.42; pitch <= 0.86; pitch += 0.002) {
    const back = 0.35 + pull * 3.7
    // the seat starts behind the rest point, so aim from there
    const yaw = Math.atan2(x, 50.3 - z)
    const px = -Math.sin(yaw) * Math.cos(pitch) * back, pz = 50.3 + Math.cos(yaw) * Math.cos(pitch) * back
    const py = Math.max(17.75 - Math.sin(pitch) * back, 15.75) + 0.3
    const t = Math.hypot(x - px, z - pz) / (speed * Math.cos(pitch))
    const miss = Math.abs(py + speed * Math.sin(pitch) * t - 0.5 * G * t * t - 0.01 * speed * t - y)
    if (miss < 0.6 && (!best || (high ? pitch > best.pitch : miss < best.miss))) best = { yaw, pitch, pull, miss }
  }
  return best
}
/** Lean towards a point with the same keys a person has. Call once per frame. */
bot.lean = ([x, , z]) => {
  const { game, input, THREE } = clod, p = bot.pos(), v = game.ragdoll.velocity(new THREE.Vector3()), yaw = game.rig.yaw
  const far = Math.hypot(x - p[0], z - p[2]), t = Math.min(2.5, far / Math.max(6, Math.hypot(v.x, v.z)))
  const ex = x - p[0] - v.x * t, ez = z - p[2] - v.z * t
  const right = ex * Math.cos(yaw) + ez * Math.sin(yaw), ahead = ex * Math.sin(yaw) - ez * Math.cos(yaw)
  for (const k of ['KeyA', 'KeyD', 'KeyW', 'KeyS']) input.keys.delete(k)
  if (Math.abs(right) > 0.3) input.keys.add(right > 0 ? 'KeyD' : 'KeyA')
  if (Math.abs(ahead) > 0.3) input.keys.add(ahead > 0 ? 'KeyW' : 'KeyS')
}
/** Fling at a point again and again, a little differently each time, until `done` says so. */
bot.hunt = (target, done, { pulls = [1, 0.75, 0.5, 0.3], offsets = [[0, 0], [0, 0.8], [1, 0], [-1, 0], [1.5, 1], [-1.5, 1]], lobs = [false, true], seconds = 6, steer = true } = {}) => {
  const { game, input, step } = clod
  let tries = 0, near = 99
  for (const [dx, dy] of offsets) for (const high of lobs) for (const pull of pulls) {
    const a = bot.aim([target[0] + dx, target[1] + dy, target[2]], pull, high)
    if (!a) continue
    if (game.state.kind === 'claim') game.toMenu()
    if (game.state.kind === 'flight') game.retry()
    tries++
    bot.fling(a)
    for (let i = 0; i < seconds * 60 && game.state.kind === 'flight'; i++) {
      if (steer) bot.lean(target)
      step(1, 1 / 60, false)
      near = Math.min(near, Math.hypot(...bot.pos().map((v, k) => v - target[k])))
      if (done() || bot.last.settled > 0.4) break
    }
    input.keys.clear()
    if (done()) return { tries, pull, high, pitch: +a.pitch.toFixed(2), yaw: +a.yaw.toFixed(2), at: bot.pos() }
  }
  throw new Error('not reached in ' + tries + ' flings, nearest ' + near.toFixed(1) + ' m')
}
/** Things that are not where they belong. People and cars come and go as they please, so for them it only counts if they are lying down. */
const astray = ({ state, spec }) => spec.offstage && spec.nature !== 'loose' ? state === 'loose' : state !== (spec.offstage ? 'gone' : 'home')
bot.away = () => clod.game.physics.things.filter(astray).length
/** Everything a reset has to put back, in one string. */
bot.census = () => {
  // colliders are switched by the next step, not at once
  clod.step(2, 1 / 60, false)
  const { physics, town } = clod.game, on = (list) => list.filter(Boolean).length
  let colliders = 0
  physics.world.colliders.forEach((c) => { if (c.isEnabled()) colliders++ })
  return JSON.stringify({
    away: bot.away(), bodies: physics.world.bodies.len(), joints: physics.world.impulseJoints.len(), colliders, things: physics.things.length,
    walls: on(town.buildings.flatMap((b) => b.shell.walls.map((w) => w.up))), standing: on(town.buildings.map((b) => b.standing)), busy: town.busy,
  })
}
/** A new career, for the next test. */
const beginner = clod.game.perks
bot.clean = () => {
  const { game, save, input } = clod
  input.keys.clear()
  input.button = false
  // the same people in the same places every time, and nothing going on
  game.town.life.wild = false
  game.toMenu()
  game.setting({ mode: 'single', time: 'day', weather: 'clear' })
  Object.assign(save, { secrets: [], visits: [], clauses: [], daresDone: 0, best: {}, lifetime: 0, dares: [] })
  delete save.times
  delete save.inspections
  delete save.outings
  save.hired = ['gary']
  for (const id of Object.keys(save.people)) save.people[id] = { cash: 0, owned: [], worn: {}, upgrades: {}, stock: {}, wear: {} }
  // these come with the rank
  game.perks = beginner
  game.sit('gary')
  game.redeal()
  // the sling is as strong as whoever was in it last, until somebody sits down to play
  game.sling.boost = 1
}
/** Until every picture on the page is there. They are taken a step a frame, and the graphics card answers in its own time. */
bot.pictures = async () => {
  for (let i = 0; i < 4000; i++) {
    if (![...document.querySelectorAll('.ware img')].some((e) => e.src.startsWith('data:image/gif'))) return
    clod.step(1, 1 / 60, false)
    await new Promise((done) => setTimeout(done, 1))
  }
  throw new Error('still waiting for a picture')
}
/** Whoever is in the chair. */
bot.me = () => clod.save.people[clod.save.outfit]
/** Follow the safe default with a deliberate choice. */
bot.confirm = action => {
  const dialog = document.querySelector('[role="alertdialog"]')
  const leave = dialog?.querySelector('[data-confirm="' + action + '"]')
  if (!leave || !dialog.querySelector('[data-back]')?.matches(':focus')) throw Error('Expected confirmation for ' + action + ' with cancel focused')
  leave.click()
}
bot.endWalk = (code = 'Enter') => {
  const { input, step } = clod
  input.press(code)
  input.release(code)
  step(1, 1 / 60, false)
  bot.confirm(code === 'Enter' ? 'sling' : 'restart')
}
/** Give a pending keyboard request its second tap, then step through
 * braking, approaching and handling the door. A hold runs its own course.
 * Real mouse, controller and touch cases must confirm with that device. */
bot.transfer = driving => {
  const { game, input, step } = clod
  let confirmed = false
  for (let frame = 0; frame < 320; frame++) {
    const d = game.state.fling?.foot?.drive
    if (!d || d.blocked && !d.intent.pending) break
    if (!d.transfer && !!d.car === driving) return frame
    const p = d.intent.pending
    if (p && !p.holding && !confirmed && p.leaving !== driving && (p.key === 'KeyC' || p.key === 'KeyE')) {
      input.press(p.key)
      input.release(p.key)
      confirmed = true
    }
    step(1, 1 / 60, false)
  }
  throw new Error(driving ? 'failed to board' : 'failed to step out')
}
/** Put somebody in the chair, dressed. */
bot.seat = (id, worn = {}, more = {}) => {
  const { game, save } = clod
  if (!save.hired.includes(id)) save.hired.push(id)
  Object.assign(save.people[id], { owned: Object.values(worn), worn, wear: {}, ...more })
  game.sit(id)
}
/** Straight into a thing, head first unless told otherwise. */
bot.hit = (thing, speed = 14, limb = clod.game.ragdoll.limbs.head) => {
  limb.before.set(0, 0, -speed)
  bot.last.hit({ kind: 'limb', limb }, { kind: 'thing', thing }, speed)
}
/** Flings at the hotel until it is `down`. Which rooms are full of furniture changes with the town, so one shot is not enough to go by. */
bot.topple = (down) => {
  const { game, step } = clod
  for (const [yaw, pitch] of [[0.4778, 0.17], [0.5, 0.17], [0.45, 0.17], [0.53, 0.17], [0.4778, 0.2], [0.5, 0.2]]) {
    bot.clean()
    bot.fling({ yaw, pitch })
    for (let i = 0; i < 260 && !down() && game.state.kind === 'flight'; i++) step(1, 1 / 60, false)
    if (down()) return
  }
  throw new Error('still standing')
}
/** Counts what the graphics card is asked for, until `stop`. Nobody looks at the pictures, and without a graphics card they are most of the work, so they are only drawn on request. */
bot.count = (drawn = false) => {
  const { renderer } = clod, gl = renderer.getContext(), undo = [], C = { draws: 0, pieces: 0, corners: 0, stop: () => { for (const u of undo.splice(0)) u() } }
  const spy = (o, k, f) => {
    const own = Object.hasOwn(o, k), old = o[k]
    o[k] = (...a) => { C.draws++; f(...a); if (drawn) old.apply(o, a) }
    undo.push(() => { if (own) o[k] = old; else delete o[k] })
  }
  spy(gl, 'drawElements', (m, n) => { C.corners += n })
  spy(gl, 'drawArrays', (m, s, n) => { C.corners += n })
  spy(gl, 'drawElementsInstanced', (m, n, t, o, i) => { C.corners += n * i })
  spy(gl, 'drawArraysInstanced', (m, s, n, i) => { C.corners += n * i })
  const md = renderer.extensions.get('WEBGL_multi_draw')
  if (md) spy(md, 'multiDrawElementsWEBGL', (m, c, o, t, s, p, n) => { C.pieces += n; for (let i = 0; i < n; i++) C.corners += c[o + i] })
  return C
}
