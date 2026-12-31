import * as THREE from 'three'
import { prototype } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { registration } from '../plates.ts'
import { carPart, distance } from './views.ts'
import type { End } from './wear.ts'
import { bend, moulding } from './bumper.ts'
import { hubRadius } from './suspension.ts'

/** Brake disc, studs, caliper, hub cap and the end of the half shaft. */
export function hub(side: number, van: boolean): THREE.Mesh {
  const r = hubRadius(van), flat = { rz: Math.PI / 2 }
  return prototype('bare-hub:' + side + van, b => {
    b.cyl(.059, .058, .215, -.11 * side, 0, 0, 0x42404a, LOOK.metal, 12, flat)
    b.cyl(r, r, .032, -.019 * side, 0, 0, 0xb6ac9d, LOOK.metal, 24, flat)
    b.cyl(r * .56, r * .56, .046, .009 * side, 0, 0, 0x866554, LOOK.metal, 18, flat)
    b.cyl(.037, .037, .055, .03 * side, 0, 0, 0x3a3843, LOOK.metal, 12, flat)
    b.ring(.112, .004, -.003 * side, 0, 0, 0x888584, LOOK.metal, { ry: Math.PI / 2 }, 24)
    for (let i = 0; i < 5; i++) {
      const a = i * 2 * Math.PI / 5
      b.cyl(.011, .011, .053, .049 * side, Math.cos(a) * .059, Math.sin(a) * .059, 0xe8d8ac, LOOK.metal, 8, flat)
    }
    b.box(.093, .144, .079, -.018 * side, .022, r - .024, 0x963b2b, LOOK.paint, .023, { rx: -.153 })
  })
}

/** Riveted mounts, a twisted strip of reinforcement, fins and a loose lead. */
function braces(van: boolean, front: boolean): THREE.Mesh {
  const e = front ? 1 : -1
  const z = front ? van ? 1.985 : 1.785 : van ? -1.92 : -1.74
  const y = van ? -.298 : -.191
  return prototype('reinforcement:' + van + front, b => {
    b.at(0, y, z, front ? 0 : Math.PI, () => {
      b.box(1.35, .136, .112, 0, -.011, .001, 0x312e38, LOOK.rubber, .016)
      for (let j = -10; j <= 10; j++) {
        b.box(.024, .096, .02, j * .044, 0, .062, 0x65626a, LOOK.metal, .001)
      }
      b.pipe([[-.66, .054, .071], [-.451, .015, .087], [-.073, .028, .086], [.192, .004, .09], [.666, .023, .081]],
        .024, 0x8f8f96, LOOK.metal, 7)
      for (const side of [-1, 1]) {
        b.box(.143, .139, .154, side * .541, -.016, .039, 0x765046, LOOK.metal, .019, { rz: side * .21 })
        b.box(.116, .095, .039, side * .541, -.026, .111, 0x494550, LOOK.metal, .006, { rz: side * .21 })
        for (const d of [-1, 1]) b.cyl(.014, .014, .02, side * .541 + d * .031, -.026, .135, 0xb1afa6, LOOK.metal, 6, { rx: Math.PI / 2 })
      }
      b.pipe([[.613 * e, 0, .061], [.645 * e, -.067, .087], [.626 * e, -.146, .126], [.559 * e, -.192, .132]],
        .01, 0x262534, LOOK.rubber, 6)
      b.box(.036, .044, .034, .557 * e, -.195, .132, 0xad6334, LOOK.metal, .006, { rz: -.75 * e })
    })
  })
}

/** The plate comes away with the front bumper. At the back, the
 * plate is on the boot lid and only the reflectors come away. */
export class Bumper {
  readonly mesh: THREE.Mesh
  readonly mount: THREE.Vector3
  readonly half: readonly [number, number, number]
  readonly front: boolean
  readonly exposed: THREE.Mesh
  private original: THREE.BufferGeometry
  private bent = 0
  private spring = 0
  private age = 0

