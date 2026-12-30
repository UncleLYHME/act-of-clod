import * as THREE from 'three'
import { clamp } from '../core/math.ts'
import { Batch, prototype } from '../gfx/batch.ts'
import { LOOK, variant } from '../gfx/surface.ts'
import type { Thing } from '../physics/thing.ts'
import type { Site } from '../world/context.ts'
import { KERB } from '../world/ground.ts'
import { CRANE } from '../world/landmarks.ts'
import { grip } from './grip.ts'
import type { Post } from './post.ts'
import { plantFeet } from './stride.ts'

const { x, z, hook } = CRANE
export const KNOT = .95
const X = 6.51, Z = 23.52, HEIGHT = 1.045, GROUND = KERB + .033
const BRASS = 0xeaad3b, INK = 0x30354a, HEMP = 0xd39751
const up = new THREE.Vector3(0, 1, 0), scale = new THREE.Vector3(1, 1, 1)
const axis = new THREE.Vector3(), q = new THREE.Quaternion(), m = new THREE.Matrix4()
const hookIn = new THREE.Vector3(x, hook, z), hookOut = new THREE.Vector3(x + .46, hook, z)
const aim = new THREE.Vector3(), knot = new THREE.Vector3()

/** A standing block redirects the pull along the pavement, below the awning. */
function block(site: Site, release: (source: Thing) => void): Thing {
  return site.add({
    name: 'Return pulley', cover: 'street', nature: 'bolted', grip: 138, mass: 68, value: 310,
    at: [X, KERB, Z], shapes: [
      { kind: 'box', half: [.2, .077, .29], at: [0, .077, 0] },
      { kind: 'box', half: [.134, .51, .15], at: [0, .647, 0] },
    ],
    object: prototype('return-block', b => {
      b.box(.4, .15, .58, 0, .075, 0, INK, LOOK.metal, .03)
        .box(.18, .71, .2, 0, .45, 0, BRASS, LOOK.paint, .025)
      for (const e of [-1, 1]) {
        b.box(.055, .5, .245, e * .103, .881, 0, INK, LOOK.metal, .022)
        b.cyl(.163, .163, .04, e * .074, .823, 0, BRASS, LOOK.metal, 14, { rz: Math.PI / 2 })
        b.cyl(.061, .061, .03, e * .139, .823, 0, 0xa5b0be, LOOK.metal, 8, { rz: Math.PI / 2 })
        b.box(.19, .05, .21, 0, .39 + e * .095, 0, INK, LOOK.paint, .006)
        for (const k of [-1, 1]) b.cyl(.027, .027, .04, .137 * k, .16, e * .211, 0x98a2aa, LOOK.metal, 6)
      }
    }),
    onKnock: t => {
      if (t.state === 'home') { t.knocked = false; return }
      release(t)
    },
  })
}

/** Each grip travels with the hauling stroke, then slips back in turn. */
export function pull(time: number, i: number): number {
  return Math.max(0, Math.sin(time * 2.6 - i * .34))
}

export class Rigging {
  readonly block: Thing
  private readonly crew: readonly Post[]
  private readonly strands: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
  private readonly points = Array.from({ length: 6 }, () => new THREE.Vector3())
  private readonly line: THREE.Vector3[] = []
  private readonly foot = new THREE.Vector3(X, HEIGHT, Z)
  private readonly end = new THREE.Vector3(X, GROUND, 19.05)
  private readonly torn: THREE.Vector3[] = []
  private readonly heights: number[] = []
  private readonly fallen = Array.from({ length: 23 }, () => new THREE.Vector3())
  private age = 0

  constructor(site: Site, crew: readonly Post[], release: (source: Thing) => void) {
    this.crew = crew
    this.block = block(site, release)
    const rope = new Batch().cyl(.028, .028, 1, 0, .5, 0, HEMP, LOOK.matte, 8).bake()
    const strands = this.strands = new THREE.InstancedMesh(rope, variant(), 32)
    strands.frustumCulled = false
    strands.material.transparent = true
    strands.castShadow = strands.receiveShadow = true
    strands.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    site.scene.add(strands)
  }

