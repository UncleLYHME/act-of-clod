/** All in pane space, shared with the actual arms in Dashboard. */
export const BLADE = { offset: .447, span: .49, centre: .35, lead: .017, base: .039, rest: .07, front: 1.53, rear: 2.86 }

/** Work backwards from a spot on the glass to the last outward or
 * return stroke that passed through it. The rear skips every other
 * cycle. Phase stays below two on the first trip through each arc. */
export const WATER = /* glsl */ `
varying vec4 vSweep;
varying vec2 vSize;
varying float vSalt;

float cleared(vec2 p) {
  float r = length(p);
  if (abs(r - ${BLADE.centre}) > ${BLADE.span / 2}) return 0.;
  float arc = atan(p.y, p.x) - asin(${BLADE.lead} / r) - ${BLADE.rest};
  if (arc < 0. || arc > abs(vSweep.x)) return 0.;
  float hit = acos(clamp(1. - 2. * arc / abs(vSweep.x), -1., 1.)) / 6.283185;
  if (vSweep.y < hit) return 0.;
  float period = vSweep.x < 0. ? 2. : 1.;
  float since = min(mod(vSweep.y - hit, period), mod(vSweep.y + hit - 1., period));
  if (since > fract(vSweep.y)) since += vSweep.z;
  return 1. - smoothstep(.13, .95, since);
}

// A small bright lower rim where light catches the drop, a dark cap
// above it and a highlight facing the sky. Filter out subpixel beads.
vec2 bead(vec2 cell, float pixel, float time) {
  // Stagger columns and bend them slightly. Small drops can stray
  // further from the middle of a cell without crossing its edge.
  float salt = floor(vSalt + .5);
  cell.x += .28 * sin(.82 * cell.y + salt);
  cell.y += fract(floor(cell.x) * .618034 + salt * .36);
  vec3 seed = fract((vec3(floor(cell), floor(cell.x)) + salt) * vec3(.1031,.103,.0973));
  seed += dot(seed, seed.yzx + 33.33);
  vec3 k = fract((seed.xxy + seed.yxx) * seed.zyx);
  float age = fract(time * (.14 + .1 * k.x) + k.y);
  float moving = smoothstep(.66, .95, k.z), slide = smoothstep(.46, .98, age) * moving;
  float size = .043 + .141 * k.z * k.z;
  vec2 d = fract(cell) - .5 + (k.xy - .5) * (.94 - 2.32 * size) * vec2(1., 1. - .72 * moving);
  d.y += slide * .315 - .157 * moving;
  d.y *= 1.01 - .18 * sin(3.14159 * slide);
  float wet = smoothstep(0., .16, age) * (1. - smoothstep(.76, 1., age));
  wet *= .2 + .8 * smoothstep(.23, .77, fract(k.x * 13. + k.y * 23.));
  float edge = 1. - smoothstep(size - pixel, size + pixel, length(d));
  float glint = 1. - smoothstep(.16 * size, .47 * size + pixel, length(d - size * vec2(-.34, .4)));
  return vec2(edge, glint + .68 * edge * smoothstep(.13, .87, -d.y / size)) * wet * (1. - smoothstep(.13, .42, pixel));
}
`

export const SHOW_WATER = /* glsl */ `
{
  float pixel = max(.0001, .51 * length(fwidth(vPane)));
  float water = max(vSweep.w, smoothstep(.6, 1., uWet));
  if (water > .001 && pixel < .023) {
    float dry = 0.;
    if (vSweep.x != 0. && vSweep.y > 0. && vSweep.z < 1.) {
      vec2 p = vPane + vec2(0., .5 * vSize.y - ${BLADE.base});
      dry = cleared(p);
      if (vSweep.x > 0.) dry = max(dry, cleared(p + vec2(${BLADE.offset} * vSize.x, 0.)));
    }
    vec2 beads = bead(vPane * vec2(22., 18.), pixel * 20., uTime);
    if (pixel < .009) beads += bead(vPane * vec2(53., 47.) + .17, pixel * 50., uTime * 1.4) * .51;
    beads *= water * (1. - dry);
    outgoingLight *= 1. - .53 * min(1., beads.x);
    outgoingLight += (.13 + .74 * uHorizon) * beads.y;
    diffuseColor.a = min(1., diffuseColor.a + .33 * beads.x);
  }
}
`
