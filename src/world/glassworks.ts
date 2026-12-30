import * as THREE from 'three'
import { prototype } from '../gfx/batch.ts'
import { glass, LOOK, pane } from '../gfx/surface.ts'
import type { Thing } from '../physics/thing.ts'
import type { Site } from './context.ts'
import { KERB } from './ground.ts'
import { doorLeaf } from './joinery.ts'
import { GLASSWORKS as SHOP } from './layout.ts'
import { shopShell } from './pane-shop.ts'

export const THRESHOLD = SHOP.z + SHOP.halfDepth
export const HALF = 1.35, GRIP = 1.545, HANDLE = -.49, REST = 1.28, CARRY = 1.49
const SHARDS = [0xbfe3ea, 0x8fc6d8, 0xf5fbfa]
const BRASS = 0xf0ac38, IRON = 0x2c475a

/** The same clamp stays on the glass from the rack to the street. */
function sheet(): THREE.Object3D {
  const g = new THREE.Group()
  const light = new THREE.Mesh(pane(new THREE.BoxGeometry(2 * HALF, 2.2, .05)), glass(.36))
  light.material.color.setHex(0xa8dbe6)
  const edge = prototype('sheetEdges', b => {
    for (const e of [-1, 1]) {
      b.box(2.76, .05, .08, 0, e * 1.1, 0, 0x5fa5b5, LOOK.gloss, .008)
      b.box(.05, 2.2, .08, e * 1.36, 0, 0, 0x5fa5b5, LOOK.gloss, .008)
      b.box(.19, .17, .125, e * 1.32, HANDLE, 0, IRON, LOOK.metal, .01)
      b.box(.15, .072, .075, e * 1.46, HANDLE, 0, BRASS, LOOK.metal, .01)
      b.cyl(.038, .038, .852, e * GRIP, HANDLE, 0, BRASS, LOOK.metal, 9, { rx: Math.PI / 2 })
      for (const side of [-1, 1]) {
        b.cyl(.044, .044, .28, e * GRIP, HANDLE, side * .272, IRON, LOOK.rubber, 9, { rx: Math.PI / 2 })
        b.box(.62, .065, .006, -.5, .35, .03 * side, 0xfff2cd, LOOK.matte, 0, { rz: e * .81 })
      }
    }
  })
  g.add(light, edge)
  return g
}

// A slot supports the pane. Once lifted it gives way to passing traffic
// without acting as an immovable wall across both lanes.
export function supported(t: Thing, resting: boolean): void {
  t.spec.solidGlass = resting
  t.spec.mark = resting ? undefined : 'pane'
  for (const c of t.colliders) c.setSensor(!resting)
}

export function plate(s: Site, x?: number): Thing {
  const stock = x !== undefined
  return s.add({
    name: 'Very large pane', cover: 'glass', value: 2600, nature: 'moved', offstage: !stock, unseen: true,
    shatters: true, solidGlass: stock, at: stock ? [x, KERB + REST, SHOP.z] : [0, CARRY, 21], ry: stock ? -Math.PI / 2 : 0,
    mass: 30, mark: stock ? undefined : 'pane', shapes: [{ kind: 'box', half: [HALF, 1.1, .043] }],
    debris: { bit: 'shard', color: SHARDS, n: 70 }, object: sheet(),
    onReset: stock ? t => supported(t, true) : undefined,
  })
}

function spill(site: Site, panes: Thing[]): void {
  let noise = false
  for (const t of panes) {
    if (t.state === 'gone' || !t.spec.solidGlass) continue
    t.remove()
    site.events.smashed(t, t.home.p)
    site.particles.burst('shard', t.home.p, { n: 19, speed: 3, size: .14, life: 1.5, color: SHARDS, spread: 1 })
    if (!noise) site.sound.play('glass', { at: t.home.p })
    noise = true
  }
}

export class Bay {
  readonly x: number
  readonly door: Thing
  readonly rack: Thing
  readonly panes: Thing[]
  private shake = 0
  private readonly frame: THREE.Object3D

