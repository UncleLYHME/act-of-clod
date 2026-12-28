import * as THREE from 'three'
import { clamp, makeRng, wrap } from '../core/math.ts'
import { Batch } from '../gfx/batch.ts'
import { sign } from '../gfx/signs.ts'
import { LOOK } from '../gfx/surface.ts'
import { Actor } from '../life/actor.ts'
import { somebody } from '../life/looks.ts'
import { TREADS, UNDERFOOT } from '../physics/physics.ts'
import type { Shape, Thing } from '../physics/thing.ts'
import type { Site } from './context.ts'
import { flag } from './flag.ts'
import { STUNT } from './layout.ts'

const X = STUNT.x - 9.38, Z = STUNT.lip - 5.5, TURN = Math.PI / 2
const STEEL = 0x60737b, GOLD = 0xf4a830, RED = 0xcc3428, WHITE = 0xfff6df, BLUE = 0x207194
const seat = (row: number): number => .996 - row * 1.09
const step = (row: number): number => .182 + row * .546
const rows = [[-7, -6, -2, 3, 6, 7], [-5, -4, 2, 5, 6], [-7, -4, -3, 3, 4, 7]]
const place = (ticket: number): number => Math.sign(ticket) * .66 + ticket * .911

/** Covered bleachers, with an open aisle straight off the grass.
 * Each flight rises exactly one tier. Keep the step faces separate. */
function stand(s: Site): void {
  const b = new Batch(), shapes: Shape[] = [], object = new THREE.Group()
  const plate = (w: number, h: number, d: number, u: number, y: number, v: number, ink: number) => {
    b.box(w, h, d, u, y, v, ink, LOOK.metal, .009)
    shapes.push({ kind: 'box', half: [w / 2, h / 2, d / 2], at: [u, y, v] })
  }
  // A single incline joins the aisle to the back row. The seven
  // separate steel treads carry the soles and the coloured nosings.
  const going = 1.09 / 3, up = .182, run = going * 7, rise = up * 7
  const rxAisle = Math.atan2(rise, run), front = 1.821 + going / 2
  const ramp = s.add({ name: 'Grandstand', cover: 'building', nature: 'fixed', value: 0, stairs: true,
    at: [X, 0, Z], ry: TURN, groups: UNDERFOOT, shapes: [
      { kind: 'box', half: [.865, .089, Math.hypot(run, rise) / 2], rx: rxAisle,
        at: [0, rise / 2 - .089 / Math.cos(rxAisle), front - run / 2],
        treads: { bottom: 0, up, count: 7, lip: up / 2 + .003 } },
    ] })
  // Default props have all membership bits. Keep the ramp out
  // of the impulse solver even for them.
  ramp.colliders[0]!.setSolverGroups(0)
  const steps: Shape[] = []
  for (let j = 0; j <= 6; j++) {
    const h = (j + 1) * up, v = 1.821 - j * going
    b.box(1.73, h, j < 6 ? going : .764, 0, h * .5, j === 6 ? v - .2 : v, STEEL, LOOK.metal, .009)
    steps.push({ kind: 'box', half: [.865, h / 2, going / 2], at: [0, h / 2, v] })
    b.box(1.72, .019, .07, 0, h, v + .144, GOLD, LOOK.paint, 0)
  }
  s.add({ name: 'Steel steps', cover: 'building', nature: 'fixed', value: 0, at: [X, 0, Z], ry: TURN, groups: TREADS, shapes: steps })
  b.box(1.73, rise, 1.07, 0, rise / 2, -1.47, STEEL, LOOK.metal, .009)
  const rear = front - run
  shapes.push({ kind: 'box', half: [.865, rise / 2, (2.005 + rear) / 2], at: [0, rise / 2, (rear - 2.005) / 2] })
  for (const e of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const u = 4.27 * e, y = step(j), v = seat(j)
      plate(6.78, y, j === 2 ? 1.704 : 1.09, u, y / 2, v + (j === 2 ? -.025 : .282), STEEL)
      b.box(6.77, .039, .086, u, y, v + .778, 0xb6c7c2, LOOK.metal, 0)
      b.box(6.77, .063, .032, u, y - .102, v + .832, BLUE, LOOK.paint, 0)
      plate(6.57, .082, .354, u, y + .041, v + .476, 0x8699a2)
      b.box(6.55, .016, .296, u, y + .087, v + .482, 0x344451, LOOK.rubber, 0)
      for (let i = 1; i <= 7; i++) {
        const px = place(i) * e
        b.box(.868, .12, .56, px, y + .409, v, i % 4 === 2 ? GOLD : j === 2 ? RED : BLUE, LOOK.gloss, .05)
        b.box(.095, .374, .099, px, y + .187, v, 0x354053, LOOK.metal, 0)
      }
      shapes.push({ kind: 'box', half: [3.19, .064, .28], at: [4.305 * e, y + .404, v] })
    }
    const pole = 8.58 * e
    b.cyl(.059, .102, 6.48, pole, 3.24, 1.97, WHITE, LOOK.metal, 10)
    b.cyl(.104, .117, .16, pole, 6.47, 1.97, GOLD, LOOK.gloss, 10)
    b.cyl(.16, .267, .33, pole, .165, 1.97, STEEL, LOOK.metal, 10)
    shapes.push({ kind: 'post', r: .095, h: 6.5, at: [pole, 3.25, 1.97] })
    const cloth = flag(1.83, 1.04, 0x172029, 2 * e, 0, true)
    cloth.position.set(pole, 5.859, 1.97)
    object.add(cloth)
    for (const v of [-1.86, 1.89]) {
      const h = v > 0 ? 4.59 : 4.01
      plate(.18, h, .18, e * 7.56, h / 2, v, BLUE)
      b.box(.21, .329, .21, e * 7.56, 3.52, v, GOLD, LOOK.gloss, .02)
    }
    b.pipe([[e * 7.59, 1.08, 1.9], [e * 7.59, 2.5, -1.52], [e * 7.59, 2.5, -1.84]], .049, WHITE, LOOK.metal, 8)
    shapes.push({ kind: 'box', half: [.05, .054, 1.864], at: [e * 7.59, 1.79, .19], rx: .394 })
  }
  plate(15.13, 1.387, .128, 0, 1.921, -1.873, BLUE)
  for (let i = -2; i <= 2; i++) b.box(.122, 1.61, .149, i * 2.88, 3.385, -1.876, BLUE, LOOK.metal, 0)
  const rx = -.143
  b.box(16.24, .167, 4.64, 0, 4.335, .056, 0x406078, LOOK.metal, .031, { rx })
  shapes.push({ kind: 'box', half: [8.12, .094, 2.32], at: [0, 4.335, .056], rx })
  for (let i = -15; i <= 15; i++) b.box(.08, .22, 4.63, i * .52, 4.356, .056, STEEL, LOOK.metal, 0, { rx })
  for (let i = -17; i < 17; i++) b.box(.476, .467, .091, (i + .5) * .476, 4.611, 2.368, i % 2 ? WHITE : RED, LOOK.gloss, 0)
  shapes.push({ kind: 'box', half: [8.09, .237, .05], at: [0, 4.611, 2.368] })
  for (const u of [-6, -2, 2, 6]) {
    b.box(1.484, .12, .416, u, 4.33, 1.112, STEEL, LOOK.metal, .024)
    b.box(1.361, .108, .38, u, 4.243, 1.112, 0xffe3a8, LOOK.lamp, .014)
  }
  const name = sign(['LOWER PREMIUM MOTOR CLUB'], 9.12, .734, { bg: '#194b67', ink: '#fff1c8', border: '#fbc14e', backlit: true })
  name.position.set(0, 4.65, 2.516)
  b.box(9.19, .802, .121, 0, 4.65, 2.444, BLUE, LOOK.metal, .02)
  object.add(b.mesh(), name)
  s.add({ name: 'Grandstand', cover: 'building', nature: 'fixed', stairs: true, value: 0, at: [X, 0, Z], ry: TURN, object, shapes })
}

