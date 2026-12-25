import * as THREE from 'three'
import { surface, variant } from '../gfx/surface.ts'
import { GARMENTS, HAIRS, HATS, PROPS, wardrobe, type Garment, type Hair, type Hat, type Prop } from './body.ts'

/** What does not change about somebody while they are out. */
export interface Look {
  coat: number
  legs: number
  skin: number
  hair: number
  cut: Hair
  hat: Hat
  garment: Garment
  /** Wallpaper patterns also come in shirts. 0 is plain. */
  pattern: number
  shorts: boolean
  sleeveless: boolean
  /** Height and width, as a share of average. */
  tall: number
  wide: number
  /** 0 is flat, 1 is a career in pies. */
  belly: number
}

/** Angles in radians. Forward and up are positive for arms and legs, knees and elbows only bend the way they should. */
export interface Limbs {
  armL: number; armR: number; elbowL: number; elbowR: number
  legL: number; legR: number; kneeL: number; kneeR: number
  outL: number; outR: number; turn: number; nod: number
  /** Whole body: metres up, then radians forward, sideways and round. */
  up: number; lean: number; roll: number; spin: number
}
export const still = (): Limbs => ({ armL: 0, armR: 0, elbowL: 0, elbowR: 0, legL: 0, legR: 0, kneeL: 0, kneeR: 0, outL: 0.12, outR: 0.12, turn: 0, nod: 0, up: 0, lean: 0, roll: 0, spin: 0 })

/** One person's picture. */
export class Figure {
  readonly p = new THREE.Vector3()
  readonly q = new THREE.Quaternion()
  readonly limbs = still()
  look: Look
  prop: Prop = 'none'
  shown = false
  /** How well lit they are, and how much they glow with the wallpaper. */
  shade = 1
  glow = 0

  /** Where on the rail everything they wear hangs. Looked up again when they change. */
  private worn = { look: null as Look | null, prop: 'none' as Prop, hat: 0, hand: 0, garment: 0, hair: 0 }

  constructor(look: Look) {
    this.look = look
  }
  get wears(): Readonly<{ hat: number; hand: number; garment: number; hair: number }> {
    const { worn: w, look: k, prop } = this
    if (w.look !== k || w.prop !== prop) this.worn = { look: k, prop, hat: HATS.indexOf(k.hat), hand: PROPS.indexOf(prop), garment: GARMENTS.indexOf(k.garment), hair: HAIRS.indexOf(k.cut) }
    return this.worn
  }
}

const POSE = /* glsl */ `
attribute vec3 aBone; attribute vec4 iPaint, iArms, iLegs, iBits, iWorn, iMade;
vec2 clodSpin(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(v.x * c - v.y * s, v.x * s + v.y * c); }
bool clodWorn() { float slot = aBone.z; if (slot < .5) return true; float rail = floor(slot / 32.), n = slot - rail * 32.; vec4 w = iWorn; return abs((rail < .5 ? w.x : rail < 1.5 ? w.y : rail < 2.5 ? w.z : w.w) - n) < .5; }
vec3 clodPose(vec3 p, bool aim) {
  float bone = aBone.x; float o = aim ? 0. : 1.;
  if (bone < .5) { if (!aim) { float pie = iMade.w * smoothstep(-.5, -.2, p.y) * (1. - smoothstep(.02, .26, p.y)) * step(abs(p.x), .5); p.x *= 1. + pie * .42; p.z *= 1. + pie * (p.z > 0. ? 1.05 : .3); } return p; }
  if (bone < 1.5) { vec3 c = vec3(0., .38, 0.) * o; p -= c; p.yz = clodSpin(p.yz, iBits.w); p.xz = clodSpin(p.xz, -iBits.z); return p + c; }
  bool arm = bone < 5.5, lower = arm ? bone > 3.5 : bone > 7.5, right = mod(bone, 2.) > .5; float e = right ? -1. : 1.;
  if (arm) {
    if (!aim) p.x += e * iMade.w * .045;
    if (lower) { vec3 c = vec3(e * .27, -.04, 0.) * o; p -= c; p.yz = clodSpin(p.yz, -(right ? iArms.w : iArms.z)); p += c; }
    vec3 c = vec3(e * .215, .2, 0.) * o; p -= c; p.yz = clodSpin(p.yz, -(right ? iArms.y : iArms.x)); p.xy = clodSpin(p.xy, e * (right ? iBits.y : iBits.x)); return p + c;
  }
  if (lower) { vec3 c = vec3(e * .11, -.6, 0.) * o; p -= c; p.yz = clodSpin(p.yz, right ? iLegs.w : iLegs.z); p += c; }
  vec3 c = vec3(e * .105, -.39, 0.) * o; p -= c; p.yz = clodSpin(p.yz, -(right ? iLegs.y : iLegs.x)); return p + c;
}
vec3 clodInk(float c) { return pow(vec3(floor(c / 65536.), mod(floor(c / 256.), 256.), mod(c, 256.)) / 255., vec3(2.2)); }
`
const PLACE = 'vec3 transformed = clodWorn() ? clodPose(position, false) : vec3(0., -.3, 0.);'

