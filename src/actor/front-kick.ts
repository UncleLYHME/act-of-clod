import { clamp, lerp } from '../core/math.ts'

/** The rounded end of the shoe travels horizontally at shin height.
 * Both the pose and the contact sweep use the same distance in metres. */
export const KNEE_UP = .142, FULL_STRETCH = .258, FOOT_DOWN = .56
export const TOE = { side: .11, height: .47, radius: .078, reach: .837 }

export interface FrontKick {
  kind: 'kick'
  time: number
  left: boolean
  /** A solid contact stops the extension and starts the recoil early. */
  contact?: { time: number; distance: number }
}

const ease = (v: number): number => { const u = clamp(v); return u * u * (3 - 2 * u) }

export function extension(t: number): number {
  return lerp(.022, TOE.reach, ease((t - KNEE_UP) / (FULL_STRETCH - KNEE_UP)))
}

/** Lift a bent knee, snap the lower leg out, fold it back before
 * lowering the thigh. A miss hangs at full stretch for a beat. */
export function frontKick({ time: t, contact }: FrontKick) {
  const k = ease(t / KNEE_UP) * (1 - ease((t - .38) / (FOOT_DOWN - .38)))
  const recoil = ease((t - (contact ? contact.time + .039 : .301)) / .119)
  const reach = lerp(contact?.distance ?? extension(t), -.016, recoil)
  const drive = ease((t - .087) / .159) * (1 - recoil)
  return {
    k, drive,
    shoe: { forward: reach - .128, lift: .397 - recoil * .067, pitch: .55 - .67 * ease(t / KNEE_UP) + .54 * recoil },
  }
}
