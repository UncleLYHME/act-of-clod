import type * as THREE from 'three'
import type { Site } from '../context.ts'
import { Lighthouse } from './lighthouse.ts'
import { Ferry } from './ferry.ts'
import { Moorings } from './boats.ts'
import { quay } from './quay.ts'
import { Water } from './water.ts'

export class Harbour {
  readonly water: Water
  readonly ferry: Ferry
  readonly light: Lighthouse
  private readonly moorings: Moorings

  constructor(s: Site) {
    this.water = new Water(s)
    quay(s, this.water)
    this.light = new Lighthouse(s, this.water.reflection)
    this.ferry = new Ferry(s, this.water)
    this.moorings = new Moorings(s, this.water)
  }

  step(time: number, h: number, driving: boolean): void {
    if (!driving) this.water.plunge()
    this.moorings.step(time, h)
    this.ferry.step(h)
  }

  draw(eye: THREE.Vector3): void {
    this.moorings.draw(eye)
    this.light.draw(eye)
  }

  reset(): void {
    this.water.reset()
    this.ferry.reset()
  }
}
