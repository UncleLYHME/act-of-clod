import { inSwing } from '../src/world/rooms/layout.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Batch } from '../src/gfx/batch.ts'
import { MOST_ROOMS } from '../src/gfx/lights.ts'
import { PLANS } from '../src/world/plans.ts'
import { baysOf, ROOM } from '../src/world/facade.ts'
import { boardroomAbove, FLIGHT, HALL_END, levelOf, rearBay, roomNumber, wellOf } from '../src/world/interiors.ts'
import { hallway } from '../src/world/stairs.ts'
import { deal } from '../src/world/rooms/deal.ts'
import { picture, plain } from '../src/world/rooms/decor.ts'
import { BACKS } from '../src/world/rooms/backs.ts'
import { FLATS } from '../src/world/rooms/flats.ts'
import { ITEMS, SOFTS } from '../src/world/rooms/items.ts'
import { OFFICES } from '../src/world/rooms/offices.ts'
import { BANK, COUNCIL, HOTEL } from '../src/world/rooms/places.ts'

const town = deal(PLANS), rooms = town.flat()

test('room numbers are unique within a street address, lights stay out of the corridor range', () => {
  const numbers = new Set<string>(), lights = new Set<number>()
  town.forEach((list, i) => {
    const spec = PLANS[i]!
    const { cols, floors } = baysOf(spec)
    assert.equal(list.length, cols * 2 * floors)
    list.forEach((room, cell) => {
      const c = cell % cols, r = Math.floor(cell / cols) % 2, f = Math.floor(cell / (cols * 2))
      const number = roomNumber(spec, { c, r, f })
      assert.equal(number % 2, r ? 0 : 1)
      assert.equal(Math.floor(number / 100), f + (spec.base ? 3 : 0))
      numbers.add(spec.name + ' ' + number)
      const light = room.decor.room
      assert.ok(light && light <= MOST_ROOMS)
      lights.add(light)
    })
  })
  assert.equal(numbers.size, rooms.length)
  assert.equal(lights.size, rooms.length)
})

test('stairs connect successive levels with space to turn and pass each rear doorway', () => {
  assert.ok(HALL_END - ROOM >= 1.8 && FLIGHT >= 1.2)
  for (const spec of PLANS) {
    const { cols, floors, bays } = baysOf(spec), well = wellOf(spec, cols, floors)
    if (!well) { assert.equal(floors, 1); continue }
    assert.ok(well.end - HALL_END - well.run >= 1.83, spec.name)
    for (const bay of bays) {
      assert.ok(Math.atan2((bay.y1 - bay.y0) / 2, well.run) < 0.95, spec.name)
    }
    const entry = cols >> 1, front = bays[entry]!, back = rearBay(well, entry, front)
    assert.ok(front.x - (well.x + FLIGHT) >= 1, spec.name)
    assert.ok(back.w / 2 - Math.abs(back.x - front.x) >= 0.95, spec.name)
    if (boardroomAbove(spec)) {
      const high = PLANS.find(b => b.name === spec.name && b.base)!
      const upper = baysOf(high)
      assert.deepEqual(wellOf(high, upper.cols, upper.floors), well)
      assert.equal(high.base! - spec.h, 4.6)
    }
  }
})

test('a different runner marks every storey, including both halves of the office', () => {
  const trim = new Map<string, Set<number>>()
  for (const spec of PLANS) {
    const seen = trim.get(spec.name) ?? new Set<number>()
    trim.set(spec.name, seen)
    for (let n = 0; n < baysOf(spec).floors; n++) {
      const colour = hallway(spec, levelOf(spec, n)).second
      assert.ok(!seen.has(colour), spec.name)
      seen.add(colour)
    }
  }
})

test('hotel piano keys face the hallway door', () => {
  const put = rooms.find(r => r.name === 'Pianist, left in a hurry')?.put.find(p => p.key === 'upright')
  assert.ok(put && Math.cos(put.turn) < -0.95)
})

test('visitors see the feature in each part of the street-to-yard route', () => {
  let seen = 0
  PLANS.forEach((spec, i) => {
    if (spec.base) return
    const { cols, floors, bays } = baysOf(spec), c = cols >> 1
    const bay = bays[c]!, back = rearBay(wellOf(spec, cols, floors), c, bay)
    for (const row of [0, 1]) {
      const room = town[i]![c + row * cols]!, feature = room.put[0]!
      const dx = (row ? bay.x - back.x : 0) - feature.x, dz = feature.z - .68
      const distance = Math.hypot(dx, dz)
      const facing = Math.sin(feature.turn) * dx + Math.cos(feature.turn) * dz
      assert.ok(dz > 1 && distance < 6, room.name + ' is outside the entry view')
      assert.ok(facing > .25 * distance, room.name + ' shows the back of ' + feature.key)
      seen++
    }
  })
  assert.equal(seen, 48)
})

