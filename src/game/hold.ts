import * as THREE from 'three'
import type { Limbo } from '../ui/hold.ts'
import type { Sound } from '../audio/sound.ts'
import type { Hud } from '../ui/hud.ts'
import type { Game } from './game.ts'

interface Room { camera: THREE.Camera; hud: Hud; sound: Sound }

const AT = new THREE.Vector3(), LOOK = new THREE.Vector3(), STILL = new THREE.Vector3()

/** Orbit a paused launch. Maps, indoor views and the calm setting keep the shot still. */
export class Hold {
  private readonly game: Game
  private readonly in: Room
  private back: (() => void) | null = null
  private angle = 0
  private t = 0

  constructor(game: Game, room: Room) {
    this.game = game
    this.in = room
  }

  start(map = false): Limbo {
    const { game } = this, { rig, state, sling } = game, { camera, hud, sound } = this.in, at = game.ragdoll.position(AT), fling = state.kind === 'flight' ? state.fling : null
    fling?.foot?.drive.intent.clear()
    const cabin = fling?.foot ? game.town.wheel.inside(game.walker.pos) : fling?.strolling && game.town.wheel.cabin(at, camera.position)
    const still = map || rig.calm || rig.driverView.override || cabin || game.guide.recovery.active ||
      (fling?.foot && (game.guide.inside || game.guide.tower))
    this.back = still ? null : rig.bookmark()
    this.t = 0
    sound.hold(true)
    hud.show(false)
    if (this.back) rig.aside(-0.2)
    if (fling) this.angle = Math.atan2(camera.position.x - at.x, camera.position.z - at.z)
    else if (this.back) {
      // nobody has seen their face yet
      const dir = sling.direction(LOOK)
      this.angle = Math.atan2(dir.x, dir.z) + 0.35
      rig.cut(new THREE.Vector3(at.x + Math.sin(this.angle) * 4.6, at.y + 0.6, at.z + Math.cos(this.angle) * 4.6), at)
    }
    const again = game.mode.id === 'roam' ? 'roam' : fling?.strolling ? 'sling'
      : !game.mode.keepsDamage ? 'retry' : fling ? 'settle' : 'aim'
    const doing = fling?.foot?.drive.car ? 'driving' : fling?.foot ? 'walking' : fling ? 'flying' : 'sitting'
    return { doing, height: Math.max(0, at.y), total: fling?.claim.total ?? 0, again }
  }

  update(dt: number): void {
    if (this.back && !this.game.rig.calm) this.orbit(dt)
    this.in.sound.update({ speed: 0, pull: 0, slow: 1, ear: this.in.camera.matrixWorld.elements })
  }

  private orbit(dt: number): void {
    const { game } = this, { rig } = game, at = game.ragdoll.position(AT), room = game.town.outlook(at)
    this.t += dt
    if (room) rig.follow(at, STILL, { x: 0, y: 0 }, dt, room)
    else {
      const sway = game.state.kind === 'aim' ? Math.sin(this.t * 0.35) * 0.5 : this.t * 0.22
      rig.orbit(at, 4.4, 1.1, this.angle + sway, dt, 3, 48)
    }
  }

  /** Back to exactly where the camera was. */
  stop(): void {
    this.back?.()
    this.back = null
    this.in.sound.hold(false)
    this.in.hud.show(true)
  }
}
