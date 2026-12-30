import * as THREE from 'three'
import type { Lighter } from '../../actor/lighter.ts'
import type { Ragdoll } from '../../actor/ragdoll.ts'
import { HAND_DROP } from '../../actor/reach.ts'
import { prototype } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { fuseGlow } from '../red-cable.ts'

/** The lid pivots at the back of the case. The flame stands up even
 * as the wrist tips over. A flash at the wheel lasts only a flick. */
export class Pocket {
  readonly body = prototype('pocket lighter', b => {
    b.box(.085, .169, .075, 0, .012, 0, 0xdb3629, LOOK.gloss, .017)
      .box(.089, .018, .077, 0, .071, 0, 0xffb636, LOOK.metal, .006)
      .box(.066, .067, .055, 0, .125, .006, 0xefe2cb, LOOK.metal, .007)
      .cyl(.025, .025, .061, 0, .127, -.028, 0x524855, LOOK.metal, 10, { rz: Math.PI / 2 })
    for (const side of [-1, 1]) for (const z of [-.006, .012, .025]) {
      b.cyl(.005, .005, .004, side * .033, .141, z, 0x483642, LOOK.matte, 7, { rz: Math.PI / 2 })
    }
  })
  private readonly lid = prototype('lighter lid', b => {
    b.box(.086, .069, .075, 0, .034, .038, 0xe44332, LOOK.gloss, .013)
      .cyl(.012, .012, .076, 0, 0, 0, 0xffb536, LOOK.metal, 9, { rz: Math.PI / 2 })
  })
  private readonly flame = prototype('lighter flame', b => {
    b.spin([[0, 0], [.023, .008], [.036, .04], [.024, .076], [0, .146]], 0, 0, 0, 0xff7114, LOOK.glow, 10)
    b.ball(.028, 0, .031, .002, 0xffed85, LOOK.glow, { s: [1.22, 1.48, 1.21] })
  })
  private readonly glow = fuseGlow(.188)

  constructor(scene: THREE.Scene) {
    scene.add(this.body)
    this.lid.position.set(0, .097, -.038)
    this.body.add(this.lid, this.flame, this.glow)
    this.body.visible = false
    this.flame.castShadow = this.flame.receiveShadow = false
  }

  draw(doll: Ragdoll, lighter?: Lighter): void {
    this.body.visible = !!lighter?.drawn
    if (!lighter?.drawn) return
    const { hand, flick, time, burning } = lighter
    const fore = doll.limbs[`fore${hand.side}`].body
    this.body.position.set(0, -HAND_DROP, 0).applyQuaternion(fore.rotation()).add(fore.translation())
    this.body.quaternion.copy(lighter.frame)
    this.lid.rotation.x = -2.23 * lighter.lid
    this.flame.position.set(0, .156, 0)
    this.flame.visible = burning
    this.flame.quaternion.copy(lighter.frame).invert()
    this.flame.rotateZ(.18 * Math.sin(time * 33))
    this.flame.scale.y = .93 + .17 * Math.sin(time * 47)
    this.glow.visible = burning || flick > .21
    this.glow.position.copy(this.flame.position)
  }
}
