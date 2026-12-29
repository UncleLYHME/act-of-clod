import * as THREE from 'three'
import { LAYER } from '../gfx/layers.ts'
import { surface, variant } from '../gfx/surface.ts'
import { GARMENTS, HAIRS, HATS, PROPS, wardrobe, type Garment, type Hair, type Hat, type Prop } from './body.ts'
import { Expression } from './expression.ts'
import { underHat } from './haircut.ts'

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
  up: number; lean: number; roll: number; spin: number; waist: number
}
export const still = (): Limbs => ({ armL: 0, armR: 0, elbowL: 0, elbowR: 0, legL: 0, legR: 0, kneeL: 0, kneeR: 0, outL: 0.12, outR: 0.12, turn: 0, nod: 0, up: 0, lean: 0, roll: 0, spin: 0, waist: 0 })

/** One person's picture. */
export class Figure {
  readonly p = new THREE.Vector3()
  readonly q = new THREE.Quaternion()
  readonly limbs = still()
  look: Look
  prop: Prop = 'none'
  shown = false
  seated = false
  blink = 0
  plant = 0
  obstruction = 0
  readonly face = new Expression()
  /** How well lit they are, and how much they glow with the wallpaper. */
  shade = 1
  glow = 0

  /** Where on the rail everything they wear hangs. Looked up again when they change. */
  private worn = { seated: false, look: null as Look | null, prop: 'none' as Prop, hat: 0, hand: 0, garment: 0, hair: 0 }

  constructor(look: Look) {
    this.look = look
  }
  get opacity(): number {
    return 1 - this.obstruction * this.obstruction
  }
  get wears(): Readonly<{ hat: number; hand: number; garment: number; hair: number }> {
    const { worn: w, look: k, prop } = this
    if (w.look !== k || w.prop !== prop || w.seated !== this.seated) {
      const cloth = k.garment
      const folded = this.seated && (cloth === 'coat' || cloth === 'dress' || cloth === 'gown')
      this.worn = { seated: this.seated, look: k, prop, hat: HATS.indexOf(k.hat), hand: PROPS.indexOf(prop),
        garment: GARMENTS.indexOf(folded ? 'lap' : cloth), hair: HAIRS.indexOf(underHat(k.cut, k.hat)) }
    }
    return this.worn
  }
}

