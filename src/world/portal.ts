import * as THREE from 'three'
import { Batch } from '../gfx/batch.ts'
import { sign } from '../gfx/signs.ts'
import { LOOK } from '../gfx/surface.ts'
import { build } from '../gfx/tier.ts'

const BASE = 1.4, RADIUS = 4.6
const STONE = 0xd8c09c, DARK = 0x806357, EDGE = 0xceb38d, BRASS = 0xc59350

/** A forced-perspective painting. The disappearing tram rails, centre
 * lines and the lamps all aim for one point on the backboard. */
function mural(): THREE.Mesh {
  const panel = document.createElement('canvas')
  panel.width = build.coarse ? 512 : 896
  panel.height = panel.width * .6875
  const g = panel.getContext('2d')!
  // Work in metres, with +y up and the origin underneath the keystone.
  g.translate(panel.width / 2, panel.height)
  g.scale(panel.width / 9.6, -panel.height / 6.6)
  const horizon = 1.61
  g.fillStyle = '#251f30'
  g.fillRect(-4.8, 0, 9.6, 6.6)
  g.translate(0, horizon)
  for (let i = 0; i < 13; i++) {
    const k = 1 / (1 + .37 * i)
    g.save()
    g.scale(k, k)
    const vault = () => {
      g.beginPath()
      g.moveTo(-RADIUS, -horizon)
      g.arc(0, BASE - horizon, RADIUS, Math.PI, 0, true)
      g.lineTo(RADIUS, -horizon)
    }
    const light = g.createLinearGradient(0, -horizon, 0, 4.6)
    light.addColorStop(0, '#282637')
    light.addColorStop(.42, '#494052')
    light.addColorStop(1, '#211e32')
    vault()
    g.fillStyle = light
    g.fill()
    g.strokeStyle = '#16182a'
    g.lineWidth = .15
    g.stroke()
    g.scale(.969, .969)
    vault()
    g.strokeStyle = '#615360'
    g.lineWidth = .065
    g.stroke()
    for (const side of [-1, 1]) {
      const x = 3.38 * side, y = 2.58
      const halo = g.createRadialGradient(x, y, 0, x, y, .94)
      halo.addColorStop(0, '#ffdc9a')
      halo.addColorStop(.25, '#ffad5399')
      halo.addColorStop(1, '#ffa35300')
      g.fillStyle = halo
      g.fillRect(x - .94, y - .94, 1.88, 1.88)
      g.fillStyle = '#fff2ca'
      g.beginPath()
      g.ellipse(x, y, .22, .09, side * .62, 0, Math.PI * 2)
      g.fill()
    }
    g.restore()
  }
  const wedge = (x: number, w: number, y: number, near: number, far: number, fill: string | CanvasGradient) => {
    g.beginPath()
    g.moveTo((x - w) * near, y * near)
    g.lineTo((x + w) * near, y * near)
    g.lineTo((x + w) * far, y * far)
    g.lineTo((x - w) * far, y * far)
    g.fillStyle = fill
    g.fill()
  }
  const road = g.createLinearGradient(0, 0, 0, -horizon)
  road.addColorStop(0, '#1c1d30')
  road.addColorStop(.5, '#3b3b4d')
  road.addColorStop(1, '#68616c')
  wedge(0, 4.75, -horizon, 1, 0, road)
  for (const side of [-1, 1]) {
    wedge(side * 4.14, .13, -horizon, 1, 0, '#958278')
    wedge(side * .8, .046, -horizon, 1, 0, '#93868a')
    wedge(side * 4.46, .069, -.65, 1, 0, '#8e6650')
  }
  for (let i = 0; i < 7; i++) wedge(0, .09, -horizon, 1 / (1 + i * .57), 1 / (1.24 + i * .57), '#dfc18f')
  const mist = g.createRadialGradient(0, 0, .05, 0, 0, 3.44)
  mist.addColorStop(0, '#141529')
  mist.addColorStop(.31, '#15162aee')
  mist.addColorStop(1, '#10132800')
  g.fillStyle = mist
  g.fillRect(-4.8, -horizon, 9.6, 6.6)
  const map = new THREE.CanvasTexture(panel)
  map.colorSpace = THREE.SRGBColorSpace
  const painting = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 6.6), new THREE.MeshBasicMaterial({ map }))
  painting.position.set(0, 3.3, -.04)
  return painting
}

