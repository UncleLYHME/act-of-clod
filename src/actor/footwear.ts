import * as THREE from 'three'
import { Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import { clamp, damp, TAU } from '../core/math.ts'
import { cut } from './clothing.ts'
import { DECK, FREE, ROLLER, STOP, type Sole } from './soles.ts'

export type MoveShoe = (dt: number, sole?: Sole) => void
interface PairPart { mesh: THREE.Mesh; move: MoveShoe }

const red = 0xd8323b, cream = 0xffedc3, brass = 0xffb234, rubber = 0x241e2d, steel = 0xc9d0d8
const line = { rz: Math.PI / 2 }
const base = -.271 // shin centre to the sole of the leather shoe

function strap(b: Batch, side: number, colour: number) {
  b.box(.174, .015, .052, 0, -.149, .124, colour, LOOK.matte, .007, { rx: .38 })
  for (const e of [-1, 1]) {
    b.box(.012, .127, .048, e * .084, -.212, .124, colour, LOOK.matte, .004)
    b.box(.016, .04, .054, e * .087, -.222, .124, cream, LOOK.metal, .003)
  }
  b.box(.018, .026, .04, side * .09, -.222, .124, colour, LOOK.matte, .003)
}

function skates(side: number): PairPart {
  const frame = new Batch(), centres = [-.056, .151]
  const y = base - DECK + ROLLER
  strap(frame, side, red)
  frame.box(.175, .019, .315, 0, base - .004, .05, steel, LOOK.metal, .009)
    .box(.112, .017, .283, 0, base - .016, .047, red, LOOK.gloss, .006)
    .box(.145, .065, .018, 0, -.245, -.113, red, LOOK.gloss, .007, { rx: -.13 })
    .cyl(.017, .017, .068, 0, -.311, .211, steel, LOOK.metal, 10, { rx: -.47 })
    .cyl(.035, .041, .03, 0, -.34, .226, red, LOOK.rubber, 16, { rx: -.47 })
  for (const z of centres) {
    frame.box(.103, .036, .057, 0, y + .018, z, brass, LOOK.gloss, .009)
      .cyl(.014, .014, .166, 0, y, z, steel, LOOK.metal, 10, line)
  }
  const mesh = frame.mesh()
  const axles = centres.map(z => {
    const rim = new Batch()
    for (const e of [-1, 1]) {
      rim.cyl(ROLLER, ROLLER, .041, e * .074, 0, 0, brass, LOOK.rubber, 22, line)
        .cyl(.032, .032, .044, e * .074, 0, 0, cream, LOOK.paint, 20, line)
        .cyl(.021, .021, .046, e * .074, 0, 0, red, LOOK.paint, 16, line)
        .cyl(.011, .011, .05, e * .074, 0, 0, steel, LOOK.metal, 6, line)
        .cyl(.0045, .0045, .002, e * .0965, .026, 0, red, LOOK.paint, 8, line)
    }
    const axle = rim.mesh()
    axle.position.set(0, y, z)
    mesh.add(axle)
    return axle
  })
  // Follow the skate itself through the push and the glide. Once
  // lifted the wheels carry their own speed until they touch down.
  const here = new THREE.Vector3(), was = new THREE.Vector3(), along = new THREE.Vector3()
  const q = new THREE.Quaternion()
  const wheel = { at: here, yaw: 0 }
  let deck: Sole['floor'], first = true, speed = 0, angle = 0
  const move: MoveShoe = (dt, sole) => {
    mesh.updateWorldMatrix(true, false)
    here.set(0, y, .0475).applyMatrix4(mesh.matrixWorld)
    along.setFromMatrixColumn(mesh.matrixWorld, 2).normalize()
    // Measure in the deck frame on a train or ferry. The passenger
    // turns with the deck, even when neither skate has rolled.
    const floor = sole?.floor
    if (sole) {
      wheel.yaw = Math.atan2(along.x, along.z)
      sole.wheel = floor ? undefined : wheel
    }
    if (floor) {
      q.copy(floor.rotation()).invert()
      here.sub(floor.translation()).applyQuaternion(q)
      along.applyQuaternion(q)
    }
    const travel = -was.sub(here).dot(along)
    if (first || floor !== deck || Math.abs(travel) > .18 + dt * 19) speed = 0
    else if (dt > 0) {
      const grip = sole?.pressure ?? 0
      speed = damp(speed, 0, .95, dt) * (1 - grip) + grip * travel / dt
      angle = (angle + speed * dt / ROLLER) % TAU
      for (const axle of axles) axle.rotation.x = angle
    }
    was.copy(here)
    deck = floor
    first = false
  }
  return { mesh, move }
}

function springs(side: number): PairPart {
  const top = new Batch()
  strap(top, side, 0x255cb3)
  top.box(.19, .025, .333, 0, base - .006, .049, red, LOOK.gloss, .011)
    .box(.194, .007, .284, 0, base - .005, .048, cream, LOOK.paint, .003)
    .cyl(.091, .086, .012, 0, base - .021, .042, steel, LOOK.metal, 24)
    .cyl(.038, .038, .052, 0, base - .04, .042, 0x303f62, LOOK.gloss, 16)
  const mesh = top.mesh()
  const turns = Array.from({ length: 53 }, (_, i): [number, number, number] => {
    const phase = i / 52 * TAU * 3.25
    return [Math.sin(phase) * .072, -i / 52 * (FREE - .05), Math.cos(phase) * .072]
  })
  const helix = new Batch().pipe(turns, .012, steel, LOOK.metal, 78).mesh()
  helix.position.set(0, base - .024, .042)
  const piston = new Batch().cyl(.022, .022, FREE - .042, 0, -(FREE - .042) / 2, 0, brass, LOOK.metal, 12).mesh()
  piston.position.set(0, base - .017, .042)
  const pad = new Batch().cyl(.084, .093, .019, 0, .022, 0, red, LOOK.gloss, 24)
    .cyl(.094, .088, .014, 0, .007, 0, rubber, LOOK.rubber, 24)
    .cyl(.049, .05, .008, 0, .035, 0, brass, LOOK.metal, 16).mesh()
  mesh.add(helix, piston, pad)
  let length = FREE
  const move: MoveShoe = (dt, sole) => {
    length = sole?.height ? clamp(sole.height, STOP, FREE) : damp(length, FREE, 15, dt)
    pad.position.set(0, base - length, .042)
    helix.scale.y = (length - .05) / (FREE - .05)
    piston.scale.y = (length - .042) / (FREE - .042)
  }
  move(0)
  return { mesh, move }
}

function slippers(): PairPart {
  const pink = 0xf6adc6, rose = 0xd9537b, ink = 0x251932
  const toe = new Batch()
  toe.put(cut([
    [-.292, 0, .052, .052], [-.292, .081, -.131, .243], [-.277, .098, -.145, .257],
    [-.259, .103, -.15, .261], [-.255, 0, .052, .052],
  ]), rose, LOOK.rubber)
    .put(cut([
      [-.265, .101, -.147, .257], [-.245, .114, -.156, .267], [-.196, .116, -.158, .253],
      [-.153, .102, -.136, .18], [-.128, .094, -.112, .116], [-.119, .085, -.101, .103],
      [-.127, .069, -.088, .085], [-.15, 0, 0, 0],
    ]), pink, LOOK.matte)
    .ring(.078, .012, 0, -.123, .001, cream, LOOK.matte, { rx: Math.PI / 2, s: [1, 1.14, 1] })
    .ball(.088, 0, -.166, .187, pink, LOOK.matte, { s: [1.12, 1, 1] })
    .ball(.027, 0, -.141, -.149, cream, LOOK.matte)
  for (const e of [-1, 1]) {
    toe.ball(.031, e * .024, -.184, .262, cream, LOOK.matte)
      .ball(.0148, e * .045, -.143, .258, ink, LOOK.gloss)
      .ball(.0046, e * .045 + .004, -.138, .271, 0xffffff, LOOK.gloss)
  }
  toe.ball(.018, 0, -.165, .283, rose, LOOK.gloss, { s: [1, .76, .8] })
  const mesh = toe.mesh()
  const ears = [-1, 1].map(e => {
    const turn = { s: [1, 3.1, .64] as const, rz: -e * .17 }
    const ear = new Batch().ball(.033, e * .012, .084, 0, pink, LOOK.matte, turn)
      .ball(.022, e * .014, .089, .011, rose, LOOK.matte, turn).mesh()
    ear.position.set(e * .036, -.108, .168)
    mesh.add(ear)
    return ear
  })
  const move: MoveShoe = (dt, sole) => {
    const lift = sole?.swing ?? .48
    for (const [i, ear] of ears.entries()) {
      ear.rotation.x = damp(ear.rotation.x, .17 + .63 * lift, i ? 10 : 18, dt)
    }
  }
  return { mesh, move }
}

function flippers(side: number): PairPart {
  const sea = 0x259b9d, dark = 0x10505f, yellow = 0xffc328
  const mesh = new Batch().put(cut([
    [-.261, .076, -.096, .19], [-.234, .096, -.104, .214], [-.189, .098, -.11, .197],
    [-.16, .09, -.097, .149], [-.137, .082, -.087, .09], [-.137, .067, -.071, .067],
    [-.157, 0, 0, 0],
  ]), sea, LOOK.rubber)
    .box(.18, .02, .317, 0, -.265, .05, dark, LOOK.rubber, .008)
    .pipe([[-.083, -.197, .03], [-.094, -.185, -.073], [0, -.18, -.125], [.094, -.185, -.073], [.083, -.197, .03]],
      .014, yellow, LOOK.rubber, 20).mesh()
  const fin = new Batch().box(.214, .02, .36, 0, 0, .159, sea, LOOK.rubber, .009)
    .box(.155, .018, .31, 0, .006, .173, yellow, LOOK.rubber, .009)
  for (const e of [-1, 1]) {
    fin.box(.018, .035, .34, e * .097, .007, .158, dark, LOOK.rubber, .008, { ry: e * .041 })
      .box(.013, .021, .263, e * .04, .013, .129, sea, LOOK.rubber, .006)
  }
  const blade = fin.mesh()
  blade.position.set(0, -.259, .184)
  blade.rotation.y = .1 * side
  mesh.add(blade)
  const move: MoveShoe = (dt, sole) => {
    const bend = -.052 - .38 * (sole?.swing ?? 0)
    // A quick wind-up must flex the blade before it touches the ground.
    const flex = -.052 - .439 * (sole?.kick ?? 0)
    blade.rotation.x = Math.min(flex, damp(blade.rotation.x, bend, 21, dt))
  }
  return { mesh, move }
}

export function footwear(id: string, side: number): PairPart | undefined {
  switch (id) {
    case 'skates': return skates(side)
    case 'springs': return springs(side)
    case 'slippers': return slippers()
    case 'flippers': return flippers(side)
  }
}
