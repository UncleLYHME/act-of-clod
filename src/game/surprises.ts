import * as THREE from 'three'
import type { Sound } from '../audio/sound.ts'
import type { Particles } from '../gfx/particles.ts'
import type { Physics } from '../physics/physics.ts'
import type { Town } from '../world/town.ts'
import type { Fling } from './fling.ts'

interface Stage {
  town: Town
  physics: Physics
  particles: Particles
  sound: Sound
  fling: Fling
}

/** What each secret does when somebody falls into it. `out` points at the street. */
export function surprise(id: string, at: THREE.Vector3, out: THREE.Vector3, s: Stage): void {
  const { town, particles, sound, fling, physics } = s
  const later = (t: number, act: () => void): void => town.later(t, () => { if (!fling.done) act() })
  const near = (name: string): void => {
    for (const t of physics.things) if (t.name === name && t.state !== 'gone' && t.home.p.distanceTo(at) < 7) {
      t.body.setLinvel({ x: (Math.random() - 0.5) * 9 + out.x * 5, y: 5 + Math.random() * 5, z: (Math.random() - 0.5) * 9 + out.z * 5 }, true)
      t.body.setAngvel({ x: Math.random() * 9, y: 4, z: Math.random() * 9 }, true)
    }
  }
  switch (id) {
    case 'disco':
      sound.play('disco', { at })
      for (let i = 0; i < 16; i++) later(i * 0.2, () => particles.burst('star', at, { n: 9, speed: 7, size: 0.13, life: 0.9, color: [0xf08aa5, 0x5fc0d0, 0xf2c23a, 0x9f6fd0], spread: 1.6 }))
      later(1.5, () => sound.play('disco', { at }))
      break
    case 'cats':
      for (let i = 0; i < 5; i++) later(0.05 + i * 0.5, () => { near('Cat'); sound.play('meow', { at }); if (i % 2) sound.play('meow', { at }) })
      break
    case 'shark':
      later(0.5, () => {
        sound.play('slap', { at })
        sound.play('splash', { at })
        particles.burst('crumb', at, { n: 40, speed: 7, size: 0.12, life: 1.4, color: [0x8fc6d8, 0xd5eef2], spread: 0.8 })
        fling.throwOut(new THREE.Vector3(out.x * 19, 8, out.z * 19), 'Bitten, in the bath', 1800)
      })
      break
    case 'press':
      for (let i = 0; i < 20; i++) later(i * 0.2, () => particles.burst('cash', at, { n: 9, speed: 8, size: 0.14, life: 4, color: [0x7fb069, 0x9fc98a], spread: 0.8, push: { x: 0, y: 3, z: 0 } }))
      for (let i = 0; i < 4; i++) later(0.4 + i * 0.6, () => { sound.play('cash', { at }); fling.bonus('Fresh banknotes', 1200) })
      break
    case 'tnt':
      sound.play('fizz', { at })
      later(0.9, () => fling.explode(at.clone().setY(at.y - 1), 1.05))
      break
    case 'ducks':
      for (let i = 0; i < 7; i++) later(i * 0.3, () => { near('Disciple'); sound.play('quack', { at }) })
      later(0.6, () => fling.bonus('Worshipped, briefly', 1500))
      break
    case 'saucer':
      sound.play('warble', { at })
      for (let i = 0; i < 8; i++) later(i * 0.1, () => particles.burst('star', at, { n: 12, speed: 5, size: 0.14, life: 0.8, color: [0x8fe3a8, 0x5fc0d0], push: { x: 0, y: 9, z: 0 } }))
      later(0.9, () => {
        fling.teleport(new THREE.Vector3(6, 40, -52), new THREE.Vector3(0, 3, -5))
        fling.bonus('Abducted, returned unopened', 2500)
      })
      break
    case 'model':
      later(0.6, () => { sound.play('twang', { k: 0.4, at }); fling.throwOut(new THREE.Vector3(out.x * 27, 13, out.z * 27), 'Flung again, smaller sling', 1200) })
      break
    case 'goose':
      sound.play('honk', { at })
      later(0.3, () => {
        town.grudges.provoke(at.clone().addScaledVector(out, 7), 'goose')
        fling.throwOut(new THREE.Vector3(out.x * 13, 6, out.z * 13), 'Shown the window', 600)
      })
      break
    default: break
  }
}
