import * as THREE from 'three'
import { LOOK } from '../../gfx/surface.ts'
import { CREAM, NOTE, WOOD, type Item } from './item.ts'

/** The furniture every town has. */
export const BASE = {
  sofa: {
    name: 'Three-piece sofa', value: 260, mass: 30, half: [0.95, 0.4, 0.42], debris: { bit: 'puff', color: [0xf5ead2], n: 8 },
    build: (b, [c, d]) => {
      b.box(1.9, 0.36, 0.8, 0, -0.16, 0, c, LOOK.matte, 0.07).box(1.9, 0.62, 0.24, 0, 0.1, -0.3, c, LOOK.matte, 0.09)
      for (const e of [-0.84, 0.84]) b.box(0.24, 0.5, 0.8, e, 0, 0, c, LOOK.matte, 0.09)
      b.box(0.38, 0.34, 0.14, -0.45, 0.16, -0.1, d, LOOK.matte, 0.06, { rz: 0.3 }).box(0.38, 0.34, 0.14, 0.4, 0.16, -0.1, 0x5f9fb0, LOOK.matte, 0.06, { rz: -0.2 })
    },
  },
  telly: {
    name: 'Enormous telly', value: 520, mass: 14, half: [0.75, 0.62, 0.2], debris: { bit: 'shard', color: [0x4f7f9f, 0x22283a], n: 16 },
    build: (b) => { b.box(1.5, 0.88, 0.08, 0, 0.17, 0, 0x22283a, LOOK.gloss, 0.02).box(1.4, 0.78, 0.02, 0, 0.17, 0.05, 0x5fb0c9, LOOK.lamp, 0).box(1.1, 0.3, 0.38, 0, -0.46, 0, WOOD, LOOK.wood, 0.03) },
  },
  bath: {
    name: 'Bath, occupied by a duck', value: 480, mass: 40, half: [0.85, 0.34, 0.42], debris: { bit: 'crumb', color: [0x8fc6d8, 0xd5eef2], n: 26 },
    build: (b, [c]) => {
      b.ball(0.5, 0, -0.02, 0, c, LOOK.gloss, { s: [1.7, 0.6, 0.84] }).cyl(0.4, 0.4, 0.04, 0, 0.27, 0, 0x8fc6d8, LOOK.gloss, 18, { s: [1.95, 1, 0.92] })
      b.ball(0.11, 0.3, 0.36, 0, 0xf2c23a, LOOK.gloss, { s: [1.3, 0.9, 1] }).ball(0.075, 0.39, 0.48, 0, 0xf2c23a, LOOK.gloss).box(0.07, 0.025, 0.05, 0.47, 0.47, 0, 0xe8792a, LOOK.gloss, 0.01)
      b.pipe([[-0.78, 0.2, 0], [-0.8, 0.5, 0], [-0.62, 0.5, 0], [-0.6, 0.42, 0]], 0.03, 0xd9b04a, LOOK.metal, 8)
    },
  },
  loo: {
    name: 'Lavatory', value: 300, mass: 18, half: [0.24, 0.45, 0.34], debris: { bit: 'crumb', color: [0xf5f2ea, 0x8fc6d8], n: 18 },
    build: (b, [c]) => { b.spin([[0.15, -0.45], [0.13, -0.2], [0.23, -0.05], [0.23, 0.02], [0, 0.02]], 0, 0, 0.08, 0xf5f2ea, LOOK.gloss, 14).box(0.44, 0.44, 0.2, 0, 0.2, -0.22, 0xf5f2ea, LOOK.gloss, 0.04).box(0.4, 0.42, 0.04, 0, 0.2, -0.09, c, LOOK.wood, 0.02) },
  },
  bed: {
    name: 'Unmade bed', value: 240, mass: 34, half: [0.8, 0.36, 1.05], debris: { bit: 'puff', color: [0xffffff, 0xf0e8dc], n: 12 },
    build: (b, [c]) => { b.box(1.6, 0.26, 2.1, 0, -0.2, 0, WOOD, LOOK.wood, 0.03).box(1.5, 0.24, 2, 0, 0.02, 0, CREAM, LOOK.matte, 0.08).box(1.56, 0.12, 1.3, 0, 0.13, 0.3, c, LOOK.matte, 0.05).box(0.6, 0.14, 0.36, -0.36, 0.2, -0.74, 0xffffff, LOOK.matte, 0.06).box(0.6, 0.14, 0.36, 0.36, 0.2, -0.74, 0xffffff, LOOK.matte, 0.06) },
  },
  wardrobe: {
    name: 'Wardrobe with a skeleton', value: 340, mass: 36, half: [0.6, 0.95, 0.3], debris: { bit: 'paper', color: [0xd9674f, 0x5f8f9a, 0xf2c23a], n: 14 },
    build: (b, [c]) => { b.box(1.2, 1.9, 0.6, 0, 0, 0, 0x8a5a3a, LOOK.wood, 0.03); for (const e of [-0.29, 0.29]) b.box(0.54, 1.6, 0.03, e, 0.06, 0.31, c, LOOK.wood, 0.01).ball(0.035, e * 0.2, 0, 0.35, 0xd9b04a, LOOK.metal) },
  },
  fridge: {
    name: 'Fridge, well stocked', value: 420, mass: 38, half: [0.36, 0.85, 0.35], debris: { bit: 'crumb', color: [0xcf3a2f, 0x7fb069, 0xf2c23a, 0xf5ead2], n: 24 },
    build: (b, [c]) => { b.box(0.72, 1.7, 0.66, 0, 0, 0, c, LOOK.gloss, 0.08).box(0.7, 0.02, 0.02, 0, 0.32, 0.33, 0x8a8a8a, LOOK.metal, 0); for (const y of [0.52, 0.05]) b.box(0.05, 0.3, 0.05, -0.26, y, 0.36, 0xb9bcc0, LOOK.metal, 0.01); b.box(0.14, 0.18, 0.01, 0.1, 0.55, 0.335, 0xf2c23a, LOOK.matte, 0) },
  },
  desk: {
    name: 'Hot desk', value: 280, mass: 26, half: [0.8, 0.52, 0.4], debris: { bit: 'paper', color: [0xf5efe0, 0xe8e0cc, 0xf5d9c0], n: 20 },
    build: (b, [c]) => { b.box(1.6, 0.07, 0.8, 0, 0.22, 0, c, LOOK.wood, 0.02); for (const e of [-0.56, 0.56]) b.box(0.38, 0.7, 0.7, e, -0.16, 0, 0x7f8a99, LOOK.paint, 0.03); b.box(0.5, 0.34, 0.06, 0, 0.46, -0.12, 0x22283a, LOOK.paint, 0.02).box(0.44, 0.28, 0.02, 0, 0.46, -0.08, 0x5fb0a0, LOOK.lamp, 0) },
  },
  cabinet: {
    name: 'Filing cabinet, confidential', value: 360, mass: 30, half: [0.3, 0.7, 0.32], debris: { bit: 'paper', color: [0xf5efe0, 0xf2dfa8], n: 30 },
    build: (b, [c]) => { b.box(0.6, 1.4, 0.64, 0, 0, 0, c, LOOK.paint, 0.03); for (const y of [-0.45, 0, 0.45]) b.box(0.52, 0.4, 0.02, 0, y, 0.325, 0x7f9a8a, LOOK.paint, 0.01).box(0.18, 0.03, 0.04, 0, y + 0.08, 0.35, 0xd9d9d9, LOOK.metal, 0) },
  },
  statue: {
    name: 'Bust of the founder', value: 850, mass: 30, half: [0.28, 0.75, 0.28], debris: { bit: 'crumb', color: [0xf5f2ea], n: 24 },
    build: (b) => { b.box(0.5, 0.8, 0.5, 0, -0.35, 0, 0x8a7a88, LOOK.plaster, 0.03).spin([[0.24, 0.05], [0.26, 0.2], [0.09, 0.3], [0.1, 0.38]], 0, 0, 0, 0xf5f2ea, LOOK.matte, 12, { s: [1, 1, 0.7] }).ball(0.17, 0, 0.55, 0, 0xf5f2ea, LOOK.matte, { s: [0.9, 1.15, 1] }).box(0.05, 0.08, 0.1, 0, 0.53, 0.18, 0xf5f2ea, LOOK.matte, 0.02) },
  },
  chest: {
    name: 'Life savings', value: 900, mass: 12, half: [0.4, 0.28, 0.28], cash: 26,
    build: (b, [c]) => { b.box(0.8, 0.36, 0.52, 0, -0.1, 0, c, LOOK.wood, 0.03).box(0.7, 0.16, 0.42, 0, 0.12, 0, NOTE, LOOK.matte, 0.03).box(0.1, 0.12, 0.04, 0, 0, 0.27, 0xd9b04a, LOOK.metal, 0.01); for (const e of [-0.2, 0.05, 0.24]) b.box(0.2, 0.08, 0.1, e, 0.22, e * 0.5, NOTE, LOOK.matte, 0.01, { ry: e * 4 }) },
  },
  safe: {
    name: 'Office safe', value: 1800, mass: 70, half: [0.42, 0.48, 0.4], cash: 60, mark: 'safe',
    build: (b) => { b.box(0.84, 0.92, 0.76, 0, 0.02, 0, 0x3f5a6a, LOOK.metal, 0.05).box(0.66, 0.72, 0.04, 0, 0.02, 0.39, 0x4f6f80, LOOK.metal, 0.02).cyl(0.13, 0.13, 0.06, 0.06, 0.06, 0.42, 0xd9b04a, LOOK.metal, 16, { rx: Math.PI / 2 }); for (let i = 0; i < 3; i++) b.box(0.3, 0.03, 0.03, 0.06, 0.06, 0.46, 0xd9b04a, LOOK.metal, 0, { rz: (i * Math.PI) / 3 }) },
  },
  gold: {
    name: 'Gold bullion', value: 2400, mass: 60, half: [0.5, 0.3, 0.4], cash: 16, debris: { bit: 'star', color: [0xf2c23a, 0xffe9b0], n: 24 }, mark: 'gold',
    build: (b) => { for (let y = 0; y < 3; y++) for (let i = 0; i < 4 - y; i++) for (const z of [-0.2, 0.2]) b.box(0.22, 0.16, 0.36, -0.36 + y * 0.12 + i * 0.24, -0.2 + y * 0.17, z, 0xf2b82a, [0.25, 0.7, 0.25, 0], 0.03) },
  },
  till: {
    name: 'Shop till', value: 700, mass: 24, half: [0.75, 0.62, 0.35], cash: 34,
    build: (b) => { b.box(1.5, 0.84, 0.66, 0, -0.2, 0, 0x9f6a45, LOOK.wood, 0.03).box(1.56, 0.06, 0.7, 0, 0.24, 0, CREAM, LOOK.gloss, 0.02).box(0.46, 0.2, 0.4, 0.25, 0.36, 0, 0xcf3a2f, LOOK.gloss, 0.04).box(0.4, 0.2, 0.06, 0.25, 0.52, -0.1, 0x33384a, LOOK.gloss, 0.02).box(0.34, 0.12, 0.02, 0.25, 0.52, -0.06, 0x8fe3a8, LOOK.lamp, 0) },
  },
  tank: {
    name: 'Tropical fish', value: 560, mass: 24, half: [0.6, 0.6, 0.25], debris: { bit: 'crumb', color: [0x8fc6d8, 0xd5eef2, 0xe8792a], n: 30 },
    build: (b) => { b.box(1.2, 0.6, 0.5, 0, -0.3, 0, 0x33384a, LOOK.wood, 0.03).box(1.16, 0.56, 0.46, 0, 0.28, 0, 0x5fb0c9, LOOK.glow, 0.02); for (let i = 0; i < 4; i++) b.ball(0.07, -0.4 + i * 0.26, 0.2 + (i % 2) * 0.2, 0.24, [0xe8792a, 0xf2c23a][i % 2] ?? 0, LOOK.glow, { s: [1.4, 0.8, 0.3] }) },
  },
  stock: {
    name: 'Shelf of stock', value: 380, mass: 28, half: [0.8, 0.85, 0.28], debris: { bit: 'crumb', color: [0xd9674f, 0xf2c23a, 0x5f8f9a, 0x7fb069], n: 28 },
    build: (b, [c]) => {
      for (const e of [-0.78, 0.78]) b.box(0.05, 1.7, 0.5, e, 0, 0, c, LOOK.wood, 0)
      for (let y = 0; y < 4; y++) {
        b.box(1.56, 0.05, 0.5, 0, -0.8 + y * 0.44, 0, c, LOOK.wood, 0)
        for (let i = 0; i < 6; i++) b.box(0.18, 0.2 + ((i * 7 + y * 3) % 4) * 0.04, 0.26, -0.62 + i * 0.25, -0.64 + y * 0.44, 0.04, [0xd9674f, 0xf2c23a, 0x5f8f9a, 0x7fb069, 0xe88fb0][(i + y * 2) % 5] ?? 0, LOOK.matte, 0)
      }
    },
  },
} satisfies Record<string, Item>