export const POSE = /* glsl */ `
attribute vec3 aBone; attribute vec4 iPaint, iArms, iLegs, iBits, iWorn, iMade;
vec2 clodSpin(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(v.x * c - v.y * s, v.x * s + v.y * c); }
bool clodWorn() { float slot = aBone.z; if (slot < .5) return true; float rail = floor(slot / 32.), n = slot - rail * 32.; vec4 w = iWorn; return abs((rail < .5 ? w.x : rail < 1.5 ? w.y : rail < 2.5 ? w.z : w.w) - n) < .5; }
vec3 clodPose(vec3 p, bool aim) {
  float bone = aBone.x; float o = aim ? 0. : 1.;
  // Only the torso turns with a push broom. Recover the shape
  // and counter-turn from one field on devices with 16 attributes.
  float belly = iMade.w < 0. ? floor(-iMade.w) / 1024. : iMade.w;
  if (bone < .5) {
    if (!aim && aBone.z != ${32 + PROPS.indexOf('paper')}.) {
      float pie = belly * smoothstep(-.59, -.105, p.y) * (1. - smoothstep(-.1, .32, p.y));
      // The folded hem is around the knees, not around the waist.
      if (aBone.z == ${64 + GARMENTS.indexOf('lap')}.) pie *= smoothstep(-.31, -.21, p.y);
      p.x *= 1. + pie * .195;
      p.z *= 1. + pie * (p.z > 0. ? .52 : .2);
      if (aBone.z == ${64 + GARMENTS.indexOf('coat')}.) {
        // The split tails move independently over the leading knee.
        float flex = sin(p.x > 0. ? iLegs.x : iLegs.y);
        float hem = smoothstep(.35, .51, -p.y);
        float knee = smoothstep(.44, .98, flex) * smoothstep(.06, .21, p.z);
        p.z += .109 * knee * smoothstep(.245, .372, -p.y) + hem * (.044 * min(0., flex) - .008);
        p.y += hem * (.023 + .047 * max(0., flex) * smoothstep(-.19, .2, p.z));
      } else if (aBone.z == ${64 + GARMENTS.indexOf('dress')}. || aBone.z == ${64 + GARMENTS.indexOf('gown')}.) {
        float swing = smoothstep(.2, 1.19, max(abs(iLegs.x), abs(iLegs.y)));
        float hem = smoothstep(.22, .55, -p.y);
        float pitch = -instanceMatrix[2].y / max(.6, instanceMatrix[1].y);
        p.z *= 1. + smoothstep(.215, .38, -p.y) * (.04 + .25 * swing);
        p.y += hem * (.071 * swing + .77 * p.z * clamp(pitch, -.38, .38));
      }
    }
    return p;
  }
  if (bone < 1.5 || (bone > 9.5 && bone < 13.5)) {
    if (!aim && bone > 11.5) {
      // Round lips and eyebrows follow the curve of the face.
      vec3 face = fract(iWorn.xyz) * vec3(4., 8., 8.) - vec3(0., 1., 1.);
      if (bone < 12.5) {
        float edge = p.x / .062;
        p.y = .446 + (p.y - .446) * (1. + 2.75 * face.x) + face.y * (.029 * edge * edge - .008);
        p.x *= 1. + face.y * .28 - face.x * .22;
      } else {
        float side = (abs(p.x) - .082) / .055;
        p.y += .008 * (1. - side * side) + .015 * face.z * (.48 - side);
      }
      vec2 d = (p.xy - vec2(0., .56)) / vec2(.2185, .244);
      p.z += .219 * sqrt(max(.01, 1. - dot(d, d)));
    } else if (!aim && bone > 9.5) {
      // The fractional part of the clothing flags holds the blink.
      float blink = fract(iMade.z) * 4.;
      p.y = mix(p.y, .598 + (p.y - .61) * (bone > 10.5 ? .29 : .035), blink);
      if (bone > 10.5) p.x += (p.x - sign(p.x) * .08) * blink * .89;
    }
    vec3 c = vec3(0., .38, 0.) * o; p -= c; p.yz = clodSpin(p.yz, iBits.w); p.xz = clodSpin(p.xz, -iBits.z); return p + c;
  }
  bool arm = bone < 5.5, lower = arm ? bone > 3.5 : bone > 7.5, right = mod(bone, 2.) > .5; float e = right ? -1. : 1.;
  if (arm) {
    // Held items with a vertical grip stay upright when the elbow
    // bends. Only their anchor follows the wrist through the two joints.
    vec3 above = vec3(0.);
    bool buoyant = aBone.z == ${32 + PROPS.indexOf('balloon')}.;
    if (buoyant || aBone.z == ${32 + PROPS.indexOf('umbrella')}. || aBone.z == ${32 + PROPS.indexOf('cornet')}.) {
      if (aim) return p;
      above = p;
      if (buoyant) {
        vec3 up = vec3(instanceMatrix[0].y, instanceMatrix[1].y, instanceMatrix[2].y);
        above += p.y * (up / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz),
          dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz)) - vec3(0., 1., 0.));
      }
      p = vec3(-.272, -.29, 0.);
    }
    if (!aim) p.x += e * belly * .045;
    if (lower) { vec3 c = vec3(e * .27, -.04, 0.) * o; p -= c; p.yz = clodSpin(p.yz, -(right ? iArms.w : iArms.z)); p += c; }
    vec3 c = vec3(e * .215, .2, 0.) * o; p -= c; p.yz = clodSpin(p.yz, -(right ? iArms.y : iArms.x)); p.xy = clodSpin(p.xy, e * (right ? iBits.y : iBits.x)); return p + c + above;
  }
  // Unfold the lap and calf together, keeping both sides of the knee joined.
  float sitting = step(128., iMade.z) * smoothstep(.48, 1.26, min(iLegs.x, iLegs.y));
  if (lower) {
    if (bone > 13.5 && fract(iWorn.w) > 0.) {
      // Turn at the ankle to compensate for the shin angle and torso lean.
      float level = (right ? iLegs.y - iLegs.w : iLegs.x - iLegs.z) + atan(instanceMatrix[2].y, instanceMatrix[1].y);
      p.y += .79 * o;
      float trail = smoothstep(1.65, 2.37, right ? iLegs.w : iLegs.z);
      p.yz = clodSpin(p.yz, level * fract(iWorn.w) * 4. * (1. - .72 * trail));
      p.y -= .79 * o;
    }
    if (!aim) p.y -= sitting * .165 * smoothstep(.607, .747, -p.y);
    vec3 c = vec3(e * .11, -.6, 0.) * o;
    p -= c; p.yz = clodSpin(p.yz, right ? iLegs.w : iLegs.z); p += c;
  }
  if (!aim) p.y -= sitting * .093 * (lower ? 1. : smoothstep(.41, .575, -p.y));
  vec3 c = vec3(e * .105, -.39, 0.) * o; p -= c; p.yz = clodSpin(p.yz, -(right ? iLegs.y : iLegs.x)); p += c;
  if (iMade.w < 0.) p.xz = clodSpin(p.xz, 4. * (fract(-iMade.w) - .5));
  return p;
}
vec3 clodInk(float c) { return pow(vec3(floor(c / 65536.), mod(floor(c / 256.), 256.), mod(c, 256.)) / 255., vec3(2.2)); }
`
const PLACE = 'vec3 transformed = clodWorn() ? clodPose(position, false) : vec3(0., -.3, 0.);'
export const CLOTH = /* glsl */ `
  float bare = mod(iMade.z, 4.), tone = aBone.y; bool shorts = mod(bare, 2.) > .5, arms = bare > 1.5;
  float ink = tone < 1.5 ? iPaint.x : tone < 2.5 ? iPaint.y : tone < 3.5 ? iPaint.z : tone < 4.5 ? iPaint.w : tone < 5.5 ? (shorts ? iPaint.z : iPaint.y) : (arms ? iPaint.z : iPaint.x);
  if (tone > 6.5) ink = iPaint.x;
  vec3 cloth = (tone < .5 ? color.rgb : clodInk(ink)) * iMade.x;`

