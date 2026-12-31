import * as THREE from 'three'
import { aimPitch } from '../world/football.ts'
import { playMoment } from './moment.ts'
import { ignite } from './blast.ts'
import { followFlight } from './foot-view.ts'
import { Replay } from './replay.ts'
import { showroom } from './showroom.ts'
import { Customs } from '../world/garage/customs.ts'
import { Guide } from './guide.ts'
import { Doll } from '../actor/doll.ts'
import { outfitOf } from '../actor/outfits.ts'
import { Ragdoll } from '../actor/ragdoll.ts'
import type { Sound } from '../audio/sound.ts'
import { atOnce, gradually } from '../core/breathe.ts'
import type { Controls, Device } from '../core/input.ts'
import { clamp, damp, makeRng, money } from '../core/math.ts'
import type { Report } from '../core/report.ts'
import { sitter, refreshSave, storeSave, type Person, type Save, type Setup } from '../core/save.ts'
import { fine } from '../gfx/batch.ts'
import { Contact } from '../gfx/contact.ts'
import { Grapnel } from '../gfx/grapnel.ts'
import { Seals } from '../gfx/seals.ts'
import { Particles } from '../gfx/particles.ts'
import { Sky } from '../gfx/sky.ts'
import { Deck } from '../launcher/deck.ts'
import { dots, drawDots } from '../launcher/dots.ts'
import { REST, ROOF, Sling } from '../launcher/sling.ts'
import { Pool } from '../gfx/pool.ts'
import { Rear } from '../gfx/rear.ts'
import { Physics } from '../physics/physics.ts'
import type { Line } from '../rules/claim.ts'
import { perksAt, rankName, rankOf, toNext, type Perks } from '../rules/career.ts'
import { dareMeter, topUp } from '../rules/dares.ts'
import { discover, GNOMES, gnomesFound, SECRET_BONUS, SECRETS } from '../rules/secrets.ts'
import { condition, weather, hospitalBill } from '../rules/wear.ts'
import type { Gear } from '../rules/gear.ts'
import { PEOPLE, type PersonId } from '../rules/people.ts'
import { gearOf, pay, REDEAL, useExtras, type Extra, type Worn, wearing } from '../rules/shop.ts'
import { surprise } from './surprises.ts'
import { WEATHER } from '../rules/conditions.ts'
import type { Moment } from '../ui/hints.ts'
import type { Hud } from '../ui/hud.ts'
import type { Menus } from '../ui/menus.ts'
import type { Tab } from '../ui/shop.ts'
import { Site } from '../world/context.ts'
import { Climate } from '../world/climate.ts'
import { STREET_START } from '../world/ground.ts'
import { Town } from '../world/town.ts'
import { Rig } from './camera.ts'
import { ClaimView } from './claim-view.ts'
import { Blame } from './blame.ts'
import { goodNews, settleFling, settleWalk, type Extras } from './books.ts'
import { Fling, type Start } from './fling.ts'
import { MODES, type Mode, type ModeId } from './modes.ts'
import { Walker } from './walker.ts'
import { drench, weatherOnClothes } from './drench.ts'
import { Nitrous } from './nitrous.ts'
import type { Drive } from './drive.ts'
import { clear } from './overlook.ts'

type State = { kind: 'menu' } | { kind: 'aim' } | { kind: 'flight'; fling: Fling } | { kind: 'claim'; next: () => void; driver?: Drive; seat?: Fling['claimSeat']; view: ClaimView }

const V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion()
/** Slower than this, in metres a second, nobody will notice if physics takes bigger steps. */
const ROUGH = 14
/** Seconds a frame may take before physics has to make do with fewer steps. */
const LATE = 1 / 45
const MENU_LOOK = new THREE.Vector3(0.4, ROOF + 2.3, 50.6)
/** How to look at the doll for each department: height above the roof, distance, and which side. */
const CLOSE = { y: 3.25, far: 1.9, turn: 0 }, WHOLE = { y: 2.8, far: 3.3, turn: 0 }
const SHOP_VIEWS: Record<Tab, typeof CLOSE> = { hair: CLOSE, eyes: { ...CLOSE, y: 3.15, far: 1.7 }, hat: { ...CLOSE, y: 3.35, far: 2.2 }, body: { ...CLOSE, y: 2.85, far: 2.3 }, feet: { y: 2.25, far: 2.4, turn: 0 }, back: { y: 2.9, far: 2.5, turn: 2.3 }, kit: WHOLE, people: WHOLE }

