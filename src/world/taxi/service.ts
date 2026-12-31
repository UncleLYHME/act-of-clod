import * as THREE from 'three'
import { BOARD_UP } from '../../actor/car-doorway.ts'
import { makeRng, wrap } from '../../core/math.ts'
import type { Walker } from '../../game/walker.ts'
import { FEET } from '../../life/actor.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { progress } from '../shifts.ts'
import { bookings, nearest } from './dispatch.ts'
import { TaxiDoor } from './boarding.ts'
import { Fare } from './fare.ts'
import { PICKUPS, type Rank } from './ranks.ts'
import { Rider } from './rider.ts'

interface Trip {
  car: Thing
  rider: Rider
  fare: Fare
  door?: TaxiDoor
  aside?: THREE.Vector3
  approaching: boolean
  elapsed: number
}

const ypr = new THREE.Euler(0, 0, 0, 'YXZ'), rotation = new THREE.Quaternion()
const yaw = (car: Thing) => ypr.setFromQuaternion(rotation.copy(car.body.rotation())).y

function stopped(car: Thing): boolean {
  const b = car.body, v = b.linvel(), w = b.angvel(), q = b.rotation()
  return Math.hypot(v.x, v.y, v.z) < .55 && Math.hypot(w.x, w.y, w.z) < .36 && q.x * q.x + q.z * q.z < .005
}

const working = (car: Thing) => car.state === 'home' && !car.spec.burning?.()
function disabled(car: Thing): boolean {
  const q = car.body.rotation()
  return !!car.spec.axles!.wear.missing || 1 - 2 * (q.x ** 2 + q.z ** 2) < BOARD_UP
}

/** One passenger per rank. Join at any stop.
 * A passenger who is already seated waits while the driver steps out. */
export class Taxi {
  private readonly s: Site
  private readonly riders = new Map<Rank, Rider>()
  private readonly paid = new Set<Rank>()
  private readonly rng = makeRng(Date.now())
  private destinations = bookings(this.rng)
  private readonly door = new THREE.Vector3()
  private cars: Thing[] = []
  private trip?: Trip
  private next = 0
  private notice?: { text: string; until: number }
  private hold = 0
  private view = 0
  private driver: Thing | null = null

  constructor(s: Site) { this.s = s }

  fill(parked: readonly Thing[]): void {
    this.cars = parked.filter(c => c.spec.axles?.meter)
    PICKUPS.forEach((rank, i) => this.riders.set(rank, new Rider(this.s, rank, i)))
  }

  get progress(): string { return progress(this.paid.size, 4) }
  get current(): Rank | undefined {
    return this.trip?.door?.rank ?? this.trip?.fare.to ?? PICKUPS[this.next]
  }
  get hired(): Thing | undefined { return this.trip?.car }
  get available(): boolean { return this.cars.some(working) }
  get busy(): boolean { return !!this.trip?.door || this.hold > 0 }
  get showcase(): number { return THREE.MathUtils.smoothstep(this.view, 0, .76) }

  serves(car: Thing | null): boolean {
    return !!car?.spec.axles?.meter && (this.trip ? this.trip.car === car : car.spec.axles.meter.fare === null)
  }

  private rank(car: Thing): Rank | undefined {
    const a = yaw(car), p = car.body.translation()
    return PICKUPS.find(r => r.window(p, a))
  }

  get serviceBay(): Rank | undefined {
    if (!this.driver || !this.serves(this.driver)) return
    const r = this.rank(this.driver)
    if (!r || this.paid.has(r) && !this.trip || this.trip && this.current !== r) return
    return r.window(this.driver.body.translation(), yaw(this.driver)) > 0 && stopped(this.driver) ? r : undefined
  }

  /** Pin the driver's handle of the nearest available cab. The pin
   * follows that cab if a bump or a tow moves it down the street. */
  destinationFor(vehicle: Thing | null, at: THREE.Vector3): THREE.Vector3 | undefined {
    if (this.serves(vehicle) && this.current) return (this.serviceBay ?? this.current).aim
    let car = this.hired
    if (!car) {
      let best = Infinity
      for (const c of this.cars) {
        if (!working(c)) continue
        const d = at.distanceToSquared(c.body.translation()) + (disabled(c) ? 1e6 : 0)
        if (d < best) { best = d; car = c }
      }
    }
    if (car) return this.door.set(-1.68, .14, -.43).applyQuaternion(car.body.rotation()).add(car.body.translation())
  }