/** A pair of compressed air horns. The wide plastic lips and inside
 * of each bell are one turned profile, open to the track. */
function airHorn(s: Site, wave: () => void) {
  const b = new Batch(), body = new THREE.Group(), front = { rx: TURN }
  b.cyl(.172, .351, .188, 0, .094, 0, STEEL, LOOK.metal, 12)
  b.cyl(.122, .138, .842, 0, .59, 0, BLUE, LOOK.gloss, 12)
  b.box(.651, .673, .454, 0, 1.171, 0, GOLD, LOOK.gloss, .083)
  b.box(.96, .238, .331, 0, .759, .043, BLUE, LOOK.metal, .028)
  const label = sign(['THE WAVE'], .928, .211, { bg: '#14374b', ink: '#fff1ce', backlit: true, res: 231 })
  label.position.set(0, .76, .221)
  for (const e of [-1, 1]) {
    const u = e * .174
    b.cyl(.069, .088, .22, u, 1.537, -.128, STEEL, LOOK.metal, 10)
    b.cyl(.101, .101, .15, u, 1.657, -.149, RED, LOOK.gloss, 12, front)
    b.spin([[.059, 0], [.052, .17], [.076, .305], [.146, .413], [.154, .427],
      [.131, .438], [.057, .319], [.039, .186], [.025, .018], [0, .018]], u, 1.657, -.082, RED, LOOK.gloss, 16, front)
    b.cyl(.041, .04, .04, u, 1.657, .067, 0x430f22, LOOK.matte, 10, front)
  }
  b.cyl(.214, .224, .058, 0, 1.168, .244, WHITE, LOOK.lamp, 18, front)
  b.cyl(.17, .17, .017, 0, 1.168, .277, 0x452433, LOOK.rubber, 18, front)
  const button = new Batch().spin([[.154, 0], [.154, .092], [.146, .117], [.109, .129], [0, .133]],
    0, 1.168, .234, 0xf22214, LOOK.gloss, 20, front).mesh()
  body.add(b.mesh(), button, label)
  body.userData.stir = 0
  const horn = s.add({ name: 'Air horn', cover: 'street', nature: 'fixed', value: 0,
    at: [X + 2.868, 0, Z - 4.6], ry: TURN, object: body, onSmack: wave,
    shapes: [{ kind: 'post', r: .157, h: .84, at: [0, .42, 0] },
      { kind: 'box', half: [.461, .114, .169], at: [0, .759, .043] },
      { kind: 'box', half: [.327, .484, .217], at: [0, 1.308, 0] },
      { kind: 'post', axis: 'z', r: .154, h: .157, at: [0, 1.168, .286] }],
  })
  return { button, at: horn.home.p.clone().setY(1.168) }
}