  constructor(front: boolean, van: boolean, tag: string, painted?: number) {
    this.front = front
    this.exposed = braces(van, front)
    this.exposed.visible = false
    if (front) {
      const y = van ? -.32 : -.225
      this.mount = new THREE.Vector3(0, y, (van ? 1.985 : 1.785) - .062)
      this.half = [van ? .963 : .858, van ? .136 : .08, .118]
      this.mesh = carPart('front-bumper:' + van + tag + painted, b => {
        if (painted !== undefined) {
          moulding(b, 1.947, .185, .248, -.002, .014, painted, LOOK.gloss, .031)
          moulding(b, 1.956, .048, .257, .113, .018, painted, LOOK.gloss, .009)
          moulding(b, 1.824, .016, .031, .072, .135, 0xa06222, LOOK.gloss, .004)
          b.box(.569, .131, .022, 0, -.017, .144, 0xfff5dc, LOOK.paint, .008)
          if (!distance(b)) registration(b, tag, -.017, .156)
        } else {
          moulding(b, van ? 1.93 : 1.72, van ? .29 : .163, .24, 0, 0, 0x353746, LOOK.rubber, .08)
          b.box(.55, .121, .037, 0, 0, .132, 0xfff5dc, LOOK.paint, .01)
          if (!distance(b)) registration(b, tag, 0, .151)
          for (const e of [-1, 1]) b.box(.32, .051, .03, e * .56, 0, .114, 0x131828, LOOK.matte, .01)
        }
      })
    } else {
      this.mount = new THREE.Vector3(0, van ? -.35 : -.234, (van ? -1.92 : -1.74) + .043)
      this.half = [van ? .979 : .843, .088, .104]
      this.mesh = carPart('back-bumper:' + van, b => {
        moulding(b, van ? 1.96 : 1.69, .178, .21, 0, 0, 0x343746, LOOK.rubber, .08)
        for (const e of [-1, 1]) {
          b.box(.24, .061, .017, e * .599, .003, -.104, 0x171626, LOOK.matte, .008)
          b.box(.186, .026, .01, e * .599, .003, -.115, 0xb02b34, LOOK.gloss, 0)
        }
      })
    }
    this.mesh.name = front ? 'Front bumper' : 'Rear bumper'
    this.original = this.mesh.geometry
    this.mesh.position.copy(this.mount)
  }

  /** The next impact and repair start with the fitted finish. */
  respray(surface: THREE.BufferGeometry): void {
    this.mesh.geometry = this.original = surface
  }

  /** Transfer the bent moulding to the debris pool. The garage gets
   * the original part, even if the old one is still in the street. */
  torn(bias: number): THREE.BufferGeometry {
    const part = this.mesh.geometry === this.original ? this.original.clone() : this.mesh.geometry
    this.mesh.geometry = this.original
    bend(this.original, part, this.front, bias, 1, true)
    return part
  }

  /** Pivot about the surviving clip. The cover drops once, rebounds
   * off the strap and comes to rest without another physics body. */
  step(h: number): boolean {
    if (!this.spring) return false
    const t = this.age += h
    if (t >= .65) this.spring = 0
    const roll = this.spring * Math.exp(-10 * t) * (Math.cos(14 * t) + 10 / 14 * Math.sin(14 * t))
    this.mesh.rotation.z = roll
    this.mesh.position.y = this.mount.y + Math.sign(this.spring) * Math.sin(roll) * .57
    return true
  }

  fit(end: End, damage = 1): void {
    const { bumper, bias } = end, e = this.front ? 1 : -1
    const k = bumper < 1 ? bumper * damage : 1
    this.mesh.position.copy(this.mount)
    // Before the last clip lets go the mount is still compressed
    // behind the fascia. Don't draw its bolts through the plastic.
    this.exposed.position.z = k < 1 ? -e * .099 : 0
    this.mesh.position.z -= e * .05 * end.crease * damage
    if (k >= 1 || damage !== 1 || !bumper) this.spring = 0
    else if (bumper > this.bent && k > .36) {
      this.spring = (bias < -.06 ? -1 : 1) * .18 * ((k - .36) / .64) ** 1.3
      this.age = 0
    }
    this.bent = bumper
    if (!this.step(0)) this.mesh.rotation.z = 0
    if (k > .04 && k < 1) {
      if (this.mesh.geometry === this.original) this.mesh.geometry = this.original.clone()
      bend(this.original, this.mesh.geometry, this.front, bias, k, false)
    } else if (this.mesh.geometry !== this.original) {
      this.mesh.geometry.dispose()
      this.mesh.geometry = this.original
    }
    this.mesh.visible = k < 1
    this.exposed.visible = k >= .69
  }
}
