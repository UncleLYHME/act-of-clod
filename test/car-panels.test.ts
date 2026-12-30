import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { Boarding } from '../src/actor/boarding.ts'
import { stuntCar } from '../src/world/stunts.ts'
import { carSpec, vanSpec } from '../src/world/vehicles.ts'

const hatch = () => carSpec([0, 0, 0], 0, 0xd9583f)
const van = () => vanSpec([0, 0, 0], 0, { name: 'Delivery', color: 0x4f8f9f, band: 0xf0e2c0, value: 1500 })

test('each row has its own handle, window and outward swing on the correct side', () => {
  for (const spec of [hatch(), van()]) {
    const { doors } = spec.axles!
    assert.equal(doors.length, spec.cabin!.seats.length)
    for (const [index, door] of doors.entries()) {
      const { at } = spec.cabin!.seats[index]!
      assert.equal(door.seat, index)
      assert.equal(door.side, Math.sign(at[0]))
      assert.ok(Math.abs(door.outer.z - at[2]) < .22)
      const pane = spec.cabin!.panes.find(p => p.door === door.id)
      assert.ok(pane && Math.abs(pane.at[2] - at[2]) < .18)
      const path = new Boarding(door, at, -.68)
      assert.ok(Math.abs(path.start.z - door.outer.z) < .32)
      path.swing(.5)
      const opened = door.outer.clone().applyMatrix4(door.leaf.matrix)
      assert.ok(door.side * (opened.x - door.outer.x) > .32)
      assert.ok(doors.every(d => d === door || !d.angle))
      path.swing(1)
    }
  }
})

test('a lifting hood, glazed hatch and split cargo leaves swing about fixed hinges and reset', () => {
  for (const spec of [hatch(), van()]) {
    const a = spec.axles!
    assert.deepEqual(a.covers.map(c => c.kind), a.truck ? ['hood', 'cargo', 'cargo'] : ['hood', 'boot'])
    for (const panel of a.covers) {
      const at = panel.handle.clone(), hinge = panel.pivot.clone()
      panel.pose(panel.arc)
      assert.ok(hinge.applyMatrix4(panel.leaf.matrix).distanceTo(panel.pivot) < 1e-6)
      at.applyMatrix4(panel.leaf.matrix)
      if (panel.kind === 'cargo') assert.ok(at.z < panel.handle.z - .4)
      else assert.ok(at.y > panel.handle.y + .32)
    }
    if (!a.truck) {
      const rear = spec.cabin!.panes.find(p => p.ry === Math.PI)!
      assert.equal(rear.door, a.covers[1]!.id)
      assert.ok(new THREE.Vector3(...rear.at).applyMatrix4(a.covers[1]!.leaf.matrix).y > 1.03)
    }
    a.reset()
    for (const panel of a.covers) assert.equal(panel.angle, 0)
  }
})

test('rally stripes below the rear window rise with the tailgate', () => {
  const a = stuntCar().axles!, gate = a.covers[1]!
  const marks = (mesh: THREE.Mesh) => {
    const p = mesh.geometry.getAttribute('position'), out = new Set<number>()
    for (let i = 0; i < p.count; i++) {
      if (p.getZ(i) < -1.75 && Math.abs(p.getX(i)) > .3 && Math.abs(p.getX(i)) < .42 && p.getY(i) < .2) {
        out.add(Math.sign(p.getX(i)))
        assert.ok(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(gate.leaf.matrix).y > 1)
      }
    }
    return out.size
  }
  gate.pose(gate.arc)
  assert.equal(marks(a.stripes!), 0)
  assert.equal(marks(gate.leaf), 2)
})
