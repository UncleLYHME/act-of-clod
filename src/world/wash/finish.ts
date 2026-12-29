import * as THREE from 'three'
import { clamp } from '../../core/math.ts'
import { surface, variant } from '../../gfx/surface.ts'
import { onRoad } from '../../life/pavement.ts'
import type { Thing } from '../../physics/thing.ts'
import { paved } from '../ground.ts'
import { WASH } from '../layout.ts'
import type { Yards } from '../streets/yards.ts'
import { SIDE, type Visitor } from './cycle.ts'

/** Dirt belongs to the panel, so a spray mark straddling a door seam
 * splits with the door. Reuse the paint shader's noise texture. */
function coat(car: Thing) {
  const state = new THREE.Vector3()
  const paint = variant(), standard = paint.onBeforeCompile
  paint.customProgramCacheKey = () => 'clod-road-film'
  paint.onBeforeCompile = (shader, renderer) => {
    standard.call(paint, shader, renderer)
    shader.uniforms.coat = { value: state }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 coat;')
      .replace('#include <roughnessmap_fragment>', /* glsl */ `
        if (vLook.x < .56 && vLook.y < .1 && vLook.z < .01 && dot(coat,coat) > .00001) {
          vec3 face = abs(vLN);
          vec2 uv = face.y > .67 ? vLP.xz : face.x > face.z ? vLP.zy : vLP.xy;
          vec4 grain = texture2D(uGrain, uv * .324);
          vec4 grit = texture2D(uGrain, uv * vec2(2.61,2.32) + grain.br * .193);
          float skirt = 1. - smoothstep(-.43, .58, vLP.y);
          float worn = smoothstep(.738,.975,grain.r + .46 * grit.b + .31 * skirt);
          float flick = smoothstep(.674,.721,grit.a + .15 * grain.g);
          float mud = clamp(.73 * worn + .16 * skirt + .69 * flick,0.,1.) * coat.x;
          vec3 clay = mix(vec3(.073,.029,.016),vec3(.57,.296,.12),grain.g);
          diffuseColor.rgb = mix(diffuseColor.rgb,clay,mud);
          float froth = smoothstep(.58,.83,grain.b + .329 * grit.r) * coat.z;
          diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.77,.936,1.),froth);
          float bead = smoothstep(.731,.796,grit.g) * coat.y;
          diffuseColor.rgb += vec3(.187,.32,.4) * bead;
          localRough += .46 * mud + .41 * froth - .233 * coat.y;
        }
        #include <roughnessmap_fragment>
      `)
  }
  const axles = car.spec.axles!, parts: THREE.Mesh[] = []
  axles.chassis.traverse(part => {
    if (part instanceof THREE.Mesh && part.material === surface() && !axles.cargo.includes(part)) parts.push(part)
  })
  return { state, apply(active: boolean) {
    for (const part of parts) part.material = active ? paint : surface()
    axles.root.userData.stir++
  } }
}

/** Dirt, water, soap. Dirt lasts until the next wash. Water dries
 * more slowly than foam and keeps drying after the driver gets out. */
export class Finish {
  private readonly finishes = new Map<Thing, THREE.Vector3>()
  private readonly films = new WeakMap<Thing, ReturnType<typeof coat>>()
  private readonly first: Thing
  private readonly yards: Yards
  private readonly drying = new Set<Thing>()

  constructor(courtesy: Thing, yards: Yards) {
    this.yards = yards
    this.first = courtesy
    this.film(courtesy)
    this.reset()
  }

  /** Leave the shared, distance-graded paint on clean cars. Pool.sync
   * releases the body and doors on the first speck of dirt or spray. */
  private film(car: Thing): THREE.Vector3 {
    const state = this.finishes.get(car)
    if (state) return state
    let film = this.films.get(car)
    if (!film) {
      film = coat(car)
      this.films.set(car, film)
    }
    film.apply(true)
    this.finishes.set(car, film.state)
    return film.state
  }
  private clean(car: Thing): void {
    // The courtesy car already wore its own finish when Pool collected it.
    if (car === this.first) return
    this.films.get(car)!.apply(false)
    this.finishes.delete(car)
  }
  reset(): void {
    for (const [car, state] of this.finishes) {
      state.set(car === this.first ? 1 : 0, 0, 0)
      this.clean(car)
    }
    this.drying.clear()
  }
  step(dt: number, car: Thing | null, v: Visitor | null, pump: number): void {
    for (const wet of this.drying) {
      const state = this.finishes.get(wet)!
      state.y = Math.max(0, state.y - dt * .071)
      state.z = Math.max(0, state.z - dt * .17)
      if (!state.y && !state.z) {
        this.drying.delete(wet)
        if (!state.x) this.clean(wet)
      }
    }
    if (!car?.spec.axles || car.state !== 'home') return
    if (!v) {
      const p = car.body.translation()
      if (p.y < .59 || p.y > .91 || this.finishes.get(car)?.x === 1 || onRoad(p.x, p.z) || paved(p.x, p.z) || this.yards.paved(p.x, p.z, true)) return
      const speed = car.body.linvel()
      const dirt = dt * Math.max(0, Math.hypot(speed.x, speed.z) - 1.9) * .0068
      if (dirt <= 0) return
      const state = this.film(car)
      state.x = clamp(state.x + dirt)
      return
    }
    this.rinse(dt, car, v, pump)
  }
  rinse(dt: number, car: Thing, v: Visitor, pump: number): void {
    if (!car.spec.axles || pump <= .12 || Math.abs(v.x) > 2.03 || v.y > 1.72) return
    const spray = Math.abs(Math.abs(v.z) - WASH.gate) < v.half + .11
    const scrub = Math.abs(v.z - SIDE) < v.half + .74
    if (!spray && !scrub) return
    const state = this.douse(dt, car, pump, scrub, spray)
    if (scrub) state.z = Math.min(.95, state.z + dt * 1.94 * pump)
  }
  douse(dt: number, car: Thing, pump: number, scrub = false, spray = true): THREE.Vector3 {
    const state = this.film(car)
    state.x = Math.max(0, state.x - dt * pump * (scrub ? 1.58 : .3))
    state.y = 1
    this.drying.add(car)
    if (spray) {
      car.spec.axles!.wet = 2.47
      state.z = Math.max(0, state.z - dt * 1.75)
    }
    return state
  }
}