export class Game {
  readonly replay = new Replay()
  readonly scene = new THREE.Scene()
  private readonly contact = new Contact(this.scene)
  private readonly grapnel = new Grapnel()
  private seals?: Seals
  readonly physics = new Physics()
  /** For as long as the damage lasts, which can be several flings. */
  private readonly blame = new Blame()
  readonly particles: Particles
  readonly sky: Sky
  readonly town: Town
  readonly guide: Guide
  readonly customs = new Customs()
  readonly nitrous: Nitrous
  readonly climate: Climate
  readonly sling: Sling
  readonly ragdoll: Ragdoll
  readonly walker: Walker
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
  /** The button for it was down, last time anybody looked. */
  private pulling = false
  private t = 0
  private bellTold = false
  private browsing: Tab | null = null
  /** Who is in the chair, and in what. */
  private dressed: string
  private loaded: ReadonlySet<string> = new Set()
  private readonly deck: Deck
  /** What happens when they have finished walking about. */
  private after = { next: 'Back to the sling', again: (): void => {} }

  constructor(o: { renderer: THREE.WebGLRenderer; camera: THREE.PerspectiveCamera; hud: Hud; menus: Menus; sound: Sound; save: Save }) {
    this.camera = o.camera
    this.hud = o.hud
    this.menus = o.menus
    this.sound = o.sound
    this.save = o.save
    this.nitrous = new Nitrous(o.save, o.sound)
    this.perks = perksAt(rankOf(o.save.lifetime))
    o.save.dares = topUp(this.rng, o.save.dares, rankOf(o.save.lifetime))
    this.sky = new Sky(this.scene, o.renderer)
    this.particles = new Particles(this.scene)
    const site = new Site({
      scene: this.scene, physics: this.physics, particles: this.particles, sound: o.sound, rng: makeRng(12),
      events: {
        mark: (name) => { if (this.state.kind === 'flight') this.state.fling.mark(name) },
        explode: (at, power) => { if (this.state.kind === 'flight') this.state.fling.explode(at, power) },
        ignite: (t, at) => { if (this.state.kind === 'flight' && !this.state.fling.done) ignite(this.state.fling, t, at) },
        consequence: (what, at) => {
          if (this.blame.aside) this.blame.havoc = true
          if (this.state.kind === 'flight') this.state.fling.collapse(what, at)
        },
        smashed: (what, at) => { if (this.state.kind === 'flight') this.state.fling.smashed(what, at) },
        wrecked: (things, at) => { if (this.state.kind === 'flight') this.state.fling.wreck(things, at) },
        building: (stage, at, out) => this.timber(stage, at, out),
        secret: (id, at, out) => this.found(id, at, out),
        watch: (at, seconds) => { if (this.state.kind === 'flight') this.rig.glance(at, seconds, null, 12) },
        claimant: () => (this.state.kind === 'flight' ? this.ragdoll.position(new THREE.Vector3()) : null),
        pedestrian: () => {
          const foot = this.state.kind === 'flight' && this.state.fling.foot
          return foot && (!foot.drive.car || foot.drive.transfer) ? this.walker : null
        },
        shout: (text, at) => { if (this.state.kind === 'flight') this.hud.shout(text, at) },
        news: (text) => {
          if (this.state.kind === 'flight' || this.state.kind === 'aim') this.hud.news(text)
          this.town.life.notices.news(text)
        },
        attribute: (source) => (this.blame.aside || (source && !this.blame.mine(source)) ? (job) => this.blame.during(false, job) : null),
        unprompted: (job) => this.blame.during(false, job),
        marked: (name) => this.state.kind === 'flight' && this.state.fling.marks.has(name),
        reward: (text, amount) => { if (this.state.kind === 'flight') this.state.fling.bonus(text, amount) },
        canSlap: () => this.state.kind === 'flight' && this.state.fling.canSlap,
        slap: (how, dir, goose) => { if (this.state.kind === 'flight') this.state.fling.slap(how, dir, goose) },
        teleport: (to, v) => { if (this.state.kind === 'flight') this.state.fling.teleport(to, v) },
        updraught: (at, radius, speed) => { if (this.state.kind === 'flight') this.state.fling.updraught(at, radius, speed) },
        blow: (dv) => { if (this.state.kind === 'flight') this.state.fling.blow(dv) },
        lights: (k) => this.sky.dim(k),
      },
    })
    this.physics.freed = (t) => this.blame.freed(t)
    this.town = new Town(site)
    this.guide = new Guide(this.town, this.save)
    this.climate = new Climate(site, this.sky, this.town.vehicles)
    this.sling = fine(() => new Sling(this.scene))
    this.ragdoll = new Ragdoll(this.physics)
    this.walker = new Walker(this.physics, this.ragdoll, () => this.save.outfit, this.town.fuses)
    this.deck = new Deck(this.physics)
    this.doll = fine(() => new Doll(outfitOf(o.save.outfit), sitter(o.save).worn))
    this.dressed = this.look(sitter(o.save).worn)
    this.rig = new Rig(o.camera, this.physics)
    this.dots = dots()
    this.scene.add(this.dots, this.grapnel)
  }