const M = new THREE.Matrix4(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), T = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), VIEW = new THREE.Matrix4(), FRUSTUM = new THREE.Frustum(), SPHERE = new THREE.Sphere(new THREE.Vector3(), 2.5)

/** Everybody in town, in one draw call. They are all the same mesh; what they wear, how they are built and what they are doing is worked out on the graphics card. */
export class Crowd {
  readonly figures: Figure[] = []
  /** Hats have shadows as well. */
  fussy = true
  /** The people themselves, and then one for everything they could be wearing, by its number on the rail. */
  private readonly body: Layer
  /** The same people from further off, and everybody's shadow. */
  private readonly plain: Layer
  private readonly worn = new Map<number, Layer>()
  /** Metres. Further away than this they are one pixel. */
  far: number
  /** Metres from which nobody can tell if they have a nose. */
  fine = 16
  /** The rows of whoever is close, to go in behind everybody who is not. */
  private readonly close: Float32Array<ArrayBuffer>
  private readonly eye = new THREE.Vector3()

  constructor(scene: THREE.Scene, most: number, o: { shadow: boolean; far: number }) {
    this.far = o.far
    const m = variant(), usual = surface().onBeforeCompile
    m.onBeforeCompile = (s, r) => {
      usual.call(m, s, r)
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\n${POSE}`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = clodPose(normal, true);')
        .replace('#include <begin_vertex>', PLACE)
        // the wallpaper scale is for walls
        .replace('vLP = position;', 'vLP = position * (vCoat > .5 ? 3.4 : 1.);')
        .replace('vLook = vec4(aLook.xyz * .001, aLook.w);', 'float vCoat = step(abs(aBone.y - 1.), .1); vLook = vec4(aLook.xyz * .001, aLook.w); vLook.z = max(vLook.z, iMade.y); if (vCoat > .5) vLook.w = iMade.z >= 4. ? floor(iMade.z / 4.) : 0.;')
        .replace('#include <color_vertex>', `
          float bare = mod(iMade.z, 4.), tone = aBone.y; bool shorts = mod(bare, 2.) > .5, arms = bare > 1.5;
          float ink = tone < 1.5 ? iPaint.x : tone < 2.5 ? iPaint.y : tone < 3.5 ? iPaint.z : tone < 4.5 ? iPaint.w : tone < 5.5 ? (shorts ? iPaint.z : iPaint.y) : (arms ? iPaint.z : iPaint.x);
          vColor = vec4((tone < .5 ? color.rgb : clodInk(ink)) * iMade.x, 1.);`)
    }
    m.customProgramCacheKey = () => 'clod-crowd'
    let d: THREE.MeshDepthMaterial | null = null
    if (o.shadow) {
      d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })
      d.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${POSE}`).replace('#include <begin_vertex>', PLACE) }
      d.customProgramCacheKey = () => 'clod-crowd-depth'
    }
    const layers = [...bySlot(wardrobe())].map(([slot, g]) => [slot, new Layer(g, m, slot ? d : null, slot ? Math.ceil(most * 0.7) : most)] as const), body = layers.find(([slot]) => slot === 0)
    if (!body) throw new Error('Nobody is wearing a body')
    this.body = body[1]
    this.close = new Float32Array(most * ROW.length)
    const plain = this.plain = new Layer(wardrobe(true), m, d, most)
    plain.mesh.onBeforeShadow = () => { plain.mesh.count = plain.count }
    plain.mesh.onBeforeRender = () => { plain.mesh.count = plain.count - body[1].count }
    scene.add(plain.mesh)
    for (const [slot, l] of layers) {
      if (slot) this.worn.set(slot, l)
      scene.add(l.mesh)
    }
  }

  add(look: Look): Figure {
    const f = new Figure(look)
    this.figures.push(f)
    return f
  }

  /** From here, for `sees`. */
  look(camera: THREE.PerspectiveCamera): void {
    this.eye.copy(camera.position)
    FRUSTUM.setFromProjectionMatrix(VIEW.multiplyMatrices(camera.projectionMatrix, M.copy(camera.matrixWorld).invert()))
  }
  /** Whether somebody at `p` would be drawn. */
  sees(p: THREE.Vector3): boolean {
    if (p.distanceToSquared(this.eye) > this.far ** 2) return false
    SPHERE.center.copy(p)
    return FRUSTUM.intersectsSphere(SPHERE)
  }

  /** Once a frame: whoever could be seen goes to the graphics card, and nobody else. */
  draw(camera: THREE.PerspectiveCamera): void {
    const { body, plain, worn, close, eye } = this
    this.look(camera)
    body.count = plain.count = 0
    for (const l of worn.values()) l.count = 0
    for (const f of this.figures) {
      if (!f.shown || !this.sees(f.p)) continue
      const far = f.p.distanceToSquared(eye)
      const { limbs: l, look: k } = f
      Q.copy(f.q)
      if (l.lean || l.roll || l.spin) Q.multiply(T.setFromEuler(E.set(l.lean, l.spin, l.roll, 'YXZ')))
      // taller people still stand on the floor
      P.set(0, l.up + 0.85 * (k.tall - 1), 0).applyQuaternion(f.q).add(f.p)
      M.compose(P, Q, S.set(k.wide, k.tall, k.wide)).toArray(ROW, 0)
      const { hat, hand: prop, garment, hair } = f.wears
      ROW[16] = k.coat; ROW[17] = k.legs; ROW[18] = k.skin; ROW[19] = k.hair
      ROW[20] = l.armL; ROW[21] = l.armR; ROW[22] = l.elbowL; ROW[23] = l.elbowR
      ROW[24] = l.legL; ROW[25] = l.legR; ROW[26] = l.kneeL; ROW[27] = l.kneeR
      ROW[28] = l.outL; ROW[29] = l.outR; ROW[30] = l.turn; ROW[31] = l.nod
      ROW[32] = hat; ROW[33] = prop; ROW[34] = garment; ROW[35] = hair
      ROW[36] = f.shade; ROW[37] = f.glow; ROW[38] = (k.shorts ? 1 : 0) + (k.sleeveless ? 2 : 0) + k.pattern * 4; ROW[39] = k.belly
      if (far < this.fine ** 2) {
        close.set(ROW, body.count * ROW.length)
        body.push()
      } else plain.push()
      if (hat) worn.get(hat)?.push()
      worn.get(32 + prop)?.push()
      worn.get(64 + garment)?.push()
      worn.get(96 + hair)?.push()
    }
    for (let i = 0; i < body.count; i++) plain.push(close, i * ROW.length)
    body.send(false)
    plain.send(true)
    for (const l of worn.values()) l.send(this.fussy)
  }
}

