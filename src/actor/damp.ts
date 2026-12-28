import * as THREE from 'three'
import { clamp, makeRng } from '../core/math.ts'
import type { Brolly } from './brolly.ts'
import type { Particles } from '../gfx/particles.ts'

type Garment = 'shirt' | 'waist' | 'sleeve' | 'trousers' | 'shoe' | 'coat' | 'wool' | 'cardboard'

const absorb = { shirt: .64, waist: .58, sleeve: .64, trousers: .57, shoe: .31, coat: .52, wool: .65, cardboard: .61 }
const rain = { shirt: .58, waist: .28, sleeve: .57, trousers: .34, shoe: .81, coat: .64, wool: .88, cardboard: .74 }
const p = new THREE.Vector3()

/** A fixed amount of water at each vertex follows the fabric as it
 * folds. Remember the original packed finish so even a pale shirt
 * returns exactly to its dry colour, without rounding drift. */
class Panel {
  private mesh: THREE.Mesh
  private part: Garment
  private water: Float32Array
  private thread: Float32Array
  private dry: Uint16Array
  private rough: Uint16Array
  private color: THREE.BufferAttribute
  private look: THREE.BufferAttribute
  private count: number
  level = 0

  constructor(mesh: THREE.Mesh, part: Garment, coverage: number) {
    this.mesh = mesh
    this.part = part
    this.color = mesh.geometry.getAttribute('color') as THREE.BufferAttribute
    this.look = mesh.geometry.getAttribute('aLook') as THREE.BufferAttribute
    this.dry = (this.color.array as Uint16Array).slice()
    // A short sleeve shares its geometry with the arm underneath.
    this.count = Math.round(this.color.count * coverage)
    this.water = new Float32Array(this.count)
    this.rough = new Uint16Array(this.count)
    this.thread = new Float32Array(this.count)
    const pos = mesh.geometry.getAttribute('position')
    for (let i = 0; i < this.count; ++i) {
      this.rough[i] = this.look.array[i * 4]!
      p.fromBufferAttribute(pos, i)
      this.thread[i] = .5 + .31 * Math.sin(p.x * 25 + p.z * 41) + .19 * Math.sin(p.y * 43 - p.z * 32)
    }
  }

  get base() { return this.part !== 'coat' && this.part !== 'wool' && this.part !== 'cardboard' }

  dryOff() {
    if (!this.level) return
    this.level = 0
    this.water.fill(0)
    this.color.array.set(this.dry)
    for (let i = 0; i < this.count; i++) this.look.array[i * 4] = this.rough[i]!
    this.color.needsUpdate = this.look.needsUpdate = true
  }

  apply(dt: number, line: number, wash: number, drizzle: number, spot: THREE.Vector3 | null, enamel: boolean, shade?: Brolly) {
    const taking = line > 0 || wash > 0 || drizzle > 0 || spot
    if (!this.level && !taking) return
    const { part, thread, dry, water, mesh } = this
    const color = this.color.array, look = this.look.array, pos = mesh.geometry.getAttribute('position')
    const soak = wash * 1.04, darken = enamel ? .242 : absorb[part]
    let top = 0, changed = false
    if (taking) mesh.updateWorldMatrix(true, false)
    for (let i = 0; i < this.count; i++) {
      const k = 4 * i, rough = this.rough[i]!
      // Badges, buttons and buckles are already polished.
      if (rough < 417 && part !== 'shoe') continue
      const old = water[i]!, fibre = thread[i]!
      let value = Math.max(0, old - dt * (.036 + fibre * .033) * (enamel ? 3 : part === 'shoe' ? 2 : 1))
      if (taking) {
        p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld)
        const edge = line > 0 ? clamp((line + .039 + .052 * fibre - p.y) * 13) : 0
        const shower = shade?.covers(p) ? 0 : drizzle * rain[part] * (.48 + .79 * fibre)
        let splash = 0
        if (spot) {
          const x = p.x - spot.x, z = p.z - spot.z, y = p.y - spot.y
          // Water runs down from the impact point.
          const d = x * x + z * z + y * y * (y < 0 ? .39 : 1.8)
          splash = clamp(1.26 + fibre * .7 - 17.2 * d)
        }
        value = Math.min(1, Math.max(value, edge, Math.min(soak, old + dt * 7.4),
          Math.min(shower, old + dt * .226), splash))
      }
      top = Math.max(top, value)
      if (Math.round(old * 120) === Math.round(value * 120) && (old === 0) === (value === 0)) {
        water[i] = value
        continue
      }
      water[i] = value
      changed = true
      const depth = value * darken
      color[k] = Math.round(dry[k]! * (1 - depth))
      color[k + 1] = Math.round(dry[k + 1]! * (1 - depth * .93))
      color[k + 2] = Math.round(dry[k + 2]! * (1 - depth * .831))
      look[k] = Math.round(rough - value * (rough - (part === 'shoe' || enamel ? 112 : 421)))
    }
    this.level = top
    if (changed) this.color.needsUpdate = this.look.needsUpdate = true
  }

  drip(r: () => number, line: number, particles: Particles): boolean {
    if (this.level < .74) return false
    for (let j = 0; j < 7; ++j) {
      const i = Math.floor(r() * this.count)
      if (this.water[i]! < .69) continue
      const mesh = this.mesh
      mesh.updateWorldMatrix(true, false)
      p.fromBufferAttribute(mesh.geometry.getAttribute('position'), i).applyMatrix4(mesh.matrixWorld)
      if (p.y < Math.max(.131, line + .08)) continue
      particles.burst('drop', p, { n: 1, spread: .027, life: .387, speed: .174, size: .014,
        color: [0xbeeaff, 0x90d7ff], push: { x: 0, y: -.36, z: 0 } })
      return true
    }
    return false
  }
}

export class Damp {
  private cloth: { mesh: THREE.Mesh; part: Garment; coverage: number }[] = []
  private panels?: Panel[]
  private next = 0
  private checkingLine = false
  private r = makeRng(5223)
  private drip = 0
  level = 0
  enamel = false
  brolly?: Brolly

  add(mesh: THREE.Mesh, part: Garment, coverage = 1): void {
    this.cloth.push({ mesh, part, coverage })
  }

  clear() {
    this.checkingLine = false
    this.level = this.next = this.drip = 0
    this.panels?.forEach(p => p.dryOff())
  }

  step(dt: number, line: number, wash: number, rain: number, spot: THREE.Vector3 | null, particles: Particles) {
    const entering = line > 0 && !this.checkingLine
    this.checkingLine = line > 0
    if (!this.level && !line && !wash && !rain && !spot) {
      this.next = 0
      return
    }
    this.panels ??= this.cloth.map(({ mesh, part, coverage }) => new Panel(mesh, part, coverage))
    this.next += dt
    if (this.next < .057 && !spot && !entering) return
    const h = this.next
    this.next = 0
    this.level = 0
    const shade = rain && this.brolly?.rain(h, rain, particles) ? this.brolly : undefined
    for (const panel of this.panels) {
      panel.apply(h, line, wash, rain, spot, this.enamel && panel.base, shade)
      this.level = Math.max(this.level, panel.level)
    }
    if (this.level < .74 || (this.drip -= h) > 0) return
    this.drip = this.r.range(.069, .201)
    const n = this.panels.length, start = this.r.int(0, n - 1)
    for (let i = 0; i < n; i++) if (this.panels[(i + start) % n]!.drip(this.r, line, particles)) break
  }
}