  /** There is nothing to play with until this is done. */
  async build(report: Report): Promise<void> {
    await this.town.build((done, doing) => report(done * 0.94, doing))
    this.guide.index(this.physics.things, this.walker.walkOut)
    await report(0.94, 'Rounding down your chances')
    const { setup } = this.save
    await gradually(this.outside())
    storeSave(this.save)
    await gradually(this.town.restore())
    // whoever is at the menu already stays on their page
    const { share } = this.rig
    this.sitDown()
    this.rig.aside(share)
    this.pool = new Pool(this.scene)
    // The player can change render layers while passing through a doorway.
    // Keep their clothes and body out of the town's merged batches.
    this.doll.root.removeFromParent()
    await this.pool.collect(new Set(this.physics.things.flatMap(({ spec: { object: o, nature } }) => (o && nature !== 'moved' ? [o] : []))), (done) => report(0.95 + done * 0.05, 'Rounding down your chances'))
    this.customs.index(this.town)
    this.customs.restore(this.save.tuning)
    const rear = new Rear(this.scene, this.pool, this.town.crowd, this.contact.patches)
    this.scene.add(this.doll.root, this.rig.driverView.fit(rear))
    this.seals = new Seals(this.scene, this.guide)
    this.built = true
    // they may have asked for other weather in the meantime
    if (this.save.setup !== setup) atOnce(this.outside())
  }
  private built = false
  /** Everything that would otherwise be drawn one by one. */
  pool: Pool | null = null

  /** Which game, what time and what weather. The town behind the menu changes at once, if there is one. */
  setting(s: Setup): void {
    this.save.setup = s
    if (this.built) atOnce(this.outside())
    storeSave(this.save)
  }
  private *outside(): Generator<void> {
    const { time, weather } = this.save.setup
    this.climate.set(time, weather)
    yield* this.town.life.setting(time, weather)
    this.ragdoll.slick(WEATHER[weather].grip)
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
    if (this.save.hired.includes(id) || !pay(this.me, fee)) return false
    this.save.hired.push(id)
    this.sit(id)
    return true
  }
  private look(worn: Worn): string {
    return `${this.save.outfit} ${wearing(worn)}`
  }
  /** Put clothes on the doll without paying for them. */
  tryOn(worn: Worn): void {
    // the store asks at every turn, mostly for what they have on already, and making somebody takes a phone a whole frame
    const look = this.look(worn)
    if (look !== this.dressed) {
      this.dressed = look
      this.doll.dispose()
      this.doll = fine(() => new Doll(outfitOf(this.save.outfit), worn))
      this.scene.add(this.doll.root)
    }
    this.doll.treat(this.me.wear)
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
    if (!pay(this.me, bill)) return
    this.me.wear = {}
    storeSave(this.save)
    this.doll.treat({})
  }
  /** Three new dares, for people who do not like the old ones. */
  redeal(): void {
    refreshSave(this.save)
    if (!pay(this.me, REDEAL) && this.save.dares.length) return
    this.save.dares = topUp(this.rng, [], rankOf(this.save.lifetime), this.save.dares.map((d) => d.what))
    storeSave(this.save)
  }