  reset(): void {
    this.age = 0
    this.torn.length = this.line.length = 0
    this.strands.count = 0
  }

  /** Capture the line before anybody gets up. Nothing follows a fallen worker. */
  drop(): void {
    if (this.torn.length) return
    this.torn.push(...this.line.map(v => v.clone()))
    if (!this.torn.length) this.torn.push(this.foot.clone(), this.end.clone())
    for (const [i, point] of this.torn.entries()) this.heights[i] = point.y
    // A loose end feeds down through the upper pulley, then coils on the kerb.
    for (const [i, v] of this.fallen.entries()) {
      const a = i * .76, r = .41 - .009 * i
      v.set(X + r * Math.sin(a), GROUND + .008 * Math.sin(i * .48), Z + .51 - r * Math.cos(a))
    }
  }

  loose(h: number): void { this.age = Math.min(2.4, this.age + h) }

  /** Apply this after the crowd's ordinary animation and before it uploads the joints. */
  pose(time: number, pulling: number, hands: number): void {
    if (this.torn.length) return
    this.line.length = 0
    this.line.push(this.foot)
    for (const [i, p] of this.crew.entries()) {
      const { actor } = p, { fig } = actor, { limbs: l, look } = fig
      if (!actor.up || actor.act !== 'haul') continue
      const phase = time * 2.6 - i * .34, effort = (1 - Math.cos(phase)) * .5
      const reach = pulling * (1 - 2 * effort), strain = 1 - hands / 3
      l.lean = .022 + reach * .136 - strain * .09
      l.roll = l.spin = l.waist = 0
      l.nod = -.13 - .16 * effort - l.lean
      l.turn = .93 + .17 * Math.sin(phase)
      l.up = -look.tall * (.047 + .053 * effort + strain * .032)
      fig.plant = 1
      plantFeet(fig, 'haul', actor.who.gait, 0, 0, 0)
      for (const side of [1, -1] as const) {
        const hand = this.points[2 * i + (side === 1 ? 0 : 1)]!
        const slide = .118 * reach + .028 * Math.sin(phase * 2 + side)
        aim.set(X, HEIGHT + (look.tall - 1) * .71 - .038 * effort, actor.at.z + side * .197 * look.wide + slide)
        grip(fig, side, aim, hand)
        this.line.push(hand)
      }
    }
    this.line.push(this.end)
  }

  private span(a: THREE.Vector3, b: THREE.Vector3): void {
    axis.subVectors(b, a)
    scale.y = axis.length()
    if (scale.y < .002) return
    q.setFromUnitVectors(up, axis.divideScalar(scale.y))
    this.strands.setMatrixAt(this.strands.count++, m.compose(a, q, scale))
  }

  draw(thing: Thing): void {
    const { strands, torn } = this
    strands.count = 0
    let opacity = 1
    if (torn.length) {
      for (let i = 0; i < torn.length; i++) {
        const point = torn[i]!
        point.y = Math.max(GROUND, this.heights[i]! - Math.max(0, this.age - .024 * i) ** 2 * 4.9)
        if (i) this.span(torn[i - 1]!, point)
      }
      const drop = clamp(this.age ** 2 * 4.9 / hook)
      aim.lerpVectors(hookOut, this.fallen[0]!, drop)
      this.span(aim, this.fallen[0]!)
      for (let i = 1; i <= (this.fallen.length - 1) * drop; ++i) this.span(this.fallen[i - 1]!, this.fallen[i]!)
    } else if (thing.state !== 'gone') {
      const body = thing.body
      knot.set(0, KNOT, 0).applyQuaternion(body.rotation() as THREE.Quaternion).add(body.translation() as THREE.Vector3)
      this.span(knot, hookIn)
      this.span(hookOut, this.foot)
      for (let i = 1; i < this.line.length; ++i) this.span(this.line[i - 1]!, this.line[i]!)
      for (const { actor } of this.crew) if (actor.up) opacity = Math.min(opacity, actor.fig.opacity)
    }
    strands.material.opacity = opacity
    strands.material.depthWrite = opacity === 1
    strands.instanceMatrix.needsUpdate = true
  }
}
