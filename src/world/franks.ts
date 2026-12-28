import * as THREE from 'three'
import { clamp, wrap } from '../core/math.ts'
import type { Shape, Thing } from '../physics/thing.ts'
import type { Site } from './context.ts'
import { KERB, paved } from './ground.ts'
import { Lunch } from './lunch.ts'
import type { Spot } from './props.ts'
import { counter, dispenser, frank, PANS, SAUCES, TOP } from './snack-cart.ts'

const HINGE = new THREE.Vector3(1, 0, 0)
const smooth = THREE.MathUtils.smoothstep
const BREAD = [0xfbc969, 0xd28b41, 0xffffde]
const FLIP = .078, FLIGHT = .267

/** The food on the grill rides the levers. Once in the air it belongs
 * to the physics world, including if someone overturns the cart mid-flip. */
function stall(s: Site, [x, z, ry = 0]: Spot) {
  const { o, shade, paddles, bottles } = counter()
  const lunch = new Lunch()
  o.add(lunch.bite)
  const at = (p: THREE.Vector3) => p.applyQuaternion(cart.home.q).add(cart.home.p)
  const point = (x: number, y: number, z: number) => at(new THREE.Vector3(x, y, z))
  const local = (p: THREE.Vector3) => p.clone().sub(cart.home.p).applyQuaternion(inverse)
  const turn = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyQuaternion(cart.home.q)
  const loose = (name: string, object: THREE.Object3D, shape: Shape, mass: number) => {
    const item = s.add({
      name, object, mass, shapes: [shape], nature: 'loose', offstage: true, cover: 'food', value: 8,
      at: [0, -31, 0], bounce: .21, friction: .63, damping: 1.42,
      onKnock: t => s.sound.play('splat', { k: .44, at: new THREE.Vector3().copy(t.body.translation()) }),
    })
    item.remove()
    return item
  }
  const grill = paddles.map(({ lever, roll }) => ({
    lever, roll, start: -1,
    food: loose('Hot dog', frank(), { kind: 'box', half: [.084, .075, .208], at: [0, .01, 0] }, .24),
  }))
  const pumps = bottles.map(({ bottle, key, jet }, i) => ({
    bottle, key, jet, i, color: SAUCES[i]!, start: -1, landed: false, target: undefined as typeof grill[number] | undefined,
    sauce: loose(i ? 'Mustard' : 'Ketchup', dispenser(i), { kind: 'post', r: .093, h: .336, at: [0, .17, 0] }, .55),
  }))

  const cart: Thing = s.add({
    name: "Frank's Franks", cover: 'food', value: 1100, nature: 'bolted', object: o,
    at: [x, (paved(x, z) ? KERB : 0) + .73, z], ry, mass: 90, grip: 130, footprint: [2.46, 1.32],
    shapes: [
      { kind: 'box', half: [1.109, .386, .556], at: [0, .011, 0] },
      { kind: 'post', r: .038, h: 1.583, at: [.064, 1.18, -.103] },
      { kind: 'post', r: 1.338, h: .225, at: [.064, 1.756, -.103] },
      { kind: 'box', half: [.754, .381, .304], at: [.064, 2.446, -.103], massless: true },
      ...[-1, 1].flatMap((e): Shape[] => [
        { kind: 'box', half: [.05, .182, .054], at: [-.814, -.548, e * .338] },
        { kind: 'post', r: .329, h: .093, axis: 'z', at: [.689, -.401, e * .564] },
      ]),
      ...[...PANS, ...pumps.map(p => p.key.position.x)].map((x): Shape =>
        ({ kind: 'box', half: [.083, .046, .071], at: [x, TOP + .092, .502], massless: true })),
    ],
    debris: { bit: 'crumb', color: [0xc0432a, 0xe8b23c, 0xe0ae72], n: 26 },
    onSmack: (t, { at, v }) => {
      if (t.displaced) return
      const p = local(at)
      // A jump from outside the canopy reaches its rim. A tap up
      // there shakes the umbrella, never the controls by the counter.
      if (p.y > TOP + .192) {
        wobble = s.time
        sway.copy(v).applyQuaternion(inverse).normalize()
        s.sound.play('creak', { at, k: .63 })
        return
      }
      if (p.z < .398 || p.y < TOP - .149) return
      if (p.x > .242) {
        const pump = pumps[p.x > .678 ? 1 : 0]!
        pump.start = s.time
        pump.landed = false
        pump.target = grill.findLast(g => g.roll.visible && !g.roll.children[pump.i]!.visible) ?? grill.findLast(g => g.roll.visible)
        s.sound.play('squeak', { at, k: .68 })
        return
      }
      // The levers are linked. An empty one trips the nearest loaded
      // paddle, but the one under the palm still goes down.
      let best: typeof grill[number] | undefined
      const nearest = grill.reduce((a, b) => Math.abs(a.lever.position.x - p.x) <= Math.abs(b.lever.position.x - p.x) ? a : b)
      nearest.start = s.time
      for (const g of grill) if (g.roll.visible && (!best || Math.abs(g.lever.position.x - p.x) < Math.abs(best.lever.position.x - p.x))) best = g
      if (!best) return s.sound.play('denied', { at, k: .38 })
      best.start = s.time
      s.sound.play('tick', { at })
    },
    onReset: () => {
      lunch.reset()
      shade.rotation.set(0, 0, 0)
      wobble = -1
      spent = false
      steam = 0
      for (const g of grill) {
        g.start = -1
        g.lever.rotation.x = 0
        g.roll.visible = true
        for (const dash of g.roll.children) dash.visible = false
      }
      for (const p of pumps) {
        p.start = -1
        p.key.position.z = .526
        p.bottle.scale.setScalar(1)
        p.bottle.visible = true
        for (const drop of p.jet) drop.visible = false
      }
      o.userData.stir++
    },
  })
  const inverse = cart.home.q.clone().invert()
  const sway = new THREE.Vector3()
  let spent = false, steam = 0, wobble = -1

  function toss(item: Thing, at: THREE.Vector3, v: THREE.Vector3, spin: THREE.Vector3, angle = 0) {
    item.appear(at)
    const q = new THREE.Quaternion().setFromAxisAngle(HINGE, angle).premultiply(cart.home.q)
    item.body.setRotation(q, true)
    item.body.setLinvel(v, true)
    item.body.setAngvel(spin, true)
    item.sync()
  }

  function flip(g: typeof grill[number], spill: boolean) {
    const { lever, roll } = g
    const p = at(roll.position.clone().applyQuaternion(lever.quaternion).add(lever.position))
    const x = lever.position.x
    const v = spill ? turn(2.9 * x, 2.3 - x, 2 + x).addScaledVector(cart.body.linvel(), .52)
      : turn(0, 1.53, 4.14)
    for (const [i, dash] of roll.children.entries()) g.food.spec.object!.children[i]!.visible = dash.visible
    toss(g.food, p, v, spill ? turn(10, 2.4 * x, 1.1) : turn(-6.7, -.07, .17), lever.rotation.x)
    const walker = !spill && s.events.pedestrian()
    if (walker && Math.abs(local(walker.pos).x - x) < .255) lunch.serve(g.food, s, cart)
    roll.visible = false
    s.particles.burst('crumb', p, { n: 12, speed: 1.29, size: .036, life: .411, color: BREAD, spread: .081, push: v.multiplyScalar(.5) })
    if (!spill) s.sound.play('clatter', { at: p, k: .68 })
  }

  function spill() {
    spent = true
    shade.rotation.set(0, 0, 0)
    for (const g of grill) {
      if (g.roll.visible) flip(g, true)
      g.lever.rotation.x = 0
    }
    for (const p of pumps) {
      const x = p.bottle.position.x
      toss(p.sauce, at(p.bottle.position.clone()), turn(x * 2.65, 3.139, .72 - 2.94 * x).addScaledVector(cart.body.linvel(), .51), turn(-5, 3, x * 7))
      for (const drop of p.jet) drop.visible = false
      p.bottle.visible = false
      p.key.position.z = .526
    }
    s.sound.play('clatter', { at: cart.home.p })
    o.userData.stir++
  }

  // A bead leaves the moving nozzle every 9 ms. Sample the arc from
  // elapsed time so a burst has the same length at any frame rate.
  function squeeze(p: typeof pumps[number]) {
    const t = s.time - p.start
    const push = (t: number) => clamp(Math.min(t / .06, (.286 - t) / .178))
    const press = push(t)
    p.bottle.scale.set(1 + press * .136, 1 - press * .26, 1 + press * .136)
    p.key.position.z = .526 - press * .063
    const x = p.target?.lever.position.x ?? -.632, y = p.target ? .673 : .504
    const z = .077 + (p.i ? -.05 : .05)
    for (const [i, drop] of p.jet.entries()) {
      const release = .042 + .009 * i, q = (t - release) / FLIGHT
      drop.visible = q >= 0 && q <= 1
      if (!drop.visible) continue
      const bx = p.bottle.position.x - .11 * (1 + push(release) * .136)
      const by = p.bottle.position.y + .382 * (1 - push(release) * .26)
      drop.position.set(bx + (x - bx) * q, by + (y - by) * q + .72 * q * (1 - q), .368 + (z - .368) * q)
      drop.scale.setScalar(.83 + .24 * Math.cos(i * .9))
    }
    if (!p.landed && t >= FLIGHT + .042) {
      p.landed = true
      if (p.target) p.target.roll.children[p.i]!.visible = true
      const a = point(x, y, z)
      s.particles.burst('crumb', a, { n: 14, speed: 1.04, size: .017, life: .186, color: p.color, spread: .025 })
      s.particles.burst('puff', a, { n: 8, speed: .436, size: .035, life: .315, color: 0xfff6e5, spread: .093, push: { x: 0, y: .92, z: 0 } })
      s.sound.play('sizzle', { at: a })
    }
    if (t > .43) p.start = -1
  }

  function step() {
    if (spent) return
    lunch.step(s, cart)
    if (cart.displaced) return spill()
    if (wobble >= 0) {
      const t = s.time - wobble, angle = .043 * Math.sin(26 * t) * Math.exp(-5.3 * t) * (1 - smooth(t, .65, .9))
      shade.rotation.set(angle * sway.z, 0, -angle * sway.x)
      if (t >= .9) wobble = -1
      o.userData.stir++
    }
    for (const g of grill) if (g.start >= 0) {
      const t = s.time - g.start
      if (g.roll.visible && t >= FLIP) {
        g.lever.rotation.x = .72
        flip(g, false)
      }
      g.lever.rotation.x = .72 * smooth(t, 0, FLIP) * (1 - smooth(t, .09, .258))
      if (t > .258) g.start = -1
      o.userData.stir++
    }
    for (const p of pumps) if (p.start >= 0) {
      squeeze(p)
      o.userData.stir++
    }
    if (s.time < steam || cart.home.p.distanceToSquared(s.eye) > 18 ** 2) return
    steam = s.time + .193
    s.particles.burst('puff', point(-.566, .683, .085), {
      n: 2, speed: .16, size: .023, life: .626, spread: .15, color: [0xfffdf0, 0xffedd9], push: { x: .18, y: 1.23, z: 0 },
    })
  }
  return { cart, grill, pumps, lunch, shade, step, local, ry }
}

