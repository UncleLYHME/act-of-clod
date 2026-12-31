import * as THREE from 'three'
import { clamp } from '../core/math.ts'
import { glass, pane } from '../gfx/surface.ts'
import { perform, type Act } from '../life/acts.ts'
import type { Figure } from '../life/crowd.ts'
import { somebody, type Character, type Order } from '../life/looks.ts'
import type { Strike, Thing } from '../physics/thing.ts'
import type { Site } from './context.ts'
import { FRACTURE, fractures } from './cars/laminate.ts'
import { SHOCK_WINDOW } from './cars/wear.ts'
import { Dashboard } from './dashboard.ts'
import { BLADE, SHOW_WATER, WATER } from './windscreen.ts'

type Spot = readonly [number, number, number]
/** `ry` is the way it faces and `lean` how far it leans back. A windscreen is two sheets with glue between them: it cracks, and stays. Everything else is toughened, and goes everywhere. */
export interface Pane { at: Spot; w: number; h: number; ry: number; lean?: number; screen?: boolean; door?: number }
export interface Seat { at: Spot; drives?: boolean }
/** Who is likely to be in, seat by seat, and what they have on. */
export interface Crew { odds: readonly number[]; order: Order }
export interface Cabin { panes: readonly Pane[]; seats: readonly Seat[]; /** People, as a share of life size. */ size: number; crew?: Crew }

interface Window {
  id: number; pane: Pane; slot: number; local: THREE.Matrix4; back: THREE.Matrix4
  /** 0 is whole, up to 1 is cracked, and 1 is gone. */
  broken: number
  shock?: { time: number; initial: number }
}
interface Rider { seat: Seat; fig: Figure; who: Character | null; act: Act; t: number; /** Seconds until they come out from under their arms. */ fright: number; turn: number }
interface Rig { thing: Thing; cabin: Cabin; windows: Window[]; riders: Rider[]; dashboard?: Dashboard; p: THREE.Vector3; axle: THREE.Quaternion; q: THREE.Quaternion; stale: boolean; shown: boolean }

// Reserve panes for the parked cars on both banks as well as every
// offstage driver. Their slots never change on leaving a route.
const MOST = 512
/** Metres from which nobody can see who is in, and from which the windows might as well not be there. */
const FACES = 62, GLASS = 150
/** Driving, and parked: driver, passenger, then the back seat. */
const DRIVING = [1, 0.55, 0.35, 0.3] as const, PARKED = [0.8, 0.45, 0.25, 0.2] as const
const WAITING = ['text', 'sit', 'drink', 'call', 'read'] as const satisfies readonly Act[], RIDING = ['sit', 'text', 'chat', 'drink', 'sit'] as const satisfies readonly Act[]
const CUBES = [0xdff5ee, 0xb9e4da, 0xeafaf6, 0x9fd6cb] as const
const M = new THREE.Matrix4(), W = new THREE.Matrix4(), HIDE = new THREE.Matrix4().makeScale(0, 0, 0), E = new THREE.Euler(0, 0, 0, 'YXZ'), Q = new THREE.Quaternion(), S = new THREE.Vector3(), V = new THREE.Vector3(), N = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1)

