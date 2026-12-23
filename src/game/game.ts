import * as THREE from 'three'
import { Doll } from '../actor/doll.ts'
import { OUTFITS, outfitOf } from '../actor/outfits.ts'
import { Ragdoll } from '../actor/ragdoll.ts'
import type { Sound } from '../audio/sound.ts'
import type { Controls, Device } from '../core/input.ts'
import { clamp, damp, makeRng } from '../core/math.ts'
import type { Report } from '../core/report.ts'
import { sitter, refreshSave, storeSave, type Person, type Save, type Setup } from '../core/save.ts'
import { fine } from '../gfx/batch.ts'
import { Particles } from '../gfx/particles.ts'
import { Sky } from '../gfx/sky.ts'
import { ROOF, Sling } from '../launcher/sling.ts'
import { Pool } from '../gfx/pool.ts'
import { GRAVITY, Physics } from '../physics/physics.ts'
import type { Line } from '../rules/claim.ts'
import { needed, perksAt, rankName, rankOf, UNLOCKS, type Perks } from '../rules/career.ts'
import { darePay, dareText, progress, topUp } from '../rules/dares.ts'
import { discover, GNOMES, gnomesFound, SECRET_BONUS, SECRETS } from '../rules/secrets.ts'
import { condition, weather, hospitalBill } from '../rules/wear.ts'
import type { Gear } from '../rules/gear.ts'
import { PEOPLE, type PersonId } from '../rules/people.ts'
import { gearOf, REDEAL, useExtras, type Worn } from '../rules/shop.ts'
import { surprise } from './surprises.ts'
import { CLAUSE_BONUS, newlyMet } from '../rules/clauses.ts'
import { WEATHER } from '../rules/conditions.ts'
import { hints, type Moment } from '../ui/hints.ts'
import type { Hud } from '../ui/hud.ts'
import type { Menus } from '../ui/menus.ts'
import type { Tab } from '../ui/shop.ts'
import { Site } from '../world/context.ts'
import { Climate } from '../world/climate.ts'
import { Town } from '../world/town.ts'
import { Rig } from './camera.ts'
import { Fling } from './fling.ts'
import { MODES, SKITTLE_BONUS, type Mode, type ModeId } from './modes.ts'

type State = { kind: 'menu' } | { kind: 'aim' } | { kind: 'flight'; fling: Fling } | { kind: 'claim'; next: () => void }

const V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion()
/** Slower than this, in metres a second, nobody will notice if physics takes bigger steps. */
const ROUGH = 14
/** Seconds a frame may take before physics has to make do with fewer steps. */
const LATE = 1 / 45
const DOTS = 26
const MENU_LOOK = new THREE.Vector3(0.4, ROOF + 2.3, 50.6)
/** How to look at the doll for each department: height above the roof, distance, and which side. */
const CLOSE = { y: 3.25, far: 1.9, turn: 0 }, WHOLE = { y: 2.8, far: 3.3, turn: 0 }
const SHOP_VIEWS: Record<Tab, typeof CLOSE> = { hair: CLOSE, eyes: { ...CLOSE, y: 3.15, far: 1.7 }, hat: { ...CLOSE, y: 3.35, far: 2.2 }, body: { ...CLOSE, y: 2.85, far: 2.3 }, feet: { y: 2.25, far: 2.4, turn: 0 }, back: { y: 2.9, far: 2.5, turn: 2.3 }, kit: WHOLE, people: WHOLE }

export class Game {
  readonly scene = new THREE.Scene()
  readonly physics = new Physics()
  readonly particles: Particles
  readonly sky: Sky
  readonly town: Town
  readonly climate: Climate
  readonly sling: Sling
  readonly ragdoll: Ragdoll
  readonly rig: Rig
  doll: Doll
  state: State = { kind: 'menu' }
  mode: Mode = MODES.single
  round = 0
  banked = 0
  private readonly camera: THREE.PerspectiveCamera
  private readonly hud: Hud
  private readonly menus: Menus
  private readonly sound: Sound
  private readonly save: Save
  private readonly rng = makeRng(Date.now() & 0xffff)
  private perks: Perks
  private readonly dots: THREE.InstancedMesh
  private charging = false
  /** Thought better of it, and has yet to let go of the button. */
  private refused = false
  private t = 0
  private bellTold = false
  private browsing: Tab | null = null
  private loaded: ReadonlySet<string> = new Set()

