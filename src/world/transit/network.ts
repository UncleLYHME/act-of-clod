import type { Vector3 } from 'three'
import type { Site } from '../context.ts'
import { Electric } from './electric.ts'
import { interchanges } from './interchange.ts'
import { lines } from './lines.ts'
import { viaduct } from './viaduct.ts'

export class Transit {
  readonly trains: Electric[]
  private readonly s: Site
  constructor(s: Site) {
    this.s = s
    viaduct(s)
    this.trains = lines.map(l => new Electric(s, l))
    interchanges(s)
  }

  step(h: number) {
    const p = this.s.events.pedestrian()?.pos
    for (const train of this.trains) train.step(h, p)
  }

  carrier(p: Vector3) {
    for (const train of this.trains) {
      const cab = train.carrier(p)
      if (cab) return cab
    }
  }

  hint(p: Vector3) {
    for (const train of this.trains) {
      const tip = train.hint(p)
      if (tip) return tip
    }
  }
}