/** The windows of everything with wheels, and whoever is sitting behind them. */
export class Cabins {
  private readonly site: Site
  private readonly rigs = new Map<Thing, Rig>()
  private readonly mesh: THREE.InstancedMesh
  private readonly hits: THREE.InstancedBufferAttribute
  private readonly sweeps = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage)
  private used = 0
  private frame = 0

  constructor(site: Site) {
    this.site = site
    const g = pane(new THREE.PlaneGeometry(1, 1))
    this.hits = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('aHit', this.hits)
    g.setAttribute('aSweep', this.sweeps)
    const m = glass(.235), usual = m.onBeforeCompile, cracks = fractures()
    m.defines = { ...m.defines, CAR_GLASS: '' }
    m.side = THREE.DoubleSide
    m.onBeforeCompile = (s, r) => {
      usual.call(m, s, r)
      s.uniforms.uFractures = { value: cracks }
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aHit, aSweep; varying vec4 vHit, vSweep; varying vec2 vPane, vSize; varying float vSalt;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vHit = aHit; vSweep = aSweep; vSalt = float(gl_InstanceID);
          vSize = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
          vPane = position.xy * vSize;`)
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vHit; varying vec2 vPane; uniform sampler2D uFractures;\n' + WATER)
        .replace('#include <opaque_fragment>', `${SHOW_WATER}${FRACTURE}#include <opaque_fragment>`)
    }
    m.customProgramCacheKey = () => 'clod-cabin'
    this.mesh = new THREE.InstancedMesh(g, m, MOST)
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.mesh.frustumCulled = false
    this.mesh.count = 0
    site.scene.add(this.mesh)
  }

  join(thing: Thing, cabin: Cabin): void {
    const windows = cabin.panes.map((pane): Window => {
      const slot = this.used++
      if (slot >= MOST) throw new Error('Too many car windows: raise MOST')
      const local = new THREE.Matrix4().compose(V.set(...pane.at), Q.setFromEuler(E.set(-(pane.lean ?? 0), pane.ry, 0)), ONE)
      this.mesh.setMatrixAt(slot, HIDE)
      this.mesh.setColorAt(slot, new THREE.Color(0x34494e))
      this.sweeps.setX(slot, pane.lean && thing.spec.axles ? (pane.screen ? BLADE.front : -BLADE.rear) : 0)
      return { id: -30000 - slot, pane, slot, local, back: local.clone().invert(), broken: 0 }
    })
    this.mesh.count = this.used
    const riders = cabin.seats.map((seat): Rider => ({ seat, fig: this.site.crowd.add(somebody(this.site.rng).look), who: null, act: 'sit', t: 0, fright: 0, turn: 0 }))
    const dashboard = thing.spec.axles ? new Dashboard(thing.spec.axles, windows) : undefined
    const rig: Rig = { thing, cabin, windows, riders, dashboard, p: new THREE.Vector3(), axle: new THREE.Quaternion(), q: new THREE.Quaternion(), stale: true, shown: false }
    this.rigs.set(thing, rig)
    const axles = thing.spec.axles
    if (!axles) return
    for (const door of [...axles.doors, ...axles.covers]) {
      const window = windows.find(w => w.pane.door === door.id)
      if (!window) continue
      const closed = window.local.clone()
      door.changed = matrix => {
        window.local.multiplyMatrices(matrix, closed)
        window.back.copy(window.local).invert()
        rig.stale = true
      }
    }
  }

  /** Replace the glass in place without recasting the passengers. */
  glaze(thing: Thing): void {
    const rig = this.rigs.get(thing)
    if (!rig) return
    rig.stale = true
    for (const w of rig.windows) {
      w.broken = 0
      w.shock = undefined
      this.hits.setXYZW(w.slot, 0, 0, 0, 0)
    }
    this.hits.needsUpdate = true
  }

  /** New windows, and somebody new behind the wheel. */
  board(thing: Thing, driving = true): void {
    const rig = this.rigs.get(thing), { rng } = this.site
    if (!rig) return
    const { size, crew } = rig.cabin, odds = crew?.odds ?? (driving ? DRIVING : PARKED)
    this.glaze(thing)
    rig.dashboard?.reset()
    if (thing.spec.nature === 'moved') thing.spec.collision?.repair(thing)
    thing.spec.axles?.reset()
    rig.riders.forEach((r, i) => {
      r.fright = r.turn = 0
      r.t = rng.range(0, 9)
      r.who = rng.chance(odds[i] ?? odds.at(-1) ?? 0) ? somebody(rng, { hat: rng.pick(['none', 'none', 'none', 'glasses', 'headphones', 'cap'] as const), prop: 'none', ...crew?.order }) : null
      r.act = r.seat.drives ? (driving ? 'drive' : rng.pick(WAITING)) : rng.pick(driving ? RIDING : WAITING)
      r.fig.face.react(r.act, r.t, 2)
      if (!r.who) return
      const { look } = r.who, k = size * rng.range(0.95, 1.02)
      // nothing that would go through the roof
      r.fig.look = { ...look, tall: k, wide: size * Math.min(1.12, look.wide), cut: look.cut === 'afro' || look.cut === 'bun' || look.cut === 'quiff' ? 'short' : look.cut, garment: look.garment === 'rucksack' ? 'none' : look.garment }
      if (r.seat.drives && thing.spec.axles) {
        look.cut = r.fig.look.cut
        look.garment = r.fig.look.garment
      }
      r.fig.prop = r.act === 'text' || r.act === 'call' ? 'phone' : r.act === 'drink' ? 'mug' : 'none'
      r.fig.shade = 0.92
      // Keep the same random sequence for everyone else in town.
      if (thing.spec.axles?.parked && (i < 2 || thing.spec.axles.meter)) r.who = null
    })
    thing.spec.axles?.meter?.show(rig.riders.some(r => !r.seat.drives && r.who) ? 0 : null)
  }
  /** Everything that is parked. Whatever drives is filled when it turns up. */
  cast(): void {
    for (const { thing } of this.rigs.values()) if (!thing.spec.offstage) this.board(thing, thing.spec.nature === 'moved')
  }

  /** Keep the same face and clothes from the rank to the front seat. */
  passenger(thing: Thing, who: Character | null): void {
    const rig = this.rigs.get(thing), r = rig?.riders[1]
    if (!rig || !r) return
    r.who = who
    r.fig.shown = false
    if (!who) return
    const { size } = rig.cabin
    r.fig.look = { ...who.look, tall: size, wide: size * who.look.wide }
    r.fig.prop = 'none'
    r.fig.shade = .92
    r.act = 'sit'
    r.fright = r.turn = r.t = 0
    r.fig.face.react(r.act, 0, 2)
    perform(r.fig.limbs, r.act, 0, who.gait, 'none', 11, 1)
  }

  occupant(thing: Thing, seat: number): Character | null {
    return this.rigs.get(thing)?.riders[seat]?.who ?? null
  }

  /** The driver gets out, unless they are still going somewhere. */
  out(thing: Thing): Character | null {
    const r = this.rigs.get(thing)?.riders.find((x) => x.seat.drives && x.who), moving = thing.state === 'home' && thing.spec.nature === 'moved'
    if (!r || moving) return null
    const { who } = r
    r.who = null
    return who
  }
  /** Everybody out. */
  empty(thing: Thing): void {
    for (const r of this.rigs.get(thing)?.riders ?? []) r.who = null
    thing.spec.axles?.meter?.show(null)
  }
  /** It has gone off. Nobody is hurt, everybody is the same colour. */
  wreck(thing: Thing): void {
    const rig = this.rigs.get(thing)
    if (!rig) return
    thing.spec.axles?.meter?.show(0)
    for (const w of rig.windows) if (w.broken < 1) this.smash(rig, w, N.set(0, 6, 0))
    for (const r of rig.riders) {
      r.fig.shade = 0.22
      r.fright = 5
    }
  }

  /** Something met the car. Whatever glass was near enough goes. */
  strike(thing: Thing, s: Strike): void {
    const rig = this.rigs.get(thing)
    if (!rig || s.speed < 3.5) return
    const projectile = s.contact && s.by && s.contact.anchored !== s.by && s.by.mass < 70
    const reach = projectile ? Math.min(.24, .113 + s.speed * .008)
      : 0.3 + s.speed * 0.042 + (s.by?.spec.nature === 'fixed' ? 0.4 : 0)
    M.compose(V.copy(thing.body.translation() as THREE.Vector3), bodyAngle(thing), ONE).invert()
    const at = V.copy(s.at).applyMatrix4(M).clone()
    let broke = false
    for (const w of rig.windows) if (w.broken < 1) {
      const { pane } = w, p = N.copy(at).applyMatrix4(w.back), x = clamp(p.x, -pane.w / 2, pane.w / 2), y = clamp(p.y, -pane.h / 2, pane.h / 2)
      if (Math.hypot(p.x - x, p.y - y, p.z) > reach) continue
      broke = true
      if (!pane.screen) {
        this.smash(rig, w, s.v)
        continue
      }
      const was = w.broken
      // Lamination holds the first shock through the body. A second
      // impact can push the sheet out. Direct hits still punch through.
      const body = thing.spec.axles && s.contact && s.by && !projectile
      const same = body && w.shock && this.site.time - w.shock.time < SHOCK_WINDOW
      if (!same) w.shock = body ? { time: this.site.time, initial: was } : undefined
      // When two bays of the same wall stop the car, use the stronger
      // contact, never add two fracture patterns for that one stop.
      const held = w.shock?.initial === 0
      const damage = Math.min(held ? .96 : 1, (w.shock?.initial ?? was) + .22 + s.speed / 26)
      if (damage <= was) continue
      w.broken = damage
      if (w.broken >= 1) this.smash(rig, w, s.v)
      else {
        // The bottom of the pane extends behind the dash. Cracks
        // transmitted from the bonnet begin above that bonded strip.
        const start = held ? Math.max(-.20 * pane.h, y * .8) : y * .8
        if (was === 0) this.hits.setXYZW(w.slot, x * .8, start, w.broken, this.site.rng())
        else this.hits.setZ(w.slot, w.broken)
        this.hits.needsUpdate = true
        if (!same) this.site.sound.play('crack', { k: 0.6 + w.broken * 0.4, at: s.at })
        if (was === 0) this.site.events.smashed({ id: w.id, name: 'Windscreen, cracked', cover: 'glass', value: 140 }, s.at)
      }
    }
    if (!broke) return
    const { rng, sound } = this.site
    for (const r of rig.riders) if (r.who) {
      if (r.fright <= 0 && rng.chance(0.5)) sound.play('yelp', { at: s.at })
      r.fright = rng.range(2.2, 4)
    }
  }

  private smash(rig: Rig, w: Window, v: { x: number; y: number; z: number }): void {
    const { site } = this, { pane } = w, { particles, sound, rng } = site
    w.broken = 1
    rig.stale = true
    W.compose(V.copy(rig.thing.body.translation() as THREE.Vector3), bodyAngle(rig.thing), ONE).multiply(w.local)
    const at = new THREE.Vector3().setFromMatrixPosition(W), out = N.setFromMatrixColumn(W, 2), push = { x: out.x * 1.6 + v.x * 0.22, y: 1.2 + Math.max(0, v.y * 0.15), z: out.z * 1.6 + v.z * 0.22 }, big = pane.w * pane.h, spread = Math.min(pane.w, pane.h) * 0.62
    if (pane.screen) {
      // comes out in one sheet, more or less
      particles.burst('shard', at, { n: Math.round(10 + big * 12), speed: 2.6, size: .084, life: 4, color: [0xe6f4f2, 0xcfe6e6, 0xffffff], spread, push })
      particles.burst('cube', at, { n: Math.round(16 * site.mess), speed: 3, size: .015, life: 5, color: CUBES, spread, push })
      sound.play('glass', { at })
    } else {
      particles.burst('cube', at, { n: Math.round((36 + big * 60) * (0.4 + site.mess * 0.6)), speed: 4.2, size: .014, life: rng.range(5, 7.5), color: CUBES, spread, push })
      sound.play('cubes', { at })
    }
    site.events.smashed({ id: pane.screen ? w.id - 5000 : w.id, name: pane.screen ? 'Windscreen, all of it' : pane.ry === Math.PI ? 'Back window, toughened' : 'Side window, toughened', cover: 'glass', value: pane.screen ? 260 : 170 }, at)
  }

  /** Once a frame, before the crowd is drawn. */
  draw(dt: number, eye: THREE.Vector3, wipers: number, calm: boolean): void {
    const you = this.site.events.claimant(), frame = this.frame++
    let moved = false, wiped = false, k = 0
    for (const rig of this.rigs.values()) {
      const { thing } = rig, o = thing.spec.object, far = o ? o.position.distanceToSquared(eye) : Infinity, on = !!o && thing.state !== 'gone' && far < GLASS ** 2
      k++
      if (!o || !on) {
        if (!rig.shown) continue
        rig.shown = false
        if (thing.spec.axles) rig.dashboard?.draw(thing.spec.axles, Infinity, 0, 0)
        moved = true
        for (const w of rig.windows) this.mesh.setMatrixAt(w.slot, HIDE)
        for (const r of rig.riders) r.fig.shown = false
        continue
      }
      const { axles } = thing.spec
      if (axles && rig.shown && !rig.stale) {
        const local = N.copy(o.position).sub(rig.p).applyQuaternion(Q.copy(rig.axle).invert())
        const turn = E.setFromQuaternion(Q.multiply(o.quaternion), 'YXZ').y
        if (local.lengthSq() < 16) axles.draw(local.z, turn, dt)
      }
      if (axles && rig.dashboard) {
        const running = thing.state === 'home' && (axles.occupied || thing.spec.nature === 'moved')
        const sweep = !calm && axles.wet > 0 ? Math.max(1.41, wipers) : wipers
        rig.dashboard.draw(axles, far, running ? sweep * (0.95 + (thing.id % 7) * 0.017) : 0, dt)
        const phase = Math.fround(rig.dashboard.phase), parked = Math.fround(rig.dashboard.parked)
        const rinse = Math.fround(clamp(axles.wet))
        const first = rig.windows[0]?.slot
        if (first !== undefined && (this.sweeps.getY(first) !== phase || this.sweeps.getZ(first) !== parked || this.sweeps.getW(first) !== rinse)) {
          for (const { slot } of rig.windows) this.sweeps.setY(slot, phase).setZ(slot, parked).setW(slot, rinse)
          wiped = true
        }
      }
      // Only tyre motion is measured on the unsprung frame. The windows
      // and seats follow the body even as it settles after a complete stop.
      rig.axle.copy(o.quaternion)
      Q.copy(rig.axle)
      if (axles) Q.multiply(axles.chassis.quaternion)
      const still = rig.shown && !rig.stale && rig.p.equals(o.position) && rig.q.equals(Q)
      rig.shown = true
      if (!still) {
        rig.stale = false
        rig.p.copy(o.position)
        rig.q.copy(Q)
        W.compose(rig.p, rig.q, ONE)
        for (const w of rig.windows) this.mesh.setMatrixAt(w.slot, w.broken >= 1 ? HIDE : M.multiplyMatrices(W, w.local).scale(S.set(w.pane.w, w.pane.h, 1)))
        moved = true
      }
      const near = far < FACES ** 2, often = far < 26 ** 2 || (frame + k) % 3 === 0
      for (const r of rig.riders) {
        const { fig, seat, who } = r, wasShown = fig.shown
        fig.shown = near && who !== null
        if (!fig.shown || !who) continue
        fig.q.copy(rig.q)
        fig.p.set(seat.at[0], seat.at[1] + 0.85 * (1 - fig.look.tall), seat.at[2]).applyQuaternion(rig.q).add(rig.p)
        r.t += dt
        r.fright -= dt
        if (!often && wasShown) continue
        // anybody flying past gets a look
        let turn = 0
        if (you && V.copy(you).sub(fig.p).lengthSq() < 15 ** 2) {
          V.applyQuaternion(Q.copy(rig.q).invert())
          turn = clamp(Math.atan2(V.x, V.z), -1.3, 1.3)
        }
        r.turn += (turn - r.turn) * Math.min(1, dt * 8)
        const act = r.fright > 0 ? 'duck' : r.act
        fig.face.react(act, r.t, dt)
        perform(fig.limbs, act, r.t, who.gait, 'none', 11, dt, { turn: r.turn, nod: 0 })
        // Knees up and feet forward in the footwell even while texting
        // or ducking. Hanging straight down puts shoes through the floor.
        const l = fig.limbs
        l.up = 0
        l.legL = l.legR = 1.82 + l.lean
        l.kneeL = l.kneeR = 0.91
        fig.blink = Math.max(0, 1 - Math.abs(r.t % 4.19 - 2) * 12)
      }
    }
    if (moved) this.mesh.instanceMatrix.needsUpdate = true
    if (wiped) this.sweeps.needsUpdate = true
  }

  /** For the tests. */
  tally(): { rigs: number; windows: number; whole: number; cracked: number; gone: number; people: number } {
    const all = [...this.rigs.values()].filter((r) => r.thing.state !== 'gone'), w = all.flatMap((r) => r.windows)
    return { rigs: all.length, windows: w.length, whole: w.filter((x) => x.broken === 0).length, cracked: w.filter((x) => x.broken > 0 && x.broken < 1).length, gone: w.filter((x) => x.broken >= 1).length, people: all.reduce((n, r) => n + r.riders.filter((x) => x.who).length, 0) }
  }
}

function bodyAngle(t: Thing): THREE.Quaternion {
  Q.copy(t.body.rotation() as THREE.Quaternion)
  return t.spec.axles ? Q.multiply(t.spec.axles.chassis.quaternion) : Q
}
