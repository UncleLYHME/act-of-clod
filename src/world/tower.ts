import * as THREE from 'three'
import { TAU } from '../core/math.ts'
import { Batch, prototype } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Shape, Thing } from '../physics/thing.ts'
import { cog, DECK, RUN, storey, TOWER_X as X, TOWER_Z as Z, WELL, WIDE } from './belfry.ts'
import type { Site } from './context.ts'
import { DivingBoard } from './diving-board.ts'

const OPEN = 5, STONE = 0xe3c79c, TRIM = 0xf5e6c8, BRASS = 0xdca548, BLUE = 0x24345c

function dial(b: Batch, object: THREE.Group, ry: number): THREE.Mesh {
  const x = Math.sin(ry) * (WIDE / 2 + 0.05), z = Math.cos(ry) * (WIDE / 2 + 0.05)
  b.at(x, -0.2, z, ry, () => {
    b.cyl(2.07, 2.07, 0.24, 0, 0, 0.05, BLUE, LOOK.paint, 40, { rx: Math.PI / 2 })
    b.ring(1.91, 0.075, 0, 0, 0.17, BRASS, LOOK.metal, {}, 40)
    b.cyl(1.77, 1.77, 0.26, 0, 0, 0.08, 0xffedc0, LOOK.glow, 40, { rx: Math.PI / 2 })
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12
      b.box(0.118, i % 3 ? 0.25 : 0.42, 0.05, Math.sin(a) * 1.434, Math.cos(a) * 1.434, 0.238, BLUE, LOOK.paint, 0, { rz: -a })
    }
    b.box(0.146, 1.05, 0.065, 0.36, 0.38, 0.266, BLUE, LOOK.paint, 0.016, { rz: -0.76 })
    b.box(0.108, 1.4, 0.065, -0.55, 0.44, 0.294, BLUE, LOOK.paint, 0.016, { rz: 0.896 })
    b.cyl(0.131, 0.131, 0.16, 0, 0, 0.361, BRASS, LOOK.metal, 12, { rx: Math.PI / 2 })
  })
  const pivot = new THREE.Group(), hand = prototype('clock-hand', h => h.box(0.052, 1.93, 0.048, 0, 0.57, 0, 0xd2332a, LOOK.paint, 0)
    .ball(0.088, 0, -0.37, 0, 0xc42e30, LOOK.paint))
  pivot.rotation.y = ry
  pivot.position.set(x, -0.2, z)
  hand.position.z = 0.365
  pivot.add(hand)
  object.add(pivot)
  return hand
}

type Section = { name: string; value: number; y: number; mass: number; grip: number } & (
  { storey: number; at?: never } |
  { at?: readonly [number, number]; shapes: Shape[]; draw: (b: Batch) => void }
)

export interface Ascent { stage: number; deck: boolean; side: number; depth: number }

/** Three liftable six-metre sections and their moving parts. */
export class Tower {
  readonly board = new DivingBoard()
  readonly blocks: Thing[] = []
  private tick = -1
  private readonly soundAt = new THREE.Vector3(X, 0, Z)
  bell!: Thing
  private rung = -Infinity
  private readonly hinge = new THREE.Group()

  mount(bell: THREE.Mesh): THREE.Group {
    // Swing round the hanger. The bob stays inside the deck rail.
    const body = new THREE.Group()
    this.hinge.position.y = 2.08
    bell.position.y = -2.08
    this.hinge.add(bell)
    body.add(this.hinge)
    body.userData.stir = 0
    return body
  }
  ring(t: number): void {
    this.rung = t
    if (this.standing) this.board.drop()
  }
  stop(): void {
    this.rung = -Infinity
    this.hinge.rotation.z = 0
    this.board.reset(this.blocks[2])
  }

  private readonly mechanisms: { wheels: THREE.Mesh[]; pendulum: THREE.Mesh; hands: THREE.Mesh[] }[] = []