  get wantsMouse(): boolean {
    return this.state.kind === 'aim' || this.state.kind === 'flight'
  }

  /** Back in the chair. `page` is what to read there. */
  toMenu(page: 'main' | 'setup' = 'main'): void {
    if (this.state.kind === 'flight') this.bruise(this.state.fling)
    this.state = { kind: 'menu' }
    this.mend()
    this.sitDown()
    this.menus[page](this.save)
  }
  private sitDown(): void {
    this.reload()
    this.sling.yaw = 0
    this.sling.pitch = 0.12
    this.hud.show(false)
    // from wherever the last one ended up, through who knows how many walls
    this.rig.cut(V.set(-2.6, ROOF + 2.7, 45.4), MENU_LOOK)
  }

  play(id: ModeId): void {
    this.mode = MODES[id]
    this.round = 0
    this.banked = 0
    this.mend()
    this.aim()
    if (id === 'roam') {
      this.deck.lay(this.sling.yaw)
      const { x, z, heading } = STREET_START
      this.stroll(new THREE.Vector3(x, 0.65, z), heading, false, () => this.play('single'))
      this.town.life.director.settleIn()
    }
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
    // run and pull are the same button: one that is still down belongs to whatever came before
    this.refused = this.pulling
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
    if (this.state.kind === 'flight' && (this.mode.keepsDamage || this.state.fling.strolling)) {
      if (this.mode.id === 'roam') this.after = this.guide.restart(() => this.play('roam'))
      this.state.fling.finish()
      return
    }
    // walking away from it does not mean walking away unhurt
    if (this.state.kind === 'flight') this.bruise(this.state.fling)
    // the damage so far is part of the score in the long modes
    if (!this.mode.keepsDamage) this.mend()
    this.aim()
  }
  private bruise(f: Fling): void {
    // by what they are like now: another tab may have been to the hospital
    this.me.wear = weather(this.me.wear, f.claim.hurt, this.gear.soft, f.strolling ? 0 : undefined)
    storeSave(this.save)
  }

  private tally(): string {
    if (this.mode.id === 'strike') return `${this.roundText()}. ${this.town.skittlesDown()} of 10 down`
    return this.mode.flings > 1 ? `${this.roundText()}. ${money(this.banked)} banked` : ''
  }

  private reload(): void {
    this.guide.recovery.reset()
    this.replay.reset()
    this.rig.aside(0)
    this.rig.forget()
    this.doll.treat(this.me.wear)
    this.sound.who = this.save.outfit
    this.sling.upgrade(rankOf(this.save.lifetime))
    this.sling.boost = this.perks.tape * this.gear.boost
    this.ragdoll.release()
    this.walker.stop()
    this.rig.walking = false
    this.deck.lay(null)
    this.sling.pull = 0
    this.doll.carrying = true
    this.doll.head.mood = 'calm'
    this.seat(1)
  }
  private seat(dt: number): void {
    this.sling.update(dt, true)
    this.ragdoll.place(this.sling.seatPose(Q), Q, 'sit')
  }

  /** Everything back where it was, and forgiven. */
  private mend(): void {
    this.nitrous.stop()
    // out of the way first: a few steps go by before everything lies still, and whoever was in the middle of a flight would hit it again
    this.ragdoll.release()
    this.walker.stop()
    this.seat(1)
    this.town.reset()
    this.customs.restore(this.save.tuning)
    this.doll.damp.clear()
    this.dust = 0
    this.blame.clear()
  }
  private fly(start: Start, extras: ReadonlySet<Extra['id']>): void {
    this.replay.reset()
    this.blame.next(this.physics.things, this.town.havoc, start.by === 'foot')
    this.state = { kind: 'flight', fling: new Fling({
      blame: this.blame, nitrous: this.nitrous,
      physics: this.physics, doll: this.doll, ragdoll: this.ragdoll, walker: this.walker, particles: this.particles, sound: this.sound, rig: this.rig, town: this.town,
      announce: (line, at) => this.announce(line, at),
      say: text => {
        const at = this.walker.pos.clone()
        at.y += 1.17
        if (this.rig.reveal < .96) this.hud.say(text)
        else this.hud.shout(text, at)
      },
      spectacle: (at, size, seconds) => this.rig.glance(() => at, seconds, null, size),
    }, { start, perks: this.perks, wear: this.me.wear, gear: this.gear, extras }) }
  }

