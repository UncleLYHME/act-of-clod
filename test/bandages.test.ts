import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { bandage, practise, sizeUp, type Patient } from '../src/actor/bandages.ts'
import { Doll } from '../src/actor/doll.ts'
import { Fit } from '../src/actor/fit.ts'
import { outfitOf } from '../src/actor/outfits.ts'
import { fine } from '../src/gfx/batch.ts'
import { build } from '../src/gfx/tier.ts'
import { PARTS, type Part } from '../src/rules/claim.ts'
import type { PersonId } from '../src/rules/people.ts'
import type { Worn } from '../src/rules/shop.ts'

/** Counts how often it has to go over all the clothes. */
class Tailor extends Fit {
  visits = 0
  override unfold(): Float64Array {
    this.visits++
    return super.unfold()
  }
}
const LOOKS: readonly [PersonId, Worn][] = [['gary', {}], ['gary', { hat: 'cone', eyes: 'shades', body: 'plate' }], ['nana', { eyes: 'goggles' }], ['dusty', {}]]
const MEASURED = ['head', 'chest', 'pelvis'] as const satisfies readonly Part[]
const STAGES = [1, 2, 3] as const

/** Somebody nobody has measured yet, in the clothes the game would put on them. */
function patients(id: PersonId, worn: Worn): (p: Part) => Patient {
  const o = outfitOf(id), doll = fine(() => new Doll(o, worn)), known = new Map<Part, Patient>()
  return (p) => {
    const on = doll['layers'][p], who = known.get(p) ?? { fit: on ? new Tailor(on) : null, eyes: p === 'head' && doll['glasses'].length ? new Tailor(doll['glasses']) : null, worn, helmet: o.head === 'helmet' && !worn.hair, shortSleeves: o.sleeve === 'short' }
    known.set(p, who)
    return who
  }
}
const visits = ({ fit, eyes }: Patient): number[] => [fit, eyes].map((f) => (f instanceof Tailor ? f.visits : 0))
function shape(o: THREE.Object3D | null): unknown {
  assert.ok(o instanceof THREE.Mesh)
  const g: THREE.BufferGeometry = o.geometry
  return [...Object.entries(g.attributes).map(([name, a]) => [name, a.array]), g.index?.array]
}

for (const coarse of [false, true]) test(`somebody measured beforehand gets the same bandages, without being measured again${coarse ? ', on a phone too' : ''}`, () => {
  build.coarse = coarse
  try {
    for (const [id, worn] of LOOKS) for (const p of MEASURED) {
      const ahead = patients(id, worn)(p), hit = patients(id, worn)(p), steps = [...sizeUp(p, ahead)].length, rest = sizeUp(p, hit)
      assert.ok(ahead.fit instanceof Tailor && ahead.fit.visits > 0)
      for (let i = 0; i < steps / 2; i++) rest.next()
      const before = visits(ahead), fresh = new Map(STAGES.map((stage) => [stage, shape(bandage(p, stage, patients(id, worn)(p)))]))
      // up, down and up again
      for (const stage of [2, 1, 3, 1, 2] as const) {
        assert.deepEqual(shape(bandage(p, stage, ahead)), fresh.get(stage), `${id} ${p} ${stage}`)
        assert.deepEqual(shape(bandage(p, stage, hit)), fresh.get(stage), `${id} ${p} ${stage}, hit halfway through`)
        rest.next()
      }
      assert.deepEqual(visits(ahead), before, `${id} ${p} was measured in the middle of a crash`)
    }
  } finally { build.coarse = false }
})

test('practice measures everything, makes one of every bandage, and is not more work than it has to be', () => {
  for (const [id, worn] of LOOKS) {
    const who = patients(id, worn), asked: Part[] = []
    const steps = [...practise((p) => { asked.push(p); return who(p) })].length
    // a step a frame: many more and it would seldom be over in time
    assert.ok(steps <= 90, `${id} takes ${steps} steps`)
    // the right side is made of the same shapes as the left, and those that are measured are asked for once more
    const once = PARTS.filter((p) => !p.endsWith('R'))
    assert.deepEqual(asked.toSorted(), [...once.flatMap((p) => STAGES.map(() => p)), ...MEASURED].toSorted())
    const before = MEASURED.map((p) => visits(who(p)))
    for (const p of MEASURED) for (const stage of STAGES) bandage(p, stage, who(p))
    assert.deepEqual(MEASURED.map((p) => visits(who(p))), before)
  }
})
