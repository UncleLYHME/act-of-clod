import * as THREE from 'three'
import { RAPIER } from '../../physics/physics.ts'
import type { Site } from '../context.ts'
import { Button } from '../streets/button.ts'
import type { Rounds } from '../streets/rounds.ts'
import type { Yards } from '../streets/yards.ts'
import { Aisle } from './aisle.ts'
import { Dinghy } from './dinghy.ts'
import { Gantry, POST } from './gantry.ts'
import type { Water } from './water.ts'
import { BERTH, Winch } from './winch.ts'

const upright = new THREE.Quaternion()
const clearance = new RAPIER.Cuboid(1.268, .532, 2.37)
const ease = THREE.MathUtils.smoothstep

export class Boatyard {
  readonly winch = new Winch()
  readonly boat: Dinghy
  readonly aisle: Aisle
  readonly shore: Button
  private readonly gantry: Gantry
  private readonly site: Site
  private readonly water: Water
  private readonly at = new THREE.Vector3()
  private roller = 0
  private boarded = false

  constructor(s: Site, water: Water, yards: Yards) {
    this.site = s
    this.water = water
    this.gantry = new Gantry(s, water, yards)
    this.boat = new Dinghy(s, () => this.operate(true))
    this.aisle = new Aisle(this.boat.body, .912, 1.832)
    this.shore = new Button(s, 'LIFT', POST.x, POST.z, 0, () => this.operate(false))
    water.reflection.add(this.boat.body.spec.object!)
    this.gantry.follow(this.winch, 0)
  }

  staff(crew: Rounds): void {
    const w = this.winch
    crew.add(this.site, { name: 'Harbour master', dress: { hat: 'hard', garment: 'hivis', coat: 0x124975, build: 4 },
      stops: [[50.848, BERTH.z - 2.914, -.847, 'lookout']], welcome: 'wave',
      working: () => w.moving ? w.stopped ? 'point' : w.traversing ? 'gawp' : 'peer' : undefined })
  }

  reset(): void {
    this.winch.reset()
    this.boat.body.before.setScalar(0)
    this.gantry.ropes.visible = true
    this.gantry.follow(this.winch, 0)
    this.roller = 0
    this.boarded = false
  }

  inside(p: THREE.Vector3): boolean {
    if (Math.abs(p.z - BERTH.z) > 2.041 || p.x < 34 || p.x > 50.1 || this.boat.body.state !== 'home') return false
    const { x, y, z } = this.boat.body.body.translation()
    return Math.abs(p.x - x) < 1.08 && Math.abs(p.z - z) < 2.041 && p.y > y + .52 && p.y < y + 3.44
  }

  private operate(aboard: boolean): void {
    const { winch, site: s } = this, rider = s.events.pedestrian()
    if (this.boat.body.state !== 'home') {
      s.sound.play('beep', { at: this.shore.thing.home.p })
      return
    }
    const at = this.boat.body.body.translation()
    if (winch.moving) {
      s.sound.play('hoot', { at })
      return
    }
    this.boarded = !!(aboard && rider?.underfoot === this.boat.body && this.inside(rider.pos))
    winch.press()
    s.sound.play('toll', { at, k: .64 })
  }

  /** Stop the drum with enough line in hand to coast to rest. Only
   * probe below the keel so the rider's feet never trip the brake. */
  private obstructed(): boolean {
    const { site, winch: { x, y } } = this
    const p = site.events.pedestrian()?.pos
    if (p && Math.abs(p.x - x) < 1.476 && Math.abs(p.z - BERTH.z + .178) < 2.578 &&
      p.y < y - .241 && p.y > y - 2.17) return true
    this.at.set(x, y - .853, BERTH.z - .169)
    const { physics } = site
    return !!physics.world.intersectionWithShape(this.at, upright, clearance, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
      undefined, undefined, this.boat.body.body, c => {
        const other = physics.ownerOf(c)
        return other?.kind === 'limb' || other?.kind === 'thing' && (!!other.thing.spec.axles || other.thing.cover === 'people')
      })
  }