function masonry(b: Batch): void {
  const wall = new THREE.Shape()
  wall.moveTo(-10.4, 0)
  wall.lineTo(-10.4, 11)
  wall.lineTo(10.4, 11)
  wall.lineTo(10.4, 0)
  wall.lineTo(RADIUS, 0)
  wall.absarc(0, BASE, RADIUS, 0, Math.PI, false)
  wall.lineTo(-RADIUS, 0)
  wall.closePath()
  b.put(new THREE.ExtrudeGeometry(wall, { depth: 1.4, bevelEnabled: false, curveSegments: 16 }), 0x976454, LOOK.brick, 0, 0, -.7)
  b.box(9.65, 6.52, .28, 0, 3.26, -.23, 0x231e2d, LOOK.matte, 0)
  const arc = (inner: number, outer: number, depth: number, a: number, end: number, tint: number) => {
    const path = new THREE.Shape()
    path.absarc(0, 0, outer, a, end, false)
    path.absarc(0, 0, inner, end, a, true)
    path.closePath()
    b.put(new THREE.ExtrudeGeometry(path, { depth, bevelEnabled: false, curveSegments: end - a > 1 ? 20 : 1 }), tint, LOOK.plaster, 0, BASE, .68)
  }
  // The wedges touch their neighbours along the entire radial joint.
  arc(4.56, 5.78, .061, 0, Math.PI, DARK)
  arc(5.72, 5.88, .155, 0, Math.PI, EDGE)
  const cut = Math.PI / 21
  for (let i = 0; i < 21; i++) {
    const key = i === 10
    arc(key ? 4.37 : 4.538, key ? 6.12 : 5.62, key ? .35 : .21, cut * i + .003, cut * (i + 1) - .003,
      key ? 0xf0d8ae : i % 2 ? STONE : 0xe0caaa)
  }
  for (const side of [-1, 1]) {
    const x = side * 8.61
    for (let i = 0; i < 3; i++) b.box(1.28, .45, .28, side * 5.17, .235 + .47 * i, .787, i % 2 ? EDGE : STONE, LOOK.plaster, .015)
    b.box(4.26, .46, .33, side * 8.29, .23, .747, DARK, LOOK.plaster, 0)
    b.box(1.84, 10.6, .4, x, 5.3, .728, 0xb19278, LOOK.brick, .02)
    for (const y of [.43, 1.47, 7.6, 9.92]) b.box(2.12, .27, .56, x, y, .762, STONE, LOOK.plaster, .023)
    b.box(1.16, 2.04, .11, x, 4.89, .954, 0x3b3242, LOOK.metal, .04)
    b.box(.76, 1.57, .17, x, 4.9, 1.06, 0xffdb90, LOOK.lamp, .025)
    for (const y of [4.25, 4.89, 5.53]) b.box(.85, .071, .08, x, y, 1.16, BRASS, LOOK.metal, 0)
    for (const y of [8.31, 9.62]) b.box(4.03, .11, .14, side * 6.22, y, .746, EDGE, LOOK.plaster, .01)
  }
  for (let i = -10; i <= 10; i++) b.box(.52, .38, .29, i * .974, 10.2, .774, EDGE, LOOK.plaster, 0)
  b.box(21.1, .24, 1.97, 0, 10.5, 0, EDGE, LOOK.plaster, .03)
  b.box(21.34, .25, 2.12, 0, 10.86, 0, STONE, LOOK.plaster, .04)
  b.box(8.53, 2.38, .3, 0, 8.94, .788, DARK, LOOK.plaster, .052)
  b.box(8.29, 2.15, .23, 0, 8.94, .871, STONE, LOOK.plaster, .041)
}

/** Reuse the painting, stonework and sign on opposite sides of town. */
export function portal(): THREE.Group {
  const group = new THREE.Group(), b = new Batch()
  masonry(b)
  const text = sign(['TUNNEL', 'PLEASE DO NOT CHECK'], 7.93, 1.85, { bg: '#24345c', ink: '#f6ecd2', border: '#e9b264' })
  text.position.set(0, 8.94, 1.018)
  group.add(b.mesh(), mural(), text)
  return group
}
