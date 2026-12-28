import * as THREE from 'three'
import { prototype } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Shape, Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { corkscrew, drake, features } from './boxwood.ts'
import { RAIL } from './line.ts'

const LIFT = .212
const GREEN = [0x2f592d, 0x84a935, 0x738631, 0x668e31]
const leaf = new THREE.Vector3()

interface Bush {
  body: Thing
  crown: THREE.Group
  size: number
  bird: boolean
  due: number
  shook: number
  bent: boolean
}

function roots(bird: boolean, k: number): Shape[] {
  const shapes: Shape[] = [{ kind: 'post', r: k * .731, h: .44 * k, at: [0, .221 * k, 0] }]
  const ball = (y: number, z: number, r: number): Shape => ({ kind: 'ball', r: k * r, at: [0, k * (y + LIFT), k * z] })
  if (bird) {
    shapes.push(ball(.919, .142, .694), ball(.856, -.642, .686),
      ball(.994, -1.219, .389), ball(1.91, .669, .498), ball(1.803, 1.369, .229))
  } else {
    shapes.push(ball(.93, 0, .641), ball(1.735, 0, .507), ball(2.421, 0, .359), ball(2.928, 0, .239))
  }
  return shapes
}

function plinth() {
  return prototype('boxwood-plinth', b => {
    b.spin([[0, -.011], [.791, -.011], [.814, .093], [.758, .179], [.678, .198], [.678, .309],
      [.783, .342], [.757, .398], [.677, .446], [.612, .418], [0, .418]], 0, 0, 0, 0xcfbc96, LOOK.plaster, 32)
    b.cyl(.701, .701, .04, 0, .252, 0, 0x9c885e, LOOK.matte, 32)
    b.cyl(.642, .642, .027, 0, .421, 0, 0x674431, LOOK.asphalt, 32)
  })
}

export class Topiary {
  private row: Bush[] = []
  private readonly site: Site
  private last = -Infinity

  constructor(s: Site) {
    this.site = s
    const spiral = corkscrew(), duck = drake(), face = features(), base = plinth()
    const add = (dx: number, z: number, ry: number, size: number, bird = false) => {
      const x = RAIL.x + dx
      const crown = new THREE.Group(), object = new THREE.Group()
      object.userData.stir = 0
      object.scale.setScalar(size)
      object.add(base.clone(), crown)
      crown.position.y = LIFT
      if (bird) crown.add(duck.clone(), face.clone())
      else crown.add(spiral.clone())
      const body = s.add({
        name: bird ? 'Topiary duck' : 'Spiral yew', cover: 'street', nature: 'bolted',
        value: bird ? 530 : 310, mass: 54 * size, grip: 113 * size, bounce: .17,
        shapes: roots(bird, size), at: [x, .003, z], ry, object,
        debris: { bit: 'leaf', n: 24, color: GREEN },
        onSmack: t => { if (t.state === 'home') this.shake(bush) },
        onKnock: t => {
          if (t.state === 'home') { t.knocked = false; this.shake(bush); return }
          s.sound.play(bird ? 'quack' : 'snap', { at: t.body.translation() })
        },
        onReset: () => {
          bush.due = Infinity
          bush.shook = -Infinity
          crown.rotation.set(0, 0, 0)
          object.userData.stir++
          this.last = -Infinity
        },
      })
      const bush: Bush = { body, crown, size, bird, due: Infinity, shook: -Infinity, bent: false }
      this.row.push(bush)
    }
    for (const e of [-1, 1]) {
      add(3.393 * e, 42.572, -.383 * e, 1.12)
      add(3.555 * e, 60.617, 1.37 * e, .844)
      add(3.525 * e, 73.634, -1.57 * e, .975)
    }
    add(-2.787, 92.461, -2.251, 1.234, true)
    add(.341, 92.034, -2.131, .789, true)
    add(2.74, 92.564, -1.965, .685, true)
  }

  private shake(bush: Bush): void {
    const s = this.site
    bush.due = s.time
    if (!bush.bird || s.time - this.last < 1.126) return
    this.last = s.time
    let delay = 0
    for (const other of this.row) {
      if (other !== bush && other.bird && other.body.state === 'home') other.due = s.time + (delay += .397)
    }
  }

  step(): void {
    const s = this.site
    for (const b of this.row) {
      if (b.due > s.time) continue
      b.due = Infinity
      if (b.body.state !== 'home') continue
      b.shook = s.time
      const at = leaf.copy(b.body.home.p).setY(b.size * (b.bird ? 1.525 : 2.129))
      s.sound.play(b.bird ? 'quack' : 'paper', { at, k: .56 * b.size })
      s.particles.burst('leaf', at, {
        n: 14, size: .105, life: 2.27, speed: 2.151, spread: .49, color: GREEN, push: { x: 0, y: 1.56, z: 0 },
      })
    }
  }

  draw(): void {
    const s = this.site
    for (const b of this.row) {
      const { body, crown } = b
      const close = body.state === 'home' && s.eye.distanceToSquared(body.home.p) < 51 ** 2
      if (!close && !b.bent) continue
      const t = s.time - b.shook, at = s.time * 2.1 + body.home.p.z
      const wind = close ? Math.min(.012, .001 * s.breeze.length()) * Math.sin(at) : 0
      const shiver = close && t < 1.7 ? .077 * Math.sin(19 * t) * Math.exp(-3.47 * t) : 0
      crown.rotation.set(wind + shiver, 0, wind * .6 - shiver * .44)
      body.spec.object!.userData.stir++
      b.bent = close
    }
  }
}
