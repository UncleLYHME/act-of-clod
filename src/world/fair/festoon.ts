import * as THREE from 'three'
import { Batch } from '../../gfx/batch.ts'
import { LOOK, surfaceUniforms } from '../../gfx/surface.ts'
import type { Site } from '../context.ts'
import { ENTRY } from './marquee.ts'
import { GOLD, IVORY, OCEAN, RED } from './wheelwork.ts'

const CLOTH = [0xff3944, 0xffc533, 0x099cb4, IVORY, 0xf64161, 0x49c2a3]
const GLOBE = 0xffdc87, INK = 0x282439
type Peg = readonly [x: number, y: number, z: number]

/** Every flag is stitched to the wire at two points. The bottom corner
 * lifts as the gust passes along the street. One draw for all of them. */
function fabric(positions: number[], cloth: number[], span: number[], waves: THREE.Vector4[]): THREE.Mesh {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('tint', new THREE.Float32BufferAttribute(cloth, 3))
  geometry.setAttribute('pin', new THREE.Float32BufferAttribute(span, 3))
  const { uTime, uLit, uWet } = surfaceUniforms
  const material = new THREE.ShaderMaterial({
    fog: true, side: THREE.DoubleSide,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime, uWet, uLit, waves: { value: waves } },
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      attribute vec3 tint, pin;
      varying vec3 dyed;
      uniform float uTime, uWet;
      uniform vec4 waves[3];
      void main() {
        vec3 p = position;
        float gust = dot(p.xz, vec2(.39, .26)) - uTime * (3.6 + 1.72 * uWet);
        float swing = .15 + .35 * sin(gust) + .126 * sin(gust * 2.4) + .22 * uWet;
        float tug = 0.;
        for (int i = 0; i < 3; i++) {
          vec4 w = waves[i];
          float age = uTime - w.z;
          if (w.w == 0. || age > 2.5) continue;
          float d = distance(p.xz, w.xy);
          float t = age - d * .084 - pin.y * .058;
          if (t > 0.) tug += w.w * sin(16.4 * t) * exp(-t * 3.45 - d * .21);
        }
        float bend = clamp(swing + tug, -1.89, 1.89);
        // Two lengths of cloth above the tip. The free end catches up
        // a moment after the hem, but the stitching never stretches.
        float upper = min(.303,pin.y), lower = pin.y - upper;
        float curl = bend * .65 + sin(gust * 2.) * .112;
        p.xz += pin.xz * (sin(curl) * upper + sin(bend) * lower);
        p.y += (1. - cos(curl)) * upper + (1. - cos(bend)) * lower;
        dyed = tint * (.92 + .24 * pin.y + .17 * cos(gust + bend));
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      varying vec3 dyed;
      uniform float uLit;
      void main(){
        gl_FragColor = vec4(dyed * mix(1., .5, smoothstep(1.3, 2.8, uLit)), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  })
  return new THREE.Mesh(geometry, material)
}

export function festoon(s: Site) {
  const waves = Array.from({ length: 3 }, () => new THREE.Vector4(0, 0, 0, 0))
  const flags: { at: THREE.Vector3; nx: number; nz: number }[] = []
  let next = 0, last = -1
  const ripple = (x: number, z: number, power: number) => {
    if (s.time - last < .18) return
    last = s.time
    waves[next]!.set(x, z, surfaceUniforms.uTime.value, power)
    next = (next + 1) % waves.length
    s.sound.play('swish', { at: { x, y: 4.6, z }, k: .62 })
  }
  const positions: number[] = [], cloth: number[] = [], span: number[] = []
  const pole = (x: number, z: number, band: number): Peg => {
    const b = new Batch()
    b.cyl(.058, .097, 5.45, 0, 2.715, 0, IVORY, LOOK.paint, 9)
    b.cyl(.165, .257, .796, 0, .398, 0, band, LOOK.gloss, 12)
    for (let i = 0; i < 8; i++) b.cyl(.1, .104, .219, 0, .946 + i * .536, 0, band, LOOK.gloss, 9)
    b.cyl(.186, .138, .193, 0, 5.187, 0, GOLD, LOOK.gloss, 10)
    b.gem(.238, 1, 0, 5.413, 0, GLOBE, LOOK.lamp)
    const object = b.mesh()
    object.geometry.translate(0, -2.4, 0)
    const post = s.add({ name: 'Fair lights', cover: 'street', nature: 'fixed', value: 110, at: [x, 2.4, z],
      shapes: [{ kind: 'post', h: 5.45, r: .107, at: [0, .325, 0] }, { kind: 'post', h: .857, r: .216, at: [0, -1.973, 0] }],
      object,
      onSmack: (t) => {
        s.sound.play('creak', { at: t.home.p, k: .51 })
        ripple(x, z, 1.57)
      },
      onStrike: (_t, hit) => {
        if (hit.speed > 2.73) ripple(x, z, Math.min(2.05, hit.speed * .26))
        return 0
      },
    })
    s.lamps.push(post)
    return [x, 5.135, z]
  }
  const line = ([x, y, z]: Peg, [u, v, w]: Peg, drape = .74) => {
    const len = Math.hypot(u - x, w - z), count = Math.ceil(len / .664)
    const nx = (z - w) / len, nz = (u - x) / len
    const spot = (t: number): Peg => [x + (u - x) * t, y + (v - y) * t - 4 * drape * t * (1 - t), z + (w - z) * t]
    const b = new Batch()
    b.pipe(Array.from({ length: 9 }, (_, i) => spot(i / 8)), .019, INK, LOOK.rubber, count)
    for (let i = 0; i < count; i++) {
      const t = (i + .5) / count, p = spot(t)
      if (i % 3 === 1) {
        b.cyl(.046, .059, .115, p[0], p[1] - .045, p[2], INK, LOOK.rubber, 6)
        b.gem(.099, 0, p[0], p[1] - .17, p[2], GLOBE, LOOK.lamp, { s: [1, 1.26, 1] })
        continue
      }
      const col = new THREE.Color(CLOTH[(i - Math.floor((i + 1) / 3)) % CLOTH.length])
      const drop = .606
      flags.push({ at: new THREE.Vector3(p[0], p[1] - .24, p[2]), nx, nz })
      const stitch = (side: number, down: number) => {
        const a = spot(t + side * .409 * (1 - down) / count)
        positions.push(a[0], a[1] - down * drop, a[2])
        cloth.push(col.r, col.g, col.b)
        span.push(nx, down * drop, nz)
      }
      stitch(-1, 0); stitch(1, 0); stitch(-1, .5)
      stitch(1, 0); stitch(1, .5); stitch(-1, .5)
      stitch(-1, .5); stitch(1, .5); stitch(0, 1)
    }
    const wire = b.mesh(false)
    wire.position.set(...spot(.5))
    wire.geometry.translate(-wire.position.x, -wire.position.y, -wire.position.z)
    s.scene.add(wire)
  }
  const north: Peg[] = [], south: Peg[] = []
  for (const e of [-1, 1]) {
    const gate: Peg = [e * 5.06, 5.31, ENTRY]
    const a = pole(e * 4.765, 126.5, RED)
    const b = pole(e * 5.61, 141.833, OCEAN)
    const c = pole(e * 19.048, 144.771, RED)
    const d = pole(e * 30.712, 138.38, OCEAN)
    const f = pole(e * 31.915, 120.047, RED)
    const h = pole(e * 17.451, 118.225, OCEAN)
    north.push(a)
    south.push(b)
    line(gate, a, .512)
    line(a, b, .825)
    line(b, c)
    line(c, d)
    line(d, f)
    line(f, h)
    line(h, gate)
  }
  line(north[0]!, north[1]!, .581)
  line(south[0]!, south[1]!, .624)
  s.scene.add(fabric(positions, cloth, span, waves))
  let touching = false
  return {
    waves,
    reset(): void {
      for (const w of waves) w.w = 0
      next = 0
      last = -1
      touching = false
    },
    step(): void {
      // A fabric pennant parts around a flying claimant. The posts
      // supporting the wire are the only rigid parts of the string.
      const p = s.events.claimant()
      if (p && p.y > 2.25 && p.y < 7 && p.z > 115 && p.z < 148 && Math.abs(p.x) < 35) {
        // Arms and legs may brush the fringe while the torso passes
        // through a gap or over the line. Take the first limb's motion.
        for (const limb of s.physics.limbs) {
          const at = limb.body.translation()
          for (const f of flags) {
            if (f.at.distanceToSquared(at) >= .475 ** 2) continue
            if (!touching) {
              const velocity = limb.body.linvel()
              ripple(f.at.x, f.at.z, velocity.x * f.nx + velocity.z * f.nz < 0 ? -2.36 : 2.36)
            }
            touching = true
            return
          }
        }
      }
      touching = false
    },
  }
}
