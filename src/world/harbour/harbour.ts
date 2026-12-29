import type * as THREE from 'three'
import type { Site } from '../context.ts'
import { Flock } from './flock.ts'
import { Market } from './market.ts'
import { Lighthouse } from './lighthouse.ts'
import { Ferry } from './ferry.ts'
import { Moorings } from './boats.ts'
import { quay } from './quay.ts'
import { Water } from './water.ts'

export class Harbour {
  readonly water: Water
  readonly ferry: Ferry
  readonly light: Lighthouse
  readonly market: Market
  private readonly gulls: Flock
  private readonly moorings: Moorings

  constructor(s: Site) {
    this.water = new Water(s)
    quay(s, this.water)
    this.market = new Market(s, this.water.reflection)
    this.gulls = new Flock(s, this.water.reflection)
    const startle = (x: number, z: number) => this.gulls.scatter(x, z)
    this.light = new Lighthouse(s, this.water.reflection, startle)
    this.ferry = new Ferry(s, this.water, startle)
    this.moorings = new Moorings(s, this.water)
  }

  step(time: number, h: number, driving: boolean): void {
    if (!driving) this.water.plunge()
    this.moorings.step(time, h)
    this.ferry.step(h)
    this.market.step(h)
  }

  draw(dt: number, eye: THREE.Vector3): void {
    this.ferry.draw(dt)
    this.market.draw(dt, eye)
    this.gulls.draw(dt, eye)
    this.moorings.draw(eye)
    this.light.draw(eye)
  }

  reset(): void {
    this.water.reset()
    this.ferry.reset()
    this.market.reset()
    this.gulls.reset()
  }
}
