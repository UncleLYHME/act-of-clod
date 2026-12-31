import * as THREE from 'three'
import { TAU } from '../core/math.ts'
import { footing } from '../world/ground.ts'
import { footpath } from '../world/streets/plan.ts'
import { build } from './tier.ts'
import { LOOK, plain, surface, surfaceUniforms, type Look } from './surface.ts'

const view = new THREE.Vector3(), offset = new THREE.Vector3()
export type Bit = 'star' | 'shard' | 'puff' | 'paper' | 'leaf' | 'crumb' | 'cash' | 'cube' | 'drop'
interface Kind {
  mesh: THREE.InstancedMesh
  next: number
  items: Item[]
}
interface Item {
  p: THREE.Vector3
  v: THREE.Vector3
  axis: THREE.Vector3
  color: THREE.Color
  angle: number
  spin: number
  size: number
  life: number
  max: number
}
export interface Burst {
  n: number
  speed: number
  size: number
  life: number
  color: THREE.ColorRepresentation | readonly THREE.ColorRepresentation[]
  /** Extra velocity shared by the whole burst. */
  push?: { x: number; y: number; z: number }
  spread?: number
}

const PHYS: Record<Bit, { gravity: number; drag: number; grow: number; look: Look }> = {
  star: { gravity: 7, drag: 1.5, grow: 0, look: LOOK.glow },
  shard: { gravity: 13, drag: 0.4, grow: 0, look: LOOK.gloss },
  puff: { gravity: -0.6, drag: 3.2, grow: 1.6, look: LOOK.matte },
  paper: { gravity: 1.6, drag: 1.9, grow: 0, look: LOOK.matte },
  leaf: { gravity: 2.64, drag: 1.8, grow: 0, look: LOOK.matte },
  cash: { gravity: 2.2, drag: 1.5, grow: 0, look: LOOK.matte },
  crumb: { gravity: 14, drag: 0.5, grow: 0, look: LOOK.matte },
  drop: { gravity: 14, drag: .48, grow: -.27, look: LOOK.gloss },
  cube: { gravity: 13, drag: 0.25, grow: 0, look: LOOK.gloss },
}

// A folded blade, raised midrib and stem. Keep the underside visible
// through the roll, without averaging opposing normals into zero.
function leaf(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute([
    0, .08, -.71, -.5, .21, -.32, -.54, .14, .24, -.32, .12, .61,
    .04, .02, 1.1, .34, .21, .53, .56, .24, .04, .41, .13, -.45,
    0, -.07, .03, -.038, .08, -.66, .038, .08, -.66, .14, .14, -1.06,
  ], 3))
  const face = [0, 1, 8, 1, 2, 8, 2, 3, 8, 3, 4, 8, 8, 4, 5, 8, 5, 6, 8, 6, 7, 8, 7, 0, 8, 9, 10, 11]
  g.setIndex(face)
  g.computeVertexNormals()
  g.setIndex([...face, ...face.reverse()])
  return g
}

function shapes(): Record<Bit, THREE.BufferGeometry> {
  const s = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.45 : 1, a = (i / 10) * TAU
    if (i) s.lineTo(Math.sin(a) * r, Math.cos(a) * r)
    else s.moveTo(0, 1)
  }
  return {
    star: new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: false }),
    // A broad triangular face with thin, glinting edges. Its flat side is down.
    shard: new THREE.ConeGeometry(1, .08, 3).scale(1, 1, .66),
    puff: new THREE.PlaneGeometry(2, 2),
    paper: new THREE.BoxGeometry(1.5, 0.02, 2.1),
    leaf: leaf(),
    cash: new THREE.BoxGeometry(2.3, 0.03, 1.1),
    crumb: new THREE.BoxGeometry(1.78, 0.74, 1.08),
    drop: new THREE.IcosahedronGeometry(1, 0).scale(.81, 1.38, .81),
    cube: new THREE.BoxGeometry(1.7, 1.5, 1.6),
  }
}

const POOL = 300
const UP = new THREE.Vector3(0, 1, 0)
const tilt = new THREE.Euler(0, 0, 0, 'YXZ')
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), C = new THREE.Color()

