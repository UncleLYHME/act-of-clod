import * as THREE from 'three'
import { Batch, prototype } from '../../gfx/batch.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'
import { GRAVITY } from '../../physics/physics.ts'
import type { Site } from '../context.ts'

const SOFT: Look = [.94, .06, .082, 0]
const PAD = 0xffce93, STITCH = 0x463033, WHITE = 0xfff4d9
const { PI } = Math

/** From the loop at the top of the head down. The paws, ears, buttons
 * and bow are sewn on separately, with the nose in front of the fur. */
export function bear(coat: number, scarf: number) {
  return prototype('prize' + coat + '-' + scarf, b => {
    const face = (x: number, y: number, z: number, r: number, color: number, sx = 1, sy = 1, tilt = 0) =>
      b.ball(r, x, y, z, color, SOFT, { s: [sx, sy, 1], rz: tilt })
    b.ring(.038, .008, 0, .013, 0, 0xba8433, LOOK.metal, {}, 13)
    face(0, -.549, .015, .194, coat, 1.07, 1.22)
    face(0, -.555, -.116, .112, PAD, 1.16, 1.4)
    for (const e of [-1, 1]) {
      face(.242 * e, -.489, -.019, .091, coat, 1.08, 1.86, .627 * e)
      face(.179 * e, -.717, -.058, .112, coat, 1.1, 1.28, e * .26)
      face(.184 * e, -.72, -.14, .046, PAD, 1.55, 1.89, e * .26)
      face(.188 * e, -.104, .013, .103, coat, 1.01, 1.01)
      face(.191 * e, -.104, -.049, .051, 0xf59c74, 1.21, 1.23)
    }
    face(0, -.236, -.016, .212, coat, 1.237, 1.035)
    face(0, -.29, -.177, .092, WHITE, 1.337, 1)
    face(0, -.262, -.264, .035, STITCH, 1.479, .846)
    b.cyl(.005, .005, .048, 0, -.296, -.269, STITCH, LOOK.matte, 6)
    for (const e of [-1, 1]) {
      b.ball(.026, .103 * e, -.214, -.21, 0x311e24, LOOK.gloss)
      b.gem(.009, 1, .103 * e + .006, -.202, -.232, WHITE, LOOK.glow)
      b.pipe([[0, -.315, -.268], [.031 * e, -.329, -.262], [.066 * e, -.316, -.252]], .005, STITCH, LOOK.matte, 5)
      b.cyl(.054, .016, .083, .063 * e, -.447, -.186, scarf, LOOK.gloss, 11, { rz: -e * PI / 2 })
      b.box(.037, .1, .02, e * .043, -.496, -.217, scarf, LOOK.paint, .008, { rz: e * .45 })
    }
    b.ball(.036, 0, -.447, -.202, scarf, LOOK.gloss)
  })
}

export function rosette(b: Batch, x: number, y: number, z: number, size: number) {
  b.at(x, y, z, 0, () => {
    b.cyl(.89, .89, .12, 0, 0, 0, 0xbd6927, LOOK.metal, 24, { rx: PI / 2 })
    b.cyl(.785, .785, .051, 0, 0, -.077, 0xffc041, LOOK.gloss, 24, { rx: PI / 2 })
    b.cyl(.688, .688, .059, 0, 0, -.1, 0x113553, LOOK.paint, 24, { rx: PI / 2 })
    for (let i = 0; i < 5; i++) {
      const a = i * 2 * PI / 5
      b.cyl(.024, .234, .525, -.347 * Math.sin(a), .347 * Math.cos(a), -.149, 0xffdf86, LOOK.glow, 4,
        { rz: a, s: [1, 1, .25] })
    }
  }, size)
}

/** A short pendulum suspended from the canopy. The hook lets go
 * for a winner, leaving a real, loose toy outside the booth. */
