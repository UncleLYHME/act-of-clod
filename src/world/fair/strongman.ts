import * as THREE from 'three'
import { clamp } from '../../core/math.ts'
import { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { notice, sign } from '../../gfx/signs.ts'
import type { Shape } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { GOLD, IVORY, OCEAN, RED } from './wheelwork.ts'
import { STRIKER, Striker } from './striker.ts'

const { x, z, rise, rail, target, marks } = STRIKER
const { PI, abs, hypot } = Math
const PAD = 1.253, SPOT = .863, METER = 2.293, BELL = rail + rise + .148
const STEEL = 0x7992a5, NAVY = 0x152639, RUBBER = 0x372432, GILT = 0xe59223
const out = { rx: Math.PI / 2 }

function board(g: THREE.Group, b: Batch): void {
  b.box(1.242, 4.969, .432, 0, 2.985, .062, OCEAN, LOOK.gloss, .081)
  b.box(1.054, 4.072, .112, 0, 3.002, -.15, NAVY, LOOK.metal, .036)
  b.cyl(.044, .044, 3.891, 0, 3.029, -.377, STEEL, LOOK.metal, 9)
  b.cyl(.173, .18, .164, 0, rail - .189, -.377, RUBBER, LOOK.rubber, 16)
  b.box(1.073, 1.343, .321, 0, 1.827, -.369, RED, LOOK.gloss, .049)
  b.box(1.212, .383, .352, 0, 1.863, -.529, NAVY, LOOK.paint, .051)
  for (const side of [-1, 1]) {
    b.cyl(.037, .037, 3.955, .192 * side, 3.032, -.254, GOLD, LOOK.metal, 7)
    b.box(.129, 4.554, .157, side * .614, 3.131, -.103, RED, LOOK.gloss, .023)
    b.box(.164, 3.7, .205, side * .541, 1.818, .643, 0x335771, LOOK.paint, 0, { rx: -.266 })
    for (let j = 1; j <= marks; j++) {
      const y = rail + j * rise / marks
      b.gem(.067, 1, .614 * side, y, -.197, j > 9 ? 0xb0ff9b : 0xffc355, LOOK.lamp)
      b.box(.256, .023, .05, .356 * side, y - .096, -.208, GILT, LOOK.gloss, 0)
      const name = sign([String(j)], .191, .161,
        { bg: '#16263a', ink: j > 9 ? '#91ff89' : '#ffbc49', backlit: true, res: 194 })
      name.rotation.y = PI
      name.position.set(.367 * side, y, -.21)
      g.add(name)
    }
  }
  b.box(2.21, .68, .216, 0, 5.663, .08, RED, LOOK.gloss, .09)
  for (const side of [-1, 1]) {
    for (let i = -5; i <= 5; i++) b.gem(.048, 0, i * .187, 5.662 + side * .275, -.055, 0xffd67e, LOOK.lamp)
    b.box(.31, .297, .156, side * .994, 5.195, .079, GOLD, LOOK.gloss, .04, { rz: side * .306 })
    b.box(.524, .443, .144, side * .815, 5.271, .085, RED, LOOK.gloss, .058)
    b.box(.21, .34, .183, side * .459, 5.948, .08, GOLD, LOOK.gloss, .03, { rz: side * .591 })
    b.gem(.127, 1, side * .564, 6.094, .08, 0xffdb88, LOOK.lamp)
  }
  b.gem(.337, 1, 0, 5.937, .084, GILT, LOOK.gloss, { s: [.81, 1.047, .31] })
  const title = sign(['HIGH STRIKER'], 1.997, .435, { ink: '#fff1c6', bg: '#c62a32', backlit: true, res: 156 })
  title.rotation.y = PI
  title.position.set(0, 5.656, -.042)
  g.add(title)
}

/** Put the timing strip on the front lip, below the sliding weight.
 * The brass arrow and the white pointer are legible without colour. */
function cabinet(g: THREE.Group, b: Batch): void {
  b.box(2.62, .166, 3.472, 0, .079, -.504, OCEAN, LOOK.paint, .042)
  b.box(2.507, .136, 1.423, 0, .178, .363, GILT, LOOK.gloss, .018)
  b.box(2.208, .975, 1.236, 0, .64, .141, RED, LOOK.gloss, .078)
  b.box(2.338, .092, 1.354, 0, 1.111, .15, GOLD, LOOK.gloss, .018)
  // Leave room for the arm to extend, even when running at the pad.
  b.box(1.677, .486, 1.029, 0, .401, -.924, RED, LOOK.gloss, .041)
  b.box(1.742, .075, 1.045, 0, .655, -.927, GILT, LOOK.metal, .017)
  b.box(1.776, .066, .14, 0, .695, -1.386, RUBBER, LOOK.rubber, .027)
  const label = sign(['SMACK'], 1.546, .347, { bg: '#9b222b', ink: '#fff7d5', border: '#ffc351', backlit: true, res: 121 })
  label.position.set(0, .403, -1.444)
  label.rotation.y = PI
  g.add(label)
  for (const side of [-1, 1]) {
    const u = side * .953
    b.box(.281, 2.342, .332, u, 1.318, -.648, OCEAN, LOOK.gloss, .032)
    b.cyl(.212, .186, .088, u, 2.527, -.646, GILT, LOOK.metal, 12)
    b.gem(.146, 1, u, 2.632, -.647, 0xffdd81, LOOK.lamp)
    for (let i = 0; i < 5; i++) b.box(.289, .167, .345, u, .421 + i * .356, -.648, IVORY, LOOK.paint, .015)
  }
  b.box(2.189, .323, .154, 0, METER, -.827, NAVY, LOOK.gloss, .052)
  for (const e of [-1, 1]) {
    b.box(SPOT * (1 - target), .197, .057, SPOT * (1 + target) / 2 * e, METER, -.911, 0xf74d1f, LOOK.glow, 0)
    for (let i = 1; i <= 6; i++) b.box(.014, i % 3 ? .047 : .1, .025, e * i * .13, METER - .054, -.936, IVORY, LOOK.paint, 0)
    b.box(.104, .107, .05, e * .963, METER, -.916, GOLD, LOOK.gloss, .019, { rz: .785 })
  }
  b.box(SPOT * target * 2, .201, .061, 0, METER, -.911, 0x2cfa69, LOOK.glow, 0)
  b.cyl(.015, .12, .128, 0, METER + .236, -.846, IVORY, LOOK.lamp, 4, { rx: PI })
  b.cyl(.247, .251, .305, 0, PAD, -.67, RUBBER, LOOK.rubber, 18, out)
  b.cyl(.317, .317, .124, 0, PAD, -.85, GILT, LOOK.metal, 20, out)
}

function bell(): THREE.Mesh {
  const b = new Batch()
  b.spin([[.302, .05], [.32, .008], [.395, 0], [.417, .033], [.408, .071],
    [.31, .151], [.254, .302], [.191, .37], [.112, .388], [0, .397]], 0, 0, 0, 0xf1ae35, LOOK.metal, 25)
  b.cyl(.328, .354, .028, 0, .126, 0, IVORY, LOOK.gloss, 22)
  b.cyl(.091, .091, .251, 0, .241, 0, STEEL, LOOK.metal, 11)
  b.gem(.127, 1, 0, .092, 0, GILT, LOOK.metal)
  return b.mesh()
}

export class Strongman {
  private readonly s: Site
  private readonly root = new THREE.Group()
  private readonly run = new Striker()
  private dial = .91
  private hold = 0
  private readonly gong = bell()
  private readonly cap = new Batch().spin([[.232, -.092], [.248, -.054], [.248, .031],
    [.223, .076], [.143, .097], [0, .101]], 0, 0, 0, 0xf6241f, LOOK.gloss, 21, { rx: -PI / 2 }).mesh()
  private readonly puck = new Batch().cyl(.148, .146, .22, 0, 0, 0, RED, LOOK.gloss, 14)
    .cyl(.153, .153, .084, 0, .031, 0, 0xffcc6f, LOOK.lamp, 14).mesh()
  private readonly cursor = new Batch().box(.079, .325, .067, 0, 0, 0, IVORY, LOOK.lamp, .021)
    .box(.023, .207, .018, 0, 0, -.036, NAVY, LOOK.paint, 0).mesh()
  private readonly peak = new Batch().box(.14, .082, .076, -.48, 0, 0, 0xe9f885, LOOK.lamp, .01)
    .box(.14, .082, .076, .48, 0, 0, 0xe9f885, LOOK.lamp, .01).mesh()
  private readonly result = notice(['BEST  0'], .941, .219, { bg: '#153652', ink: '#ffebaa', backlit: true, res: 170 })

  constructor(s: Site) {
    this.s = s
    const g = this.root, b = new Batch()
    board(g, b)
    cabinet(g, b)
    // Keep the score clear of the falling puck.
    const best = this.result.face()
    best.rotation.y = PI
    best.position.set(0, 1.863, -.712)
    g.add(b.mesh(), this.cap, this.gong, this.puck, this.cursor, this.peak, best)
    g.userData.stir = 0
    const shapes: Shape[] = [
      { kind: 'box', half: [1.31, .081, 1.736], at: [0, .081, -.504] },
      { kind: 'box', half: [.879, .282, .524], at: [0, .443, -.927] },
      { kind: 'box', half: [1.106, .488, .618], at: [0, .638, .141] },
      { kind: 'box', half: [.672, 2.478, .282], at: [0, 2.985, .045] },
      { kind: 'box', half: [.581, .172, .232], at: [0, 1.864, -.456] },
      { kind: 'box', half: [1.086, .161, .081], at: [0, METER, -.827] },
      { kind: 'box', half: [1.096, .334, .144], at: [0, 5.663, .051] },
      { kind: 'post', r: .388, h: .36, at: [0, BELL + .18, -.377] },
      // A slightly domed face keeps a hand aimed high or off-centre
      // on the rubber instead of grazing a sharp cylinder rim.
      { kind: 'hull', points: ([[.246, -.92], [.222, -1.04], [.143, -1.061]] as const).flatMap(([r, d]) =>
        Array.from({ length: 16 }, (_, i) => new THREE.Vector3(
          Math.cos(i * PI / 8) * r, PAD + Math.sin(i * PI / 8) * r, d))) },
    ]
    for (const side of [-1, 1]) shapes.push(
      { kind: 'box', half: [.158, 1.19, .194], at: [side * .953, 1.33, -.646] },
      { kind: 'box', half: [.083, 1.85, .102], at: [side * .541, 1.818, .643], rx: -.266 })
    s.add({ name: 'High striker', at: [x, 0, z], nature: 'fixed', object: g, value: 320, cover: 'street', shapes,
      onSmack: (_, hit) => {
        if (hit.at.z > z - .896 || hypot(hit.at.x - x, hit.at.y - PAD) > .282) return
        if (this.hold > 0 && this.run.strike(this.dial)) {
          this.hold = 0
          s.sound.play('latch', { at: hit.at })
          this.result.write(['GO!'])
        }
      },
    })
    this.reset()
  }

  reset(): void {
    this.run.reset()
    this.hold = 0
    this.dial = .91
    this.result.write(['BEST  0'])
    this.draw()
  }

  /** Latch the needle on the input edge. Only a real hand contact
   * can release the weight. Resume the sweep from here on a miss. */
  aim(p: THREE.Vector3): void {
    if (!this.run.busy && abs(p.x - x) < 2.5 && p.z > z - 3.53 && p.z < z && p.y < 2.9) this.hold = .648
  }

  hint(p: THREE.Vector3): string | undefined {
    if (p.y > 2.68 || p.z > z || hypot(p.x - x, p.z - z) > 5.2) return
    const { score, busy, best } = this.run
    if (busy && score) return (score === marks ? 'Bell!' : score + ' / ' + marks) + ' · Best ' + best
    if (busy) return 'High striker'
    return abs(p.x - x) < .334 && p.z > z - 1.816 && p.y < 1.21 ? 'Smack on green' : 'High striker · Face the red pad'
  }

  view(p: THREE.Vector3, yaw: number): number {
    if (p.z > z - .689 || p.y > 2.579 || abs(p.x - x) > 3.4) return 0
    const facing = Math.sin(yaw) * (x - p.x) - Math.cos(yaw) * (z - p.z)
    const d = hypot(x - p.x, z - p.z)
    return clamp(4.852 - d) * clamp((facing / d - .566) * 3)
  }

  step(h: number): void {
    const { s, run } = this
    if (!run.busy) {
      if (this.hold > 0) this.hold -= h
      else this.dial += h
      return
    }
    const before = run.score
    const event = run.step(h)
    if (run.score !== before) this.result.write([run.score === marks ? 'BELL!' : run.score + ' / ' + marks])
    if (!event) return
    const at = new THREE.Vector3(x, rail, z - .377)
    if (event === 'rest') this.result.write(['BEST  ' + run.best])
    if (event === 'fall') s.sound.play('shut', { at, k: .42 })
    if (event !== 'bell') return
    at.y = BELL
    s.sound.play('toll', { at })
    s.particles.burst('paper', at, { n: 37, size: .077, speed: 3.32, life: 1.637,
      color: [RED, GOLD, 0x79daed, IVORY], push: { x: 0, y: 2.689, z: -1.418 } })
    s.events.shout('BELL!', at.clone().setY(BELL - .748))
    if (!s.events.marked('striker')) {
      s.events.mark('striker')
      s.events.reward('Strong arm', 2000)
    }
  }

  draw(): void {
    const { run } = this
    this.gong.position.set(0, BELL + .088 * run.gong, -.377)
    this.gong.rotation.z = run.gong * .167
    this.cap.position.set(0, PAD, -.964 + .071 * run.lever)
    this.puck.position.set(0, rail + run.y, -.377)
    this.peak.position.set(0, rail + rise * run.best / marks, -.262)
    this.peak.visible = !!run.best
    this.cursor.position.set(SPOT * run.pointer(this.dial), METER, -.975)
    this.root.userData.stir++
  }
}
