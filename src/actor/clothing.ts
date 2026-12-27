import * as THREE from 'three'
import { Batch } from '../gfx/batch.ts'
import { LOOK, type Look } from '../gfx/surface.ts'
import type { RingSpec } from './limbs.ts'
import type { Outfit } from './outfits.ts'

/** Cross sections from the hem upwards. The shoulder, waist and instep
 * can change width without the front or back moving with them. */
type Section = readonly [height: number, halfWidth: number, back: number, front: number]
export function cut(rows: readonly Section[], sides = 24): THREE.BufferGeometry {
  const position: number[] = [], index: number[] = []
  for (const [i, [y, w, back, front]] of rows.entries()) {
    for (let j = 0; j < sides; j++) {
      const a = j * 2 * Math.PI / sides
      position.push(w * Math.sin(a), y, (front + back + (front - back) * Math.cos(a)) / 2)
      if (!i) continue
      const v = i * sides + j, next = i * sides + (j + 1) % sides
      index.push(v - sides, next, v, v - sides, next - sides, next)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

export const clothOf = (o: Outfit): Look => o.torso === 'dummy' ? LOOK.paint : LOOK.matte

export function shirt(b: Batch, o: Outfit): void {
  const cloth = clothOf(o), k = o.belly
  b.put(cut([
    [-.33, 0, 0, 0], [-.32, .17 * k, -.14 * k, .14 * k],
    [-.24, .215 * k, -.176 * k, .176 * k], [-.207, .229 * k, -.185 * k, .185 * k],
    [-.18, .226 * k, -.181 * k, .181 * k], [-.13, .232 * k, -.19 * k, .19 * k],
    [0, .225, -.18, .185], [.096, .242, -.173, .176],
    [.157, .27, -.153, .151], [.201, .243, -.132, .126],
    [.228, .122, -.096, .091], [.232, 0, 0, 0],
  ]), o.shirt, cloth)
  // Smooth the join into the sleeve, including with both arms overhead.
  for (const s of [-1, 1]) b.ball(.097, s * .234, .13, 0, o.shirt, cloth, { s: [1.1, .8, 1.04] })
  if (o.torso === 'dummy') return
  const wool = o.torso === 'cardigan', racing = o.torso === 'jumpsuit'
  const collar = racing ? o.accent : wool ? 0xc798d6 : 0xf7faf8
  b.spin([[.141, .177], [.139, .213], [.118, .256], [.108, .258], [.099, .225]],
    0, 0, -.008, collar, LOOK.matte, 24, { s: [1, 1, .91] })
  const band = racing ? o.accent : wool ? 0x8755a0 : 0xadbfc6
  b.pipe([[-.221, .126, -.065], [-.145, .101, -.14], [0, .092, -.173], [.145, .101, -.14], [.221, .126, -.065]],
    racing ? .016 : .0045, band, LOOK.matte, 16)
  if (racing) {
    const star = new THREE.Shape()
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? .041 : .087, a = i * Math.PI / 5
      if (i) star.lineTo(r * Math.sin(a), r * Math.cos(a))
      else star.moveTo(0, r)
    }
    b.put(new THREE.ShapeGeometry(star), o.shoes, LOOK.matte, 0, -.015, -.19, { ry: Math.PI, rx: -.08 })
  } else for (const s of [-1, 1]) {
    // Two pressed pleats tuck under the yoke.
    b.pipe([[s * .069, .098, -.164], [s * .072, .058, -.17], [s * .082, .008, -.165],
      [s * .089, -.074, -.15 * k]], .006, band, LOOK.matte, 8)
  }
}

export function pockets(b: Batch, o: Outfit): void {
  if (o.torso === 'dummy') return
  const k = o.belly
  const edge = new THREE.Color(o.trousers).multiplyScalar(.58)
  for (const s of [-1, 1]) {
    b.at(s * .106 * k, .072, -.158 * k, -s * .46, () => {
      b.box(.029, .074, .037, 0, 0, -.012, o.trousers, LOOK.matte, .006)
    })
    b.pipe([[s * .035, .006, -.174 * k], [s * .092, .007, -.16 * k],
      [s * .158, .011, -.124 * k]], .008, edge, LOOK.matte, 6)
    b.ball(.011, s * .092, -.017, -.152 * k, 0xac8a59, LOOK.metal)
  }
}

type Band = [t: number, r: number, tint?: number]
function rings(rows: Band[], color: number, look: Look): RingSpec[] {
  return rows.map(([t, r, tint]) => ({ t, r, color: tint ?? color, look }))
}

export function armRings(o: Outfit): RingSpec[] {
  const cloth = clothOf(o)
  if (o.sleeve === 'long') {
    const cuff = o.torso === 'jumpsuit' ? o.accent : o.torso === 'cardigan' ? 0xc798d6 : o.shirt
    return rings([[0, .076], [.08, .086], [.25, .078], [.38, .073], [.5, .072], [.62, .068],
      [.75, .064], [.87, .069], [.898, .063], [.9, .069, cuff], [.968, .069, cuff], [.975, .04, cuff]], o.shirt, cloth)
  }
  return [
    ...rings([[0, .077], [.07, .089], [.19, .086], [.28, .094], [.302, .092, 0xaabac2],
      [.308, .098, 0xf7faf8], [.354, .098, 0xf7faf8], [.36, .094], [.361, .06, 0x94a0a0]], o.shirt, cloth),
    ...rings([[.362, .058], [.48, .057], [.6, .055], [.75, .053], [.9, .047], [1, .045]], o.skin, LOOK.matte),
  ]
}

export function legRings(o: Outfit): RingSpec[] {
  const hem = new THREE.Color(o.trousers).multiplyScalar(.61).getHex()
  return [
    ...rings([[0, .118], [.12, .116], [.26, .108], [.4, .098], [.52, .094], [.64, .092],
      [.76, .092], [.809, .094, hem], [.815, .098], [.86, .097], [.861, .06, hem]], o.trousers, clothOf(o)),
    ...rings(o.torso === 'office' ? [[.862, .055], [.889, .057], [.894, .057, 0xffcc6d],
      [.911, .057, 0xffcc6d], [.916, .057], [1, .056]] : [[.862, .055], [1, .056]], o.accent, LOOK.matte),
  ]
}
