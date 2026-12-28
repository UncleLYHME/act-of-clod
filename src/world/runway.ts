import * as THREE from 'three'
import { Batch, prototype } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import { notice, sign } from '../gfx/signs.ts'
import type { Shape, Thing } from '../physics/thing.ts'
import type { Site } from './context.ts'
import { CROSS, STUNT } from './layout.ts'
import { letter } from './plates.ts'
import { cone } from './props.ts'

const { x, start, end, lip, run, height, lane, half, goal } = STUNT
const WHITE = 0xfff6d8, DASH = 0xffbc3a, RED = 0xe54130, FRAME = 0x353845, STEEL = 0x989cac
const warm = { bg: '#192530', ink: '#ffd158', backlit: true }
const blue = { bg: '#154874', ink: '#fffbde', backlit: true }

/** One continuous wedge shared by the tyres, feet and loose props. A
 * seam between two adjacent hulls can catch a front tyre at full tilt. */
export function takeoff(s: Site): Thing {
  const b = new Batch(), r = Math.atan(height / run)
  const deck = Math.hypot(height, run)
  const points: THREE.Vector3[] = []
  for (const e of [-1, 1]) {
    for (const [z, y] of [[0, height], [run, .003], [0, -.21], [run, -.21]] as const) {
      points.push(new THREE.Vector3(half * e, y, z))
    }
  }
  b.box(2 * half, .168, deck, 0, height / 2 - .079, run / 2, 0x495565, LOOK.asphalt, 0, { rx: r })
  b.box(half * 2 - .12, height, .086, 0, height / 2, .013, FRAME, LOOK.metal, 0)
  // Side skirt with bracing, reflectors and a row of grip strips down the lip.
  for (const e of [-1, 1]) {
    const panel = new THREE.Shape([new THREE.Vector2(-run, 0), new THREE.Vector2(0, 0), new THREE.Vector2(0, height - .12)])
    b.put(new THREE.ExtrudeGeometry(panel, { depth: .045, bevelEnabled: false }), 0x303d55, LOOK.metal,
      e * (half - .093), 0, 0, { ry: Math.PI / 2 })
    for (let i = 0; i < 5; i++) {
      const z = i * 1.94 + .08, h = height * (1 - z / run) - .09
      b.box(.138, h, .145, (half - .076) * e, h / 2, z, RED, LOOK.gloss, .013)
      if (i < 4) b.box(.052, .088, Math.hypot(1.91, h - .095), (half - .049) * e, h * .5, z + .97,
        DASH, LOOK.paint, .012, { rx: Math.atan((h - .095) / 1.91) })
    }
    for (let i = 0; i < 12; i++) {
      const t = (i + .5) / 12, y = height * (1 - t)
      b.box(.32, .042, deck / 12, (half - .173) * e, y + .018, t * run, i % 2 ? RED : WHITE, LOOK.paint, 0, { rx: r })
      b.box(.044, .083, .24, half * e, y - .067, t * run, DASH, LOOK.lamp, .014, { rx: r })
    }
    for (let k = 0; k < 3; k++) {
      const z = 2 + 2.57 * k
      b.box(.54, .015, 3.273, e * 1.344, height * (1 - z / run) + .019, z,
        k === 1 ? WHITE : DASH, LOOK.paint, 0, { rx: r, ry: e * 1.03 })
    }
    for (let i = 0; i < 3; i++) {
      b.box(.056, .154, .035, e * (1.52 + .14 * i), height - .311, -.039, DASH, LOOK.lamp, 0)
    }
  }
  for (let i = 0; i < 6; i++) {
    const z = i * .168 + .092
    b.box(2 * half - .78, .022, .053, 0, height * (1 - z / run) + .018, z, i ? STEEL : WHITE, LOOK.metal, 0, { rx: r })
  }
  return s.add({ name: 'Take-off ramp', nature: 'fixed', cover: 'street', value: 0, at: [x, 0, lip],
    shapes: [{ kind: 'hull', points }], object: b.mesh() })
}

/** Painted chequerboard, rumble strips and a surveyor's scale on each
 * side of the landing. Gaps at both ends for a second run. */
function markings(b: Batch): void {
  const top = CROSS - 4.2, line = start - 3.3
  b.box(lane * 2, .038, top - end, 0, -.002, (top + end) / 2, 0x6b6c79, LOOK.asphalt, 0)
  for (let j = 0; j < 16; j++) for (let i = 0; i < 2; i++) {
    b.box(.5, .015, .5, (j - 7.5) * .5, .019, line + i * .5, (j + i) % 2 ? FRAME : WHITE, LOOK.matte, 0)
  }
  for (const side of [-1, 1]) {
    b.box(.117, .023, top - end - .52, side * (lane - .136), .021, (top + end) / 2, WHITE, LOOK.matte, 0)
    for (let j = 0; j < 24; j++) {
      const z = lip + 30.5 - j * 2.5
      b.box(.42, .02, 2.5, side * (lane - .447), .019, z, j % 2 ? RED : WHITE, LOOK.matte, 0)
    }
    for (let j = 1; j <= 30; j++) {
      const z = lip - j, len = j % 5 ? .482 : 1.34
      b.box(len, .018, j % 5 ? .08 : .156, side * (lane - .72 - len / 2), .021, z, j === goal ? DASH : WHITE, LOOK.matte, 0)
    }
    for (let j = 0; j < 2; j++) {
      b.box(1.55, .017, .112, side * 1.627, .02, start + (j ? 2.57 : -2.57), WHITE, LOOK.matte, 0)
    }
    for (let i = 0; i < 4; i++) {
      b.box(.25, .019, 2.06, side * .86, .02, start - 6.14 - 5.23 * i, DASH, LOOK.paint, 0, { ry: side * 1.03 })
    }
  }
  for (let d = 5; d <= 30; d += 5) {
    const digits = String(d)
    for (const side of [-1, 1]) for (const [i, n] of [...digits].entries()) {
      const px = side * (lane - 1.404) + (i - (digits.length - 1) / 2) * .551
      b.put(letter(n), d === goal ? DASH : WHITE, LOOK.paint, px, .032, lip - d + .764, { rx: -Math.PI / 2, s: .059 })
    }
  }
  for (let i = -2; i <= 2; i++) b.box(.683, .02, .17, .825 * i, .02, lip - goal, DASH, LOOK.paint, 0)
}

