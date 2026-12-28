import * as THREE from 'three'
import { Cord, rail } from './cord.ts'
import { type Batch, prototype } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Thing } from '../physics/thing.ts'
import type { Spot } from './props.ts'
import { place, type Site } from './context.ts'

const CREAM = 0xffefcb, CORD = 0x463f39
const shorts = [[0xf5f2ea, 1], [0xe88a9a, .8], [0x5f9ac0, 1.25], [0xf2c23a, .7]] as const

// A little fullness between the seams. Both hems and the stripe travel
// with the cloth as it swings under the pegs.
function garment(b: Batch, c: number, k: number): void {
  b.at(0, 0, 0, 0, () => {
    b.box(.94, .303, .105, 0, .136, 0, c, LOOK.matte, .049)
    b.box(.935, .064, .114, 0, .272, 0, CREAM, LOOK.matte, .012)
    for (const e of [-1, 1]) {
      b.box(.428, .34, .108, e * .248, -.115, 0, c, LOOK.matte, .042, { rz: e * .191 })
      b.box(.406, .045, .114, e * .276, -.258, 0, CREAM, LOOK.matte, .009, { rz: e * .191 })
      for (let i = 0; i < 3; i++) b.gem(.044, 1, e * (.124 + i * .12), .178 - i * .089, .048, 0xc14234, LOOK.matte, { s: [1, 1, .32] })
    }
    b.box(.09, .076, .032, 0, .243, .049, 0x384563, LOOK.paint, .009)
  }, k)
}

interface Load {
  t: Thing
  pivot: THREE.Group
  k: number
  phase: number
}

/** Both supports bear the washing. A tap shakes the line. If either
 * end goes down, nobody left on the line can stay up. */
export class Washing {
  private readonly load: Load[] = []
  private readonly posts: Thing[] = []
  private readonly rope: Cord
  private readonly site: Site
  private shake = 0

  constructor(s: Site, [x, z, ry = 0]: Spot) {
    this.site = s
    const at = place(x, z, ry)
    const pegs: number[] = []
    for (const e of [-1, 1]) this.posts.push(s.add({
      name: 'Washing line post', cover: 'street', value: 90, nature: 'bolted', at: at(e * 3, 1.2, 0), ry, mass: 14, grip: 48,
      shapes: [{ kind: 'post', r: .074, h: 2.4 }],
      object: prototype('linePost', b => {
        b.cyl(.063, .076, 2.4, 0, 0, 0, CREAM, LOOK.paint, 8)
        b.cyl(.115, .115, .305, 0, -1.052, 0, 0x736863, LOOK.matte, 8)
        b.ball(.088, 0, 1.218, 0, 0x549490, LOOK.gloss)
        for (let j = -1; j <= 1; j++) b.cyl(.084, .084, .023, 0, 1.126 + j * .037, 0, CORD, LOOK.matte, 9)
      }),
      onSmack: t => {
        if (!this.rope.taut) return
        this.shake = 1
        s.sound.play('creak', { at: t.home.p, k: .51 })
      },
      onKnock: t => {
        if (t.state === 'home') { t.knocked = false; this.shake = 1; return }
        this.drop(t, e)
      },
      onReset: () => { this.rope.reset(); this.shake = 0 },
    }))
    for (const [i, [color, k]] of shorts.entries()) {
      const dx = -2.025 + i * 1.35, h = rail(dx), a = Math.atan(.42 * dx / 9)
      const root = new THREE.Group(), pivot = new THREE.Group()
      const cloth = prototype('garment' + color, b => garment(b, color, k))
      pivot.rotation.order = 'ZXY'
      pivot.position.y = .292 * k
      pivot.rotation.z = a
      cloth.position.y = -.292 * k
      pivot.add(cloth)
      root.add(pivot)
      root.userData.stir = 0
      for (const e of [-1, 1]) {
        const u = dx + e * .382 * k
        pegs.push(u)
      }
      const t = s.add({
        name: 'Pants, family size', cover: 'contents', value: 130, nature: 'bolted', object: root,
        at: at(dx, h - .292 * k, 0), ry, mass: 3, grip: 4, damping: 2.42,
        shapes: [{ kind: 'box', half: [.454 * k, .303 * k, .068] }],
        debris: { bit: 'paper', color: [color], n: 5 },
        onKnock: item => {
          this.shake = .47
          s.sound.play('paper', { at: item.body.translation() })
        },
        onReset: () => { pivot.rotation.set(0, 0, a, 'ZXY'); root.userData.stir++ },
      })
      this.load.push({ t, k, pivot, phase: i * .621 + x })
    }
    const rope = this.rope = new Cord(pegs)
    rope.position.set(x, 0, z)
    rope.rotation.y = ry
    s.scene.add(rope)
  }

  private drop(post: Thing, side: number): void {
    if (!this.rope.release(side)) return
    this.site.sound.play('snap', { at: post.home.p })
    for (const { t, phase } of this.load) {
      if (t.state !== 'home') continue
      t.loosen()
      t.body.setLinvel({ x: .46 * Math.sin(phase), y: -.55, z: .41 * Math.cos(phase) }, true)
      t.body.setAngvel({ x: Math.sin(phase) * 2, y: .65 * side, z: .71 * Math.cos(phase) }, true)
    }
  }

  draw(wind: number): void {
    this.rope.draw()
    const t = this.site.time
    for (const { t: item, phase, pivot, k } of this.load) {
      if (item.state !== 'home') continue
      const breeze = (.091 + wind * .13) * (.8 + .49 * Math.sin(t * 1.1 + phase)) / k
      const swing = breeze * Math.sin(t * (2.37 + .6 * wind) + phase) + .36 * this.shake ** 2 * Math.sin(23 * (1 - this.shake) + phase)
      pivot.rotation.x = swing
      item.spec.object!.userData.stir++
    }
  }

  step(h: number): void {
    // A slow collision can overcome the bolts without earning a knock.
    for (let i = 0; i < this.posts.length; i++) {
      const post = this.posts[i]!
      if (post.state !== 'home') this.drop(post, i ? 1 : -1)
    }
    this.rope.step(h)
    this.shake = Math.max(0, this.shake - h)
    // Ease a detached pair back into its own collision box while it falls.
    for (const { t, pivot } of this.load) {
      if (t.state !== 'loose' || !pivot.rotation.x && !pivot.rotation.z) continue
      const k = Math.abs(pivot.rotation.x) + Math.abs(pivot.rotation.z) < .002 ? 0 : Math.exp(-12 * h)
      pivot.rotation.x *= k
      pivot.rotation.z *= k
      t.spec.object!.userData.stir++
    }
  }
}