  /** Bowling and the five flings are scored, and nobody is to settle those by hand. */
  private get mayLeave(): boolean {
    return this.state.kind === 'aim' && this.mode.flings === 1 && !this.charging
  }
  /** Off the sling and away. They come out on the side with the view. */
  private hopOff(): void {
    const s = this.sling, side = V.set(2.7, 0, -0.3).applyAxisAngle(W.set(0, 1, 0), -s.yaw)
    this.deck.lay(s.yaw)
    this.stroll(new THREE.Vector3(REST.x + side.x, ROOF + 0.35, REST.z + side.z), s.yaw, false, () => { this.mend(); this.aim() })
    this.sound.play('hop')
  }
  /** Carry on from wherever the last one ended, once it has been paid for. */
  private walkOff(next: () => void): void {
    this.menus.close()
    this.rig.aside(0)
    this.deck.lay(this.sling.yaw)
    this.stroll(this.ragdoll.position(new THREE.Vector3()), this.rig.yaw, true, next)
  }
  private stroll(near: THREE.Vector3, yaw: number, lying: boolean, after: () => void): void {
    // nowhere to stand is rare; there is always the roof
    const here = this.walker.find(near), at = here ?? new THREE.Vector3(REST.x + 2.7, ROOF + 0.2, REST.z)
    this.after = { next: 'Back to the sling', again: after }
    this.guide.refresh()
    this.guide.pin(null)
    this.dots.visible = false
    this.sling.pull = 0
    this.loaded = new Set()
    this.fly({ by: 'foot', at, yaw: Math.PI - yaw, lying: lying && here !== null }, new Set())
    this.rig.onFoot(this.walker.pos, yaw)
    this.hud.begin('On foot. The insurers pay a quarter.')
    this.hud.dares([])
    this.hud.show(true)
  }

  private launch(): void {
    refreshSave(this.save)
    const extras = useExtras(this.me)
    this.loaded = extras
    const dir = this.sling.direction(new THREE.Vector3()), speed = this.sling.launchSpeed, pull = this.sling.pull
    this.fly({ by: 'sling', dir, speed }, extras)
    this.sling.release()
    this.rig.launch(this.ragdoll.position(V), this.sling.yaw)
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
      this.hud.toast(s ? s.title : `Gnome ${have} of ${GNOMES}`, s ? s.note : 'It does not look grateful.', paid)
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
    const point = at.clone().project(this.camera)
    if (point.z < 1) this.hud.pop(line, clamp((point.x * 0.5 + 0.5) * innerWidth, 90, innerWidth - 90), clamp((0.5 - point.y * 0.5) * innerHeight, 110, innerHeight - 90))
    // one coin a frame: a bang in a full house pays for a hundred things at once
    if (line.amount <= 0 || this.paid) return
    this.paid = true
    this.sound.play('coin', { step: Math.max(0, line.chain - 1) })
  }

  private comeBack(fling: Fling): void {
    this.rig.walking = false
    this.deck.lay(null)
    const paid = settleWalk(this.save, fling, this.gear)
    // nothing broken, nothing to sign
    if (!paid) return this.after.again()
    this.file(fling, { ...paid, ...this.after, best: null, record: false, round: 'On foot · Quarter pay', over: true, walk: false })
  }

  private settle(fling: Fling): void {
    if (fling.strolling) return this.comeBack(fling)
    const { extras, payout, was, over, best, record } = settleFling({ save: this.save, fling, town: this.town, mode: this.mode, round: this.round, banked: this.banked, gear: this.gear, bribed: this.loaded.has('bribe'), rng: this.rng })
    this.banked += payout
    const again = (): void => {
      if (over) {
        this.round = 0
        this.banked = 0
        this.mend()
      } else this.round++
      this.aim()
    }
    const text = this.mode.flings === 1 ? '' : over ? `Final total ${money(this.banked)}` : this.roundText()
    this.file(fling, { extras, payout, was, best, record, round: text, next: over ? 'Go again' : 'Next fling', again, over, walk: over })
  }

