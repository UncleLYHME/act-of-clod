import * as THREE from 'three'
import { damp, type Rng, wrap } from '../../core/math.ts'
import { prototype } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Thing } from '../../physics/thing.ts'
import { groundAt } from '../pavement.ts'
import type { Happening, Stage } from './stage.ts'

const V = new THREE.Vector3(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0)
const LINES = ['DOES NOT COMPUTE.', 'HUG PROTOCOL ENGAGED.', 'WHO TOUCHED MY SETTINGS.', 'I AM HELPING.', 'ERROR. ERROR. LUNCH.', 'PLEASE RATE YOUR VISIT.', 'UPDATING. DO NOT TURN OFF.', 'EXTERMI... ESTIMATE. FREE ESTIMATE.'] as const
const TALL = 1.55
// Enough to tear out a lamp post. A sapling can weigh less but hold much tighter.
const ARM_IMPULSE = 240

/** The council bought it to water the plants. It has other ideas. */
export class RogueRobot implements Happening {
  readonly id = 'robot'
  readonly news = ['Council robot has stopped following instructions', 'Robot on the loose. Do not make eye contact', 'Robot malfunction. Engineer due Thursday', 'Please ignore the robot'] as const
  private readonly stage: Stage
  private readonly thing: Thing
  private readonly arms: THREE.Object3D[] = []
  private readonly legs: THREE.Object3D[] = []
  private readonly head: THREE.Object3D
  private route: number[] = []
  private readonly at = new THREE.Vector3()
  private yaw = 0
  private t = 0
  private paces = 0
  private talk = 0
  private off = false

  constructor(stage: Stage) {
    this.stage = stage
    const { site } = stage, g = new THREE.Group(), BODY = 0x5fa5b0, DARK = 0x33384a
    g.add(prototype('rogue', (b) => {
      b.box(1.25, 1.1, 0.8, 0, 0.12, 0, BODY, LOOK.gloss, 0.16).box(0.85, 0.5, 0.08, 0, 0.2, 0.41, DARK, LOOK.gloss, 0.05).box(0.9, 0.3, 0.6, 0, -0.55, 0, DARK, LOOK.metal, 0.08)
      for (let i = 0; i < 4; i++) b.ball(0.06, -0.27 + i * 0.18, 0.28, 0.46, [0xcf3a2f, 0xf2c23a, 0x7fb069, 0xe88fb0][i] ?? 0, LOOK.glow)
      b.box(0.6, 0.06, 0.02, 0, 0.09, 0.46, 0xf2c23a, LOOK.paint, 0)
    }))
    this.head = prototype('rogueHead', (b) => {
      b.box(0.95, 0.6, 0.7, 0, 0.32, 0, 0x7fc0c8, LOOK.gloss, 0.14).cyl(0.14, 0.14, 0.2, 0, 0, 0, DARK, LOOK.metal, 10).cyl(0.02, 0.02, 0.4, 0, 0.8, 0, DARK, LOOK.metal, 6).ball(0.08, 0, 1.02, 0, 0xff3322, LOOK.lamp)
      for (const e of [-1, 1]) b.ball(0.14, e * 0.22, 0.38, 0.33, 0xff3322, LOOK.lamp).box(0.3, 0.06, 0.06, e * 0.22, 0.56, 0.36, DARK, LOOK.matte, 0, { rz: -e * 0.4 }).cyl(0.1, 0.1, 0.1, e * 0.5, 0.32, 0, DARK, LOOK.metal, 10, { rz: Math.PI / 2 })
      for (let i = 0; i < 5; i++) b.box(0.07, 0.1, 0.03, -0.2 + i * 0.1, 0.14, 0.36, 0xf0ead8, LOOK.paint, 0)
    })
    this.head.position.y = 0.72
    g.add(this.head)
    for (const e of [-1, 1]) {
      const arm = prototype(`rogueArm${e}`, (b) => b.ball(0.2, 0, 0, 0, DARK, LOOK.metal).pipe([[0, 0, 0], [e * 0.12, -0.4, 0.05], [e * 0.05, -0.8, 0.2]], 0.1, 0xb9bcc0, LOOK.metal, 10).box(0.32, 0.12, 0.34, e * 0.05, -0.92, 0.24, 0xcf3a2f, LOOK.gloss, 0.05))
      arm.position.set(e * 0.78, 0.48, 0)
      const leg = prototype('rogueLeg', (b) => b.cyl(0.14, 0.14, 0.7, 0, -0.35, 0, 0xb9bcc0, LOOK.metal, 10).box(0.44, 0.2, 0.7, 0, -0.76, 0.08, DARK, LOOK.gloss, 0.07))
      leg.position.set(e * 0.32, -0.68, 0)
      this.arms.push(arm)
      this.legs.push(leg)
      g.add(arm, leg)
    }
    this.thing = site.add({
      name: 'Council robot', cover: 'hazard', value: 4000, nature: 'moved', offstage: true, at: [0, TALL, -40], mass: 160, grip: 30, bounce: 0.2, object: g, mark: 'robot',
      shapes: [{ kind: 'box', half: [0.7, 0.95, 0.45], at: [0, 0, 0] }, { kind: 'box', half: [0.5, 0.35, 0.36], at: [0, 1.05, 0] }], debris: { bit: 'crumb', color: [BODY, 0xb9bcc0, 0xcf3a2f], n: 30 },
      onKnock: (t) => {
        const p = V.copy(t.body.translation() as THREE.Vector3).clone()
        this.off = true
        site.events.reward('Turned it off, did not turn it on again', 2200)
        site.events.explode(p, 0.6)
        site.particles.burst('star', p, { n: 40, speed: 12, size: 0.2, life: 1.2, color: [0x9fe0ff, 0xffffff, 0xf2c23a], push: { x: 0, y: 5, z: 0 } })
        site.events.news('The robot has been switched off. Loudly')
      },
    })
  }

