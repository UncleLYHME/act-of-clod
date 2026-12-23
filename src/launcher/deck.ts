import { RAPIER, UNDERFOOT, type Physics } from '../physics/physics.ts'
import { FORK, REST, ROOF } from './sling.ts'

/** What the sling stands on, for people who have got off it. Nobody who is being thrown touches any of this. */
export class Deck {
  private readonly body

  constructor(physics: Physics) {
    const { world } = physics, { ColliderDesc: C } = RAPIER
    this.body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(REST.x, ROOF, REST.z))
    const add = (c: InstanceType<typeof C>): void => { world.createCollider(c.setCollisionGroups(UNDERFOOT), this.body) }
    add(C.cylinder(0.095, 3.4).setTranslation(0, 0.095, 0))
    for (const e of [-1, 1]) add(C.cylinder(1.9, 0.24).setTranslation(e * FORK.x, 1.95, FORK.z - REST.z))
    // the ruler between them, and the cushion
    add(C.cuboid(FORK.x + 0.45, 0.15, 0.06).setTranslation(0, 0.95, FORK.z - REST.z - 0.2))
    this.body.setEnabled(false)
  }

  /** Only there while somebody is walking. Turned the way the sling is. */
  lay(yaw: number | null): void {
    this.body.setEnabled(yaw !== null)
    if (yaw !== null) this.body.setRotation({ x: 0, y: Math.sin(-yaw / 2), z: 0, w: Math.cos(-yaw / 2) }, true)
  }
}
