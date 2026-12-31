import * as THREE from 'three'
import { prototype } from '../../gfx/batch.ts'
import { sign } from '../../gfx/signs.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Site } from '../context.ts'
import { flag } from '../flag.ts'
import { LOOP } from '../layout.ts'
import type { Yards } from '../streets/yards.ts'
import { STANDS, type Bay } from './bays.ts'
import { CREAM, MINT, NAVY, ROSE, cornet } from './cornet.ts'

/** A roadside roundel, with the name of the stop on the kerb side.
 * The projecting cone and the pennant can be seen along the street. */
function roundel(s: Site, bay: Bay): void {
  const p = bay.point(4.396, 1.963)
  const root = new THREE.Group()
  root.add(prototype('ices stand', b => {
    b.cyl(.061, .071, 3.51, 0, .232, 0, MINT, LOOK.metal, 11)
      .cyl(.133, .189, .51, 0, -1.196, 0, NAVY, LOOK.metal, 12)
      .cyl(.208, .227, .101, 0, -1.45, 0, NAVY, LOOK.metal, 12)
      .cyl(.087, .113, .052, 0, -.917, 0, CREAM, LOOK.metal, 11)
      .ball(.11, 0, 2.003, 0, 0xffb13c, LOOK.gloss)
      .cyl(.666, .666, .144, 0, .843, 0, ROSE, LOOK.gloss, 28, { rx: Math.PI / 2 })
      .box(1.581, .39, .115, 0, -.023, 0, NAVY, LOOK.gloss, .041)
    for (const e of [-1, 1]) {
      b.ring(.593, .024, 0, .843, e * .078, CREAM, LOOK.gloss, {}, 28)
      b.at(0, .369, e * .119, e < 0 ? Math.PI : 0, () => cornet(b, false), .842)
    }
  }))
  for (const e of [-1, 1]) {
    const line = sign([bay.name.toUpperCase()], 1.489, .313,
      { bg: '#193855', ink: '#fff1d1', border: '#5fdac4', backlit: true, res: 210 })
    line.position.set(0, -.021, e * .067)
    line.rotation.y = e < 0 ? Math.PI : 0
    root.add(line)
  }
  const silk = flag(1.061, .463, ROSE, p.x, .876)
  silk.position.set(.026, 1.684, 0)
  root.add(silk)
  s.add({ name: bay.name + ' ice cream stop', nature: 'bolted', grip: 25, cover: 'street', mass: 27, value: 190,
    at: [p.x, 1.518, p.z], ry: bay.yaw - 1.048, object: root,
    shapes: [{ kind: 'post', r: .103, h: 3.406, at: [0, .204, 0] },
      { kind: 'box', half: [.76, .192, .072], at: [0, -.01, 0] },
      { kind: 'ball', r: .59, at: [0, .847, 0] }],
    debris: { bit: 'crumb', color: [MINT, ROSE, CREAM], n: 7 },
    onKnock: t => s.sound.play('clatter', { at: t.home.p, k: .61 }) })
}

/** Mark the lay-by from both approaches and continue the pavement
 * behind it, leaving a through path between the queue and the trees. */
export function stands(s: Site, y: Yards): void {
  for (const bay of STANDS) {
    const across = Math.abs(Math.sin(bay.yaw)) > .5
    const apron = bay.street ? 1.97 : across ? Math.max(LOOP.north - bay.z, bay.z - LOOP.south) - LOOP.half : Math.abs(bay.x) - LOOP.x - LOOP.half
    const centre = bay.point((1.866 - apron) / 2, 0)
    const width = apron + 1.866
    y.flags(centre.x, centre.z, across ? 10.44 : width, across ? width : 10.44, 0x776971, LOOK.asphalt, .021)
    const kerb = bay.point(3.762, 0)
    y.flags(kerb.x, kerb.z, across ? 10.44 : 3.8, across ? 3.8 : 10.44, 0xe0c3a1, LOOK.paving, .024)
    const b = s.scenery
    b.at(bay.x, 0, bay.z, bay.yaw, () => {
      b.box(.089, .013, 10.421, 1.88, .028, 0, CREAM, LOOK.matte, 0)
      for (const e of [-1, 1]) {
        b.box(.194, .014, 9.16, 1.535 * e, .026, 0, ROSE, LOOK.matte, 0)
          .box(3.234, .017, .179, 0, .027, 4.49 * e, ROSE, LOOK.matte, 0)
        for (const k of [-1, 1])
          b.box(.121, .015, .804, 1.349 * e, .028, 3.932 * k, CREAM, LOOK.matte, 0)
            .box(.732, .016, .126, 1.041 * e, .03, 4.264 * k, CREAM, LOOK.matte, 0)
      }
    })
    roundel(s, bay)
  }
}