  fit(b: Batch, object: THREE.Group, k: number): Shape[] {
    const shapes = storey(b, k)
    if (k === 2) this.board.install(object, shapes)
    object.userData.stir = 0
    const hands = k === 2 ? [0, 1, 2, 3].map(i => dial(b, object, i * Math.PI / 2)) : []
    const wheels: THREE.Mesh[] = []
    for (const e of [-1, 1]) {
      const base = e > 0 ? k ? -1.56 : -0.27 : 1.44
      b.box(0.194, 6, 0.146, 0, 0, e * 1.075, 0x603e31, LOOK.wood, 0.02)
      const main = cog(0.655, 24), small = cog(0.328, 12)
      main.position.set(0, base, e * 1.238)
      small.position.set(0, base + 0.995, e * 1.238)
      object.add(main, small)
      wheels.push(main, small)
    }
    const pendulum = prototype('clock-pendulum', p => {
      p.cyl(0.04, 0.045, 4.27, 0, -2.135, 0, BRASS, LOOK.metal, 8)
      p.cyl(0.41, 0.41, 0.18, 0, -4.26, 0, BRASS, LOOK.metal, 20, { rx: Math.PI / 2 })
      p.cyl(0.31, 0.31, 0.2, 0, -4.26, 0, 0x974e27, LOOK.metal, 20, { rx: Math.PI / 2 })
    })
    pendulum.position.y = 2.66
    object.add(pendulum)
    b.box(0.16, 0.15, 2.27, 0, 2.66, 0, BLUE, LOOK.metal, 0)
    this.mechanisms.push({ wheels, pendulum, hands })
    return shapes
  }

  get standing(): boolean { return this.blocks.every(b => b.state === 'home') && this.bell.state === 'home' }
  draw(site: Site, eye: THREE.Vector3): void {
    const t = site.time, swing = t - this.rung
    if (swing <= 5 || this.hinge.rotation.z) {
      this.hinge.rotation.z = swing <= 5 ? 0.143 * Math.sin(swing * 6.3) * Math.exp(-0.91 * swing) : 0
      if (this.bell.spec.object) this.bell.spec.object.userData.stir++
    }
    // The escapement sounds at the ends of each swing. Keep it local to the stair.
    const tick = Math.floor(t + 0.5)
    if (tick !== this.tick && this.locate(eye)) {
      site.sound.play('tick', { at: this.soundAt.setY(eye.y), k: tick % 2 ? 0.24 : 0.19 })
    }
    this.tick = tick
    const close = Math.abs(eye.x - X) < 11 && Math.abs(eye.z - Z) < 11
    for (const [k, block] of this.blocks.entries()) {
      const part = this.mechanisms[k], object = block.spec.object
      if (!part || !object || block.state !== 'home') continue
      if (!close && !part.hands.length) continue
      if (close) {
        part.pendulum.rotation.z = Math.sin(t * Math.PI) * 0.118
        for (const [i, wheel] of part.wheels.entries()) wheel.rotation.z = i % 2 ? t * 0.64 + Math.PI / 12 : -t * 0.32
      }
      for (const hand of part.hands) hand.rotation.z = -t * TAU / 60
      object.userData.stir++
    }
  }

  locate(p: THREE.Vector3): Ascent | null {
    const side = p.x - X, depth = Z - p.z
    if (Math.abs(side) > WIDE / 2 || (Math.abs(depth) > WIDE / 2 && !this.board.above(p)) || p.y < 0 || p.y > DECK + 4.85) return null
    const k = Math.min(2, Math.floor(p.y / 6))
    if (this.blocks[k]?.state !== 'home') return null
    const stage = Math.max(0, Math.min(6, Math.round((p.y - 1.03) / 3)))
    const deck = stage === 6 && (Math.abs(depth) >= RUN || side <= WELL || p.y >= DECK + 0.97)
    return { stage, deck, side, depth }
  }
}

