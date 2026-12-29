import * as THREE from 'three'
import { clamp } from '../../core/math.ts'
import { prototype } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { letter } from '../plates.ts'

const chrome = 0xc5cfce, ink = 0x26344b, red = 0xc2382d

export const lockerX = (van: boolean) => van ? -.306 : -.425

/** The papers stay caught under the clip on the inside of the lid.
 * The door hits its straps first, then the forms settle against it. */
export class Glovebox {
  readonly lid: THREE.Mesh
  private readonly forms: THREE.Mesh
  private last = -1

  constructor(van: boolean) {
    this.lid = prototype('glovebox' + van, b => {
      b.box(.247, .113, .011, 0, .0565, 0, van ? 0x81908e : 0x98583e, van ? LOOK.matte : LOOK.wood, .005)
      b.box(.083, .027, .01, 0, .083, .006, ink, LOOK.rubber, .003)
      b.box(.075, .017, .016, 0, .084, .011, chrome, LOOK.metal, .005)
      b.box(.231, .102, .008, 0, .0565, -.006, 0x363744, LOOK.rubber, .004)
      const end = new THREE.Shape()
      end.moveTo(.005, .004)
      end.lineTo(.1, .004)
      end.absarc(0, .004, .1, 0, 1.52, false)
      const guard = new THREE.ExtrudeGeometry(end, { depth: .005, bevelEnabled: false, curveSegments: 6 })
      for (const side of [-1, 1]) {
        b.put(guard, 0x414458, LOOK.rubber, side * .115 - .0025, 0, 0, { ry: Math.PI / 2 })
        b.box(.007, .105, .024, side * .118, .056, -.012, ink, LOOK.matte, .002)
        b.cyl(.006, .006, .046, side * .079, .002, .001, chrome, LOOK.metal, 10, { rz: Math.PI / 2 })
      }
    })
    this.lid.position.set(lockerX(van), -.031, .03)
    this.forms = prototype('policy papers', b => {
      b.box(.172, .107, .009, 0, 0, 0, 0xb47b3a, LOOK.matte, .002)
      b.box(.163, .102, .004, .007, .004, .005, 0xffc968, LOOK.matte, .001, { rz: -.089 })
      b.box(.149, .102, .003, -.011, .002, .009, 0xf6e6c2, LOOK.matte, 0, { rz: .073 })
      b.box(.135, .093, .002, 0, 0, .011, 0xefe3c8, LOOK.matte, 0)
      b.box(.135, .021, .001, 0, .036, .013, ink, LOOK.matte, 0)
      for (const [i, ch] of Array.from('CLOD').entries()) b.put(letter(ch), 0xffecbd, LOOK.matte,
        -.054 + .012 * i, .036, .014, { s: .00108 })
      for (let i = 0; i < 5; i++) {
        const w = i % 2 ? .078 : .105
        b.box(w, .003, .001, -.056 + w / 2, .015 - .01 * i, .013, 0x7f8691, LOOK.matte, 0)
      }
      for (const [i, ch] of Array.from('VOID').entries()) {
        const x = (i - 1.5) * .019
        b.put(letter(ch), red, LOOK.matte, .009 + x, -.009 + .19 * x, .015, { s: .00185, rz: .19 })
      }
      for (const s of [-1, 1]) {
        b.box(.092, .003, .001, .009 - .003 * s, -.009 + .015 * s, .015, red, LOOK.matte, 0, { rz: .19 })
        b.box(.003, .033, .001, .009 + .045 * s, -.009 + .0086 * s, .015, red, LOOK.matte, 0, { rz: .19 })
      }
      b.box(.044, .013, .018, 0, .049, .011, chrome, LOOK.metal, .003)
    })
    this.forms.visible = this.forms.castShadow = this.lid.castShadow = false
    this.lid.add(this.forms)
  }

  draw(age: number): boolean {
    if (age === this.last) return false
    this.last = age
    const t = clamp((age - .023) / .193)
    const travel = age - .216
    const bounce = travel > 0 ? Math.abs(Math.sin(travel * 24)) * Math.exp(-12 * travel) : 0
    this.lid.rotation.x = 1.79 * t ** 1.55 - .241 * bounce
    this.forms.visible = t > .16
    const slide = THREE.MathUtils.smoothstep(age, .18, .41)
    const flutter = travel > 0 ? Math.abs(Math.sin(29 * travel)) * Math.exp(-7 * travel) : 0
    const tilt = .034 * slide + .42 * flutter
    this.forms.position.set(.012, .061 + .032 * slide, -.0145 - .059 * Math.sin(tilt))
    this.forms.rotation.set(Math.PI - tilt, 0, -.129 * slide)
    return true
  }
}