/** Face the camera and feather the rim so the street stays visible through the dust. */
function dust(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), dim: surfaceUniforms.uLit },
    vertexShader: `
      #include <fog_pars_vertex>
      uniform float dim;
      varying vec2 point;
      varying vec3 tint;
      void main() {
        point = position.xy;
        tint = instanceColor * mix(1., .28, smoothstep(1.5, 2.5, dim));
        vec4 mvPosition = modelViewMatrix * instanceMatrix[3];
        mvPosition.xy += point * length(instanceMatrix[0].xyz);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec2 point;
      varying vec3 tint;
      void main() {
        float haze = 1. - smoothstep(.02, 1., dot(point, point));
        gl_FragColor = vec4(tint, .29 * haze);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  })
}

export class Particles {
  private readonly kinds: Record<Bit, Kind>

  constructor(scene: THREE.Scene) {
    const geo = shapes()
    const make = (bit: Bit): Kind => {
      const count = bit === 'drop' ? 92 : POOL
      const mesh = new THREE.InstancedMesh(plain(geo[bit], PHYS[bit].look), bit === 'puff' ? dust() : surface(), count)
      mesh.frustumCulled = false
      mesh.castShadow = bit !== 'puff' && bit !== 'drop' && !build.coarse
      M.makeScale(0, 0, 0)
      for (let i = 0; i < count; i++) {
        mesh.setMatrixAt(i, M)
        mesh.setColorAt(i, C.set(0xffffff))
      }
      mesh.count = 0
      scene.add(mesh)
      return {
        mesh, next: 0,
        items: Array.from({ length: count }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), axis: new THREE.Vector3(0, 1, 0), color: new THREE.Color(), angle: 0, spin: 0, size: 0, life: 0, max: 1 })),
      }
    }
    this.kinds = { star: make('star'), shard: make('shard'), puff: make('puff'), paper: make('paper'), leaf: make('leaf'), crumb: make('crumb'), cash: make('cash'), cube: make('cube'), drop: make('drop') }
  }

  clear(): void {
    for (const k of Object.values(this.kinds)) {
      k.next = k.mesh.count = 0
      for (const it of k.items) it.life = 0
    }
  }

  burst(bit: Bit, at: { x: number; y: number; z: number }, b: Burst): void {
    const k = this.kinds[bit]
    const colors = Array.isArray(b.color) ? b.color as readonly THREE.ColorRepresentation[] : [b.color as THREE.ColorRepresentation]
    const spread = b.spread ?? 0.2
    for (let i = 0; i < b.n; i++) {
      const slot = k.next
      const it = k.items[slot]
      k.next = (k.next + 1) % k.items.length
      if (!it) continue
      it.p.set(at.x, at.y, at.z).add(S.randomDirection().multiplyScalar(spread * Math.random()))
      it.v.randomDirection().multiplyScalar(b.speed * (0.35 + Math.random() * 0.8))
      it.v.y += b.speed * 0.35
      if (b.push) it.v.add(S.set(b.push.x, b.push.y, b.push.z))
      it.axis.randomDirection()
      it.spin = (Math.random() - 0.5) * 16
      it.angle = Math.random() * TAU
      it.size = b.size * (0.6 + Math.random() * 0.8)
      it.life = it.max = b.life * (0.7 + Math.random() * 0.6)
      it.color.set(colors[i % colors.length] ?? 0xffffff)
    }
  }

  update(dt: number, eye?: THREE.Vector3, target?: THREE.Vector3): void {
    for (const bit of ['star', 'shard', 'puff', 'paper', 'leaf', 'crumb', 'cash', 'cube', 'drop'] as const) {
      const k = this.kinds[bit], ph = PHYS[bit]
      // only the ones in the air go to the graphics card
      let live = 0
      for (const it of k.items) {
        if (it.life <= 0 || (it.life -= dt) <= 0) continue
        it.v.y -= ph.gravity * dt
        it.v.multiplyScalar(Math.exp(-ph.drag * dt))
        it.p.addScaledVector(it.v, dt)
        // Keep the broad base just above the drawn road, kerb or cobbles.
        const floor = bit === 'shard'
          ? Math.max(footing(it.p.x, it.p.z, it.p.y - it.v.y * dt), footpath(it.p.x, it.p.z) ? .018 : 0) + .04 * it.size + .003
          : .05
        if (it.p.y < floor && bit !== 'puff') {
          it.p.y = floor
          it.v.set(it.v.x * 0.5, Math.abs(it.v.y) * 0.3, it.v.z * 0.5)
          it.spin *= 0.6
        }
        it.angle += it.spin * dt
        const age = 1 - it.life / it.max
        let size = it.size * (1 + ph.grow * age) * Math.min(1, (1 - age) * 3)
        k.mesh.setColorAt(live, it.color)
        if ((bit === 'puff' || bit === 'crumb') && eye && target) {
          const d = view.subVectors(target, eye)
          const t = offset.subVectors(it.p, eye).dot(d) / Math.max(0.01, d.lengthSq())
          if (t >= 0 && t < 1.2) {
            const clearance = offset.addScaledVector(d, -t).length()
            size *= THREE.MathUtils.smoothstep(clearance, 0.5, size + 1.5)
          }
        }
        if (eye) {
          // Keep sparks and confetti from filling the screen for one frame
          // when the camera flies through a burst. Leave their paths alone.
          const distance = it.p.distanceTo(eye)
          const limit = bit === 'puff' ? 0.085 : bit === 'crumb' ? 0.055 : 0.066
          size = Math.min(size, distance * limit) * THREE.MathUtils.smoothstep(distance, 0.28, 1.5)
        }
        S.setScalar(size)
        if (bit === 'shard') {
          // Roll onto the broad face before the tip goes into the ground.
          // A high rebound gives the chip room to tumble again.
          const bank = THREE.MathUtils.smoothstep(it.p.y, floor, floor + it.size * 1.6)
          Q.setFromEuler(tilt.set(bank * (1.7 * it.axis.x + Math.sin(it.angle)), it.angle,
            bank * (1.5 * it.axis.z + Math.cos(it.angle))))
          S.z *= .8 + it.axis.y * .45
        } else if (bit === 'leaf') {
          // Bank into the next change of direction. Settle flat on landing.
          const sway = (it.max - it.life) * (6 + it.axis.x) + it.axis.y * TAU
          const bank = Math.sin(sway) * THREE.MathUtils.smoothstep(it.p.y, .05, .48)
          it.p.x += dt * bank * it.axis.z
          it.p.z += dt * bank * it.axis.x
          Q.setFromEuler(tilt.set(bank * .71, it.angle * .56, bank * 1.19))
        } else if (bit === 'drop') Q.setFromUnitVectors(UP, offset.copy(it.v).normalize())
        else Q.setFromAxisAngle(it.axis, it.angle)
        k.mesh.setMatrixAt(live++, M.compose(it.p, Q, S))
      }
      k.mesh.count = live
      k.mesh.visible = live > 0
      if (!live) continue
      for (const a of [k.mesh.instanceMatrix, k.mesh.instanceColor]) if (a) {
        a.clearUpdateRanges()
        a.addUpdateRange(0, live * a.itemSize)
        a.needsUpdate = true
      }
    }
  }
}