  begin(r: Rng): boolean {
    if (this.thing.state !== 'gone') return false
    const { map } = this.stage.streets, i = map.any(r), c = map.corner(i)
    this.at.set(c.x, groundAt(c.x, c.z) + TALL, c.z)
    this.route = map.route(i, map.near(r, i, 60))
    this.off = false
    this.t = this.paces = 0
    this.talk = 0.5
    this.thing.appear(this.at)
    this.stage.site.sound.play('beep', { at: this.at })
    return true
  }

  step(h: number): boolean {
    const { site, streets, rng } = this.stage, { thing, at } = this
    this.t += h
    if (this.off || thing.state !== 'home') return this.t < 2
    const next = this.route[0]
    if (next === undefined) this.route = streets.map.route(streets.map.nearest(at.x, at.z), streets.map.near(rng, streets.map.nearest(at.x, at.z), 60))
    else {
      const c = streets.map.corner(next), dx = c.x - at.x, dz = c.z - at.z, far = Math.hypot(dx, dz), v = 1.9 + Math.sin(this.t * 0.7) * 0.8, was = Math.floor(this.paces / 0.9)
      const off = Math.atan2(dx, dz) - this.yaw
      this.yaw += wrap(off) * (1 - Math.exp(-4 * h))
      if (far < 0.3) this.route.shift()
      else at.addScaledVector(V.set(dx / far, 0, dz / far), Math.min(far, v * h))
      this.paces += v * h
      if (Math.floor(this.paces / 0.9) !== was) site.sound.play('thud', { k: 0.5, at })
      thing.before.set((dx / Math.max(far, 0.01)) * v, 0, (dz / Math.max(far, 0.01)) * v)
      at.y = damp(at.y, groundAt(at.x, at.z) + TALL, 10, h)
    }
    thing.body.setNextKinematicTranslation(at)
    thing.body.setNextKinematicRotation(Q.setFromAxisAngle(UP, this.yaw))
    // arms everywhere, head not always facing the way it is going
    const s = Math.sin((this.paces / 0.9) * Math.PI)
    this.legs.forEach((l, i) => { l.rotation.x = (i ? -s : s) * 0.6 })
    this.arms.forEach((a, i) => { a.rotation.x = -1.5 - Math.sin(this.t * 5 + i * 2.2) * 1.2 })
    this.head.rotation.y = Math.sin(this.t * 2.3) * 0.7 + (Math.sin(this.t * 0.9) > 0.8 ? this.t * 9 : 0)
    if ((this.talk -= h) < 0) {
      this.talk = 3 + rng() * 3
      this.stage.say(rng.pick(LINES), at, 2)
      site.sound.play('beep', { at })
      this.stage.streets.scare(at, 9)
      site.particles.burst('star', V.copy(at).setY(at.y + 1.2), { n: 10, speed: 5, size: 0.12, life: 0.6, color: [0x9fe0ff, 0xffffff] })
    }
    // whatever is in its way was in its way
    for (const a of this.stage.near(at.x, at.z, 1.25)) this.stage.bowl(a, V.set(Math.sin(this.yaw) * 9, 0, Math.cos(this.yaw) * 9), 7)
    if (Math.floor(this.t * 6) !== Math.floor((this.t - h) * 6)) for (const t of site.physics.things) {
      if (t.state !== 'home' || t.cover !== 'street' || t.mass > 60 || t.spec.nature === 'fixed' || t.brittle || (t.spec.grip ?? 40) > ARM_IMPULSE) continue
      const p = t.body.translation(), dx = p.x - at.x, dz = p.z - at.z, d = Math.hypot(dx, dz)
      if (d > 1.5 || Math.abs(p.y - at.y) > 2) continue
      site.events.unprompted(() => t.loosen())
      const angle = d > 0 ? Math.atan2(dx, dz) : this.yaw
      t.body.setLinvel({ x: Math.sin(angle) * 7, y: 7, z: Math.cos(angle) * 7 }, true)
      site.sound.play('crunch', { k: 0.4, at: p })
    }
    return this.t < 45
  }
  end(): void {
    if (this.thing.state === 'home') this.thing.remove()
  }
}