  constructor(s: Site, side: 1 | -1) {
    this.x = SHOP.x + side * SHOP.aisle
    this.door = s.add({
      name: 'Glassworks door', nature: 'bolted', value: 285, cover: 'building',
      at: [this.x, KERB + SHOP.height / 2 + .01, THRESHOLD], mass: 28, grip: 73,
      tally: { what: 'doors', id: side < 0 ? -10 : -11 },
      shapes: [{ kind: 'box', half: [SHOP.door, SHOP.height / 2, .055] }],
      debris: { bit: 'crumb', color: [0x326965, 0xe8b257], n: 16 },
      object: prototype('glassworksDoor', b => doorLeaf(b, SHOP.door * 2, SHOP.height, 1, true)),
    })
    this.panes = [2.51, 3.41].map(dx => plate(s, SHOP.x + side * dx))
    this.frame = prototype('glassRack', b => {
      b.box(1.54, .12, 2.56, .09, .06, 0, IRON, LOOK.metal, .014)
      for (const e of [-1, 1]) {
        b.box(1.52, .056, .23, .09, .13, e * 1.1, 0xc9894d, LOOK.wood, .012)
        b.box(.094, 2, .091, .81, 1, e * .98, BRASS, LOOK.metal, .012)
        b.box(.092, .089, 2.03, .81, 1.02 + e * .86, 0, 0xb66930, LOOK.metal, .01)
        b.box(.039, .131, 2.5, .09 + .75 * e, .127, 0, BRASS, LOOK.metal, .005)
        for (const x of [-.45, .45]) b.box(.153, .03, .216, x, .158, e * 1.1, 0x312e35, LOOK.rubber, .005)
      }
    })
    const nudge = (t: Thing) => {
      if (t.state !== 'home') return
      this.shake = .69
      s.sound.play('creak', { at: t.home.p, k: .6 })
    }
    this.rack = s.add({
      name: 'Glaziers’ rack', cover: 'street', nature: 'bolted', value: 370,
      mass: 44, grip: 185, at: [SHOP.x + side * 2.96, KERB, SHOP.z], ry: side < 0 ? Math.PI : 0,
      shapes: [
        { kind: 'box', half: [.77, .078, 1.28], at: [.09, .078, 0] },
        { kind: 'box', half: [.044, .98, 1.03], at: [.81, .98, 0] },
      ],
      debris: { bit: 'crumb', color: [BRASS, IRON], n: 12 },
      object: new THREE.Group().add(this.frame),
      onSmack: nudge, onReset: () => this.step(1),
      onKnock: t => {
        if (t.state === 'home') { t.knocked = false; nudge(t); return }
        s.sound.play('snap', { at: t.home.p })
        spill(s, this.panes)
      },
    })
  }

  step(h: number): void {
    if (!this.shake) return
    this.shake = this.rack.state === 'home' ? Math.max(0, this.shake - h) : 0
    const tilt = .034 * this.shake ** 2 * Math.sin((.69 - this.shake) * 32)
    this.frame.rotation.z = tilt
    for (const pane of this.panes) {
      for (const part of pane.spec.object!.children) part.rotation.x = pane.spec.solidGlass ? tilt * Math.sign(this.x - SHOP.x) : 0
    }
  }

  /** Take the innermost unbroken sheet first. */
  get next(): Thing | undefined {
    if (this.rack.state === 'home') return this.panes.find(t => t.state === 'home' && t.spec.solidGlass)
  }
}

export class Glassworks {
  readonly bays: Bay[]
  readonly shell: Thing

  constructor(s: Site) {
    this.bays = [new Bay(s, -1), new Bay(s, 1)]
    this.shell = shopShell(s, windows => {
      spill(s, windows)
      for (const bay of this.bays) {
        bay.door.loosen()
        bay.rack.loosen()
        spill(s, bay.panes)
      }
    })
  }

  get standing(): boolean { return this.shell.state === 'home' }

  inside(p: THREE.Vector3): boolean {
    return this.standing && Math.abs(p.x - SHOP.x) < SHOP.halfWidth && Math.abs(p.z - SHOP.z) < SHOP.halfDepth && p.y < KERB + 3.59
  }
}