/** Spectators have bodies and follow the passing car. A few film from
 * their seats instead of putting their phones away to clap. */
export class Grandstand {
  private readonly fans: Actor[] = []
  private until = 0
  private cheer = false

  private readonly horn: ReturnType<typeof airHorn>
  private wave = -4

  constructor(s: Site) {
    stand(s)
    this.horn = airHorn(s, () => {
      if (s.time - this.wave < 2.89) return
      this.wave = s.time
      const { at } = this.horn
      s.sound.play('tick', { at })
      s.sound.play('horn', { at })
      const seats = new THREE.Vector3(X, 2, Z)
      s.later(.32, () => {
        if (this.fans.some(f => f.up)) s.sound.play('roar', { at: seats, k: .83 })
      })
    })
  }

  /** Step to the outside so the visitor doesn't hide the red button
   * or the first rows. Leave their heading alone for the smack. */
  view(p: THREE.Vector3, yaw: number): number | undefined {
    const { at } = this.horn
    if (p.x <= at.x || p.distanceToSquared(at) >= 6.76) return
    const off = wrap(yaw + TURN)
    const edge = 1 - THREE.MathUtils.smoothstep(Math.abs(off), .33, .92)
    return -.763 * edge * (1 - THREE.MathUtils.smoothstep(p.distanceTo(at), 1.31, 2.6))
  }

  underRoof(p: THREE.Vector3): boolean {
    const v = p.x - X - .056
    return Math.abs(p.z - Z) < 8.12 && Math.abs(v) < 2.303 && p.y < 4.335 + v * Math.tan(.143)
  }

  hint(p: THREE.Vector3): string | undefined {
    const { at } = this.horn
    if (p.x > at.x && p.distanceToSquared(at) < 5.8) return 'Smack the air horn · Start the wave'
  }

  fill(s: Site): void {
    for (const tickets of rows) for (const _ of tickets) {
      const fan = new Actor(s, s.crowd, { indoors: false })
      s.extras.push(fan)
      this.fans.push(fan)
    }
  }

  reset(): void {
    const r = makeRng(528), colors = [BLUE, RED, GOLD, WHITE, 0x307556, 0xd45b27] as const
    this.wave = -4
    this.until = 0
    let i = 0
    for (const [j, tickets] of rows.entries()) for (const seatNo of tickets) {
      const fan = this.fans[i]!
      const lens = i % 5 === 2
      const glove = [0, 3, 4, 6, 8, 11, 14, 16].includes(i)
      const who = somebody(r, { coat: r.pick(colors), prop: lens ? 'phone' : glove ? 'foam' : 'none' })
      fan.cast(who, new THREE.Vector3(X + seat(j) + .045, step(j) + .93, Z - place(seatNo)), TURN, 'Motor club member')
      fan.fig.seated = true
      fan.do(lens ? 'text' : 'sit', i * .56)
      i++
    }
  }

  respond(s: Site, success: boolean): void {
    this.until = s.time + 2.83
    this.cheer = success
  }

  draw(s: Site, driver: Thing | null): void {
    const t = s.time - this.wave, { button } = this.horn
    if (t < .32 || button.position.z) {
      button.position.z = -.079 * clamp(Math.min(t / .034, 1 - (t - .087) / .216), 0, 1)
      button.parent!.userData.stir++
    }
    if (Math.abs(s.eye.x - X) > 65 || Math.abs(s.eye.z - Z) > 78) return
    const at = driver?.body.translation() ?? s.events.claimant()
    const passing = at && Math.abs(at.x - X) < 16 && Math.abs(at.z - Z) < 36
    for (let i = 0; i < this.fans.length; i++) {
      const f = this.fans[i]!
      if (!f.up) continue
      const follow = passing && at.x > f.at.x
      const lens = i % 5 === 2, excited = s.time < this.until && this.until - s.time < 2.83 - (i % 6) * .073
      const delay = (f.at.z - Z + 7.52) * .135
      const wave = t >= delay && t < delay + .63
      if (wave) f.do('cheer', .37)
      else if (lens) f.do(passing ? 'film' : 'text', .173 * i)
      else if (excited) f.do(this.cheer ? 'cheer' : 'slump', .108 + .048 * (i % 6))
      else f.do('sit', .173 * i)
      f.eyes.turn = follow ? clamp(wrap(Math.atan2(at.x - f.at.x, at.z - f.at.z) - TURN), -.96, .96) : Math.sin(.61 * s.time + i) * .28
      f.eyes.nod = follow ? clamp((f.at.y - at.y) / 9, -.35, .41) - (lens ? 0 : .244) : 0
    }
  }
}