export function prize(s: Site, x: number, z: number, side: number) {
  const anchor = new THREE.Vector3(x + 2.593 * side, 3.315, z + .181)
  const middle = new THREE.Vector3(x, anchor.y, z + 2.068)
  const length = 1.677, loop = .591
  const stop = new Batch().box(.242, .112, .212, 0, -.045, 0, 0x243748, LOOK.metal, .021)
    .cyl(.082, .082, .043, 0, -.122, 0, 0xffbb33, LOOK.metal, 10).mesh()
  stop.position.copy(anchor)
  const girder = new Batch().box(anchor.distanceTo(middle) + .129, .086, .127, 0, 0, 0, 0xba8335, LOOK.metal, .012).mesh()
  girder.position.lerpVectors(anchor, middle, .5)
  girder.rotation.y = side * Math.atan2(middle.z - anchor.z, 2.593)
  s.scene.add(girder, stop)
  const hook = new Batch().cyl(.012, .012, length - loop, 0, -(length - loop) / 2, 0, 0xffc445, LOOK.metal, 7)
    .ring(.035, .007, 0, -length + loop, 0, 0xe7992b, LOOK.metal, { ry: PI / 2 }, 12).mesh()
  hook.position.copy(anchor)
  s.scene.add(hook)
  const toy = bear(side < 0 ? 0xbb6631 : 0xa56952, 0x245598)
  toy.scale.setScalar(1.25)
  toy.position.y = loop
  const hanger = new THREE.Group()
  hanger.add(toy)
  const p = new THREE.Vector3()
  let a = 0, speed = 0, travel = -1, along = 0
  const squeak = () => s.sound.play('squeak', { at: t.body.translation() })
  const t = s.add({
    name: 'Prize bear', nature: 'moved', object: hanger, mass: 1.1, grip: 69, bounce: .33,
    cover: 'contents', value: 175, at: [anchor.x, anchor.y - length, anchor.z],
    shapes: [{ kind: 'ball', r: .293, at: [0, .288, 0] }, { kind: 'ball', r: .251, at: [0, -.136, 0] },
      { kind: 'box', half: [.315, .1, .143], at: [0, -.325, -.065] }],
    onSmack: (_, hit) => {
      if (t.state === 'home') speed = Math.min(1.126, speed + hit.v.z * .194)
      squeak()
    },
    onStrike: () => { squeak(); return 0 },
    onReset: () => {
      a = speed = 0
      travel = -1
      hook.position.copy(anchor)
      stop.position.copy(anchor)
      hook.scale.y = 1
      hook.rotation.set(0, 0, 0)
    },
  })
  const { body } = t
  return {
    t,
    deliver(lane: number): boolean {
      if (t.state !== 'home' || travel >= 0) return false
      // Run the prize over the winning lane, even from the other
      // end of the gantry on a repeat win.
      along = THREE.MathUtils.clamp(1 - (lane - x) * side / 2.593, 0, 2)
      travel = 0
      s.sound.play('roller', { at: anchor })
      return true
    },
    step(h: number): void {
      if (t.state !== 'home') {
        hook.scale.y = Math.max(.084, hook.scale.y - h * 2.76)
        return
      }
      if (travel >= 0) {
        travel += h
        const slide = .39 + along * .526
        const d = along * THREE.MathUtils.smoothstep(travel, 0, slide)
        stop.position.lerpVectors(anchor, middle, 1 - Math.abs(1 - d))
        if (d > 1) stop.position.x = 2 * x - stop.position.x
        hook.position.copy(stop.position)
        if (travel >= slide + .579) {
          t.loosen()
          body.setLinvel({ x: side * 1.834, y: 2.836, z: -4.931 }, true)
          body.setAngvel({ x: -5.788, y: 1.313, z: -.796 * side }, true)
          squeak()
          return
        }
      }
      speed += h * (Math.sin(s.time * 1.428 + side) * .183 - GRAVITY / length * Math.sin(a) - speed * 1.726)
      a += h * speed
      hook.rotation.x = -a
      p.set(0, -length, 0).applyQuaternion(hook.quaternion).add(hook.position)
      t.before.copy(p).sub(body.translation()).multiplyScalar(1 / h)
      body.setNextKinematicTranslation(p)
      body.setNextKinematicRotation(hook.quaternion)
    },
  }
}