  private say(text: string): void {
    this.notice = { text, until: this.s.time + 2.24 }
  }

  hint(car: Thing, active: boolean, shortcut: string): string | undefined {
    if (!car.spec.axles?.meter) return
    if (this.hired && car !== this.hired) return active ? 'Passenger waiting in the other taxi' : undefined
    if (!this.serves(car)) return
    if (this.trip?.door) return this.trip.door.leaving ? 'Letting passenger out' : 'Passenger boarding'
    if (this.notice && this.notice.until > this.s.time) return this.notice.text
    if (!this.current || !active) return
    const here = this.rank(car)
    if (here && (this.trip ? here === this.current : !this.paid.has(here))) {
      if (here.window(car.body.translation(), yaw(car)) < 0) return 'Turn round · Follow the arrows'
      if (!stopped(car)) return 'Stop in the yellow bay'
      return shortcut + (this.trip ? 'Honk to drop off' : 'Honk to pick up')
    }
    if (this.current.aim.distanceToSquared(car.body.translation()) < 24 ** 2) return 'Pull into the yellow bay'
  }

  horn(car: Thing): void {
    if (!this.serves(car) || this.busy || !working(car) || !this.current) return
    const rank = this.rank(car)
    if (!rank) return
    if (this.trip && rank !== this.trip.fare.to) return this.say(this.trip.fare.to.name + ', please!')
    if (!this.trip && this.paid.has(rank)) return this.say('Rank clear · ' + this.progress)
    if (rank.window(car.body.translation(), yaw(car)) < 0) return this.say('Turn round · Follow the arrows')
    if (!stopped(car)) return this.say('Stop and honk again')
    if (car.spec.axles!.wear.missing) return this.say('Repair the taxi first')
    const rider = this.trip?.rider ?? this.riders.get(rank)!
    if (!this.trip && !rider.ready) return this.say('Waiting for a passenger')
    const door = new TaxiDoor(car, rider.actor, rank, !!this.trip)
    if (!door.clear(this.s)) return this.say('Door blocked · Check the kerb')
    this.notice = undefined
    if (this.trip) {
      this.trip.door = door
      this.trip.elapsed = 0
      car.spec.axles!.meter!.show(this.trip.fare.total)
      door.begin(this.s)
    } else {
      const to = this.destinations.get(rank)!
      this.trip = { car, rider, fare: new Fare(rank, to, door.centre), door, approaching: true, elapsed: 0 }
      car.spec.axles!.meter!.show(0)
    }
  }

  /** A wall can pin the driver's door. If there is a safe way out on
   * the other side, let the passenger walk clear before the driver. */
  giveWay(at: THREE.Vector3, walker: Walker): boolean {
    const ride = this.trip
    if (!ride || ride.door || !stopped(ride.car)) return false
    const { car, rider, fare } = ride
    const door = new TaxiDoor(car, rider.actor, fare.to, true, at)
    const choices = []
    if (this.rank(car) === rider.origin) choices.push(rider.origin.queue)
    for (const [x, z] of [[1.54, -.54], [.34, -1.69], [1.47, .82], [.32, 1.86]] as const) {
      const point = new THREE.Vector3(x, 0, z).applyQuaternion(car.body.rotation()).add(at)
      const aside = walker.find(point, at.y + .24)
      if (!aside || aside.distanceTo(point) > .35 || aside.distanceTo(at) < 1.34) continue
      choices.push(aside.setY(aside.y + FEET))
    }
    for (const aside of choices) {
      if (aside.distanceTo(door.handle) < 1.34 || !door.clear(this.s, aside)) continue
      ride.aside = aside
      ride.door = door
      ride.elapsed = 0
      door.begin(this.s)
      return true
    }
    return false
  }

  abandon(car: Thing): void {
    if (this.trip?.car === car) this.cancel(this.trip)
  }

  private cancel(ride: Trip, aside?: THREE.Vector3): void {
    const { rider, door, car } = ride
    door?.path.door.pose(0)
    if (!ride.approaching && !aside) rider.actor.fig.shown = false
    this.s.cabins.passenger(car, null)
    car.spec.axles!.meter!.show(working(car) ? null : 0)
    rider.retry(aside)
    this.trip = undefined
    this.next = PICKUPS.indexOf(rider.origin)
    this.hold = aside ? 1.23 : 0
    this.say('Fare cancelled · ' + rider.origin.name)
  }

