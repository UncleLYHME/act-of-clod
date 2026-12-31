import { Fixtures } from './fixtures.ts'
import { Mats } from './mats.ts'
import type { Dressing } from './displays.ts'
import * as THREE from 'three'
import type { Rng } from '../core/math.ts'
import { Batch } from '../gfx/batch.ts'
import { Distance } from '../gfx/distance.ts'
import { Kit } from '../gfx/kit.ts'
import type { WriteSign } from '../gfx/signs.ts'
import { RoomLights } from '../gfx/lights.ts'
import { glass, pane } from '../gfx/surface.ts'
import type { Particles } from '../gfx/particles.ts'
import type { Physics } from '../physics/physics.ts'
import { Thing, type ThingSpec } from '../physics/thing.ts'
import { Breakaway } from './cars/breakaway.ts'
import { Cabins } from './cabins.ts'
import { Rubble } from './rubble.ts'
import { Trees } from './trees.ts'
import { Yards } from './streets/yards.ts'
import type { Insured } from '../rules/claim.ts'
import type { Actor } from '../life/actor.ts'
import { Crowd } from '../life/crowd.ts'
import type { Sound } from '../audio/sound.ts'

/** What the town may ask of the game around it. */
export interface TownEvents {
  mark(name: string): void
  /** Follow the current event, or a specific object that caused a delayed effect. Null for the claimant. */
  attribute(source?: Thing): ((job: () => void) => void) | null
  /** Does something the claimant has nothing to do with. */
  unprompted(job: () => void): void
  /** Whether this fling has that mark already. */
  marked(name: string): boolean
  explode(at: THREE.Vector3, power: number): void
  ignite(t: Thing, at: THREE.Vector3): void
  /** Something went wrong as a consequence, worth money. */
  consequence(what: Insured, at: THREE.Vector3): void
  /** Glass, mostly. */
  smashed(what: Insured, at: THREE.Vector3): void
  /** Belongings that were in a room when it stopped being one. */
  wrecked(things: readonly Thing[], at: THREE.Vector3): void
  /** A building has started to go, or has gone. */
  building(stage: 'giving' | 'falling', at: THREE.Vector3, out: THREE.Vector3): void
  /** Something hidden has been found. `out` points back to the street. */
  secret(id: string, at: THREE.Vector3, out: THREE.Vector3): void
  /** Point the camera at something for a while. */
  watch(at: () => THREE.Vector3, seconds: number): void
  /** Where the player is, while a fling is on. */
  claimant(): THREE.Vector3 | null
  /** Someone walking down the street, rather than flying or driving. */
  pedestrian(): { pos: THREE.Vector3; vel: THREE.Vector3; grounded: boolean; underfoot: Thing | null } | null
  shout(text: string, at: THREE.Vector3): void
  /** One line for the local news. */
  news(text: string): void
  /** Paid on the spot. */
  reward(text: string, amount: number): void
  canSlap(): boolean
  slap(how: string, dir: THREE.Vector3, goose: boolean): void
  teleport(to: THREE.Vector3, v: THREE.Vector3): void
  /** Anybody within `radius` goes up at `speed`. */
  updraught(at: THREE.Vector3, radius: number, speed: number): void
  /** Wind: this much faster, for anybody who is off the ground. */
  blow(dv: THREE.Vector3): void
  /** The studio lamps, as a share of normal. */
  lights(k: number): void
}

/** Shared state while the town is being built. */
export class Site {
  readonly scene: THREE.Scene
  readonly physics: Physics
  readonly particles: Particles
  readonly sound: Sound
  readonly events: TownEvents
  readonly rng: Rng
  /** Scenery that never moves, merged into one mesh at the end. */
  readonly scenery = new Batch()
  readonly yards = new Yards(this.scenery)
  /** Pieces of buildings, which may fall off. */
  readonly masonry = new Kit(true)
  readonly lighting = new RoomLights()
  /** What people keep indoors. */
  readonly goods = new Kit(false)
  readonly fixtures = new Fixtures()
  readonly glass: GlassField
  readonly distance = new Distance()
  readonly mats = new Mats()
  /** Everybody out of doors. */
  readonly crowd: Crowd
  /** Anything that lights up the pavement after dark. */
  readonly lamps: Thing[] = []
  /** People with one particular job, who still need to move their arms. */
  readonly extras: Actor[] = []
  /** Boards that come down with a building they are fixed to. */
  readonly signs: { building: string; things: Thing[] }[] = []
  readonly rubble: Rubble
  readonly parts = new Breakaway(this)
  readonly cabins: Cabins
  readonly trees: Trees
  /** Signs that can be rewritten, by name. Signs with the same name always say the same. */
  readonly boards = new Map<string, { lines: readonly string[]; at: { x: number; y: number; z: number }; write: WriteSign }>()
  board(name: string, lines: readonly string[], [x, y, z]: readonly [number, number, number], write: WriteSign): void {
    const had = this.boards.get(name)
    this.boards.set(name, { lines, at: { x, y, z }, write: had ? (l, roll) => { had.write(l, roll); write(l, roll) } : write })
  }

  constructor(o: { scene: THREE.Scene; physics: Physics; particles: Particles; sound: Sound; events: TownEvents; rng: Rng }) {
    this.scene = o.scene
    this.physics = o.physics
    this.particles = o.particles
    this.sound = o.sound
    this.events = o.events
    this.rng = o.rng
    this.glass = new GlassField(o.scene)
    this.crowd = new Crowd(o.scene, 160, { shadow: true, far: 130 })
    this.cabins = new Cabins(this)
    this.rubble = new Rubble(this)
    this.trees = new Trees(this)
  }