/** What the secret rooms are for, and a few that got out. */
export const ODD = {
  washer: {
    name: 'Washing machine, mid-spin', value: 380, mass: 34, half: [0.34, 0.45, 0.34], debris: { bit: 'puff', color: [0xffffff, 0xd5eef2], n: 16 },
    build: (b, [c]) => { b.box(0.68, 0.9, 0.66, 0, 0, 0, c, LOOK.gloss, 0.04).cyl(0.22, 0.22, 0.05, 0, -0.02, 0.33, 0x8fc6d8, LOOK.gloss, 18, { rx: Math.PI / 2 }).ring(0.23, 0.035, 0, -0.02, 0.35, 0xb9bcc0, LOOK.metal) },
  },
  boxes: {
    name: 'Boxes nobody unpacked', value: 220, mass: 12, half: [0.5, 0.6, 0.4], debris: { bit: 'paper', color: [0xd9a86a, 0xf5efe0], n: 18 },
    build: (b) => { b.box(1, 0.6, 0.8, 0, -0.3, 0, 0xc9965a, LOOK.matte, 0.02).box(0.7, 0.55, 0.6, -0.08, 0.28, 0, 0xd9a86a, LOOK.matte, 0.02, { ry: 0.2 }); for (const y of [-0.3, 0.28]) b.box(0.12, 0.2, 0.62, 0, y + 0.2, 0.06, 0xf0e2c0, LOOK.matte, 0) },
  },
  drums: {
    name: 'Drum kit, 3 a.m.', value: 460, mass: 16, half: [0.7, 0.45, 0.5], sound: 'drums', debris: { bit: 'star', color: [0xf2c23a], n: 10 },
    build: (b, [c]) => { b.cyl(0.42, 0.42, 0.4, 0, -0.03, 0, c, LOOK.gloss, 20, { rx: Math.PI / 2 }).cyl(0.4, 0.4, 0.42, 0, -0.03, 0, 0xf5efe0, LOOK.matte, 20, { rx: Math.PI / 2 }); for (const e of [-0.45, 0.45]) b.cyl(0.18, 0.18, 0.2, e, 0.25, 0.1, c, LOOK.gloss, 14).cyl(0.24, 0.24, 0.02, e * 1.3, 0.42, -0.2, 0xf2c23a, LOOK.metal, 16) },
  },
  gas: {
    name: 'Gas bottle, do not hit', value: 500, mass: 16, half: [0.22, 0.42, 0.22], cover: 'hazard', bang: 0.5, debris: { bit: 'puff', color: [0xe8792a, 0x6a5a70], n: 10 },
    build: (b) => { b.spin([[0, -0.42], [0.2, -0.4], [0.22, -0.3], [0.22, 0.15], [0.14, 0.28], [0.06, 0.3], [0.06, 0.4], [0, 0.42]], 0, 0, 0, 0xe0602a, LOOK.paint, 16).box(0.2, 0.14, 0.01, 0, 0, 0.222, 0xf5efe0, LOOK.matte, 0) },
  },
  tnt: {
    name: 'Amateur dynamite', value: 900, mass: 20, half: [0.45, 0.36, 0.36], cover: 'hazard', bang: 0.75, debris: { bit: 'star', color: [0xe8792a, 0xf2c23a], n: 24 },
    build: (b) => { b.box(0.9, 0.3, 0.72, 0, -0.2, 0, WOOD, LOOK.wood, 0.02); for (let i = 0; i < 5; i++) for (const z of [-0.16, 0.1]) b.cyl(0.075, 0.075, 0.5, -0.32 + i * 0.16, 0.08, z, 0xcf3a2f, LOOK.paint, 10).cyl(0.012, 0.012, 0.12, -0.32 + i * 0.16, 0.36, z, 0xf5efe0, LOOK.matte, 5); b.box(0.86, 0.16, 0.01, 0, -0.2, 0.365, 0xf2c23a, LOOK.matte, 0) },
  },
  cat: {
    name: 'Cat', value: 160, mass: 3, half: [0.14, 0.17, 0.24], bounce: 0.75, sound: 'meow',
    build: (b) => { b.ball(0.14, 0, -0.02, -0.04, 0xe0924a, LOOK.matte, { s: [0.9, 0.95, 1.5] }).ball(0.11, 0, 0.12, 0.16, 0xe0924a, LOOK.matte).pipe([[0, 0, -0.2], [0, 0.14, -0.3], [0.04, 0.26, -0.26]], 0.025, 0xb5683a, LOOK.matte, 8); for (const e of [-1, 1]) b.cyl(0, 0.04, 0.08, e * 0.06, 0.23, 0.15, 0xb5683a, LOOK.matte, 4).ball(0.02, e * 0.045, 0.14, 0.26, 0x3f8f4a, LOOK.gloss).cyl(0.03, 0.03, 0.12, e * 0.07, -0.13, 0.08, 0xf5ead2, LOOK.matte, 6) },
  },
  duckling: {
    name: 'Disciple', value: 120, mass: 1.5, half: [0.13, 0.15, 0.17], bounce: 0.9, sound: 'quack',
    build: (b) => { b.ball(0.13, 0, -0.04, -0.02, 0xf2c23a, LOOK.gloss, { s: [0.95, 0.8, 1.2] }).ball(0.085, 0, 0.08, 0.08, 0xf2c23a, LOOK.gloss).box(0.07, 0.025, 0.06, 0, 0.07, 0.17, 0xe8792a, LOOK.gloss, 0.01) },
  },
  idol: {
    name: 'The Great Quack', value: 1900, mass: 40, half: [0.55, 0.85, 0.6], bounce: 0.9, sound: 'quack', debris: { bit: 'star', color: [0xf2c23a], n: 30 },
    build: (b) => { b.box(1.1, 0.4, 1.1, 0, -0.65, 0, 0x7a2f4a, LOOK.matte, 0.04).ball(0.5, 0, 0, -0.05, 0xf2b82a, [0.25, 0.6, 0.3, 0], { s: [0.95, 0.85, 1.15] }).ball(0.32, 0, 0.5, 0.24, 0xf2b82a, [0.25, 0.6, 0.3, 0]).ball(0.16, 0, 0.44, 0.56, 0xe8702a, LOOK.gloss, { s: [1.2, 0.45, 1] }); for (const e of [-1, 1]) b.ball(0.05, e * 0.14, 0.6, 0.5, 0x1d1b2b, LOOK.gloss); b.cyl(0.2, 0.16, 0.14, 0, 0.8, 0.18, 0xcf3a2f, LOOK.metal, 5) },
  },
  shark: {
    name: 'Bath shark', value: 1600, mass: 40, half: [0.85, 0.55, 0.45], sound: 'splash', debris: { bit: 'crumb', color: [0x8fc6d8, 0xd5eef2], n: 34 },
    build: (b) => {
      b.ball(0.5, 0, -0.24, 0, 0xf5f2ea, LOOK.gloss, { s: [1.7, 0.6, 0.88] }).cyl(0.4, 0.4, 0.04, 0, 0.04, 0, 0x5fb0c9, LOOK.gloss, 18, { s: [1.95, 1, 0.95] })
      b.ball(0.3, 0.15, 0.12, 0, 0x6f8a9a, LOOK.gloss, { s: [2, 0.75, 0.85], rz: 0.25 }).put(new THREE.ConeGeometry(0.2, 0.42, 4), 0x5f7a8a, LOOK.gloss, -0.1, 0.4, 0, { rz: 0.3, s: [1, 1, 0.25] })
      for (const e of [-1, 1]) b.ball(0.035, 0.5, 0.3, e * 0.17, 0x1d1b2b, LOOK.gloss)
      for (let i = 0; i < 6; i++) b.cyl(0, 0.03, 0.08, 0.66, 0.13, -0.14 + i * 0.056, 0xffffff, LOOK.gloss, 4, { rz: 2.6 })
    },
  },
  press: {
    name: 'Money printer', value: 3000, mass: 60, half: [0.7, 0.55, 0.45], cash: 90, sound: 'fizz',
    build: (b) => { b.box(1.4, 0.8, 0.9, 0, -0.15, 0, 0x4f7f6a, LOOK.metal, 0.05).cyl(0.2, 0.2, 0.8, -0.3, 0.32, 0, 0xb9bcc0, LOOK.metal, 14, { rx: Math.PI / 2 }).cyl(0.2, 0.2, 0.8, 0.12, 0.32, 0, 0xb9bcc0, LOOK.metal, 14, { rx: Math.PI / 2 }); for (let i = 0; i < 7; i++) b.box(0.42, 0.012, 0.2, 0.52 + i * 0.03, 0.26 - i * 0.02, -0.2 + (i % 3) * 0.16, NOTE, LOOK.glow, 0, { rz: -0.4 }) },
  },
  disco: {
    name: 'Disco ball', value: 1400, mass: 14, half: [0.4, 0.95, 0.4], bounce: 0.6, sound: 'disco', debris: { bit: 'shard', color: [0xf08aa5, 0x5fc0d0, 0xf2c23a, 0x9f6fd0], n: 50 },
    build: (b) => { b.cyl(0.05, 0.2, 1.1, 0, -0.4, 0, 0x33384a, LOOK.metal, 10).gem(0.4, 2, 0, 0.52, 0, 0xe8e4ff, [0.1, 0.8, 0.5, 0]) },
  },
  speaker: {
    name: 'Speaker, definitely too loud', value: 420, mass: 22, half: [0.35, 0.7, 0.3], sound: 'drums',
    build: (b, [c]) => { b.box(0.7, 1.4, 0.6, 0, 0, 0, 0x22283a, LOOK.matte, 0.03); for (const [y, r] of [[-0.3, 0.26], [0.28, 0.19]] as const) b.cyl(r, r * 0.6, 0.08, 0, y, 0.3, c, LOOK.rubber, 18, { rx: Math.PI / 2 }) },
  },
  saucer: {
    name: 'Unidentified lodger', value: 2600, mass: 30, half: [0.8, 0.45, 0.8], bounce: 0.6, sound: 'warble', debris: { bit: 'star', color: [0x8fe3a8, 0x5fc0d0], n: 40 },
    build: (b) => { b.spin([[0, -0.3], [0.35, -0.28], [0.8, -0.05], [0.78, 0.02], [0.36, 0.14], [0, 0.16]], 0, 0, 0, 0xb9c4d0, LOOK.metal, 26).ball(0.33, 0, 0.12, 0, 0x8fe3a8, LOOK.glow, { s: [1, 0.95, 1] }); for (let i = 0; i < 8; i++) b.ball(0.05, Math.sin(i * 0.785) * 0.62, -0.02, Math.cos(i * 0.785) * 0.62, i % 2 ? 0xf2c23a : 0xf08aa5, LOOK.lamp) },
  },
  model: {
    name: 'Scale model of this exact mistake', value: 1100, mass: 18, half: [0.6, 0.55, 0.5], debris: { bit: 'crumb', color: [0xf2c23a, 0xcf3a2f], n: 20 },
    build: (b) => { b.box(1.2, 0.5, 1, 0, -0.3, 0, WOOD, LOOK.wood, 0.02).box(1.1, 0.06, 0.9, 0, 0, 0, 0x6f8f5a, LOOK.matte, 0); for (const e of [-0.2, 0.2]) b.cyl(0.035, 0.035, 0.36, e, 0.2, 0.25, 0xf2c23a, LOOK.paint, 8).cyl(0, 0.035, 0.08, e, 0.42, 0.25, 0xf0d0a0, LOOK.paint, 8); b.box(0.4, 0.03, 0.03, 0, 0.3, 0.25, 0xcf3a2f, LOOK.paint, 0).ball(0.06, 0, 0.36, 0.25, 0xf0c0a0, LOOK.matte); for (let i = 0; i < 5; i++) b.box(0.16, 0.14 + (i % 3) * 0.08, 0.14, -0.4 + i * 0.2, 0.1, -0.25, [0xb9553f, 0xe0b45f, 0x6fa59a][i % 3] ?? 0, LOOK.paint, 0) },
  },
} satisfies Record<string, Item>
