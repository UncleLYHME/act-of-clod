import { BoxGeometry } from 'three'
import type { Batch } from './batch.ts'
import { LOOK, looks, PATTERN } from './surface.ts'

/** A block has four different banks of windows. Use the same animated
 * blinds and room lights as the older skyline without an object per pane. */
export function windows(b: Batch, w: number, h: number, d: number, y: number, rows: number, seed: number, color: number, pitch = 2.1) {
  const box = new BoxGeometry(), uv = box.getAttribute('uv'), normal = box.getAttribute('normal')
  const finish = new Float32Array(normal.count * 4)
  for (let i = 0; i < normal.count; ++i) {
    if (normal.getY(i)) finish.set(LOOK.plaster, 4 * i)
    else {
      const columns = Math.max(1, Math.round((normal.getX(i) ? d : w) / pitch))
      const face = Math.floor(i / 4)
      finish.set([columns * uv.getX(i), rows * uv.getY(i), seed + .37 * face, PATTERN.towers], i * 4)
    }
  }
  box.setAttribute('aLook', looks(finish))
  b.put(box, color, LOOK.matte, 0, y + h / 2, 0, { s: [w, h, d] })
}
