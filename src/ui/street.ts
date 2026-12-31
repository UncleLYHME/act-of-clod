import { pitchAt } from '../world/football.ts'
import { Vector3 } from 'three'
import { isPlayStation } from '../core/input.ts'
import { speedIn, speedText, speedUnit } from '../core/speed.ts'
import { BOTTLE } from '../rules/nitrous.ts'
import { district } from '../world/city/areas.ts'
import { terrain } from '../world/city/terrain.ts'
import { CASTLE } from '../world/inflatables.ts'
import { TRAMPOLINE } from '../world/layout.ts'
import type { Drive } from '../game/drive.ts'
import { roomName, type Guide } from '../game/guide.ts'
import { h, svg, within } from './dom.ts'
import { drawFloor, drawRoof, drawTower } from './floor-map.ts'
import { icon } from './icons.ts'
import { bearing } from './map.ts'
import { nearestFuel } from '../game/city-stops.ts'
import { drawMap } from './atlas.ts'
import { key } from './pictograms.ts'

const OUTSIDE = 'Nearby entrances and parked cars'
function label(el: HTMLElement, text: string): void {
  if (el.textContent !== text) el.textContent = text
}

/** The claim slip stays visible. The idle nerve bar gives way to a street directory. */
export class Street {
  readonly canvas = h('canvas', { width: 320, height: 320, 'aria-label': OUTSIDE })
  private readonly number = h('strong')
  private readonly gear = h('b')
  private readonly lights = h('span', { role: 'img', 'aria-label': 'Headlights on' }, icon('headlights'))
  private readonly unit = h('small')
  private readonly level = h('i')
  private readonly fuel = h('div', { class: 'fuel', role: 'meter', 'aria-label': 'Fuel', 'aria-valuemin': 0, 'aria-valuemax': 100 }, key('fuel'), this.level)
  private readonly bar = h('i')
  private readonly seconds = h('em')
  private readonly nitrous = h('div', { class: 'nitrous', role: 'meter', 'aria-label': 'Nitrous', 'aria-valuemin': 0,
    'aria-valuemax': BOTTLE, hidden: true }, 'N₂O', h('div', {}, this.bar), this.seconds)
  readonly speed = h('div', { class: 'dials', hidden: true }, this.gear, this.number, this.unit, this.lights, this.fuel, this.nitrous)
  private readonly count = h('span', { role: 'status' })
  private readonly pointer = svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: 'M12 1L22 22 12 18 2 22Z' }))
  private readonly distance = h('span')
  private readonly stop = h('strong')
  private readonly aim = h('div', { class: 'pin' }, this.pointer, this.stop, this.distance)
  readonly node = h('div', { class: 'street', hidden: true }, this.canvas, this.count, this.aim)
  readonly marker = h('div', { class: 'door-pin', hidden: true })
  private readonly wrench = key('repairs')
  private readonly pump = key('fuel')
  private readonly customs = key('customs')
  private readonly destination = new Vector3()
  private near = false
  private driving = false
  private moving = 0
  private idle = 0
  private stamp = 0
  private receipt = ''
  private rooms = ''
  private place = ''
  private identifying = 0
  glance = false
  private owed = 0

  /** Keep the driving hints steady in stop-and-go traffic. */
  private motion(dt: number, g: Guide): void {
    if (this.node.hidden || !!g.gear !== this.driving) {
      this.moving = this.idle = 0
      this.glance = false
      this.driving = !!g.gear
    }
    // Don't hold the brake reminder through a tow offer. The driver can walk away.
    if (this.driving && g.recovery.offer) {
      this.moving = this.idle = 0
      this.glance = false
    } else if (g.speed >= 3) {
      this.idle = 0
      if ((this.moving += dt) > 1.1) this.glance = true
    } else if ((this.idle += dt) > 2.4) {
      this.moving = 0
      this.glance = false
    }
  }

  /** Track the actual lintel. Hide at the threshold, leaving the crossing clear. */
  point(root: HTMLElement, screen: (p: Vector3) => { x: number; y: number } | null): void {
    const p = this.near && !this.node.hidden && !this.aim.hidden ? screen(this.destination) : null
    if (!p || p.x < 32 || p.x > innerWidth - 32 || p.y < 72 || p.y > innerHeight * 0.69) {
      this.marker.hidden = true
      return
    }
    const at = within(root, p.x, p.y)
    this.marker.hidden = false
    this.marker.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -100%)`
  }

  file(receipt: string): void {
    this.stamp = 3.2
    this.receipt = receipt
  }

  /** A place name is useful on arrival. Directions, tasks and warnings
   * stay up for as long as they apply. */
  private arrival(place: string): string {
    if (place !== this.place) {
      this.place = place
      this.identifying = 2.6
    }
    return this.identifying > 0 ? place : ''
  }

  hide(): void {
    this.place = ''
    this.node.hidden = this.speed.hidden = this.marker.hidden = true
  }

  reset(): void {
    this.stamp = this.owed = 0
    this.hide()
  }

  show(dt: number, g: Guide, drive: Drive): string {
    this.motion(dt, g)
    this.identifying = Math.max(0, this.identifying - dt)
    if (drive.car) this.place = ''
    this.stamp = Math.max(0, this.stamp - dt)
    const inside = !drive.car && g.inside, tower = !drive.car && g.tower, roof = !drive.car && g.roof
    const plan = !!(inside || tower || roof)
    const trail = g.target && !plan ? g.trail : null
    if (this.node.hidden || !!this.rooms !== plan || (this.owed -= dt) <= 0) {
      if (tower) this.rooms = drawTower(this.canvas, g, tower)
      else if (inside) this.rooms = drawFloor(this.canvas, g, inside)
      else if (roof) {
        this.rooms = 'Sling roof'
        drawRoof(this.canvas, g, roof)
      } else {
        if (this.rooms) this.canvas.setAttribute('aria-label', OUTSIDE)
        this.rooms = ''
        drawMap(this.canvas, g, 'local', undefined, trail)
      }
      this.owed = 1 / 24
    }
    this.node.hidden = false
    this.node.classList.toggle('indoors', plan)
    this.speed.hidden = !drive.car || drive.busy || !g.gear
    this.aim.hidden = !g.target || plan || trail?.metres === 0 || g.metres(g.target) < 2
    const done = g.count === g.addresses.length
    this.node.classList.toggle('filed', this.stamp > 0 || done && !plan)
    this.count.hidden = !this.stamp && (!!roof || !plan && !done && !g.target?.building)
    label(this.count, this.stamp ? this.receipt
      : this.rooms || (done ? 'All addresses!' : `${g.count}/${g.addresses.length} addresses`))
    if (g.gear) {
      label(this.number, String(Math.round(speedIn(g.kph, g.mph))))
      label(this.unit, speedUnit(g.mph))
      label(this.gear, g.gear)
      this.gear.classList.toggle('braking', g.gear === 'Brake')
      const axle = drive.car?.spec.axles
      const tank = axle?.tank
      this.fuel.hidden = !tank
      if (tank && this.fuel.getAttribute('aria-valuenow') !== String(tank.percent)) {
        this.fuel.setAttribute('aria-valuenow', String(tank.percent))
        this.fuel.classList.toggle('low', tank.low)
        this.fuel.classList.toggle('empty', tank.empty)
        label(this.level, tank.percent + '%')
      }
      const charge = axle?.nitrous?.charge
      this.nitrous.hidden = charge === undefined || drive.passenger
      if (charge !== undefined && !drive.passenger) {
        const seconds = (Math.ceil(charge * 10 - 1e-8) / 10).toFixed(1)
        if (this.nitrous.getAttribute('aria-valuenow') !== seconds) {
          this.nitrous.setAttribute('aria-valuenow', seconds)
          this.nitrous.setAttribute('aria-valuetext', seconds + ' seconds')
          this.bar.style.transform = 'scaleX(' + charge / BOTTLE + ')'
          this.nitrous.classList.toggle('empty', !charge)
          label(this.seconds, charge ? seconds + 's' : 'Empty')
        }
        this.nitrous.classList.toggle('active', drive.boosting && !!charge)
      }
      this.lights.hidden = !axle?.headlights
      const broken = axle?.lamps.some(l => l.broken) ?? false
      if (this.lights.classList.contains('fault') !== broken) {
        this.lights.classList.toggle('fault', broken)
        this.lights.setAttribute('aria-label', broken ? 'Broken headlight' : 'Headlights on')
      }
    }
    if (g.target && !this.aim.hidden) {
      const via = trail?.via
      const distance = g.metres(g.target), remaining = trail?.metres ?? distance
      const lift = trail?.rail?.lift
      this.destination.copy(via?.entry ?? lift?.front ?? g.door(g.target))
      this.near = via || lift ? this.destination.distanceTo(g.at) < 12 : !trail?.rail && distance < 23 && remaining < distance + 4
      this.destination.y += 1.4
      const service = g.target.building ? null : g.target.symbol === 'repairs' ? this.wrench : g.target.symbol === 'fuel' ? this.pump : g.target === g.customs ? this.customs : null
      if (!via && service) {
        if (this.marker.firstChild !== service) this.marker.replaceChildren(service)
      } else label(this.marker, via ? String(via.shop.number) : g.target.building ? String(g.addresses.indexOf(g.target) + 1) : '★')
      this.pointer.style.transform = `rotate(${bearing(g, trail)}deg)`
      const stop = !g.target.building && g.driveUp ? g.target.symbol : null
      const next = stop === 'post' || stop === 'ices' || stop === 'taxi' ? g.town.districts[stop].current : null
      label(this.stop, next?.name ?? g.target.name)
      label(this.distance, `${trail ? '' : '≈'}${remaining} m`)
    }
    if (drive.car?.spec.burning?.()) return 'Get out! The car is on fire.'
    if (drive.securing) return 'Securing the car'
    if (drive.blocked) return drive.car ? 'No room to get out' : 'Door blocked · Try the other side'
    if (drive.changing) return ''
    if (drive.passenger && !g.recovery.offer) return drive.place + ' · ' + drive.car!.name
    if (g.pump) {
      return drive.car ? 'Get out to refuel · Pump ' + g.pump : 'Take the nozzle at pump ' + g.pump
    }
    if (g.recovery.offer) {
      if (!g.canTow) return 'Repair bay blocked'
      if (drive.overturned) return 'Overturned · Climb out or call a tow'
      if (drive.car && drive.trapped) return 'Exit blocked · Retry or tow'
      const axle = g.recovery.offer.spec.axles
      if (axle?.tank?.empty) return axle.wear.missing ? 'Out of fuel · Call a tow' : 'Empty · Push from behind or tow'
      const lost = g.recovery.offer.spec.axles?.wear.missing ?? 0
      return lost > 1 ? 'Axle down · Car disabled' : lost ? 'Wheel lost · Reduced speed' : 'Car stranded'
    }
    if (!g.trial && g.at.distanceToSquared(g.customs.front) < 23) {
      if (!drive.car) return 'Clod Customs · Bring a car'
      if (drive.car.spec.axles?.wear.damaged) return 'Repair at the blue lift first'
      if (drive.canTune) return 'Clod Customs'
      return 'Stop on the gold circle'
    }
    const symbol = g.target && !g.target.building ? g.target.symbol : null
    if (drive.car && symbol === 'repairs' && g.speed > 24 && g.metres(g.target!) < 22) return 'Slow down for the repair bay'
    const repair = g.town.garages.nearest(g.at).hint(g.at, !!drive.car)
    if (repair) return repair
    const tank = drive.car?.spec.axles?.tank
    if (tank?.empty) return g.speed > 1 ? 'Out of fuel · Coasting' : 'Out of fuel'
    if (tank && symbol === 'fuel' && g.metres(g.target!) < 17) return 'Park between the pumps'
    const warning = drive.car?.spec.axles?.wear.notice
    if (warning) return warning
    const { post, ices, taxi } = g.town.districts
    if (!drive.car || drive.car === post.van || drive.car === ices.van || drive.car.spec.axles?.meter) {
      const device = document.documentElement.dataset.device
      const shortcut = !drive.car || device === 'touch' ? '' : device === 'pad' ? (isPlayStation() ? 'R1 · ' : 'RB · ') : 'F · '
      if (drive.car && !g.trial) {
        const fare = taxi.hint(drive.car, !g.target || symbol === 'taxi', shortcut)
        if (fare) return fare
      }
      const orders = ices.hint(g.at, drive.car, !g.target || symbol === 'ices', shortcut)
      if (orders) return orders
      if (drive.car || !drive.nearby) {
        const mail = post.hint(g.at, drive.car, !g.target || symbol === 'post', shortcut)
        if (mail) return mail
      }
    }
    if (!drive.car && g.town.doors.jammed(g.at)) return 'Door blocked'
    if (tower) {
      if (tower.deck) {
        const { board } = g.town.tower
        if (board.above(g.at)) return 'Dive into the fountain!'
        if (board.unlocked) return 'Dive from the gold arrows'
        return g.downTower ? 'Exit below' : 'Smack or walk into the red pull'
      }
      return `Clock tower · ${tower.stage}/6`
    }
    if (roof) return this.arrival('Face EXIT and walk forward')
    if (inside && g.here) {
      if (g.target) return g.instruction
      if (inside.suite) return this.arrival(inside.suite.name)
      if (inside.area === 'Office') return this.arrival('Boardroom · Regional head office')
      return this.arrival(`${inside.area} · ${g.here.name}`)
    }
    const lawn = !drive.car && g.town.gardens.hint(g.at, g.town.meadow.clippings, g.mowing)
    if (lawn) return lawn
    const wheel = !drive.car && g.town.wheel.hint(g.at)
    if (wheel) return wheel
    const striker = !drive.car && g.town.striker.hint(g.at)
    if (striker) return striker
    const tins = !drive.car && g.town.tins.hint(g.at)
    if (tins) return tins
    const wash = g.town.wash.hint(g.at, !!drive.car)
    if (wash) return wash
    const counter = !drive.car && g.town.carts.hint(g.at)
    if (counter) return counter
    const park = !drive.car && g.town.playground.hint(g.at)
    if (park) return park
    // Let the lift itself explain when to enter and leave the cabin.
    if (trail?.rail && !trail.rail.lift) return trail.rail.hint
    const train = !drive.car && (g.town.east.transit.hint(g.at) ?? g.town.railway.hint(g.at))
    if (train) return train
    const horn = !drive.car && g.town.stunts.stand.hint(g.at)
    if (horn) return horn
    const match = !drive.car && pitchAt(g.town, g.at).hint(g.at)
    if (match) return match
    const beacon = !drive.car && g.town.harbour.light.hint(g.at)
    if (beacon) return beacon
    const ferry = !drive.car && (g.town.east.shuttle.hint(g.at) ?? g.town.harbour.ferry.hint(g.at))
    if (ferry) return ferry
    const market = !drive.car && g.town.harbour.market.hint(g.at)
    if (market) return market
    const errand = !drive.car && g.town.districts.hint(g.at)
    if (errand) return errand
    if (g.target) {
      if (trail?.park) return 'Park and get out'
      if (!drive.car && trail?.via) return 'Through ' + trail.via.shop.name
      if (trail?.rail) return trail.rail.hint
      if (g.target === g.lookout) return 'Ring the bell'
      if (g.room) return roomName(g.room)
      if (!g.target.building && g.metres(g.target) < 9) return drive.car && !g.driveUp ? 'Park and get out' : g.target.tip
      if (this.aim.hidden) return g.target.name
      if (g.metres(g.target) < 8) return drive.car ? 'Park and get out' : 'Walk through the door'
    }
    if (drive.car) {
      if (tank?.low) {
        if (!g.available(nearestFuel(g))) return 'Low fuel · Station closed'
        return g.trial || symbol === 'fuel' ? 'Low fuel · ' + tank.percent + '%' : 'Low fuel · Map → Fuel'
      }
      if (!g.trial && symbol !== 'repairs' && drive.car.spec.axles?.wear.damaged) return 'Find repairs on the map'
      if (!g.trial && taxi.serves(drive.car) && taxi.current && (!g.target || symbol === 'taxi')) {
        const cost = drive.car.spec.axles!.meter!.fare
        const fare = cost == null ? 'Taxi · ' + taxi.progress + ' fares' : 'Meter · $' + cost
        return g.target ? fare : fare + ' · ' + taxi.current.name
      }
      if (drive.car === post.van && (!g.target || symbol === 'post') && post.current) return 'Air Mail · ' + post.progress + ' collected'
      if (drive.car === ices.van && (!g.target || symbol === 'ices') && ices.current) return 'Split Second Ices · ' + ices.progress + ' served'
      return ''
    }
    if (drive.nearby) {
      if (drive.intent.pending) return ''
      const { name, spec: { motor, axles } } = drive.nearby
      if (drive.nearSeat) return name + ' · ' + drive.place
      if (axles?.tank?.empty) return name + ' · Empty'
      if (axles?.wear.damaged) return `${name} · Damaged`
      return motor ? `${name} · ${speedText(motor.top, g.mph)}` : name
    }
    if (Math.hypot(g.at.x - CASTLE.x, g.at.z - CASTLE.z) < 7.8) return 'Bouncy castle · Hold jump to keep bouncing'
    if (Math.hypot(Math.abs(g.at.x) - TRAMPOLINE.x, g.at.z - TRAMPOLINE.z) < 3.7) return 'Trampoline · Hold jump to keep bouncing'
    if (g.at.y > 12 + terrain(g.at.x, g.at.z)) return this.arrival('On foot · Quarter pay')
    if (g.at.x > 107) return this.arrival(district(g.at.x, g.at.z))
    if (g.at.z < -154) return this.arrival(g.at.z < -201 ? 'Market Quay' : 'Clod Harbour')
    if (g.at.z > 112) return this.arrival('Folly Fair')
    if (g.at.z < -111) return this.arrival('North Fields')
    if (g.at.z < -40 && Math.abs(g.at.x) > 49 && Math.abs(g.at.x) < 68) return 'Apple orchard · Smack a tree'
    if (g.at.z < -40 && Math.abs(g.at.x) <= 36) return this.arrival('Premium Plaza')
    if (g.at.z > 64) return this.arrival('Backlash Lane')
    if (Math.abs(g.at.x) < 10 && g.at.z > -40) return this.arrival('Excess Avenue')
    return this.arrival('On foot · Quarter pay')
  }
}