test('no two rooms in town are the same', () => {
  const titles = new Map<string, number>(), looks = new Map<string, number>(), count = (m: Map<string, number>, k: string): void => void m.set(k, (m.get(k) ?? 0) + 1)
  for (const r of rooms) {
    count(titles, r.name)
    const { paper, pattern, floor, boards, art } = r.decor
    count(looks, [paper, pattern, floor, boards, ...art, ...r.put.map((p) => p.key).sort()].join())
  }
  assert.ok(rooms.length > 900)
  assert.deepEqual([...titles].filter(([, n]) => n > 1), [])
  assert.deepEqual([...looks].filter(([, n]) => n > 1), [])
})

test('nobody in a building has the same furniture as a neighbour', () => {
  town.forEach((own, i) => {
    const sets = own.map((r) => r.put.map((p) => p.key).sort().join())
    assert.equal(new Set(sets).size, sets.length, `${PLANS[i]?.name}: ${sets.filter((s, n) => sets.indexOf(s) !== n)}`)
  })
})

test('anyone seated to watch the television can see the front of the screen', () => {
  let pairs = 0
  for (const room of rooms) {
    const seat = room.put.find(p => SOFTS.has(p.key)), tv = room.put.find(p => p.key === 'telly')
    if (!seat || !tv) continue
    const x = tv.x - seat.x, z = seat.z - tv.z, gap = Math.hypot(x, z)
    assert.ok(gap > 1.5, room.name + ' is too close to the screen')
    assert.ok((Math.sin(seat.turn) * x + Math.cos(seat.turn) * z) / gap > 0.98, room.name + ' faces away')
    assert.ok((Math.sin(tv.turn) * x + Math.cos(tv.turn) * z) / gap < -0.98, room.name + ' sees the back')
    for (const other of room.put) {
      if (other === seat || other === tv) continue
      const [w, , d] = ITEMS[other.key].half
      const radius: number = Math.abs(Math.sin(other.turn)) * w + Math.abs(Math.cos(other.turn)) * d
      assert.ok(Math.abs(other.z - tv.z) > radius, room.name + ' has an obstructed view')
    }
    pairs++
  }
  assert.ok(pairs >= 8)
})

test('furniture stands inside its room and not inside other furniture', () => {
  town.forEach((own, i) => {
    const spec = PLANS[i]
    if (!spec) throw new Error('no plan')
    const { cols, floors, bays } = baysOf(spec), well = wellOf(spec, cols, floors)
    own.forEach((r, n) => {
      const rear = Math.floor(n / cols) % 2, bay = bays[n % cols]
      if (!bay) throw new Error('Missing bay')
      const room = rear ? rearBay(well, n % cols, bay) : bay
      const w = room.w, deep = rear ? spec.d - HALL_END : ROOM
      const boxes = r.put.map((p) => {
        const [x, y, z] = ITEMS[p.key].half, c = Math.abs(Math.cos(p.turn)), s = Math.abs(Math.sin(p.turn))
        return { key: p.key, x: p.x, z: p.z, lo: p.lift, hi: p.lift + y * 2, w: c * x + s * z, d: s * x + c * z }
      })
      boxes.forEach((a, k) => {
        if (rear && n % cols < 2 && well && well.end < spec.d) {
          const gap = Math.abs(room.x + a.x - well.x) - FLIGHT - a.w
          for (const part of [0.25, 0.75]) {
            const z: number = well.end - HALL_END + part * (spec.d - well.end)
            assert.ok(gap >= 1.16 || Math.abs(a.z - z) - a.d >= 0.68, `${r.name}: ${a.key} blocks a gallery arch`)
          }
        }
        if (!spec.base && n < 2 * cols && n % cols === (cols >> 1)) {
          assert.ok(Math.abs(room.x + a.x - bay.x) - a.w >= 0.36, `${r.name}: ${a.key} blocks the way through`)
        }
        const axis = !spec.base && n < 2 * cols && n % cols === (cols >> 1) ? bay.x : room.x
        const aisle = !spec.base && n < 2 * cols && n % cols === (cols >> 1) ? .6 : 0
        assert.ok(!inSwing({ w, deep, door: rear ? 'front' : 'back', centre: axis - room.x, aisle }, a, deep >= ROOM),
          `${r.name}: ${a.key} blocks the swing`)
        const distance = rear ? a.z : deep - a.z
        // A shoulder-width capsule must fit beside the latch as it opens,
        // then beyond the end of the open door to take it back by hand.
        const checkStep = (half: number, depth: number): void => {
          const along = (room.x + a.x - axis) * (rear ? -1 : 1)
          const gap = (x: number, z: number): number =>
            Math.hypot(Math.max(0, Math.abs(along - x) - a.w), Math.max(0, Math.abs(depth - z) - a.d))
          assert.ok(gap(half + .2, half + .42) >= .31, `${r.name}: ${a.key} blocks the opening step`)
          assert.ok(gap(.442 - half, 2 * half + .239) >= .31, `${r.name}: ${a.key} blocks the catch`)
        }
        if (!aisle) checkStep(.6, distance)
        assert.ok(distance - a.d >= 1.33 || Math.abs(room.x + a.x - axis) - a.w >= 0.66, `${r.name}: ${a.key} blocks the door`)
        assert.ok(Math.abs(a.x) + a.w <= w / 2 && a.z - a.d >= 0.3 && a.z + a.d <= deep, `${r.name}: ${a.key} is through the wall`)
        for (const b of boxes.slice(k + 1)) assert.ok(a.lo >= b.hi || b.lo >= a.hi || Math.abs(a.x - b.x) >= a.w + b.w || Math.abs(a.z - b.z) >= a.d + b.d, `${r.name}: ${a.key} is inside the ${b.key}`)
      })
    })
  })
})