  hint(p: THREE.Vector3): string | undefined {
    if (Math.abs(p.z - BERTH.z) > 7.73 || p.x < 33 || p.x > 53.1) return
    if (this.boat.body.state !== 'home') return 'Boat lift out of service'
    const w = this.winch, here = this.inside(p), near = this.shore.distance(p) < 1.69 && p.y < 1.65
    if (w.stopped) return 'Lift stopped · Clear the space below'
    if (w.moving) return here || near ? w.afloat ? 'Returning to the yard' : 'Launching the Write-Off' : undefined
    if (here) return w.afloat ? 'Smack LIFT to go ashore' : 'Smack LIFT to launch'
    if (near) return w.afloat ? 'Smack to recall the boat' : 'Smack to test the lift'
    if (Math.abs(p.x - BERTH.land) < 2.13 && p.z > BERTH.z + 1.67) {
      return w.afloat ? 'Call the boat at the SHORE button' : 'Walk aboard up the ramp'
    }
  }

  /** Watch the hand from the starboard side, then widen the frame
   * to look out past the lifter and over the water. Leave steering
   * and the direction of a jump in the player's hands. */
  view(p: THREE.Vector3, yaw: number): { side: number; wide?: number } | undefined {
    const aboard = this.inside(p)
    if (!aboard && (Math.abs(p.x - POST.x) > 1.14 || this.shore.distance(p) > 2.18)) return
    const c = aboard ? this.boat.body.body.translation() : this.shore.thing.home.p
    const x = p.x - c.x, z = p.z - c.z - (aboard ? this.boat.key.position.z : .142)
    const d = Math.hypot(x, z), facing = (z * Math.cos(yaw) - x * Math.sin(yaw)) / Math.max(.05, d)
    if (facing < .3) return
    const aim = ease(facing, .3, .92)
    if (!aboard) return { side: 1.06 * aim * (1 - ease(d, .93, 2.18)) }
    const weight = aim * (1 - ease(d, .66, 1.28))
    return { side: -1.23 * weight, wide: .67 * weight * ease(c.y, .89, 4.19) }
  }

  step(h: number): void {
    this.shore.step(h)
    this.boat.step(h)
    const { site: s, winch: w, boat: { body: t }, water } = this
    if (t.state !== 'home') {
      this.boarded = false
      w.halt()
      this.gantry.ropes.visible = false
      this.gantry.follow(w, s.time)
      return
    }
    if (!w.moving && !w.afloat) return
    const walker = s.events.pedestrian()
    if (this.boarded && (!walker || !this.inside(walker.pos))) this.boarded = false
    const signal = w.step(h, w.lowering && this.obstructed())
    this.at.set(w.x, w.y, BERTH.z)
    t.before.copy(this.at).sub(t.body.translation()).multiplyScalar(1 / h)
    t.body.setNextKinematicTranslation(this.at)
    this.gantry.follow(w, s.time)
    if (signal === 'splash') {
      s.sound.play('splash', { at: this.at })
      for (const e of [-1, 1]) for (const k of [-1, 1]) water.splash(w.x + e * .965, BERTH.z + k * .846, 1.264)
    } else if (signal === 'brake') {
      s.sound.play('beep', { at: this.at })
    } else if (signal === 'start') {
      s.sound.play('creak', { at: this.at, k: .57 })
    } else if (signal === 'arrive') {
      s.sound.play(w.afloat ? 'hoot' : 'latch', { at: this.at })
      if (this.boarded && w.afloat && !s.events.marked('launch')) {
        s.events.mark('launch')
        s.events.reward('Uninsured cargo', 1650)
      }
      this.boarded = false
      this.roller = 0
    }
    if (w.moving && t.before.lengthSq() > .144 && (this.roller -= h) <= 0) {
      this.roller = w.traversing ? .491 : .648
      s.sound.play('roller', { at: this.at, k: w.traversing ? .462 : .322 })
    }
    if (!w.moving && !w.afloat) t.before.setScalar(0)
  }
}
