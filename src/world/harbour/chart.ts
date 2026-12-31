import { inRiver, RIVER } from '../city/avenues.ts'

/** Metres at low tide. The shallow harbour has a solid floor at street level. */
export const TIDE = .68, DECK = 1.02
export const EAST = 41, NORTH = -201, SOUTH = -160
export const QUAY = { width: 2.63, ramp: 2.69 }
export const LIGHT = { x: -18, z: -190, base: 5.6 }
export const WHARF = 18

export function shallows(x: number, z: number): boolean {
  return inRiver(x) || Math.abs(x) < EAST && z > NORTH && z < SOUTH
}

/** Waterline of the basin and two jetties, in the shader's world space.
 * The piles, steps and moorings can break up the edge of the foam. */
export const COAST = `
  float rect(vec2 p, vec2 halfWidth) {
    vec2 d = abs(p) - halfWidth;
    return length(max(d, 0.)) + min(0., max(d.x, d.y));
  }
  float coast(vec2 p) {
    if (p.x > 100.) return ${RIVER.half}. - abs(p.x - ${RIVER.x}.);
    float d = -rect(p - vec2(0., ${(SOUTH + NORTH) / 2}), vec2(${EAST}., ${(SOUTH - NORTH) / 2}));
    d = min(d, length(p - vec2(${LIGHT.x}., ${LIGHT.z}.)) - ${LIGHT.base});
    d = min(d, rect(p - vec2(${LIGHT.x}., -173.), vec2(1.82, 13.)));
    d = min(d, rect(p - vec2(${WHARF}., -175.), vec2(1.82, 15.)));
    for (int i = 0; i < 2; i++) {
      vec2 q = vec2(abs(p.x) - ${WHARF}., p.y + 169. + 10. * float(i));
      d = min(d, rect(q, vec2(10.2, .82)));
    }
    return d;
  }`