  /** Share of the usual speed that it takes the player to go through a wall. */
  breach = 1
  /** Share of the usual rubble. */
  mess = 1
  /** Where the town is being looked at from. */
  readonly eye = new THREE.Vector3()
  /** Wind where the set is open to the weather. */
  readonly breeze = new THREE.Vector3()
  /** Seconds since the town was built. */
  time = 0
  private readonly timers: { left: number; act: () => void }[] = []
  /** Run something after `seconds` of game time. Forgotten when the town is reset. */
  later(seconds: number, act: () => void): void {
    const run = this.events.attribute()
    this.timers.push({ left: seconds, act: run ? () => run(act) : act })
  }
  tick(h: number): void {
    this.time += h
    this.fixtures.step(h)
    for (let i = this.timers.length - 1; i >= 0; i--) {
      const t = this.timers[i]
      if (!t || (t.left -= h) > 0) continue
      this.timers.splice(i, 1)
      t.act()
    }
  }
  get pending(): boolean {
    return this.timers.length > 0
  }
  forget(): void {
    this.timers.length = 0
    this.particles.clear()
  }

  add(spec: ThingSpec): Thing {
    const { cabin, collision, onStrike } = spec
    if (cabin) spec = { ...spec, onStrike: (me, s) => {
      const blow = collision ? collision.hit(me, s) : s
      if (!blow) return 0
      this.cabins.strike(me, blow)
      return onStrike?.(me, blow) ?? 0
    } }
    const t = new Thing(this.physics, spec)
    if (cabin) this.cabins.join(t, cabin)
    this.physics.add(t)
    if (spec.object) {
      this.scene.add(spec.object)
      this.distance.add(spec.object)
    }
    return t
  }

  /** A window pane that breaks. Panes share one instanced mesh, so a whole street of them is a single draw call. */
  pane(o: { name: string; value: number; w: number; h: number; at: readonly [number, number, number]; ry: number; rx?: number; depth?: number; solid?: boolean; dressing?: Dressing }): Thing {
    const slot = this.glass.add(o.w, o.h, o.at, o.ry, o.rx), stock = o.dressing
    return this.add({
      name: o.name, cover: 'glass', value: o.value, nature: 'glass', at: o.at, ry: o.ry, solidGlass: o.solid,
      shapes: [{ kind: 'box', half: [o.w / 2, o.h / 2, o.depth ?? 0.16], rx: o.rx ?? 0 }],
      // A clean, fast strike carries the projectile through the broken
      // light. The surrounding bars still catch anything too wide.
      onStrike: o.solid ? (_, { by, speed }) => by?.moving && !by.spec.axles ? Math.min(.81, 1 - 3 / speed) : 0 : undefined,
      debris: { bit: 'shard', color: [0xbfe3ea, 0x8fc6d8, 0xe3f2f0], n: Math.round(8 + o.w * o.h * 3) },
      skin: { place: () => undefined, show: (on) => {
        this.glass.show(slot, on)
        if (stock) this.masonry.show(stock.piece, on)
      } },
      onKnock: stock && (t => this.particles.burst('crumb', t.home.p, {
        n: 13, speed: 3.8, size: 0.14, life: 1.7, color: stock.colors, spread: 0.78, push: { x: 0, y: 2, z: 0 },
      })),
    })
  }
}

/** Local coordinates of a building or a stall to world coordinates. */
export const place = (x: number, z: number, ry: number) => (lx: number, y: number, lz: number): [number, number, number] => [x + lx * Math.cos(ry) + lz * Math.sin(ry), y, z - lx * Math.sin(ry) + lz * Math.cos(ry)]

const MAX_PANES = 3200
const M = new THREE.Matrix4(), HIDE = new THREE.Matrix4().makeScale(0, 0, 0), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0)

class GlassField {
  private readonly mesh: THREE.InstancedMesh
  private readonly home: THREE.Matrix4[] = []

  constructor(scene: THREE.Scene) {
    this.mesh = new THREE.InstancedMesh(pane(new THREE.BoxGeometry(1, 1, 1)), glass(0.17), MAX_PANES)
    this.mesh.count = 0
    this.mesh.frustumCulled = false
    this.mesh.receiveShadow = true
    scene.add(this.mesh)
  }

  add(w: number, h: number, at: readonly [number, number, number], ry: number, rx = 0): number {
    const i = this.home.length
    if (i >= MAX_PANES) throw new Error('Too many panes: raise MAX_PANES')
    M.compose(P.set(...at), rx ? Q.setFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')) : Q.setFromAxisAngle(UP, ry), S.set(w, h, 0.03))
    this.home.push(M.clone())
    this.mesh.setMatrixAt(i, M)
    this.mesh.setColorAt(i, new THREE.Color().setHSL(0.53 + (i % 5) * 0.008, 0.4, 0.62 + (i % 3) * 0.05))
    this.mesh.count = i + 1
    return i
  }

  show(i: number, on: boolean): void {
    this.mesh.setMatrixAt(i, on ? (this.home[i] ?? HIDE) : HIDE)
    this.mesh.instanceMatrix.needsUpdate = true
  }
}
