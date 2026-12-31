import * as THREE from 'three'
import type { Sound } from '../audio/sound.ts'
import type { Contact } from '../gfx/contact.ts'
import type { Thing } from '../physics/thing.ts'
import type { Hud } from '../ui/hud.ts'
import { Flatbed, UNLOAD } from '../world/garage/flatbed.ts'
import type { Garage } from '../world/garage/locations.ts'
import type { Game } from './game.ts'

interface Shot { camera: THREE.PerspectiveCamera; sound: Sound; contact: Contact; hud: Hud }
const cues = [
  [0, 'hydraulics', .92], [1.02, 'clink', .87], [1.26, 'hydraulics', .68],
  [2.31, 'clatter', .42], [2.86, 'clink', .67],
] as const

/** The map cuts to the insured car being winched down at the shop.
 * Leave the solver paused during the cutaway. The bed and wheels move
 * together on screen without sweeping a collider across the town. */
export class Recovery {
  offer?: Thing
  private load?: Thing
  private destination?: Garage
  private truck?: Flatbed
  private back?: () => void
  private age = 0

  get active(): boolean { return !!this.load }

  call(t: Thing, destination: Garage): void {
    if (t !== this.offer || this.active) return
    this.destination = destination
    this.load = t
    this.age = 0
  }

  reset(): void {
    this.load?.spec.collision?.springLoad(1)
    this.load?.sync()
    this.back?.()
    this.back = undefined
    if (this.truck) this.truck.root.visible = false
    this.load = this.offer = undefined
    this.destination = undefined
  }

  show(game: Game, dt: number, retry: boolean, { camera, sound, contact, hud }: Shot): boolean {
    const { town, rig, state } = game
    const car = this.load, fling = state.kind === 'flight' ? state.fling : null
    // A restart from the pause menu has already finished the walk.
    if (!car || !this.destination || retry || !fling?.foot || fling.done) {
      this.reset()
      hud.show(true)
      return false
    }
    const { x, z } = this.destination
    const { foot } = fling
    if (!this.truck) {
      this.truck = new Flatbed()
      game.scene.add(this.truck.root)
    }
    const truck = this.truck, before = this.age
    if (!this.back) {
      this.back = rig.bookmark()
      rig.forget()
      foot.hook.unhook(car)
      foot.stopGestures()
      foot.doorway.stop()
      car.spec.collision?.springLoad(0)
      game.doll.root.visible = false
      truck.root.position.set(x, 0, z)
      truck.root.visible = true
    }
    hud.show(false)
    this.age += dt
    if (this.age >= UNLOAD) {
      const at = new THREE.Vector3(x, car.spec.axles!.truck ? .84 : .69, z)
      this.back = undefined
      this.reset()
      foot.drive.unload(car, at)
      hud.show(true)
      sound.play('latch', { at })
      return false
    }
    truck.draw(car, this.age, dt, camera, rig.calm)
    town.draw(0, camera)
    contact.draw(game.physics, town, game.walker, game.ragdoll, true, camera.position)
    truck.shade(contact, car)
    game.sky.update(truck.root.position)
    game.climate.draw(dt, camera.position, false)
    sound.update({ speed: 0, pull: 0, slow: 1, ear: camera.matrixWorld.elements, rain: game.climate.noise })
    for (const [at, effect, k] of cues) {
      if (before <= at && this.age > at) sound.play(effect, { at: car.spec.object!.position, k })
    }
    return true
  }
}