export class Carts {
  private readonly stalls: ReturnType<typeof stall>[] = []
  add(s: Site, spot: Spot): void {
    this.stalls.push(stall(s, spot))
  }
  step(): void {
    for (const c of this.stalls) c.step()
  }
  get mood() {
    for (const c of this.stalls) if (c.lunch.mood) return c.lunch.mood
  }
  private front(p: THREE.Vector3) {
    for (const c of this.stalls) {
      if (c.cart.home.p.distanceToSquared(p) > 7 || c.cart.displaced) continue
      const q = c.local(p)
      if (Math.abs(q.x) < 1.26 && q.z > .53 && q.z < 2.19 && Math.abs(q.y) < .74) return { c, q }
    }
  }
  hint(p: THREE.Vector3): string | undefined {
    const here = this.front(p)
    if (!here) return
    const { c, q } = here
    if (q.z > 1.392) return 'Step up to the counter'
    if (q.x > .242) return q.x > .678 ? 'Smack for mustard · Try both' : 'Smack for ketchup · Try both'
    return c.grill.some(g => g.roll.visible) ? 'Smack to flip a hot dog' : 'Sold out · Try the sauces'
  }
  side(p: THREE.Vector3, yaw: number): number | undefined {
    const here = this.front(p)
    if (!here) return
    const { c, q } = here
    return .972 * (1 - smooth(Math.abs(wrap(yaw + c.ry)), .32, 1.071)) * (1 - smooth(q.z, 1.36, 2.19))
  }
}