/** Water-filled crash cushions. The drum gives way on contact
 * and sheds a spray from its cap instead of acting like a wall. */
function cushion(s: Site, px: number, z: number): void {
  let sealed = true
  const splash = (t: Thing, n: number) => {
    const at = new THREE.Vector3(.21, .498, 0).applyQuaternion(t.body.rotation() as THREE.Quaternion)
      .add(t.body.translation() as THREE.Vector3)
    s.sound.play('splash', { at, k: n > 10 ? .84 : .4 })
    s.particles.burst('puff', at, { n, size: .113, speed: n > 10 ? 3.73 : 1.6, life: .61,
      push: { x: 0, y: 2.21, z: .35 }, color: [0xe2eff4, 0x68b7d9, 0xa4e2ef] })
  }
  s.add({
    name: 'Water barrel', at: [px, .483, z], nature: 'loose', cover: 'street', value: 270,
    mass: 149, friction: 1.22, cushion: true, shapes: [{ kind: 'post', r: .448, h: .96 }], bounce: .08,
    object: prototype('crash-tub', b => {
      b.spin([[0, -.48], [.374, -.48], [.437, -.42], [.442, .374], [.429, .437], [.355, .469], [0, .469]],
        0, 0, 0, 0xf4b122, LOOK.paint, 16)
      for (const y of [-.37, -.26, -.16, .041, .314]) b.cyl(.462, .46, .061, 0, y, 0, 0xffc437, LOOK.gloss, 16)
      b.cyl(.448, .449, .21, 0, .178, 0, FRAME, LOOK.rubber, 16)
      b.cyl(.086, .086, .047, .21, .482, 0, FRAME, LOOK.rubber, 10)
      for (let i = 0; i < 8; i++) b.at(0, .18, 0, i * Math.PI / 4, () => {
        b.box(.167, .155, .047, 0, 0, .434, WHITE, LOOK.gloss, .015, { rz: -.7 })
      })
    }),
    onSmack: t => { if (sealed) splash(t, 7) },
    onStrike: (t, hit) => {
      if (sealed && hit.speed >= 9) {
        sealed = false
        splash(t, 34)
      }
      return 0
    },
    onReset: () => { sealed = true },
  })
}

/** A gantry can be driven under or taken out, just like either post. */
function gantry(s: Site, z: number, front: THREE.Mesh, name: string): void {
  const b = new Batch(), object = new THREE.Group()
  const shapes: Shape[] = [{ kind: 'box', half: [5.06, .94, .21] }]
  b.box(10.12, 1.88, .48, 0, 0, 0, FRAME, LOOK.metal, .08)
  b.box(9.94, 1.72, .075, 0, 0, .234, 0x182535, LOOK.paint, 0)
  for (const side of [-1, 1]) {
    const a = side * (lane + .43)
    shapes.push({ kind: 'box', half: [.177, 2.98, .19], at: [a, -2.98, 0] })
    b.box(.317, 6.06, .34, a, -2.97, 0, FRAME, LOOK.metal, .021)
    b.box(.604, .71, .634, a, -5.66, 0, 0x8a8184, LOOK.matte, .051)
    for (let i = 0; i < 8; i++) b.box(.349, .195, .375, a, -1.31 - i * .521, 0, i % 2 ? RED : WHITE, LOOK.gloss, .008)
    for (let i = -2; i <= 2; i++) {
      b.cyl(.125, .114, .119, side * 4.602, i * .354, .296, i < 0 ? 0x71fdb3 : DASH, LOOK.lamp, 9, { rx: Math.PI / 2 })
    }
  }
  front.position.set(0, 0, .287)
  object.add(b.mesh(), front)
  s.add({ name, at: [x, 6, z], nature: 'bolted', cover: 'street', value: 1100,
    mass: 156, grip: 450, shapes, object, onKnock: t => s.sound.play('fizz', { at: t.home.p }) })
}

export function runway(s: Site) {
  s.goods.of('stunt strip', markings, [x, 0, 0])
  gantry(s, start - 12.23, sign(['STUNT DOUBLE', 'CLEAR  ' + goal + ' m'], 8.23, 1.634, blue), 'Stunt gate')
  const display = notice(['LANDING', '–  –  m'], 8.42, 1.605, warm)
  gantry(s, end + 6.2, display.face(), 'Long jump scoreboard')
  for (const e of [-1, 1]) {
    for (let i = 0; i < 4; i++) cone(s, [x + e * (half - .057), lip + run + 1.41 + 4.23 * i])
    for (const d of [3, 8, 13, 18, 23, 28]) cushion(s, x + e * (lane + .361), lip - d)
  }
  for (let i = -3; i <= 3; i++) cushion(s, x + i * 1.011, end + .64)
  for (let i = -2.5; i <= 2.5; i++) cushion(s, x + i * 1.011, end + 1.56)
  return display
}