/** One person's numbers: where they are, then the fields below in order. */
const ROW = new Float32Array(40), FIELDS = ['iPaint', 'iArms', 'iLegs', 'iBits', 'iWorn', 'iMade'] as const

/** One item, on everybody who has it. */
class Layer {
  count = 0
  readonly mesh: THREE.InstancedMesh
  private readonly fields: THREE.InstancedBufferAttribute[]
  private readonly casts: boolean

  constructor(g: THREE.BufferGeometry, m: THREE.Material, depth: THREE.Material | null, most: number) {
    this.fields = FIELDS.map((name) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage)
      g.setAttribute(name, a)
      return a
    })
    this.mesh = new THREE.InstancedMesh(g, m, most)
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.mesh.frustumCulled = this.mesh.visible = this.mesh.matrixAutoUpdate = false
    this.mesh.receiveShadow = true
    this.casts = depth !== null
    if (depth) this.mesh.customDepthMaterial = depth
  }
  /** Add whoever is in `row`. */
  push(row: Float32Array = ROW, at = 0): void {
    const { mesh, fields, count: n } = this
    if (n >= mesh.instanceMatrix.count) return
    const m = mesh.instanceMatrix.array
    for (let i = 0; i < 16; i++) m[n * 16 + i] = row[at + i] ?? 0
    for (let k = 0; k < fields.length; k++) {
      const v = fields[k]?.array
      if (v) for (let i = 0; i < 4; i++) v[n * 4 + i] = row[at + 16 + k * 4 + i] ?? 0
    }
    this.count++
  }
  send(shadow: boolean): void {
    const { mesh, count: n } = this
    mesh.count = n
    mesh.visible = n > 0
    mesh.castShadow = shadow && this.casts
    if (n) for (const a of [mesh.instanceMatrix, ...this.fields]) {
      a.clearUpdateRanges()
      a.addUpdateRange(0, n * a.itemSize)
      a.needsUpdate = true
    }
  }
}

/** The wardrobe, sorted: the same corners for everybody, but each item with its own list of triangles. */
function bySlot(all: THREE.BufferGeometry): Map<number, THREE.BufferGeometry> {
  const lists = new Map<number, number[]>(), bone = all.getAttribute('aBone'), index = all.index?.array ?? []
  for (let i = 0; i < index.length; i++) {
    const v = index[i] ?? 0, slot = bone.getZ(v), list = lists.get(slot)
    if (list) list.push(v)
    else lists.set(slot, [v])
  }
  return new Map([...lists].map(([slot, list]) => {
    const g = new THREE.BufferGeometry()
    for (const [name, a] of Object.entries(all.attributes)) g.setAttribute(name, a)
    g.setIndex(list)
    return [slot, g]
  }))
}
