import * as THREE from 'three'
import { clamp } from '../core/math.ts'
import { MASONRY, RAPIER } from '../physics/physics.ts'
import type { Shape, Strike, Thing } from '../physics/thing.ts'
import type { Site } from './context.ts'
import { SHOP_HEIGHT, type Section } from './shopfronts.ts'

interface Board {
  id: number
  sound: 'latch' | 'clink'
  centre: THREE.Vector3
  half: [number, number, number]
}

interface Slot {
  part: Thing
  box: Extract<Shape, { kind: 'box' }>
  board?: Board
}

/** A standing flat only needs one body. Reserve enough loose bodies
 * for several neighbouring fronts, fitting each to the actual panel
 * that comes off the wall. The graphics stay in the scenery batch. */
export class Timber {
  private readonly pool: Slot[] = []
  private next = 0

  constructor(s: Site) {
    for (let i = 0; i < 54; i++) {
      const box: Slot['box'] = { kind: 'box', half: [1, 1, .1] }
      const part = s.add({
        name: 'Painted plywood', cover: 'building', value: 0, nature: 'loose', offstage: true, rubble: true,
        at: [i, -58, 0], shapes: [box], mass: 9, friction: .83, bounce: .083, damping: .74, groups: MASONRY,
        skin: {
          place: (p, q) => {
            if (slot.board) s.goods.place(slot.board.id, p, q, slot.board.centre)
          },
          show: on => {
            if (!slot.board) return
            s.goods.show(slot.board.id, on)
            if (!on) slot.board = undefined
          },
        },
        onStrike: (t, hit) => {
          if (hit.speed > 6) s.sound.play('clatter', { at: t.body.translation(), k: clamp(hit.speed / 26, .19, .61) })
          return 0
        },
      })
      const slot: Slot = { part, box }
      part.remove()
      this.pool.push(slot)
    }
  }

  drop(board: Board, centre: THREE.Vector3, q: THREE.Quaternion, velocity: THREE.Vector3, spin: THREE.Vector3): void {
    const slot = this.pool[this.next]!, { part, box } = slot
    this.next = (this.next + 1) % this.pool.length
    if (part.state !== 'gone') part.remove()
    slot.board = board
    box.half = board.half
    const collider = part.colliders[0]!
    collider.setShape(new RAPIER.Cuboid(...board.half))
    collider.setMass(part.mass)
    part.appear(centre)
    part.body.setRotation(q, true)
    part.body.setLinvel(velocity, true)
    part.body.setAngvel(spin, true)
    part.sync()
  }
}

/** Plywood is cut at the door jambs, the fascia and the floor lines.
 * All sections use the very same origin until the uprights break. */
export class Flat {
  readonly section: Section
  private readonly boards: Board[] = []
  private readonly row: number[] = []
  private readonly s: Site
  private readonly pivot: THREE.Vector3
  private touched?: Board

  constructor(s: Site, index: number, at: readonly [number, number, number], ry: number, h: number) {
    this.s = s
    this.pivot = new THREE.Vector3(0, h / 2, 0)
    this.section = (x, y, w, height, depth, draw, sound = 'clink') => {
      const id = s.goods.of(`sheet${index}/${this.boards.length}`, draw, at, ry)
      this.row.push(id)
      const z = y > SHOP_HEIGHT ? -.018 : depth / 2 - .06
      this.boards.push({ id, sound, centre: new THREE.Vector3(x, y, z), half: [w * .493, height * .49, depth / 2] })
    }
  }

  /** Push on a locked door or the painted glass. Only the panel under
   * the hand flexes. A moving flat has already taken over its pose. */
  knock(me: Thing, { at }: Strike): void {
    if (this.touched || me.state !== 'home') return
    const { p, q } = me.home
    const local = at.clone().sub(p).applyQuaternion(q.clone().invert()).add(this.pivot)
    // A blow to a rear prop already made a thud. Leave the shop window still.
    if (local.z < -.21) return
    const board = this.boards.find(({ centre, half }) =>
      Math.abs(centre.x - local.x) <= half[0] + .035 && Math.abs(centre.y - local.y) <= half[1] + .023)
    if (!board) return
    this.touched = board
    const start = this.s.time, push = new THREE.Vector3(0, 0, local.z < 0 ? .083 : -.083).applyQuaternion(q)
    this.s.sound.play(board.sound, { at, k: .74 })
    const move = () => {
      if (this.touched !== board) return
      const age = this.s.time - start
      if (me.state !== 'home') this.touched = undefined
      else if (age >= .37) this.reset()
      else {
        const depth = Math.sin(age * 47) * Math.exp(-age * 11)
        this.s.goods.place(board.id, p.clone().addScaledVector(push, depth), q, this.pivot)
        this.s.later(0, move)
      }
    }
    this.s.later(0, move)
  }

  reset(): void {
    // After a crash the upright pose has been through Rapier. Restore
    // the whole row to the same exact matrix when a knock settles.
    if (this.touched) for (const id of this.row) this.s.goods.home(id)
    this.touched = undefined
  }

  skin(braces: number) {
    const ids = this.row
    ids.push(braces)
    this.s.goods.row(ids)
    return {
      place: (p: THREE.Vector3, q: THREE.Quaternion) => {
        for (const id of ids) this.s.goods.place(id, p, q, this.pivot)
      },
      show: (on: boolean) => {
        for (const id of ids) this.s.goods.show(id, on)
      },
    }
  }

  split(timber: Timber, me: Thing, hit: Strike): number {
    if (hit.speed < 13 || me.state === 'gone') return 0
    const { rng, sound, particles } = this.s, at = hit.contact?.at ?? hit.at
    const q = new THREE.Quaternion().copy(me.body.rotation() as THREE.Quaternion)
    const origin = new THREE.Vector3().copy(me.body.translation()).sub(this.pivot.clone().applyQuaternion(q))
    const local = at.clone().sub(origin).applyQuaternion(q.clone().invert())
    this.touched = undefined
    me.remove()
    for (const board of this.boards) {
      const centre = board.centre.clone().applyQuaternion(q).add(origin)
      const delta = board.centre.clone().sub(local)
      // The struck boards are driven through the set. Losing the feet
      // pitches the upper rows back out over the pavement.
      const kick = 1 / (1 + delta.lengthSq() * .126), side = Math.sign(delta.x)
      const v = new THREE.Vector3(side * rng.range(.51, 1.6), rng.range(.33, 1.49),
        rng.range(.92, 2.55)).applyQuaternion(q).addScaledVector(hit.v, .686 * kick)
      const spin = new THREE.Vector3(rng.range(.45, 1.86), -side * rng.range(.27, 2.31),
        -side * rng.range(.11, .71)).applyQuaternion(q)
      timber.drop(board, centre, q, v.clampLength(0, 24), spin)
    }
    particles.burst('crumb', at, { n: 32, speed: 7, size: .219, life: 3.6,
      color: [0xc79a62, 0xd9b48a, 0xb97a6a, 0xa99aa8], spread: 1.25, push: { x: hit.v.x * .38, y: hit.v.y * .33 + 2, z: hit.v.z * .38 } })
    particles.burst('puff', at, { n: 9, speed: 3, size: .59, life: 1.2, color: 0xe8d9b5, spread: 1.5 })
    sound.play('crunch', { at })
    sound.play('snap', { at })
    return .78
  }
}
