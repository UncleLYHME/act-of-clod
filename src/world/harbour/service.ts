import * as THREE from 'three'
import { prototype } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { sign } from '../../gfx/signs.ts'
import type { Site } from '../context.ts'
import { COUNTER } from './arcade.ts'

/** Press the service bell down to its stop. The hammer strikes while
 * the spring is still compressed, then the plunger rebounds. */
export function service(s: Site, x: number, call: (at: THREE.Vector3) => void) {
  const brass = 0xffb635
  const bell = prototype('service', b => {
    b.cyl(.162, .179, .066, 0, .033, 0, 0x3a2331, LOOK.rubber, 14)
    b.spin([[.154, .063], [.156, .098], [.139, .161], [.089, .205], [.031, .218], [0, .218]], 0, 0, 0, brass, LOOK.metal, 18)
    b.cyl(.16, .16, .015, 0, .078, 0, 0xffe198, LOOK.gloss, 18)
    b.cyl(.034, .044, .036, 0, .22, 0, 0x73422d, LOOK.metal, 10)
  })
  const key = prototype('desk-bell-push', b => {
    b.cyl(.019, .018, .084, 0, .25, 0, 0x7c5835, LOOK.metal, 8)
    b.cyl(.071, .071, .041, 0, .309, 0, 0xe93a22, LOOK.gloss, 12)
  })
  const label = sign(['SERVICE'], .528, .173, { ink: '#ffedb2', bg: '#182f3f', res: 242 })
  label.position.set(0, -.246, .219)
  bell.add(key, label)
  bell.userData.stir = 0
  let time = 1
  const press = () => {
    if (time > .38) time = 0
    return 0
  }
  const thing = s.add({ name: 'Service bell', at: [x, 1.09, COUNTER + .373], nature: 'fixed', cover: 'contents', value: 65, object: bell,
    shapes: [{ kind: 'post', r: .154, h: .205, at: [0, .102, 0] }, { kind: 'post', r: .062, h: .122, at: [0, .266, 0] }],
    onSmack: press, onStrike: press, onReset: () => { time = 1; key.position.y = 0; bell.userData.stir++ },
  })
  return { thing, step(h: number): void {
    if (time > .38) return
    const before = time
    time += h
    if (before < .048 && time >= .048) {
      const at = thing.home.p.clone().setY(1.37)
      s.sound.play('ding', { at })
      call(at)
    }
    const t = time - .048
    key.position.y = time >= .38 ? 0 : t < 0 ? -.047 * (time / .048) : -.047 * Math.exp(-t * 18) * Math.cos(t * 52)
    bell.userData.stir++
  } }
}