const EYE = new THREE.Matrix4(), M = new THREE.Matrix4(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), T = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), VIEW = new THREE.Matrix4(), FRUSTUM = new THREE.Frustum(), SPHERE = new THREE.Sphere(new THREE.Vector3(), 2.5)

/** Everybody in town, in one draw call. They are all the same mesh; what they wear, how they are built and what they are doing is worked out on the graphics card. */
export class Crowd {
  readonly figures: Figure[] = []
  /** Hats have shadows as well. */
  fussy = true
  /** The people themselves, and then one for everything they could be wearing, by its number on the rail. */
  private readonly body: Layer
  /** The same people from further off, and everybody's shadow. */
  private readonly plain: Layer
  private reflected?: Layer
  private readonly reflectClothes: boolean
  private rear?: THREE.Frustum
  private readonly worn = new Map<number, Layer>()
  /** Metres. Further away than this they are one pixel. */
  far: number
  /** Metres from which nobody can tell if they have a nose. */
  fine = 16
  /** The rows of whoever is close, to go in behind everybody who is not. */
  private readonly close: Float32Array<ArrayBuffer>
  private readonly eye = new THREE.Vector3()
  private readonly action = new THREE.Vector3()
  private readonly sight = new THREE.Vector3()
  private readonly foreground: Layer
  private readonly opacity: Float32Array
  private watching = false
  private swing = false
  private dt = 0

  get inFront(): boolean { return this.foreground.count > 0 }

  /** A visitor walking right between the lens and the working hand fades
   * as a whole, including their clothes. Keep the shadow under their feet. */
  frame(action: THREE.Vector3 | undefined, dt: number, swing = false): void {
    if (action) this.action.copy(action)
    this.watching = !!action
    this.swing = swing
    this.dt = dt
  }

  private obstructs(f: Figure): boolean {
    if (!this.watching && !f.obstruction) return false
    if (this.foreground.count >= this.opacity.length) { f.obstruction = 0; return false }
    const target = this.sight
    let desired = 0
    if (this.watching) {
      const p = S.copy(f.p).applyMatrix4(EYE)
      if (p.z > target.z && p.z < .52 && Math.abs(p.y) < 1.9) {
        const fraction = p.z / Math.min(-.35, target.z)
        const x = Math.abs(p.x - target.x * fraction)
        // On foot, project the player's shoulders to the depth of the
        // passer-by. Reserve the wider return arc for a turn at a door.
        const radius = .34 * f.look.wide + Math.max(0, this.swing ? -.115 * p.z : .28 * fraction)
        const gap = x - radius, depth = THREE.MathUtils.smoothstep(p.z - target.z, .04, .66)
        desired = THREE.MathUtils.clamp(f.obstruction,
          depth * (1 - THREE.MathUtils.smoothstep(gap, 0, this.swing ? .48 : .2)),
          depth * (1 - THREE.MathUtils.smoothstep(gap, this.swing ? .49 : .09, this.swing ? .93 : .3)))
        // A head right beside the lens can fill a corner without ever
        // crossing the player's shoulders. Leave people beyond Gary alone.
        if (p.z > -2) {
          const close = THREE.MathUtils.smoothstep(p.z, -2, -1.22)
          desired = Math.max(desired, depth * close * (1 - THREE.MathUtils.smoothstep(Math.abs(p.x), .9, 1.36)))
        }
      }
    }
    // A pan can move the silhouette past the entire handle in a frame.
    // Each person clears the lens at their own rate, including on exit.
    f.obstruction += THREE.MathUtils.clamp(desired - f.obstruction, -3.6 * this.dt, 9 * this.dt)
    if (f.obstruction < .002) { f.obstruction = 0; return false }
    this.opacity[this.foreground.count] = f.opacity
    return true
  }