  constructor(o: { renderer: THREE.WebGLRenderer; camera: THREE.PerspectiveCamera; hud: Hud; menus: Menus; sound: Sound; save: Save }) {
    this.camera = o.camera
    this.hud = o.hud
    this.menus = o.menus
    this.sound = o.sound
    this.save = o.save
    this.perks = perksAt(rankOf(o.save.lifetime))
    o.save.dares = topUp(this.rng, o.save.dares, rankOf(o.save.lifetime))
    this.sky = new Sky(this.scene, o.renderer)
    this.particles = new Particles(this.scene)
    const site = new Site({
      scene: this.scene, physics: this.physics, particles: this.particles, sound: o.sound, rng: makeRng(12),
      events: {
        mark: (name) => { if (this.state.kind === 'flight') this.state.fling.mark(name) },
        explode: (at, power) => { if (this.state.kind === 'flight') this.state.fling.explode(at, power) },
        consequence: (what, at) => { if (this.state.kind === 'flight') this.state.fling.collapse(what, at) },
        smashed: (what, at) => { if (this.state.kind === 'flight') this.state.fling.smashed(what, at) },
        wrecked: (things, at) => { if (this.state.kind === 'flight') this.state.fling.wreck(things, at) },
        building: (stage, at, out) => this.timber(stage, at, out),
        secret: (id, at, out) => this.found(id, at, out),
        watch: (at, seconds) => { if (this.state.kind === 'flight') this.rig.glance(at, seconds, null, 12) },
        claimant: () => (this.state.kind === 'flight' ? this.ragdoll.position(new THREE.Vector3()) : null),
        shout: (text, at) => { if (this.state.kind === 'flight') this.hud.shout(text, at) },
        news: (text) => {
          if (this.state.kind === 'flight' || this.state.kind === 'aim') this.hud.news(text)
          this.town.life.notices.news(text)
        },
        attribute: () => {
          if (this.state.kind !== 'flight' || !this.state.fling.blame.aside) return (job) => job()
          // by then it may be another fling, which had nothing to do with it either
          return (job) => { if (this.state.kind === 'flight') this.state.fling.blame.during(false, job); else job() }
        },
        marked: (name) => this.state.kind === 'flight' && this.state.fling.marks.has(name),
        reward: (text, amount) => { if (this.state.kind === 'flight') this.state.fling.bonus(text, amount) },
        slap: (how, dir, goose) => { if (this.state.kind === 'flight') this.state.fling.slap(how, dir, goose) },
        teleport: (to, v) => { if (this.state.kind === 'flight') this.state.fling.teleport(to, v) },
        updraught: (at, radius, speed) => { if (this.state.kind === 'flight') this.state.fling.updraught(at, radius, speed) },
        blow: (dv) => { if (this.state.kind === 'flight') this.state.fling.blow(dv) },
        lights: (k) => this.sky.dim(k),
      },
    })
    this.town = new Town(site)
    this.climate = new Climate(site, this.sky)
    this.sling = fine(() => new Sling(this.scene))
    this.ragdoll = new Ragdoll(this.physics)
    this.doll = fine(() => new Doll(outfitOf(o.save.outfit), sitter(o.save).worn))
    this.scene.add(this.doll.root)
    this.rig = new Rig(o.camera, this.physics)
    this.dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd447, fog: false }), DOTS)
    this.dots.frustumCulled = false
    this.dots.visible = false
    this.scene.add(this.dots)
  }

  /** There is nothing to play with until this is done. */
  async build(report: Report): Promise<void> {
    await this.town.build((done, doing) => report(done * 0.94, doing))
    await report(0.94, 'Rounding down your chances')
    this.setting(this.save.setup)
    this.toMenu()
    this.pool = new Pool(this.scene)
    await this.pool.collect(new Set(this.physics.things.flatMap(({ spec: { object: o, nature } }) => (o && nature !== 'moved' ? [o] : []))), (done) => report(0.95 + done * 0.05, 'Rounding down your chances'))
  }
  /** Everything that would otherwise be drawn one by one. */
  pool: Pool | null = null

  /** Which game, what time and what weather. The town behind the menu changes at once. */
  setting(s: Setup): void {
    this.save.setup = s
    this.climate.set(s.time, s.weather)
    this.town.life.setting(s.time, s.weather)
    this.ragdoll.slick(WEATHER[s.weather].grip)
    storeSave(this.save)
  }

  private get me(): Person {
    return sitter(this.save)
  }
  private get gear(): Gear {
    return gearOf(this.save.outfit, this.me)
  }
  /** Somebody else in the chair. They bring their own money, clothes and injuries. */
  sit(id: PersonId): void {
    if (!this.save.hired.includes(id)) return
    this.save.outfit = id
    storeSave(this.save)
    this.tryOn(this.me.worn)
  }
  /** The fee comes out of the pocket of whoever is in the chair now. */
  hire(id: PersonId): boolean {
    refreshSave(this.save)
    const { fee } = PEOPLE[id]
    if (this.save.hired.includes(id) || this.me.cash < fee) return false
    this.me.cash -= fee
    this.save.hired.push(id)
    this.sit(id)
    return true
  }
  /** Put clothes on the doll without paying for them. */
  tryOn(worn: Worn): void {
    this.doll.dispose()
    this.doll = fine(() => new Doll(outfitOf(this.save.outfit), worn))
    this.doll.treat(this.me.wear)
    this.scene.add(this.doll.root)
  }
  /** In the shop the camera goes to the front of the chair and the picture moves over for the price list. */
  browse(department: Tab | null): void {
    this.browsing = department
    this.sling.shown = department !== 'back'
    this.rig.aside(department ? 0.2 : 0)
    this.tryOn(this.me.worn)
    storeSave(this.save)
  }

  /** A night in hospital: everything heals, nobody learns anything. */
  discharge(): void {
    refreshSave(this.save)
    const bill = hospitalBill(this.me.wear)
    if (this.me.cash < bill) return
    this.me.cash -= bill
    this.me.wear = {}
    storeSave(this.save)
    this.doll.treat({})
  }
  /** Three new dares, for people who do not like the old ones. */
  redeal(): void {
    refreshSave(this.save)
    if (this.me.cash >= REDEAL) this.me.cash -= REDEAL
    else if (this.save.dares.length) return
    this.save.dares = topUp(this.rng, [], rankOf(this.save.lifetime), this.save.dares.map((d) => d.what))
    storeSave(this.save)
  }

  get wantsMouse(): boolean {
    return this.state.kind === 'aim' || this.state.kind === 'flight'
  }

  /** Back in the chair. `page` is what to read there. */
  toMenu(page: 'main' | 'setup' = 'main'): void {
    this.state = { kind: 'menu' }
    this.town.reset()
    this.reload()
    this.sling.yaw = 0
    this.sling.pitch = 0.12
    this.hud.show(false)
    // from wherever the last one ended up, through who knows how many walls
    this.rig.cut(V.set(-2.6, ROOF + 2.7, 45.4), MENU_LOOK)
    this.menus[page](this.save)
  }

  play(id: ModeId): void {
    this.mode = MODES[id]
    this.round = 0
    this.banked = 0
    this.town.reset()
    this.aim()
  }

  private roundText(): string {
    return this.mode.flings > 1 ? `Fling ${this.round + 1} of ${this.mode.flings}` : ''
  }

  private aim(): void {
    // a secret can have been worth a promotion, even if nothing else came of it
    this.perks = perksAt(rankOf(this.save.lifetime))
    this.menus.close()
    this.climate.reset()
    this.reload()
    this.state = { kind: 'aim' }
    this.charging = false
    this.hud.begin(this.tally())
    this.hud.show(true)
    this.bellTold = false
  }

  /** Clean attempt. In the long modes the fling in progress is simply lost to the retry. */
  retry(): void {
    if (this.state.kind === 'claim') {
      this.state.next()
      return
    }
    if (this.state.kind !== 'aim' && this.state.kind !== 'flight') return
    if (this.mode.keepsDamage && this.state.kind === 'flight') {
      this.state.fling.finish()
      return
    }
    // walking away from it does not mean walking away unhurt
    if (this.state.kind === 'flight') this.bruise(this.state.fling)
    // the damage so far is part of the score in the long modes
    if (!this.mode.keepsDamage) this.town.reset()
    this.aim()
  }
  private bruise(f: Fling): void {
    this.me.wear = weather(this.me.wear, f.claim.hurt, this.gear.soft)
    storeSave(this.save)
  }

  private tally(): string {
    if (this.mode.id === 'strike') return `${this.roundText()}. ${this.town.skittlesDown()} of 10 down`
    return this.mode.flings > 1 ? `${this.roundText()}. $${Math.round(this.banked).toLocaleString('en-US')} banked` : ''
  }

  private reload(): void {
    this.rig.aside(0)
    this.rig.forget()
    this.doll.treat(this.me.wear)
    this.sound.who = this.save.outfit
    this.sling.boost = this.perks.tape * this.gear.boost
    this.ragdoll.release()
    this.sling.pull = 0
    this.doll.carrying = true
    this.doll.head.mood = 'calm'
    this.seat(1)
  }
  private seat(dt: number): void {
    this.sling.update(dt, true)
    this.ragdoll.place(this.sling.seatPose(Q), Q, 'sit')
  }

  private launch(): void {
    refreshSave(this.save)
    const gear = this.gear, extras = useExtras(this.me)
    this.loaded = extras
    const dir = this.sling.direction(new THREE.Vector3()), speed = this.sling.launchSpeed, pull = this.sling.pull
    this.state = { kind: 'flight', fling: new Fling({
      physics: this.physics, doll: this.doll, ragdoll: this.ragdoll, particles: this.particles, sound: this.sound, rig: this.rig, town: this.town,
      announce: (line, at) => this.announce(line, at),
      spectacle: (at, size, seconds) => this.rig.glance(() => at, seconds, null, size),
    }, { dir, speed, perks: this.perks, wear: this.me.wear, gear, extras }) }
    this.sling.release()
    this.rig.yaw = this.sling.yaw
    this.rig.pitch = -0.16
    this.rig.kick(0.3 + pull * 0.5)
    this.sound.launch(pull)
    this.particles.burst('paper', this.sling.pouch, { n: 16, speed: 5, size: 0.09, life: 3, color: 0xf5efe0, push: { x: dir.x * 9, y: 3, z: dir.z * 9 } })
    this.save.flings++
    // the supplies are gone, even if the page goes as well
    storeSave(this.save)
  }

  private timber(stage: 'giving' | 'falling', at: THREE.Vector3, out: THREE.Vector3): void {
    if (this.state.kind !== 'flight') return
    if (stage === 'giving') {
      this.hud.say('Oh no.')
      this.rig.glance(() => at, 2.5, out, 22)
      return
    }
    this.hud.say('Timber!')
    const falling = this.town.falling?.collapse
    this.rig.glance(() => falling?.follow() ?? at, 5.5, out, 30)
  }

  /** Something hidden: pays once, but does its thing every time. */
  private found(id: string, at: THREE.Vector3, out: THREE.Vector3): void {
    // if somebody else walked into it, it is still hidden
    if (this.state.kind !== 'flight' || this.state.fling.blame.aside) return
    const { fling } = this.state
    refreshSave(this.save)
    surprise(id, at, out, { town: this.town, physics: this.physics, particles: this.particles, sound: this.sound, fling })
    for (const n of discover(this.save.secrets, id)) {
      this.save.secrets.push(n)
      const s = SECRETS.find((x) => x.id === n), have = gnomesFound(this.save.secrets)
      // it only happens once, so it is paid now: this fling may never get as far as a claim form
      const paid = fling.find(s ? `Secret: ${s.title}` : `Missing gnome, ${have} of ${GNOMES}`, s ? SECRET_BONUS : 1000)
      this.me.cash += paid
      this.save.lifetime += paid
      this.hud.toast(s ? s.title : `Gnome ${have} of ${GNOMES}`, s ? s.note : 'It does not look grateful.')
      this.sound.play('found')
      storeSave(this.save)
    }
  }

  /** Has made the sound of money this frame. */
  private paid = false
  /** Seconds until whatever fell down last has stopped rolling about. */
  private dust = 0
  /** What a frame takes, lately. */
  private late = 1 / 60
  private announce(line: Line, at: THREE.Vector3): void {
    this.hud.line(line)
    V.copy(at).project(this.camera)
    if (V.z < 1) this.hud.pop(line, clamp((V.x * 0.5 + 0.5) * innerWidth, 90, innerWidth - 90), clamp((0.5 - V.y * 0.5) * innerHeight, 110, innerHeight - 90))
    // one coin a frame: a bang in a full house pays for a hundred things at once
    if (line.amount <= 0 || this.paid) return
    this.paid = true
    this.sound.play('coin', { step: Math.max(0, line.chain - 1) })
  }

  private settle(fling: Fling): void {
    const facts = fling.facts(), done = new Set(this.save.clauses), clauses = newlyMet(facts, done)
    const extras: [string, number][] = clauses.map((c) => [`Clause: ${c.title}`, CLAUSE_BONUS])
    const won = this.save.dares.filter((d) => progress(d, facts) >= d.n)
    for (const d of won) extras.push([`Dare: ${dareText(d)}`, darePay(d)])
    const last = this.round + 1 >= this.mode.flings
    let over = last
    if (this.mode.id === 'strike') {
      const down = this.town.skittlesDown()
      over ||= down === 10
      if (over) {
        extras.push([`Skittles dispersed, ${down} of 10`, down * SKITTLE_BONUS])
        if (down === 10) extras.push([`Settled in ${this.round + 1}`, (this.mode.flings - this.round) * 5000])
      }
    }
    const { tip } = this.gear
    if (this.loaded.has('bribe')) extras.push(['Biscuits, accepted', Math.round((fling.claim.total * 0.25) / 5) * 5])
    if (Math.round(tip * 100)) extras.push([`${tip > 0 ? 'Bonus' : 'Uninsured'}, ${Math.round(tip * 100)}%`, Math.round((fling.claim.total * tip) / 5) * 5])
    const payout = fling.claim.total + extras.reduce((a, [, n]) => a + n, 0)
    // secrets have been paid for already
    const before = this.save.lifetime - fling.advance
    this.banked += payout
    this.save.lifetime = before + payout
    this.me.cash += payout - fling.advance
    this.save.clauses.push(...clauses.map((c) => c.id))
    this.me.wear = weather(this.me.wear, fling.claim.hurt, this.gear.soft)
    const was = rankOf(before), rank = rankOf(this.save.lifetime)
    this.perks = perksAt(rank)
    this.save.daresDone += won.length
    this.save.dares = topUp(this.rng, this.save.dares.filter((d) => !won.includes(d)), rank, won.map((d) => d.what))
    const best = this.save.best[this.mode.id] ?? 0, record = over && this.banked > best
    if (record) this.save.best[this.mode.id] = this.banked
    storeSave(this.save)
    const news = OUTFITS.filter((o) => !this.save.hired.includes(o.id) && this.me.cash >= PEOPLE[o.id].fee && this.me.cash - payout < PEOPLE[o.id].fee).map((o) => `You can now afford to hire ${o.name}. See the store.`)
    if (rank > was) news.unshift(`Promoted to rank ${rank}: ${rankName(rank)}.`, ...UNLOCKS.filter((u) => u.rank > was && u.rank <= rank).map((u) => `${u.name}. ${u.what}.`))
    const verdict = fling.claim.verdict()
    const single = this.mode.flings === 1
    const again = (): void => {
      if (over) {
        this.round = 0
        this.banked = 0
        this.town.reset()
      } else this.round++
      this.aim()
    }
    this.state = { kind: 'claim', next: again }
    this.rig.aside(0.21)
    this.hud.show(false)
    this.menus.form({
      claimant: this.doll.outfit.name, claim: fling.claim, verdict, extras, payout, best: Math.max(best, record ? this.banked : 0), record,
      round: single ? '' : over ? `Final total $${Math.round(this.banked).toLocaleString('en-US')}` : this.roundText(), news, rank: `Rank ${rank}, ${rankName(rank)}`, toNext: (this.save.lifetime - needed(rank)) / (needed(rank + 1) - needed(rank)), condition: condition(this.me.wear), cash: this.me.cash,
    }, {
      next: over ? 'Go again' : 'Next fling', onNext: again, onMenu: () => this.toMenu(), onSetup: over ? () => this.toMenu('setup') : null,
    })
    this.sound.play('paper')
    setTimeout(() => this.sound.play('stamp'), 650)
    setTimeout(() => this.sound.play(verdict.tier === 0 ? 'denied' : verdict.tier > 1 ? 'fanfare' : 'typewriter'), 950)
  }

  update(dt: number, c: Controls): void {
    this.t += dt
    const s = this.state
    let slow = 1
    if (s.kind === 'aim') this.updateAim(dt, c)
    else if (s.kind === 'flight') {
      s.fling.control(c, dt)
      slow = s.fling.slow
    } else if (s.kind === 'menu') this.seat(dt)
    if (s.kind === 'flight' || s.kind === 'claim') this.sling.update(dt * slow, false)
    if (c.retry) this.retry()

    const fling = this.state.kind === 'flight' ? this.state.fling : null
    this.paid = false
    // a collapse has hundreds of touching parts and nobody is checking the joints, unless somebody is still flying through it
    const falling = this.town.falling !== undefined
    this.dust = falling ? 6 : this.dust - dt * slow
    const calm = this.ragdoll.held || this.ragdoll.velocity(W).lengthSq() < ROUGH ** 2, tidy = this.dust > 0 && calm
    // nobody can tell when nothing is flying, or when the machine is behind already
    this.late += (dt - this.late) * 0.05
    const steps = tidy || !fling ? 1 / 2 : this.late > LATE ? 2 / 3 : 1
    this.physics.world.numSolverIterations = tidy ? 4 : falling ? 3 : 6
    this.physics.step(dt, slow, { steps, tidy }, (h) => {
      this.town.step(h)
      this.climate.step(h)
      if (fling) fling.step(h)
      else if (this.state.kind === 'claim') this.ragdoll.flex(h)
    }, (a, b, speed) => fling?.hit(a, b, speed))
    this.physics.sync()
    this.town.draw(dt * slow, this.camera)
    this.particles.update(dt * slow)

    this.ragdoll.position(V)
    this.ragdoll.velocity(W)
    const speed = this.ragdoll.held ? 0 : W.length()
    this.moveCamera(dt, c, V.clone(), W.clone())
    this.sky.update(V)
    this.climate.draw(dt, this.camera.position, this.town.outlook(V) !== null)
    this.doll.update(this.ragdoll, dt * slow, this.state.kind === 'menu' ? Math.sin(this.t * 0.7) * 0.4 : 0, this.state.kind === 'aim' ? this.sling.pitch * 0.4 : 0)
    this.sound.update({ speed, pull: this.state.kind === 'aim' && this.charging ? this.sling.pull : 0, slow, ear: this.camera.matrixWorld.elements, rain: this.climate.noise })
    this.showHud(dt, fling, c.device)
    this.hud.follow(dt, (p) => {
      V.copy(p).project(this.camera)
      return V.z < 1 ? { x: (V.x * 0.5 + 0.5) * innerWidth, y: (0.5 - V.y * 0.5) * innerHeight } : null
    })
    if (fling?.done) this.settle(fling)
  }

  /** Interrupted while pulling: that is not the same as letting go. */
  letGo(): void {
    this.refused ||= this.charging
    this.charging = false
  }
  private updateAim(dt: number, c: Controls): void {
    const s = this.sling
    s.turn(c.lookX * 0.55 + c.x * dt * 0.7, c.lookY * 0.55 - c.y * dt * 0.6)
    if (!c.pull) this.refused = false
    if (c.cancel && this.charging) {
      this.charging = false
      this.refused = true
    }
    if (c.pull && !this.refused) this.charging = true
    if (this.charging && c.pull) s.pull = Math.min(1, s.pull + dt * (0.95 - s.pull * 0.42))
    else if (this.charging) {
      this.charging = false
      if (s.pull > 0.12) {
        this.dots.visible = false
        this.launch()
        return
      }
    } else s.pull = damp(s.pull, 0, 9, dt)
    this.doll.head.mood = s.pull > 0.55 ? 'scream' : 'calm'
    this.seat(dt)
    this.drawDots()
  }

  /** Where this is probably going. Only the first part; the rest is the claimant's problem. */
  private drawDots(): void {
    const s = this.sling, dir = s.direction(V), show = s.pull > 0.04
    this.dots.visible = show
    if (!show) return
    const v = s.launchSpeed, m = new THREE.Matrix4(), wave = (this.t * 1.6) % 1
    for (let i = 0; i < DOTS; i++) {
      const t = ((i + wave) / DOTS) * 1.75
      // grow with distance so the line stays readable, fade out before it gives the answer away
      const k = (1 - t / 1.75) * Math.min(1, t * 5) * (0.7 + t * 2.6)
      m.makeScale(k, k, k).setPosition(s.pouch.x + dir.x * v * t, s.pouch.y + 0.35 + dir.y * v * t - 0.5 * GRAVITY * t * t, s.pouch.z + dir.z * v * t)
      this.dots.setMatrixAt(i, m)
    }
    this.dots.instanceMatrix.needsUpdate = true
  }

  private moveCamera(dt: number, c: Controls, at: THREE.Vector3, vel: THREE.Vector3): void {
    switch (this.state.kind) {
      case 'menu':
        if (this.browsing) {
          const v = SHOP_VIEWS[this.browsing]
          this.rig.orbit(V.set(0, ROOF + v.y, 50.3), v.far, v.y > 3 ? 0.12 : 0.3, Math.PI + v.turn + Math.sin(this.t * 0.5) * 0.6, dt, 4, 42)
          break
        }
        this.rig.orbit(MENU_LOOK, 5.9, 0.35, -2.62 + Math.sin(this.t * 0.13) * 0.14, dt, 2.2, 46); break
      case 'aim': this.rig.aim(this.sling.pouch, this.sling.direction(W), this.sling.pull, dt); break
      case 'flight':
        if (this.me.worn.back === 'rocket' && this.state.kind === 'flight' && this.state.fling.time < 1.4) this.particles.burst('puff', V.copy(at).setY(at.y - 0.9), { n: 1, speed: 1.2, size: 0.1, life: 0.3, color: [0xffd447, 0xe8792a, 0xf5e6cf], push: { x: 0, y: -5, z: 0 } })
        this.rig.follow(at, vel, { x: c.lookX, y: c.lookY }, dt, this.town.outlook(at)); break
      case 'claim':
        if (this.town.outlook(at)) this.rig.follow(at, W.set(0, 0, 0), { x: 0, y: 0 }, dt, this.town.outlook(at))
        else this.rig.orbit(at, 5.4, 2.4, this.t * 0.16, dt, 2, 46)
        break
      default: { const never: never = this.state; throw new Error(String(never)) }
    }
  }

  /** For the hints and buttons on screen. Null while there is paperwork. */
  get moment(): Moment | null {
    if (this.state.kind === 'aim') return { kind: this.charging ? 'pulling' : 'aim' }
    if (this.state.kind !== 'flight') return null
    const f = this.state.fling
    return { kind: f.settled > 0.5 ? 'down' : 'flight', tantrum: f.tantrums > 0 && f.claim.hurt.size > 0, again: this.mode.keepsDamage ? 'End fling' : 'Retry' }
  }

  private showHud(dt: number, fling: Fling | null, device: Device): void {
    const { moment } = this
    if (moment) this.hud.hints(hints(device, moment))
    if (this.state.kind === 'aim') {
      this.hud.update(dt, null, 100, this.sling.pull)
      this.hud.dares(this.save.dares.map((d) => ({ text: dareText(d), have: 0, need: d.n })))
    } else if (fling) {
      this.hud.update(dt, fling.claim, fling.nerve, null)
      const facts = fling.facts()
      this.hud.dares(this.save.dares.map((d) => ({ text: dareText(d), have: progress(d, facts), need: d.n })), () => this.sound.play('found'))
      if (this.mode.id === 'strike') this.hud.setTally(this.tally())
      if (!this.bellTold && fling.marks.has('bell')) {
        this.bellTold = true
        this.hud.say('Ding.')
      }
    }
  }
}
