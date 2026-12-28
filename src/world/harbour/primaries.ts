import * as THREE from 'three'
import { clamp, lerp, TAU } from '../../core/math.ts'
import { LOOK, looks, surface, tints } from '../../gfx/surface.ts'

const { sin, cos } = Math
const RIBS = 28, EDGE = 10, PER = (RIBS + 1) * EDGE
const rim = Array.from({ length: EDGE }, (_, i) => [cos(i * TAU / EDGE), sin(i * TAU / EDGE)] as const)
const ease = THREE.MathUtils.smoothstep

/** Both wings, from shoulder to elbow to wrist to the tips of the long
 * primaries. Run a continuous cambered surface over the moving joints. */
export class Primaries extends THREE.Mesh {
  private readonly pos = new THREE.BufferAttribute(new Float32Array(PER * 6), 3).setUsage(THREE.DynamicDrawUsage)
  private folded = false

  constructor() {
    super(new THREE.BufferGeometry(), surface())
    const indices = [], rgb = new Float32Array(PER * 6), finish = new Float32Array(PER * 8)
    const colour = new THREE.Color()
    for (let i = 0; i < 2; i++) for (let j = 0; j <= RIBS; j++) for (let k = 0; k < EDGE; k++) {
      const a = i * PER + j * EDGE + k
      const primary = j > 21 + rim[k]![0] * 2
      const white = k >= EDGE / 2 || j === RIBS
      colour.setHex(primary ? j === 26 && k % 3 === 1 ? 0xf4f0ea : 0x29334b : white ? 0xfff9ee : 0xabb7c9).toArray(rgb, a * 3)
      finish.set(LOOK.matte, a * 4)
      if (j === RIBS) continue
      const b = i * PER + j * EDGE + (k + 1) % EDGE
      if (!i) indices.push(a, a + EDGE, b, b, a + EDGE, b + EDGE)
      else indices.push(a, b, a + EDGE, b, b + EDGE, a + EDGE)
    }
    this.geometry.setAttribute('position', this.pos).setAttribute('color', tints(rgb)).setAttribute('aLook', looks(finish)).setIndex(indices)
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), .97)
    this.renderOrder = 1
    this.castShadow = this.receiveShadow = true
  }

  move(open: number, flap: number, flex: number, beat: number): void {
    if (!open && this.folded) return
    this.folded = !open
    const folding = 1 - open
    const a = flap * open, b = (flap * .54 + flex * .46 - .134) * open, c = (flex - .274) * open
    const upper = .196 + .043 * beat, lower = -.458 + .053 * beat
    let x = .057, y = .039, z = .046
    for (let i = 0; i <= RIBS; i++) {
      const elbow = ease(i, 5, 9), wrist = ease(i, 12, 16), fan = clamp((i - 14) / 14)
      // Folded bones double back on themselves. A gradual sweep at
      // rest would leave an air gap between the flank and the wing.
      const fold = i <= 7 ? 1.473 : i <= 14 ? -1.529 : 1.489 + .457 * fan
      const lift = lerp(lerp(a, b, elbow), c - .168 * fan ** 2, wrist) + .154 * folding * wrist
      const back = lerp(fold, lerp(lerp(upper, lower, elbow), .079 + .897 * fan * fan, wrist), open)
      const si = sin(lift), co = cos(lift), f = sin(back), h = cos(back)
      const offset = i < 14 ? .0261 : .0255
      if (i) {
        x += h * co * offset
        y += si * offset
        z -= f * co * offset
      }
      // At rest the feather tips follow the curve of the body. In
      // flight the leading edge meets the air first on the downstroke.
      const twist = folding * lerp(.36, -1.369, wrist) + open * beat * (.08 + fan * .32)
      const roll = sin(twist), u = cos(twist)
      const width = lerp(.049 + .029 * wrist, .115 - .018 * wrist, open) * (1 - .973 * fan ** 1.68)
      const thick = (.032 - i * .00082) * (1 - .643 * fan)
      for (let j = 0; j < EDGE; j++) {
        const [p, q] = rim[j]!
        const chord = width * p * (p < -.8 && i % 2 ? 1.083 : 1)
        const arch = thick * q + (1 - p * p) * .011 * (1 - fan)
        const fwd = chord * u - arch * roll, up = arch * u + chord * roll
        const dx = x + f * fwd - h * si * up
        const dy = y + co * up, dz = z + h * fwd + f * si * up
        this.pos.setXYZ(i * EDGE + j, dx, dy, dz)
        this.pos.setXYZ(i * EDGE + j + PER, -dx, dy, dz)
      }
    }
    this.pos.needsUpdate = true
    this.geometry.computeVertexNormals()
  }
}
