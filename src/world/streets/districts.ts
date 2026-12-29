import type * as THREE from 'three'
import type { Site } from '../context.ts'
import { MILL, smock } from '../mill/smock.ts'
import { Rounds } from './rounds.ts'
import { avenues, millHands } from './errands.ts'
import { Yards } from './yards.ts'
import { Grist } from '../mill/grist.ts'
import { GRAIN, millYard } from '../mill/yard.ts'
import { Sails } from '../mill/sails.ts'

export class Districts {
  readonly rounds = new Rounds()
  readonly yards: Yards
  readonly grist: Grist
  readonly sails: Sails
  private readonly s: Site
  constructor(s: Site) {
    this.s = s
    const y = this.yards = new Yards(s.scenery)
    millYard(s, y)
    smock(s)
    this.sails = new Sails(s)
    this.grist = new Grist(s)
  }
  fill(): void {
    millHands(this.s, this.rounds, this.grist)
    avenues(this.s, this.rounds)
  }

  inside(p: THREE.Vector3): boolean {
    const x = Math.abs(p.x - MILL.x), z = Math.abs(p.z - MILL.z)
    return p.y < 4.3 && Math.max(x, z) < 4.52 && x + z < 6.21
  }
  underRoof(p: THREE.Vector3): boolean {
    return this.inside(p) || p.y < 3.5 && Math.abs(p.x - GRAIN.x) < GRAIN.span / 2 + .39 && Math.abs(p.z - GRAIN.z) < GRAIN.depth / 2 + .67
  }
  hint(p: THREE.Vector3): string | undefined {
    if (this.inside(p)) return this.grist.hint(p)
  }
  incline(p: THREE.Vector3, yaw: number): number | null {
    return this.grist.control.incline(p, yaw)
  }
  step(h: number): void {
    this.rounds.step(this.s, h)
    this.grist.step(h, this.sails.speed)
    this.sails.step(h, this.s.time, this.grist.load)
  }
  reset(): void {
    this.rounds.reset(this.s)
    this.sails.reset()
    this.grist.reset()
  }
}
