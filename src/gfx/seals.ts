import * as THREE from 'three'
import type { Guide } from '../game/guide.ts'
import { plateOffset } from '../world/interiors.ts'
import type { Suite } from '../world/shell.ts'
import { Batch } from './batch.ts'
import { LOOK, surface } from './surface.ts'

const INK = 0x162947, GOLD = 0xffc539

/** An enamel stamp below a room number, or beside the green exit plate. */
function seal(pinned: boolean): THREE.BufferGeometry {
  const b = new Batch()
  const disc = (r: number, z: number, color: number) =>
    b.cyl(r, r, 0.008, 0, 0, z, color, LOOK.glow, 24, { rx: Math.PI / 2 })
  disc(0.131, 0, INK)
  disc(0.119, 0.006, pinned ? GOLD : 0xffedbc)
  if (pinned) {
    const star = new THREE.Shape()
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5, r = i % 2 ? 0.044 : 0.1
      if (!i) star.moveTo(0, r)
      else star.lineTo(r * Math.sin(a), r * Math.cos(a))
    }
    b.put(new THREE.ShapeGeometry(star), INK, LOOK.paint, 0, 0, 0.013)
  } else {
    disc(0.106, 0.012, 0x0a835f)
    b.box(0.036, 0.083, 0.009, -0.042, -0.018, 0.019, 0xfff6d4, LOOK.glow, 0, { rz: 0.78 })
    b.box(0.036, 0.135, 0.009, 0.023, 0, 0.019, 0xfff6d4, LOOK.glow, 0, { rz: -0.68 })
  }
  return b.bake()
}

/** Share the floor plan's checklist. Only the current landing needs any signs. */
export class Seals {
  private readonly mounts = new WeakMap<Suite, THREE.Matrix4>()
  readonly checks: THREE.InstancedMesh
  readonly star = new THREE.Mesh(seal(true), surface())

  constructor(scene: THREE.Scene, guide: Guide) {
    const most = Math.max(1, ...guide.addresses.flatMap(a => a.floors.map(f => f.rooms.length)))
    this.checks = new THREE.InstancedMesh(seal(false), surface(), most)
    this.checks.frustumCulled = false
    this.checks.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.star.matrixAutoUpdate = false
    this.checks.visible = this.star.visible = false
    scene.add(this.checks, this.star)
  }

  private mount(room: Suite): THREE.Matrix4 {
    const made = this.mounts.get(room)
    if (made) return made
    const offset = room.through ? 0.676 : plateOffset(room.w)
    const x = room.doorX + (room.front ? -offset : offset)
    const p = room.spot(x, room.front ? room.deep + 0.073 : -0.073)
    p.y += room.through ? 1.83 : 0.366
    const frame = new THREE.Matrix4().makeRotationY(room.yaw + (room.front ? Math.PI : 0)).setPosition(p)
    this.mounts.set(room, frame)
    return frame
  }

  draw(g: Guide | null): void {
    const { checks, star } = this
    checks.count = 0
    star.visible = checks.visible = false
    const floor = g?.inside && g.here?.floors[g.inside.level]
    if (!g || !floor) return
    for (const room of floor.rooms) {
      if (room.lost || !room.partition?.up) continue
      if (room === g.room) {
        star.visible = true
        star.matrix.copy(this.mount(room))
        star.matrixWorldNeedsUpdate = true
      } else if (g.inspections.has(room)) checks.setMatrixAt(checks.count++, this.mount(room))
    }
    if (checks.count) {
      checks.visible = true
      checks.instanceMatrix.needsUpdate = true
    }
  }
}
