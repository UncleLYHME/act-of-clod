import * as THREE from 'three'
import { surfaceUniforms } from '../../gfx/surface.ts'
import { fuseGlow } from '../red-cable.ts'
import { BURN_TIME, MAX_PATCHES, type Spill } from './spill.ts'
import { TrailPaint } from './trail-paint.ts'

const matrix = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0)
const a = new THREE.Vector3(), b = new THREE.Vector3(), centre = new THREE.Vector3()
const axis = new THREE.Vector3(), q = new THREE.Quaternion(), size = new THREE.Vector3()
const ease = THREE.MathUtils.smoothstep
const RUN = 10, colour = new THREE.Color()

/** The pool of light stays on the tarmac even when the viewer moves
 * around a flame. A wet road catches a longer, brighter reflection. */
function reflection() {
  const { uLit, uWet } = surfaceUniforms
  const material = new THREE.ShaderMaterial({
    uniforms: { uLit, uWet },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 point;
      varying float power;
      void main() {
        point = position.xz;
        power = instanceMatrix[1].y;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 point;
      varying float power;
      uniform float uLit, uWet;
      void main() {
        float r = dot(point, point);
        float hot = power * pow(max(0.,1. - r), 3.);
        hot *= .031 + .046 * smoothstep(1.25,2.5,uLit) + .027 * uWet;
        gl_FragColor = vec4(vec3(1.,.342,.057) * hot, 1.);
      }`,
  })
  return new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), material, MAX_PATCHES)
}

/** A low, bright skirt with three uneven tongues. The mesh stays
 * rooted to the paving as its tip bends and flickers in the air. */
function flame() {
  const mesh = new THREE.LatheGeometry([
    new THREE.Vector2(.59, 0), new THREE.Vector2(1, .16), new THREE.Vector2(.75, .43),
    new THREE.Vector2(.34, .66), new THREE.Vector2(.01, 1),
  ], 7)
  return new THREE.InstancedMesh(mesh, new THREE.ShaderMaterial({
    uniforms: { clock: { value: 0 } },
    vertexShader: /* glsl */ `
      varying float heat;
      uniform float clock;
      void main() {
        vec3 p = position;
        float h = p.y;
        float wave = dot(instanceMatrix[3].xz, vec2(13.4, 24.7)) + clock * 11. - 6.7 * h;
        p.xz += h * h * vec2(.56 * sin(wave), .36 * cos(wave * 1.24));
        heat = h + .11 * position.x;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.);
      }`,
    fragmentShader: /* glsl */ `
      varying float heat;
      void main() {
        vec3 yellow = mix(vec3(2.9,1.74,.45), vec3(1.85,.64,.036), smoothstep(.05,.43,heat));
        gl_FragColor = vec4(mix(yellow,vec3(1.28,.073,.012),smoothstep(.42,.83,heat)), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }), MAX_PATCHES * 3)
}

export class TrailView {
  private readonly paint: TrailPaint
  private readonly fire = flame()
  private readonly reflected = reflection()
  private readonly glow: THREE.InstancedMesh
  private readonly stream = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 7),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: .85, depthWrite: false }), RUN)

  constructor(scene: THREE.Scene, y: number, centre: { x: number; z: number }) {
    this.paint = new TrailPaint(y, centre)
    const halo = fuseGlow()
    this.glow = new THREE.InstancedMesh(halo.geometry, halo.material, MAX_PATCHES)
    this.glow.renderOrder = 1
    for (const mesh of [this.fire, this.glow, this.reflected, this.stream]) {
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      mesh.frustumCulled = mesh.visible = false
      mesh.raycast = () => {}
    }
    this.reflected.renderOrder = 1
    scene.add(this.paint.mesh, this.stream, this.fire, this.glow, this.reflected)
  }

  /** Connect the real end of the spout to the last place fuel landed.
   * The running highlights head down the jet even while standing still. */
  jet(from?: THREE.Vector3, to?: THREE.Vector3, time = 0): void {
    this.stream.visible = !!from && !!to
    if (!from || !to) return
    a.copy(from)
    for (let i = 0; i < RUN; i++) {
      const u = (i + 1) / RUN
      b.lerpVectors(from, to, u)
      b.y += .45 * (from.y - to.y) * u * (1 - u)
      axis.subVectors(b, a)
      const r = .023 + .003 * Math.cos(2.4 * i - time * 33)
      size.set(r, axis.length() + .003, r)
      q.setFromUnitVectors(up, axis.normalize())
      this.stream.setMatrixAt(i, matrix.compose(centre.lerpVectors(a, b, .5), q, size))
      this.stream.setColorAt(i, colour.set(i === Math.floor(time * 36) % RUN ? 0xfff6be : 0xefab46))
      a.copy(b)
    }
    this.stream.instanceMatrix.needsUpdate = this.stream.instanceColor!.needsUpdate = true
  }

  draw(fuel: Spill): void {
    if (fuel.dirty) {
      this.paint.update(fuel.patches)
      fuel.dirty = false
    }
    if (!fuel.burning && !this.fire.visible) return
    const { fire, glow, reflected } = this
    fire.material.uniforms.clock!.value = fuel.time
    fire.count = glow.count = reflected.count = 0
    for (const p of fuel.patches) {
      const t = fuel.time - p.lit
      if (!p.started || t < 0 || fuel.time >= p.until) continue
      const k = (.23 + .77 * ease(t, 0, .135)) * ease(p.until - fuel.time, 0, BURN_TIME - .61)
      const phase = Math.sin(p.at.x * 73.7 + p.at.z * 34.1) * 29.4
      for (let i = 0; i < 3; ++i) {
        const main = i === 0, angle = phase + i * 2.32, offset = main ? 0 : p.radius * .69
        const flicker = angle + t * (14 + 5 * i)
        const w = p.radius * (main ? .83 : .46) * Math.sqrt(k)
        const h = (main ? .72 : .39) * (.95 + .39 * Math.sin(flicker) + .17 * Math.cos(flicker * 1.7)) * k
        matrix.makeScale(w, h, w)
        matrix.elements[4] = h * (.19 * Math.sin(flicker * .71) + .13)
        matrix.elements[6] = h * .17 * Math.cos(flicker * .92)
        matrix.setPosition(p.at.x + Math.sin(angle) * offset, p.at.y, p.at.z + Math.cos(angle) * offset)
        fire.setMatrixAt(fire.count++, matrix)
      }
      const halo = Math.sqrt(k) * (.82 + .19 * Math.sin(phase + t * 17))
      const spread = .68 + halo * .66
      reflected.setMatrixAt(reflected.count++, matrix.makeScale(spread, k * halo, spread).setPosition(p.at))
      glow.setMatrixAt(glow.count++, matrix.makeScale(halo, halo, halo).setPosition(p.at.x, p.at.y + k * .21, p.at.z))
    }
    for (const mesh of [fire, glow, reflected]) {
      mesh.visible = mesh.count > 0
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = true
    }
  }
}
