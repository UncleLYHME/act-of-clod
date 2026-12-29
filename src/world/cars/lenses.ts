import * as THREE from 'three'
import { prototype, type Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { dent } from './panels.ts'
import { indicator } from './signals.ts'
import { carPart, distance } from './views.ts'
import type { Wear } from './wear.ts'

function lamp(profile: [number, number][]): THREE.BufferGeometry {
  return new THREE.LatheGeometry(profile.map(([r, d]) => new THREE.Vector2(r, d)), 24).rotateX(Math.PI / 2)
}
const SOCKET = lamp([[0, -.071], [.16, -.06], [.16, .012], [.15, .023], [0, .023]])
const BEZEL = lamp([[.144, .022], [.145, .03], [.135, .044], [.12, .046], [.116, .032]])
const LENS = lamp([[.122, .032], [.12, .046], [.1, .061], [.055, .07], [0, .072]])

/** Leave a dark recess when the bulb and glass break. The same
 * ellipses as the near model, with fewer facets around the rim. */
function housing(b: Batch): void {
  const n = distance(b) === 1 ? 16 : 10, turn = { rx: Math.PI / 2 }
  b.spin([[0, -.071], [.16, -.06], [.16, .022], [0, .022]], 0, 0, 0, 0x242430, LOOK.rubber, n, turn)
  b.spin([[.145, .021], [.14, .043], [.117, .043], [.116, .019]], 0, 0, 0, 0xcdd4d5, LOOK.metal, n, turn)
}
function glass(b: Batch, lit: boolean): void {
  b.spin([[.122, .032], [.12, .046], [.08, .067], [0, .072]], 0, 0, 0,
    lit ? 0xfff6db : 0xb7c3c2, lit ? LOOK.lamp : LOOK.gloss, distance(b) === 1 ? 16 : 10, { rx: Math.PI / 2 })
}

/** One fitting each side. A broken reflector leaves jagged glass,
 * a dark socket and the remains of the filament. */
export class Headlamp {
  readonly side: number
  readonly frame = new THREE.Group()
  private readonly origin: THREE.Vector3
  private readonly van: boolean
  private readonly round: boolean
  readonly lens: THREE.Mesh
  readonly shards: THREE.Mesh
  readonly lit: THREE.Mesh
  readonly tail = new THREE.Vector3()
  readonly frontSignal = new THREE.Vector3()
  readonly rearSignal = new THREE.Vector3()
  tailBroken = false
  broken = false

  constructor(side: number, van: boolean, round: boolean) {
    this.side = side
    this.van = van
    this.round = round
    this.origin = round ? new THREE.Vector3(side * .596, .174, 2.028)
      : new THREE.Vector3(side * (van ? .698 : .592), van ? .24 : .015, van ? 1.991 : 1.791)
    const socket = carPart('lamp-housing', b => {
      b.put(SOCKET, 0x242430, LOOK.rubber).put(BEZEL, 0xcdd4d5, LOOK.metal)
    }, housing)
    this.lens = carPart('headlamp-glass', b => {
      b.put(LENS, 0xb7c3c2, LOOK.gloss)
      b.ring(.095, .004, 0, 0, .061, 0xd9dbd1, LOOK.metal, {}, 20)
      b.cyl(.049, .056, .013, 0, 0, .07, 0xeeecd4, LOOK.gloss, 15, { rx: Math.PI / 2 })
      for (const e of [-1, 1]) b.box(.018, .101, .006, .079 * e, 0, .062, 0xcdd7de, LOOK.metal, .002)
    }, b => glass(b, false))
    this.lit = carPart('beam-glass', b => {
      b.put(LENS, 0xfff6db, LOOK.lamp)
      b.cyl(.061, .067, .016, 0, 0, .072, 0xffffff, LOOK.lamp, 16, { rx: Math.PI / 2 })
    }, b => glass(b, true))
    this.lit.castShadow = false
    this.shards = prototype('smashed-lamp', b => {
      for (const i of [0, 1, 4, 5, 6, 8, 11, 13]) {
        const angle = .438 * i
        b.put(new THREE.ConeGeometry(.024 + .01 * Math.sin(i), .058, 3),
          i % 3 ? 0x8f9aa5 : 0xb9d8e7, LOOK.gloss, .095 * Math.sin(angle), -.095 * Math.cos(angle), .048, { rz: angle, s: [1, 1 + i % 2 * .52, .275] })
      }
      b.cyl(.047, .049, .024, -.023, -.018, .029, 0x5e544c, LOOK.metal, 10, { rx: Math.PI / 2 })
      b.box(.017, .019, .047, -.025, -.012, .054, 0x9e702d, LOOK.metal, .003, { rx: .276 })
    })
    this.frame.add(socket, this.lens, this.shards, this.lit)
    if (!round) this.frame.scale.set(1.09, .725, 1)
    this.light(false)
  }

  fit(wear: Wear, damage = 1): void {
    const { x, y, z } = this.origin
    const k = dent(this.frame.position, wear, this.van, x, y, z, damage)
    if (damage === 1) this.broken = k > .515
    const e = this.side
    const back = dent(this.tail, wear, this.van, e * (this.van ? .795 : .63),
      this.van ? .218 : .107, this.van ? -1.982 : -1.802, damage)
    if (damage === 1) this.tailBroken = back > .515
    for (const front of [true, false]) {
      const p = indicator(front, this.van, this.round)
      dent(front ? this.frontSignal : this.rearSignal, wear, this.van, e * p.x, p.y, p.z, damage)
    }
    this.frame.rotation.set(k * .53, e * ((this.round ? 0 : .21) - k * .26), e * ((this.round ? 0 : .16) + k * .67))
    this.light(this.lit.visible)
  }

  light(on: boolean): void {
    this.lit.visible = !this.broken && on
    this.shards.visible = this.broken
    this.lens.visible = !this.broken && !on
  }
}