  /** The paperwork, once the money has been moved. */
  private file(fling: Fling, o: { extras: Extras; payout: number; was: number; best: number | null; record: boolean; round: string; next: string; again: () => void; over: boolean; walk: boolean }): void {
    const { payout, was, again } = o, rank = rankOf(this.save.lifetime), verdict = fling.claim.verdict(payout)
    this.perks = perksAt(rank)
    const news = goodNews(this.save, payout, was)
    const driver = fling.foot?.drive.car ? fling.foot.drive : undefined
    this.state = { kind: 'claim', next: again, driver, seat: fling.claimSeat, view: new ClaimView(this.physics, driver?.car ?? undefined) }
    this.hud.show(false)
    this.replay.finish()
    this.menus.form({
      replay: this.replay, mph: this.save.settings.mph, claimant: this.doll.outfit.name, claim: fling.claim, verdict, extras: o.extras, payout, best: o.best, record: o.record,
      round: o.round, news, rank: `Rank ${rank}, ${rankName(rank)}`, toNext: toNext(this.save.lifetime), condition: condition(this.me.wear), cash: this.me.cash,
    }, {
      next: o.next, onNext: again, onMenu: () => this.toMenu(), onSetup: o.over ? () => this.toMenu('setup') : null, onWalk: o.walk ? () => this.walkOff(again) : null,
    })
    this.sound.play('paper')
    const filed = this.state, onForm = () => this.state === filed && !this.replay.screen
    setTimeout(() => { if (onForm()) this.sound.play('stamp') }, 650)
    setTimeout(() => { if (onForm()) this.sound.play(verdict.tier === 0 ? 'denied' : verdict.tier > 1 ? 'fanfare' : 'typewriter') }, 950)
  }