/** The housing, staircase and clockworks topple together. */
export function clockTower(s: Site): Tower {
  const tower = new Tower()
  const w = WIDE, stack: { thing: Thing; y: number }[] = []
  /** Everything from here up is on its way down already. */
  let gone = Infinity, counted = false
  const topple = (from: Thing): void => {
    const base = from.home.p.y
    if (base > gone - 0.1) return
    gone = base
    const push = new THREE.Vector3().copy(from.body.linvel() as THREE.Vector3).setY(0)
    if (push.length() < 1) push.set(s.rng() - 0.5, 0, 1)
    push.normalize()
    s.sound.play('creak', { at: from.home.p })
    s.events.building('falling', new THREE.Vector3(X, base + 3, Z), new THREE.Vector3(0, 0, 1))
    s.later(0.35, () => {
      s.sound.play('rumble', { at: from.home.p })
      s.sound.play('bell', { at: from.home.p })
      // however many goes it takes, it is one tower, and only counts as a building the first time. What somebody else did does not use that up
      s.events[counted ? 'smashed' : 'consequence']({ id: (stack[0]?.thing.id ?? 0) + 2e6, name: 'Clock tower, all of it', cover: 'building', value: 7000 }, new THREE.Vector3(X, base + 3, Z))
      counted ||= !s.events.attribute()
      if (base <= 3.1 && door.state === 'home') door.loosen()
      for (const { thing, y } of stack) if (y >= base - 0.1 && thing.state === 'home') {
        const lift = (y - base) / 14
        thing.loosen()
        thing.body.setLinvel({ x: push.x * (0.6 + lift * 5), y: 0, z: push.z * (0.6 + lift * 5) }, true)
        thing.body.setAngvel({ x: push.z * 0.55, y: 0.15, z: -push.x * 0.55 }, true)
        s.particles.burst('puff', thing.home.p, { n: 6, speed: 4, size: 0.8, life: 1.6, color: [0xd9c8b0, 0xc9b8a4], spread: 2 })
      }
    })
  }
  const part = (o: Section): void => {
    const b = new Batch(), object = new THREE.Group()
    if ('draw' in o) o.draw(b)
    const shapes: Shape[] = 'storey' in o ? tower.fit(b, object, o.storey) : o.shapes
    object.add(b.mesh())
    const thing = s.add({
      name: o.name, cover: 'building', value: o.value, nature: 'bolted', at: [X + (o.at?.[0] ?? 0), o.y, Z + (o.at?.[1] ?? 0)], mass: o.mass, grip: o.grip, friction: 0.7, bounce: 0.05, shapes, stairs: 'storey' in o,
      object, debris: { bit: 'crumb', color: [STONE, TRIM], n: 24 }, onKnock: (t) => {
        // still standing, so the next blow counts as the first
        if (t.state === 'home') t.knocked = false
        else topple(t)
      }, onReset: () => { gone = Infinity; counted = false },
    })
    if ('storey' in o) tower.blocks.push(thing)
    stack.push({ y: o.y, thing })
  }
  for (let k = 0; k < 3; k++) part({
    name: 'Clock tower', value: 900, y: 3 + k * 6, mass: 420, grip: 1500, storey: k,
  })
  for (const px of [-1, 1]) for (const pz of [-1, 1]) part({ name: 'Belfry pillar', value: 260, y: DECK + OPEN / 2, at: [px * (w / 2 - 0.4), pz * (w / 2 - 0.4)], shapes: [{ kind: 'box', half: [0.4, OPEN / 2 - 0.02, 0.4] }], mass: 60, grip: 1500, draw: (b) => b.box(0.8, OPEN, 0.8, 0, 0, 0, STONE, LOOK.brick, 0.08) })
  part({
    name: 'Tower roof', value: 420, y: DECK + OPEN + 2, mass: 160, grip: 1500,
    shapes: [
      { kind: 'box', half: [3.5, 0.25, 3.5], at: [0, -1.8, 0] },
      { kind: 'hull', points: [...[-1, 1].flatMap(x => [-1, 1].map(z => new THREE.Vector3(x * 3.26, -1.55, z * 3.26))), new THREE.Vector3(0, 4.95, 0)] },
      { kind: 'ball', r: 0.35, at: [0, 5.1, 0] },
    ],
    draw: (b) => {
      b.box(w + 0.6, 0.5, w + 0.6, 0, -1.8, 0, TRIM, LOOK.plaster, 0.1).put(new THREE.ConeGeometry(w * 0.72, 6.5, 4, 1, false, Math.PI / 4), 0x3f7f7a, LOOK.tiles, 0, 1.7, 0)
      for (const e of [-1, 1]) {
        b.box(5.21, 0.25, 0.25, 0, -2.1, 2.65 * e, 0x62432f, LOOK.wood, 0)
        b.box(0.25, 0.25, 5.22, 2.65 * e, -2.1, 0, 0x62432f, LOOK.wood, 0)
        for (const f of [-1, 1]) {
          b.box(0.21, 1.38, 0.23, 1.94 * e, -2.57, 2.65 * f, 0x744731, LOOK.wood, 0, { rz: e * 0.76 })
          b.box(0.23, 1.38, 0.21, 2.65 * e, -2.57, 1.94 * f, 0x744731, LOOK.wood, 0, { rx: -f * 0.76 })
          b.cyl(0.16, 0.2, 0.17, e * 1.75, -2.134, f * 1.75, 0xffca76, LOOK.lamp, 9)
        }
      }
      b.ball(0.35, 0, 5.1, 0, 0xd9b04a, LOOK.metal).cyl(0.05, 0.05, 1.8, 0, 6, 0, 0xd9b04a, LOOK.metal, 6)
    },
  })
  const door = s.add({
    name: 'Clock tower door', cover: 'building', value: 380, nature: 'bolted', tally: { what: 'doors', id: 0 }, at: [X, 1.53, Z + w / 2 - 0.044],
    mass: 30, grip: 50, shapes: [{ kind: 'box', half: [0.924, 1.36, 0.066] }], debris: { bit: 'crumb', color: [0x6a3f2a], n: 16 },
    object: prototype('towerdoor', b => {
      for (let i = 0; i < 7; i++) b.box(0.266, 2.72, 0.13, (i - 3) * 0.264, 0, 0, i % 2 ? 0x6c3727 : 0x824328, LOOK.wood, 0.012)
      for (const e of [-1, 1]) {
        b.box(1.72, 0.13, 0.174, 0, e * 0.91, 0, BLUE, LOOK.metal, 0.015)
        for (let j = -2; j <= 2; j++) b.cyl(0.036, 0.036, 0.203, j * 0.35, e * 0.91, 0, BRASS, LOOK.metal, 8, { rx: Math.PI / 2 })
        b.ring(0.107, 0.025, 0.61, -0.22, e * 0.109, BRASS, LOOK.metal, {}, 14)
        b.ball(0.061, 0.61, -0.124, e * 0.093, BRASS, LOOK.metal)
      }
    }),
    onKnock: t => { s.sound.play('door', { at: t.home.p }); s.later(0.5, () => s.sound.play('bell', { at: t.home.p })) },
  })
  const bell = tower.bell = s.add({
    name: 'Town bell', cover: 'building', value: 3200, nature: 'bolted', at: [X, DECK + 2.7, Z], mark: 'bell', shapes: [
      { kind: 'post', r: 1.048, h: 1.88, at: [0, 0.47, 0] },
      { kind: 'post', r: 0.194, h: 2.74, at: [0, 0, 1.115] },
    ], mass: 300, grip: 9000, bounce: 0.6, debris: { bit: 'star', color: [0xf2c23a], n: 22 },
    onKnock: t => { tower.ring(s.time); s.sound.play('bell', { at: t.body.translation() }) },
    onReset: () => tower.stop(),
    object: tower.mount(prototype('bell', (b2) => {
      // A hollow bronze casting above eye level. Walk against the red pull
      // below the headstock to ring it without putting the lens in the bell.
      b2.spin([[0, 0.88], [0.43, 0.84], [0.51, 0.6], [0.63, 0.1], [0.76, -0.44], [0.98, -0.94],
        [1.086, -0.94], [1.041, -0.79], [0.83, -0.39], [0.69, 0.22], [0.58, 0.64], [0.44, 0.88], [0, 0.93]],
      0, 0.47, 0, 0xd99a3a, LOOK.metal, 30)
      for (const [r, y] of [[0.63, 1.012], [0.671, 0.83], [1.012, -0.23], [1.06, -0.41]] as const) {
        b2.ring(r, 0.042, 0, y, 0, 0xc48733, LOOK.metal, { rx: Math.PI / 2 }, 28)
      }
      b2.ball(0.222, 0, -0.48, 0, 0x624032, LOOK.metal)
      b2.cyl(0.07, 0.09, 1.56, 0, 0.38, 0, 0x73472a, LOOK.metal, 10)
      b2.cyl(0.15, 0.15, 0.94, 0, 1.73, 0, BLUE, LOOK.metal, 10)
      b2.box(0.22, 0.22, 2.51, 0, 1.59, 0, 0x773c22, LOOK.wood, 0.035)
      for (const e of [-1, 1]) b2.box(0.264, 0.264, 0.144, 0, 1.59, e * 1.115, BRASS, LOOK.metal, 0.018)
      b2.cyl(0.027, 0.028, 2.17, 0, 0.49, 1.115, 0xe1b773, LOOK.matte, 8)
      b2.cyl(0.054, 0.063, 0.52, 0, -0.83, 1.115, 0xd53927, LOOK.paint, 10)
      for (const lift of [-0.573, -0.62, -1.013, -1.067]) b2.cyl(0.069, 0.069, 0.036, 0, lift, 1.115, 0xffdb8e, LOOK.glow, 10)
      b2.ring(0.129, 0.028, 0, -1.213, 1.115, 0xffb122, LOOK.metal, {}, 18)
    })),
  })
  stack.push({ thing: bell, y: DECK + 2.7 })
  return tower
}