  constructor(scene: THREE.Scene, most: number, o: { shadow: boolean; far: number; reflectClothes?: boolean }) {
    this.far = o.far
    this.reflectClothes = !!o.reflectClothes
    const m = variant(), usual = surface().onBeforeCompile
    m.onBeforeCompile = (s, r) => {
      usual.call(m, s, r)
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\n${POSE}`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = clodPose(normal, true);')
        .replace('#include <begin_vertex>', PLACE)
        // the wallpaper scale is for walls
        .replace('vLP = position;', 'vLP = position * (vCoat > .5 ? 3.4 : 1.);')
        .replace('vLook = vec4(aLook.xyz * .001, aLook.w);', 'float vCoat = step(abs(aBone.y - 1.), .1); vLook = vec4(aLook.xyz * .001, aLook.w); vLook.z = max(vLook.z, iMade.y); if (vCoat > .5) vLook.w = floor(mod(iMade.z, 128.) / 4.);')
        .replace('#include <color_vertex>', `${CLOTH} vColor = vec4(cloth, 1.);`)
    }
    m.customProgramCacheKey = () => 'clod-crowd'
    let d: THREE.MeshDepthMaterial | null = null
    if (o.shadow) {
      d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })
      d.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${POSE}`).replace('#include <begin_vertex>', PLACE) }
      d.customProgramCacheKey = () => 'clod-crowd-depth'
    }
    const all = wardrobe()
    const layers = [...bySlot(all)].map(([slot, g]) => [slot, new Layer(g, m, slot ? d : null, slot ? Math.ceil(most * 0.7) : most)] as const), body = layers.find(([slot]) => slot === 0)
    if (!body) throw new Error('Nobody is wearing a body')
    this.body = body[1]
    this.close = new Float32Array(most * ROW.length)
    const plain = this.plain = new Layer(wardrobe(true), m, d, most)
    // Store opacity on the front surface only. Alpha blending separate
    // clothes would put eyes through hair and a shirt through a coat.
    // The wardrobe uses the full 16 vertex attributes on WebGL 2.
    // Share one shader across both crowds. A full block of flats
    // needs no more simultaneous fades than a street full of people.
    const groups = Math.min(40, Math.ceil(most / 4))
    this.opacity = new Float32Array(groups * 4)
    const passing = variant()
    passing.onBeforeCompile = (s, r) => {
      m.onBeforeCompile(s, r)
      s.uniforms.uPassing = { value: this.opacity }
      s.vertexShader = `uniform vec4 uPassing[${groups}]; varying float vPassing;\n` + s.vertexShader
        .replace('#include <project_vertex>', 'vPassing = uPassing[gl_InstanceID / 4][gl_InstanceID % 4];\n#include <project_vertex>')
      s.fragmentShader = 'varying float vPassing;\n' + s.fragmentShader
        .replace('#include <opaque_fragment>', 'if (vPassing <= 0.) discard;\n#include <opaque_fragment>\ngl_FragColor.a = vPassing;')
    }
    passing.customProgramCacheKey = () => 'clod-passer-by-' + groups
    this.foreground = new Layer(all, passing, null, this.opacity.length)
    this.foreground.mesh.layers.set(LAYER.foreground)
    scene.add(this.foreground.mesh)
    plain.mesh.onBeforeShadow = () => { plain.mesh.count = plain.count }
    plain.mesh.onBeforeRender = () => { plain.mesh.count = plain.count - body[1].count - this.foreground.count }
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
  /** Animate people seen in either direction, without adding them to the wrong draw list. */
  inMirror(p: THREE.Vector3): boolean {
    return this.rear?.intersectsSphere(SPHERE.set(p, 2.5)) ?? false
  }

  /** Share the same vertices with an independent list of people behind
   * the camera. A full-length mirror is close enough to see outfits. */
  mirror(view?: THREE.Frustum): THREE.InstancedMesh | undefined {
    this.rear = view
    if (!view) return
    if (!this.reflected) {
      const source = (this.reflectClothes ? this.foreground : this.plain).mesh.geometry
      const geometry = new THREE.BufferGeometry().setIndex(source.index)
      for (const [name, a] of Object.entries(source.attributes)) {
        if (!(a instanceof THREE.InstancedBufferAttribute)) geometry.setAttribute(name, a)
      }
      this.reflected = new Layer(geometry, this.plain.mesh.material as THREE.Material, null, this.plain.mesh.instanceMatrix.count)
    }
    return this.reflected.mesh
  }

  /** Once a frame: whoever could be seen goes to the graphics card, and nobody else. */
  draw(camera: THREE.PerspectiveCamera): void {
    const { body, plain, worn, close, eye } = this
    const reflected = this.rear && this.reflected
    if (reflected) reflected.count = 0
    this.look(camera)
    this.foreground.count = 0
    if (this.watching) this.sight.copy(this.action).applyMatrix4(EYE.copy(camera.matrixWorld).invert())
    body.count = plain.count = 0
    for (const l of worn.values()) l.count = 0
    for (const f of this.figures) {
      const front = f.shown && this.sees(f.p)
      const behind = reflected && f.shown && this.inMirror(f.p)
      if (!front) { f.obstruction = 0; if (!behind) continue }
      const far = f.p.distanceToSquared(eye)
      if (far >= 64) f.obstruction = 0
      const { limbs: l, look: k } = f
      Q.copy(f.q)
      if (l.lean || l.roll || l.spin || l.waist) Q.multiply(T.setFromEuler(E.set(l.lean, l.spin + l.waist, l.roll, 'YXZ')))
      // Seated people lean at the hips. A tall person's knees still
      // clear the edge, and a short person's hips still meet the seat.
      if (f.seated) {
        const hip = 0.39 * k.tall
        P.set(0, l.up + 0.49 * (k.tall - 1) + hip * (Math.cos(l.lean) - 1), hip * Math.sin(l.lean))
      } else P.set(0, l.up + 0.85 * (k.tall - 1), 0)
      P.applyQuaternion(f.q).add(f.p)
      M.compose(P, Q, S.set(k.wide, k.tall, k.wide)).toArray(ROW, 0)
      const { hat, hand: prop, garment, hair } = f.wears
      ROW[16] = k.coat; ROW[17] = k.legs; ROW[18] = k.skin; ROW[19] = k.hair
      ROW[20] = l.armL; ROW[21] = l.armR; ROW[22] = l.elbowL; ROW[23] = l.elbowR
      ROW[24] = l.legL; ROW[25] = l.legR; ROW[26] = l.kneeL; ROW[27] = l.kneeR
      ROW[28] = l.outL; ROW[29] = l.outR; ROW[30] = l.turn; ROW[31] = l.nod
      // An eighth of a unit either side of .125 is spare in each
      // wardrobe index. Keep the whole face within the same draw call.
      ROW[32] = hat + 0.25 * f.face.open
      ROW[33] = prop + 0.125 * (1 + f.face.smile)
      ROW[34] = garment + 0.125 * (1 + f.face.brows)
      ROW[35] = hair + 0.25 * f.plant
      ROW[36] = f.shade; ROW[37] = f.glow; ROW[38] = (k.shorts ? 1 : 0) + (k.sleeveless ? 2 : 0) + k.pattern * 4 + (f.seated ? 128 : 0) + 0.25 * f.blink; ROW[39] = k.belly
      // The angle blends with the pose, including while stepping off.
      // The ordinary shape factor is nonnegative. During a twist the
      // integer part stores build and the fraction stores ±2 radians.
      if (Math.abs(l.waist) > .0001) ROW[39] = -(Math.round(k.belly * 1024) + .5 + .25 * l.waist)
      if (behind) reflected.push()
      if (!front) continue
      if (far < 64 && this.obstructs(f)) {
        close.set(ROW, (body.count + this.foreground.count) * ROW.length)
        this.foreground.push()
        continue
      }
      if (far < this.fine ** 2) {
        close.set(ROW, (body.count + this.foreground.count) * ROW.length)
        body.push()
      } else plain.push()
      if (hat) worn.get(hat)?.push()
      worn.get(32 + prop)?.push()
      worn.get(64 + garment)?.push()
      worn.get(96 + hair)?.push()
    }
    const near = body.count + this.foreground.count
    for (let i = 0; i < near; i++) plain.push(close, i * ROW.length)
    this.foreground.send(false)
    body.send(false)
    reflected?.send(false)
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