test('visible furniture stays on its own side of the walls, including arms and handles outside the collider', () => {
  town.forEach((rooms, i) => {
    const spec = PLANS[i]!, { cols, floors, bays } = baysOf(spec), well = wellOf(spec, cols, floors)
    rooms.forEach((room, n) => {
      const c = n % cols, rear = Math.floor(n / cols) % 2, bay = bays[Math.floor(n / (2 * cols)) * cols + c]!
      const side = (rear ? rearBay(well, c, bay) : bay).w / 2, deep = rear ? spec.d - HALL_END : ROOM
      for (const p of room.put) {
        const b = new Batch(), item = ITEMS[p.key]
        b.at(p.x, p.lift + 0.17 + item.half[1], -p.z, p.turn, () => {
          item.build(b, room.tint)
          for (const part of item.parts ?? []) part(b, room.tint)
        })
        const mesh = b.bake()
        mesh.computeBoundingBox()
        const { min, max } = mesh.boundingBox!
        mesh.dispose()
        assert.ok(min.x >= -side && max.x <= side && min.z >= -deep && max.z <= 0 && max.y <= bay.y1 - bay.y0 - 0.15,
          `${spec.name}, ${room.name}, ${p.key}`)
      }
    })
  })
})

test('pictures fit the space between a door frame and the side wall', () => {
  for (const art of new Set(rooms.flatMap(r => r.decor.art))) {
    const b = new Batch()
    picture(b, { ...plain(0), art: [art] }, 0, 1.2, 1.95, 0, 0.72)
    const mesh = b.bake()
    mesh.computeBoundingBox()
    const { min, max } = mesh.boundingBox!
    mesh.dispose()
    assert.ok(min.x > 1.2 - 0.361 && max.x < 1.2 + 0.361, `${art} crosses the trim`)
  }
})

test('what a room is about is in it, and no room has the same picture twice', () => {
  const themes = [...FLATS, ...OFFICES, ...HOTEL, ...BANK, ...COUNCIL, ...BACKS], heroes = new Map(themes.flatMap((t) => t.titles.map((title) => [title, t.hero] as const)))
  let asked = 0
  for (const r of rooms) {
    assert.equal(new Set(r.decor.art).size, r.decor.art.length, `${r.name}: ${r.decor.art}`)
    for (const key of heroes.get(r.name) ?? []) {
      asked++
      assert.ok(r.put.some((p) => p.key === key), `${r.name} has no ${key}`)
    }
  }
  assert.ok(asked > 900)
})

test('furniture stands on the floor, neither over it nor through it', () => {
  // one of them flies, and the way in to the other is dug out
  const allowed: Partial<Record<string, number>> = { saucer: 0.16, igloo: -0.13 }
  for (const [key, item] of Object.entries(ITEMS)) {
    const b = new Batch()
    item.build(b, [1, 2])
    const g = b.bake()
    g.computeBoundingBox()
    const gap = (g.boundingBox?.min.y ?? NaN) + item.half[1], most = allowed[key] ?? 0.075
    assert.ok(Math.abs(gap) <= Math.abs(most), `${item.name}: ${gap.toFixed(3)} m`)
  }
})