  private paidAt(ride: Trip): void {
    const { fare, rider, car } = ride
    this.trip = undefined
    car.spec.axles!.meter!.show(null)
    // At the back of a bay the two paths overlap. Give the outgoing
    // passenger a full stride before accepting the next fare.
    this.hold = .89
    rider.delivered(fare.to)
    this.paid.add(rider.origin)
    const { events, sound } = this.s
    const done = this.paid.size % 4 === 0
    this.next = nearest(fare.to, this.paid)
    sound.play('coin', { at: car.body.translation(), k: .89 })
    events.reward(fare.tipped ? 'Taxi fare + $75 tip' : 'Taxi fare', fare.total)
    this.say((done ? 'Shift complete' : this.progress + ' fares') + ' · $' + fare.total)
    if (this.paid.size === 4) {
      events.mark('shift')
      events.news('TAXI REACHES DESTINATION FOUR TIMES IN ONE DAY')
    }
  }

  private stepDoor(ride: Trip, d: TaxiDoor, h: number): void {
    const { car, rider } = ride
    const turned = wrap(yaw(car) - Math.PI / 2 - d.heading)
    if (car !== this.driver || !stopped(car) || d.centre.distanceToSquared(car.body.translation()) > .19 ** 2 ||
        Math.abs(turned) > .095 || (ride.elapsed += h) > 8) return this.cancel(ride)
    if (ride.approaching) {
      if (!rider.actor.up) return this.cancel(ride)
      if (!rider.walk(d.handle, d.rank, h, d.heading)) return
      if (!d.clear(this.s)) return this.cancel(ride)
      ride.approaching = false
      d.begin(this.s)
    }
    if (!d.step(this.s, h)) return
    d.finish(this.s)
    if (ride.aside) return this.cancel(ride, ride.aside)
    if (d.leaving) return this.paidAt(ride)
    ride.door = undefined
    car.spec.axles!.meter!.show(ride.fare.amount)
    this.s.sound.play('tick', { at: car.body.translation() })
    this.say(ride.fare.to.name + ', please!')
  }

  private ride(ride: Trip, h: number): void {
    const { car, fare } = ride
    if (!working(car) || disabled(car)) return this.cancel(ride)
    if (ride.door) return this.stepDoor(ride, ride.door, h)
    const b = car.body, v = b.linvel(), a = car.spec.axles!
    const tipped = fare.tipped, cost = fare.amount
    fare.step(b.translation(), h, this.driver === car, Math.hypot(v.x, v.z), b.angvel().y, a.wear.recoil > 0)
    if (tipped && !fare.tipped) this.say(a.wear.recoil ? 'There goes your tip!' : 'Easy on the corners!')
    if (cost !== fare.amount) {
      a.meter!.show(fare.amount)
      if (Math.floor(cost / 100) < Math.floor(fare.amount / 100)) this.s.sound.play('tick', { at: b.translation(), k: .39 })
    }
  }

  step(h: number, driven: Thing | null): void {
    if (this.trip && driven && driven !== this.trip.car) this.cancel(this.trip)
    if (!this.trip && driven && driven !== this.driver && this.serves(driven)) {
      const at = driven.body.translation()
      if (at.x > 185 || this.paid.size) this.next = nearest(at, this.paid)
      else this.next = 0
    }
    this.driver = this.serves(driven) ? driven : null
    this.hold = Math.max(0, this.hold - h)
    this.view = THREE.MathUtils.clamp(this.view + (this.busy ? h : -h), 0, .76)
    const p = this.driver?.body.translation()
    for (const [rank, rider] of this.riders) {
      if (rider === this.trip?.rider) continue
      const hail = !!p && !this.trip && rank.aim.distanceToSquared(p) < 29 ** 2
      rider.idle(h, hail)
    }
    if (this.trip) this.ride(this.trip, h)
  }

  draw(): void {
    if (this.trip && !this.trip.approaching) this.trip.door?.draw()
  }

  reset(): void {
    this.trip?.door?.path.door.pose(0)
    this.trip = this.notice = undefined
    this.driver = null
    this.hold = this.next = this.view = 0
    this.paid.clear()
    this.destinations = bookings(this.rng)
    for (const rider of this.riders.values()) rider.reset()
  }
}