  update(dt: number, c: Controls): void {
    this.rig.driverView.restore(this.camera)
    const rescue = this.guide.recovery
    if (rescue.active) this.grapnel.visible = false
    if (rescue.active && rescue.show(this, dt, c.retry, {
      camera: this.camera, sound: this.sound, contact: this.contact, hud: this.hud,
    })) return
    this.t += dt
    this.pulling = c.pull
    const s = this.state
    let slow = 1
    if (s.kind === 'aim') this.updateAim(dt, c)
    else if (s.kind === 'flight') {
      s.fling.control(c, dt)
      slow = s.fling.slow
    } else if (s.kind === 'menu') this.seat(dt)
    if (s.kind === 'flight' || s.kind === 'claim') this.sling.update(dt * slow, false)
    // A confirmed return can be awaiting settlement between two frames.
    if (c.retry && !(s.kind === 'flight' && s.fling.done)) this.retry()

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
    }, (a, b, speed, contact) => {
      if (fling && !fling.done) fling.hit(a, b, speed, contact)
      // the town does not stop bumping into things because nobody is in the air
      else if (a.kind === 'thing' && b.kind === 'thing') this.blame.touch(a.thing, b.thing, true)
    })
    this.physics.sync()
    // before the camera looks for them
    const driver = this.state.kind === 'claim' ? this.state.driver : fling?.foot?.drive, doorway = fling?.foot?.doorway
    const seat = this.state.kind === 'claim' ? this.state.seat : fling?.claimSeat ?? fling?.foot?.sitting
    if (driver?.car || driver?.transfer) driver.draw(fling && !fling.done ? dt * slow : 0, fling?.foot?.foot)
    else if (seat) seat.draw(fling?.foot?.reach)
    else if (fling?.foot && !fling.done) this.walker.draw(dt * slow, fling.foot.foot, fling.foot.reach, doorway?.tuck, doorway?.pass)
    this.nitrous.draw(fling && !fling.done ? driver : undefined, dt * slow)
    const car = driver?.car
    if (car?.spec.axles) car.spec.axles.mph = !!this.save.settings.mph
    // Match the scale of the other occupants, about the seated pelvis.
    const scale = driver?.scale ?? 1
    const boarding = driver?.transfer?.approaching ? undefined : driver?.transfer?.path
    // A dive can cut the handoff short. The case stays on that wrist
    // through the tumble, until impact or the next handoff.
    const left = boarding?.left ?? doorway?.pass.left ?? (!!fling && this.doll.carryingLeft)
    this.doll.stow(driver?.stowed ?? seat?.slot ?? (fling?.foot?.visit.reader?.page ? fling.foot.visit.reader.slot : undefined) ?? fling?.foot?.carry?.slot ?? fling?.foot?.pushCar.slot ?? fling?.foot?.fuel.tricks.slot, left, boarding?.caseTurn ?? doorway?.caseTurn)
    this.doll.steer(driver?.wheel, driver?.honk.reach, driver?.release)
    this.doll.root.scale.setScalar(scale)
    if (scale !== 1) this.doll.root.position.copy(this.ragdoll.limbs.pelvis.body.translation() as THREE.Vector3).multiplyScalar(1 - scale)
    else this.doll.root.position.setScalar(0)
    this.ragdoll.position(V)
    if (fling?.foot) W.copy(this.walker.vel)
    else this.ragdoll.velocity(W)
    const speed = this.ragdoll.held && !fling?.foot ? 0 : W.length()
    if (fling?.strolling) {
      const stamp = this.guide.update(fling, this.walker)
      if (stamp) this.hud.inspected(stamp)
      if (this.guide.cue || stamp) this.sound.play(this.guide.cue ?? 'stamp')
    }
    // A final swipe belongs to the aim. The chase starts along that throw.
    this.moveCamera(dt, s.kind === 'aim' && fling && !fling.strolling ? { ...c, lookX: 0, lookY: 0 } : c, V.clone(), W.clone())
    // lookAt updates the quaternion after the world matrix. Project labels
    // and position the listener with the same rotation as this frame.
    this.camera.updateMatrixWorld()
    // Culling, reflection patches and contact shadows use the camera we are about to draw.
    fling?.hook.sight(this.camera)
    this.grapnel.draw(fling?.hook, this.ragdoll, this.rig.reveal)
    this.town.station.pocket.draw(this.ragdoll, fling?.foot?.fuel.tricks.lighter)
    fling?.foot?.fuel.draw()
    fling?.foot?.visit.reader?.draw()
    const watch = driver?.transfer || fling?.foot && (!car || this.rig.leavingDoor)
    const swing = !!driver?.transfer || this.rig.leavingDoor || !!doorway?.busy
    this.town.draw(dt * slow, this.camera, watch ? this.walker.pos : undefined, swing)
    aimPitch(this.town, this.walker.pos, fling?.foot?.aim(this.rig.heading))
    this.seals?.draw(fling?.strolling && fling.foot && !car ? this.guide : null)
    const floor = this.contact.draw(this.physics, this.town, this.walker, this.ragdoll, !!car, this.camera.position)
    this.guide.heading = this.rig.heading
    // A dive through a doorway or off the bell tower starts at eye level, too.
    this.doll.reveal(fling?.strolling && !this.rig.filming ? this.rig.reveal : 1, this.rig.driverView.active)
    this.particles.update(dt * slow, this.camera.position, V)
    this.sky.update(V)
    const indoors = fling?.strolling && fling.foot && !car ? !!(this.guide.inside || this.guide.tower || this.town.sheltered(this.walker.pos)) : this.town.indoors(V)
    if (fling?.foot) this.walker.grip = indoors && !car ? 1 : this.ragdoll.grip
    this.climate.draw(dt, this.camera.position, indoors)
    const gaze = this.state.kind === 'menu' ? Math.sin(this.t * 0.7) * 0.4 : fling?.foot?.drive.car ? -c.x * 0.48 : 0
    const wet = drench(this, V, indoors, !!car)
    this.doll.update(this.ragdoll, dt * slow, gaze, this.state.kind === 'aim' ? this.sling.pitch * 0.4 : 0, fling?.foot ? driver?.ankles : undefined, floor, this.camera)
    weatherOnClothes(this, wet, dt * slow)
    this.town.life.glass.visit(this.doll.root, this.ragdoll, floor)
    this.town.harbour.water.reflection.visit(this.doll.root, car?.spec.object)
    this.sound.update({ speed, motor: car?.spec.motor, engine: car ? fling?.foot?.drive.engine : fling?.foot?.mowing.revs,
      pull: this.state.kind === 'aim' && this.charging ? this.sling.pull : 0, slow, ear: this.camera.matrixWorld.elements, rain: this.climate.noise })
    this.showHud(dt, fling, c.device)
    this.hud.follow(dt, (p, speech) => {
      if (speech && fling?.foot && (this.walker.flips.attempted || clear(this.physics, this.camera.position, p) < 0.97)) return null
      V.copy(p).project(this.camera)
      return V.z < 1 ? { x: (V.x * 0.5 + 0.5) * innerWidth, y: (0.5 - V.y * 0.5) * innerHeight } : null
    })
    if (fling?.done) this.settle(fling)
  }

  workshop(resume: () => void): void {
    const drive = this.state.kind === 'flight' && this.state.fling.foot?.drive
    const vehicle = drive && drive.car && this.customs.get(drive.car)
    if (!vehicle || !drive.canTune || this.guide.trial) return resume()
    this.menus.workshop(this.save, showroom(this, vehicle, this.camera, this.contact), resume)
  }

  /** Interrupted while pulling: that is not the same as letting go. */
  letGo(): void {
    this.nitrous.stop()
    this.refused ||= this.charging
    this.charging = false
  }
  private updateAim(dt: number, c: Controls): void {
    const s = this.sling
    if ((c.use === 'KeyE' || c.file) && this.mayLeave) return this.hopOff()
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
        this.seat(0)
        return this.launch()
      }
    } else s.pull = damp(s.pull, 0, 9, dt)
    this.doll.head.mood = s.pull > 0.55 ? 'scream' : 'calm'
    this.seat(dt)
    drawDots(this.dots, s, this.t)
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
      case 'flight': {
        const { fling } = this.state
        if (this.me.worn.back === 'rocket' && !fling.strolling && fling.time < 1.4) this.particles.burst('puff', at.clone().setY(at.y - 0.9), { n: 1, speed: 1.2, size: 0.1, life: 0.3, color: [0xffd447, 0xe8792a, 0xf5e6cf], push: { x: 0, y: -5, z: 0 } })
        followFlight(this, fling, this.camera, c, at, vel, dt)
        break
      }
      case 'claim': {
        const { view } = this.state, room = this.town.outlook(at)
        view.layout(this.rig, this.menus.root)
        if (room) this.rig.follow(at, W.set(0, 0, 0), { x: 0, y: 0 }, dt, room)
        else this.rig.portrait(view, at, dt)
        break
      }
      default: { const never: never = this.state; throw new Error(String(never)) }
    }
  }

  /** For the hints and buttons on screen. Null while there is paperwork. */
  get moment(): Moment | null {
    if (this.state.kind === 'aim') return this.charging ? { kind: 'pulling' } : { kind: 'aim', off: this.mayLeave }
    return this.state.kind === 'flight' ? playMoment(this, this.state.fling) : null
  }

  private showHud(dt: number, fling: Fling | null, device: Device): void {
    const { moment } = this
    if (this.state.kind === 'aim') {
      this.hud.update(dt, null, 100, this.charging ? this.sling.pull : 0)
      this.hud.dares(this.save.dares.map(d => dareMeter(d, this.save.settings.mph)))
    } else if (fling?.strolling) {
      this.hud.update(dt, fling.claim, fling.nerve, null, false)
      this.hud.street(dt, this.guide, moment, fling.foot?.drive, this.town.spout.highDive)
    } else if (fling) {
      this.hud.update(dt, fling.claim, fling.nerve, null)
      const facts = fling.facts()
      this.hud.dares(this.save.dares.map(d => dareMeter(d, this.save.settings.mph, facts)), () => this.sound.play('found'))
      if (this.mode.id === 'strike') this.hud.setTally(this.tally())
      if (!this.bellTold && fling.marks.has('bell')) {
        this.bellTold = true
        this.hud.say('Ding.')
      }
    }
    if (moment) {
      this.hud.root.classList.toggle('flying', moment.kind === 'flight')
      this.hud.hints(dt, device, this.save.settings.hints ? moment : null)
    }
  }
}
