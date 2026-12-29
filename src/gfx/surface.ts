import * as THREE from 'three'
import { clamp, damp, makeRng } from '../core/math.ts'
import { STRAW } from './straw.ts'
import { BEAMS, dipped, LIT_SURFACE } from './dipped.ts'
import { HOLLOWS, RIPPLES } from './rain.ts'

/** Surface patterns drawn in the shader, in the local space of the mesh. */
export const PATTERN = { none: 0, brick: 1, plaster: 2, paving: 3, asphalt: 4, towers: 5, wood: 6, grass: 7, tiles: 8, setts: 9, cobbles: 10, stripes: 11, checks: 12, dots: 13, diamonds: 14, waves: 15, panels: 16, squares: 17, zigzag: 18, stars: 19, bricks: 20, tyre: 21, boxwood: 22, straw: 23 } as const

/** [roughness, metalness, glow, pattern] */
export type Look = readonly [number, number, number, number]
/** The upper half of the 11-bit room index is reserved for halls and landings. */
export const PUBLIC_LIGHT = 1024
export const LOOK = {
  paint: [0.5, 0, 0, 0],
  matte: [0.88, 0, 0, 0],
  gloss: [0.2, 0, 0, 0],
  metal: [0.34, 0.6, 0, 0],
  rubber: [0.95, 0, 0, 0],
  tyre: [0.86, 0, 0, PATTERN.tyre],
  lamp: [0.5, 0, 1.5, 0],
  glow: [0.6, 0, 0.45, 0],
  brick: [0.9, 0, 0, PATTERN.brick],
  plaster: [0.88, 0, 0, PATTERN.plaster],
  paving: [0.86, 0, 0, PATTERN.paving],
  asphalt: [0.94, 0, 0, PATTERN.asphalt],
  wood: [0.75, 0, 0, PATTERN.wood],
  grass: [0.95, 0, 0, PATTERN.grass],
  boxwood: [0.76, 0, 0, PATTERN.boxwood],
  straw: [.96, 0, 0, PATTERN.straw],
  tiles: [0.7, 0, 0, PATTERN.tiles],
  setts: [0.82, 0, 0, PATTERN.setts],
  cobbles: [0.85, 0, 0, PATTERN.cobbles],
} as const satisfies Record<string, Look>

/** Colours for a mesh, from red, green and blue per corner. Half the size of what came in. */
export function tints(rgb: Float32Array): THREE.BufferAttribute {
  const out = new Uint16Array((rgb.length / 3) * 4).fill(65535)
  for (let i = 0, k = 0; i < rgb.length; i += 3, k += 4) for (let j = 0; j < 3; j++) out[k + j] = Math.round(clamp(rgb[i + j] ?? 0) * 65535)
  return new THREE.BufferAttribute(out, 4, true)
}
/** The same for looks, four numbers per corner. */
export function looks(all: Float32Array): THREE.BufferAttribute {
  const out = new Uint16Array(all.length)
  for (let i = 0; i < all.length; i++) out[i] = Math.round((all[i] ?? 0) * (i % 4 === 3 ? 1 : 1000))
  return new THREE.BufferAttribute(out, 4)
}

const CRACKS = 28
/** uLit: how much brighter than usual the lights are on indoors. uWet and uSnow: how much of either is lying about outside.
 * uPeep: middle (0..1), radius (share of the height) and depth of the hole that walls leave around the player when they are in the way. */
export const surfaceUniforms = { uTime: { value: 0 }, uLit: { value: 1 }, uWet: { value: 0 }, uSnow: { value: 0 }, uPeep: { value: new THREE.Vector4() }, uFrame: { value: new THREE.Vector2(1, 1) }, uFeet: { value: 0 }, uGrain: { value: null as THREE.Texture | null }, uRooms: { value: null as THREE.Texture | null }, uCrackCount: { value: 0 }, uCracks: { value: Array.from({ length: CRACKS }, () => new THREE.Vector4()) },
  uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() } }

/** Where masonry has been hit. Newest replaces oldest. */
export const cracks = {
  next: 0,
  size: new Float32Array(CRACKS),
  add(at: { x: number; y: number; z: number }, size: number): void {
    const i = this.next++ % CRACKS
    surfaceUniforms.uCrackCount.value = Math.min(this.next, CRACKS)
    this.size[i] = size
    surfaceUniforms.uCracks.value[i]?.set(at.x, at.y, at.z, size * 0.3)
  },
  /** Cracks run outwards for a moment instead of appearing whole. */
  grow(dt: number): void {
    surfaceUniforms.uCracks.value.forEach((v, i) => { v.w = damp(v.w, this.size[i] ?? 0, 9, dt) })
  },
  clear(): void {
    this.size.fill(0)
    this.next = surfaceUniforms.uCrackCount.value = 0
    for (const v of surfaceUniforms.uCracks.value) v.set(0, 0, 0, 0)
  },
}

/** Four independent octaves-of-value-noise channels that tile. */
function grainTexture(size = 256): THREE.DataTexture {
  const rng = makeRng(77)
  const data = new Uint8Array(size * size * 4)
  for (let c = 0; c < 4; c++) {
    const sum = new Float32Array(size * size)
    let amp = 1
    let norm = 0
    for (let cells = 4 << (c % 2); cells <= 64; cells *= 2) {
      const grid = Float32Array.from({ length: cells * cells }, () => rng())
      const at = (x: number, y: number): number => grid[(y % cells) * cells + (x % cells)] ?? 0
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const u = (x / size) * cells, v = (y / size) * cells
        const i = Math.floor(u), j = Math.floor(v)
        const f = (u - i) ** 2 * (3 - 2 * (u - i)), g = (v - j) ** 2 * (3 - 2 * (v - j))
        const top = at(i, j) * (1 - f) + at(i + 1, j) * f
        const bot = at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f
        const k = y * size + x
        sum[k] = (sum[k] ?? 0) + (top * (1 - g) + bot * g) * amp
      }
      norm += amp
      amp *= 0.55
    }
    for (let k = 0; k < sum.length; k++) data[k * 4 + c] = Math.round(((sum[k] ?? 0) / norm) * 255)
  }
  const t = new THREE.DataTexture(data, size, size)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = brisk ? 1 : 4
  t.needsUpdate = true
  return t
}

const COLOUR = /* glsl */ `
{
  #ifdef PEEP
  if (uPeep.z > 0. && vViewPosition.z < uPeep.w && vWY > uFeet - .25 && (vWN.y < .6 || vWY > uFeet + .3)) {
    vec2 o = gl_FragCoord.xy / uFrame - uPeep.xy; o.x *= uFrame.x / uFrame.y;
    float edge = fract(52.9829 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711, .00584))));
    if (length(o) < uPeep.z * (.86 + .14 * edge)) discard;
  }
  #endif
  vec3 an = abs(normalize(vLN));
  vec2 q = an.y > .6 ? vLP.xz : an.x > an.z ? vLP.zy : vLP.xy;
  float far = length(vViewPosition), near = 1. - smoothstep(18., 60., far);
  vec4 g1 = texture2D(uGrain, q * .11), g2 = texture2D(uGrain, q * .9 + .3);
  int pat = int(vLook.w + .5), room = pat / 32; pat -= room * 32;
  vec3 road = vec3(1000., 0., 0.);
  #ifdef CLOD_CRACKS
  if (room > 0) {
    vec4 on = texelFetch(uRooms, ivec2(room % 64, room / 64 * 2), 0), spot = texelFetch(uRooms, ivec2(room % 64, room / 64 * 2 + 1), 0);
    if (room >= ${PUBLIC_LIGHT}) {
      // Shared, always-on lights. Repeat one fitting down the hall. The
      // stairwell instead has a sconce opposite each turn, above the railing.
      vec3 delta = vLP - spot.xyz;
      if (spot.w > 0.) {
        float across = dot(delta.xz, on.xy);
        float along = abs(dot(delta.xz, vec2(-on.y, on.x)));
        float fromLight = abs(fract(across / spot.w + .5) - .5);
        float down = clamp(-delta.y / on.z, 0., 1.);
        float pool = 1. - smoothstep(.0, .51, fromLight * (1.16 - down * .26));
        float edge = 1. - .38 * smoothstep(.55, 1., along) * smoothstep(.78, 1., down);
        roomLight = (vec3(.42, .46, .57) + vec3(1.27, .96, .55) * pool * (1. - .29 * down)) * edge;
      } else {
        float pool = 1. - smoothstep(.0, 3.25, length(delta));
        roomLight = vec3(.57, .60, .71) + vec3(1.45, .98, .51) * pool;
      }
    } else {
      roomLight = on.rgb; roomLamp = on.a;
      if (spot.w > 0.) { float k = 1. - smoothstep(.0, 1., length(vLP - spot.xyz) / spot.w); roomLight *= .05 + 1.1 * k * k; }
      // A soft pool directly beneath each ceiling fitting. The corners stay
      // cool, and an unlit room keeps the colour of the street outside.
      if (spot.w < 0. && far < 36.) {
        vec3 delta = vLP - spot.xyz;
        float radius = max(2.8, -spot.w * .89);
        float pool = 1. - smoothstep(.1, radius, length(delta.xz));
        float warm = pool * (.79 + .21 * smoothstep(-2., .8, delta.y));
        float fade = 1. - smoothstep(22., 36., far);
        roomLight *= mix(vec3(1.), vec3(.69, .67, .72) + warm * vec3(.89, .73, .47), fade);
      }
    }
  }
  #endif
  float upright = 1. - smoothstep(.5, .7, an.y);
  vec3 c = diffuseColor.rgb;
  c *= 1. + (g1.r - .5) * .22 + (g2.g - .5) * .14 * near;
  if (pat == ${PATTERN.brick} && upright > .5) {
    vec2 b = vec2(q.x / .46, q.y / .19); float row = floor(b.y); b.x += mod(row, 2.) * .5;
    vec2 f = fract(b), id = vec2(floor(b.x), row), w = fwidth(b) + .001;
    float joint = max(smoothstep(.05 + w.x, .05, min(f.x, 1. - f.x)), smoothstep(.10 + w.y, .10, min(f.y, 1. - f.y)));
    float tone = fract(sin(dot(id, vec2(41.3, 289.1))) * 4375.5);
    c *= mix(1., .84 + tone * .3, near); c = mix(c, c * .62 + vec3(.13, .11, .10), joint * .75 * near);
    localRough += joint * .05;
  } else if (pat == ${PATTERN.plaster}) {
    float run = texture2D(uGrain, vec2(q.x * .21, q.y * .018)).b;
    c *= 1. - .24 * upright * smoothstep(.5, .78, run);
    float patchy = smoothstep(.66, .71, g1.a + (g2.r - .5) * .1); c = mix(c, c * .8 + vec3(.05, .03, .02), patchy * .6 * upright);
  } else if ((pat == ${PATTERN.paving} || pat == ${PATTERN.setts}) && an.y > .6) {
    vec2 b = q / (pat == ${PATTERN.setts} ? vec2(.48,.29) : vec2(1.5, 1.)); b.x += mod(floor(b.y), 2.) * .5; vec2 f = fract(b), w = fwidth(b) + .001;
    float joint = max(smoothstep(.02 + w.x, .02, min(f.x, 1. - f.x)), smoothstep(.03 + w.y, .03, min(f.y, 1. - f.y)));
    float tone = fract(sin(dot(floor(b), vec2(12.98, 78.2))) * 4375.5);
    c *= mix(1., .88 + tone * .2, 1. - smoothstep(40., 110., far)); c *= 1. - joint * .34 * (1. - smoothstep(25., 80., far));
  } else if (pat == ${PATTERN.cobbles} && an.y > .6) {
    float r = length(q), ring = floor(r / .55), n = max(6., floor(6.283 * (ring + .5))); float a = atan(q.y, q.x) / 6.2832 * n + mod(ring, 2.) * .5;
    vec2 f = vec2(fract(a), fract(r / .55)); float joint = max(smoothstep(.1, .04, min(f.x, 1. - f.x)), smoothstep(.12, .05, min(f.y, 1. - f.y)));
    float tone = fract(sin(dot(vec2(floor(a), ring), vec2(12.98, 78.2))) * 4375.5), fade = 1. - smoothstep(25., 75., far);
    c *= mix(1., .82 + tone * .32, fade); c *= 1. - joint * .4 * fade;
  } else if (pat == ${PATTERN.asphalt}) {
    // Vary the spacing and direction of the aggregate. A regular tile
    // turns into a grid at the grazing angle of the chase camera.
    vec2 stone = mat2(3.37, 1.65, -1.65, 3.37) * q + .91 * g1.ba + .25 * g2.rg;
    vec4 grit = texture2D(uGrain, stone);
    c *= 1. + ((g2.b - .5) * .25 + (grit.a - grit.g) * .41) * near;
    c *= 1. - smoothstep(.62, .72, g1.a) * .14;
    if (vWY < .04 && an.y > .6) {
      // Longitudinal wear follows the lanes. Repairs end in short
      // fractures, with a filtered edge even at a shallow camera angle.
      road = lane(q);
      c *= 1. - rut(road, g1.r) * .095 * near;
      float fault = abs(road.x + 1.1 + (g1.g - .5) * 1.24 + (g2.b - .5) * .172);
      float fuzz = .007 + fwidth(fault) * .7;
      float line = 1. - smoothstep(.012, .012 + fuzz, fault);
      c *= 1. - line * smoothstep(.46, .63, g1.a) * .56 * min(1., .017 / fuzz) * near;
    }
  } else if (pat == ${PATTERN.towers}) {
    // These walls carry an exact bay count rather than a world-space
    // projection. Filter the fine bars away before they can shimmer.
    vec2 f = fract(vLook.xy), k = floor(vLook.xy), w = .68 * fwidth(vLook.xy) + .001;
    vec3 seed = fract(vec3(k, floor(vLook.z * 100. + .5)) * vec3(.1031,.103,.0973));
    seed += dot(seed, seed.yzx + 33.33);
    float id = fract((seed.x + seed.y) * seed.z);
    float phase = uTime * (.017 + id * .017) + id * 13.413;
    float choice = fract(floor(phase) * .38197 + id * 34.377);
    float dusk = smoothstep(1.35, 2.65, uLit);
    float threshold = .81 - dusk * .31;
    float lit = mix(smoothstep(threshold - .02, threshold + .02, fract(choice - .38197)),
      smoothstep(threshold - .02, threshold + .02, choice), smoothstep(0., .019, fract(phase)));
    vec2 d = abs(f - vec2(.5, .49));
    vec2 trim = 1. - smoothstep(vec2(.30,.317) - w, vec2(.30,.317) + w, d);
    vec2 inner = 1. - smoothstep(vec2(.255,.281) - w, vec2(.255,.281) + w, d);
    float sill = (1. - smoothstep(.35 - w.x, .35 + w.x, d.x)) * (1. - smoothstep(.036 - w.y, .036 + w.y, abs(f.y - .172)));
    float frame = 1. - smoothstep(.023, .063, max(w.x,w.y));
    float bars = min(smoothstep(.01 - w.x, .01 + w.x, d.x), smoothstep(.014 - w.y, .014 + w.y, abs(f.y - .594)));
    float glass = inner.x * inner.y * mix(1., bars, frame);
    vec3 cool = mix(vec3(.057,.072,.129),vec3(.204,.31,.41), f.y * (.66 + .34 * id));
    vec3 warm = mix(vec3(.96,.38,.107),vec3(.98,.83,.52), fract(id * 8.1));
    float blind = smoothstep(.43 - w.y, .43 + w.y, f.y - .67 * fract(id * 3.871));
    vec3 windowColor = mix(cool * (1. - dusk * .66), warm * (.58 + .39 * f.y), lit);
    windowColor = mix(windowColor, mix(c, warm, .36 * lit), blind * .74);
    c *= 1. - .17 * smoothstep(.86,.99,f.y);
    c = mix(c, c * .53 + vec3(.025,.024,.03), trim.x * trim.y);
    c = mix(c, windowColor, glass * .9);
    c += sill * vec3(.19,.155,.114);
    finish = vec3(.78 - glass * .29, 0., 0.);
    localGlow += glass * lit * (.20 + .24 * dusk) * (1. - .72 * blind);
  } else if (pat == ${PATTERN.wood}) {
    vec2 b = an.y > .6 ? q.yx : q; float fibre = texture2D(uGrain, vec2(b.x * 1.1, b.y * .09)).r; c *= .78 + fibre * .45;
  } else if (pat == ${PATTERN.grass}) {
    // Break up the turf at three scales. The fine blades disappear
    // before their spacing can shimmer under a moving chase camera.
    vec3 meadow = texture2D(uGrain, mat2(.016, .007, -.007, .016) * q).rgb;
    vec2 field = mat2(.202, -.127, .127, .202) * q + meadow.bg * .44;
    vec3 tuft = texture2D(uGrain, field).rgb;
    float dry = smoothstep(.43, .74, meadow.r * .68 + .32 * tuft.b);
    c *= .84 + meadow.g * .28 + .32 * (tuft.r - .5);
    c *= mix(vec3(.92, 1.09, .96), vec3(1.17, 1.04, .75), dry);
    if (near > .0) {
      vec2 grass = mat2(1.4, .52, -.42, 2.83) * q + g2.rg * .35;
      float fleck = texture2D(uGrain, grass).a;
      c *= 1. + near * ((g2.g - .5) * .36 + (fleck - .5) * .49);
    }
  } else if (pat == ${PATTERN.straw}) {
    ${STRAW}
  } else if (pat == ${PATTERN.boxwood}) {
    // Interleave the light-catching tips with the darker cut surface.
    // Two oblique projections keep the flecks continuous on a curved hedge.
    vec2 a = vec2(vLP.x - vLP.z * .71, vLP.y + vLP.z * .69);
    vec2 b = vec2(vLP.z - vLP.y * .64, vLP.x + vLP.y * .73);
    vec4 tips = texture2D(uGrain, a * 9.17 + .21 * g2.rg);
    vec4 cut = texture2D(uGrain, b * 7.61 + .293 * tips.ag);
    float crown = .876 + .143 * vLN.y + .186 * g1.g;
    float speck = smoothstep(.76, 1.37, tips.g + cut.a);
    float tuftLight = smoothstep(.45, .72, g2.r);
    c *= crown * (1. + near * (.915 * (speck - .33) + .34 * (tuftLight - .35)));
    c += near * speck * vec3(.024,.02,.004);
  } else if (pat == ${PATTERN.tiles}) {
    vec2 b = vec2(q.x / .5, length(vLP.xz) * 1.7 + vLP.y * 2.6); b.x += mod(floor(b.y), 2.) * .5; float s = fract(b.y); c *= mix(1., .72 + .4 * s, near);
  } else if (pat == ${PATTERN.tyre}) {
    // Axle is local X. Continuous rain channels with offset shoulder
    // blocks. Fade the smaller cuts before they can strobe while rolling.
    float x = abs(vLP.x), side = smoothstep(.101, .119, x);
    float px = max(.0001, fwidth(vLP.x));
    float grooves = min(abs(x - .022), abs(x - .064));
    float channel = 1. - smoothstep(.003 - px, .006 + px, grooves);
    float block = atan(vLP.y, vLP.z) * (36. / 6.2831853) + .4 * step(0., vLP.x) + x * 5.;
    float w = min(.5, fwidth(block));
    float siping = (1. - smoothstep(.025 - w, .084 + w, abs(fract(block) - .5))) * smoothstep(.028, .078, x);
    float edge = abs(length(vLP.yz) - .256);
    float ridge = (1. - smoothstep(.002, .007, edge)) * side;
    c *= 1. + (1. - smoothstep(4., 12., far)) * (.35 * ridge - .68 * max(channel, siping * (1. - side)));
    c *= 1. - .16 * uWet;
    localRough -= .34 * uWet;
  } else if (pat >= ${PATTERN.stripes}) {
    // wallpaper: one shape, in a lighter or darker shade of whatever the wall is
    float s = 0., sh = .66, w = fwidth(q.x) + fwidth(q.y) + .004;
    if (pat == ${PATTERN.stripes}) s = smoothstep(-w, w, abs(fract(q.x / .5) - .5) * .5 - .125);
    else if (pat == ${PATTERN.checks}) { vec2 f = floor(q / .5); s = mod(f.x + f.y, 2.); sh = .5; }
    else if (pat == ${PATTERN.dots}) { vec2 f = q / .4; f.x += mod(floor(f.y), 2.) * .5; s = 1. - smoothstep(.09 - w, .09 + w, length(fract(f) - .5) * .4); sh = 1.7; }
    else if (pat == ${PATTERN.diamonds}) { vec2 f = abs(fract(q / vec2(.6, .8)) - .5); s = smoothstep(-w, w, .46 - f.x - f.y); sh = .72; }
    else if (pat == ${PATTERN.waves}) s = smoothstep(-w, w, abs(fract((q.y + sin(q.x * 6.) * .09) / .42) - .5) * .42 - .11);
    else if (pat == ${PATTERN.panels}) { s = 1. - smoothstep(.012, .012 + w, abs(fract(q.x / .32) - .5) * .32); sh = .5; }
    else if (pat == ${PATTERN.squares}) { vec2 f = abs(fract(q / .3) - .5) * .3; s = smoothstep(.138 - w, .138 + w, max(f.x, f.y)); sh = 1.6; }
    else if (pat == ${PATTERN.zigzag}) s = smoothstep(-w, w, abs(fract((q.y + abs(fract(q.x / .6) - .5) * .5) / .4) - .5) * .4 - .1);
    else if (pat == ${PATTERN.stars}) { vec2 id = floor(q / .55), f = (fract(q / .55) - .5) * .55; f += (fract(sin(dot(id, vec2(41.3, 28.1))) * vec2(437.5, 281.3)) - .5) * .22; s = 1. - smoothstep(.02, .02 + w, abs(f.x) * abs(f.y) * 22. + length(f) * .32); sh = 2.2; }
    else { vec2 b = vec2(q.x / .46, q.y / .19); b.x += mod(floor(b.y), 2.) * .5; vec2 f = abs(fract(b) - .5) * vec2(.46, .19); s = max(smoothstep(.222 - w, .222 + w, f.x), smoothstep(.087 - w, .087 + w, f.y)); sh = .62; }
    c = mix(c, sh > 1. ? mix(c * sh, vec3(.95), .35) : c * sh, s * (1. - smoothstep(35., 90., far)));
  }
  #ifdef CLOD_CRACKS
  // Indoor metal and wood stay dry too, even with the lights off.
  float open = float(room == 0) * step(finish.z, .05) * smoothstep(.55, .85, vWN.y);
  if (uWet > 0. && open > 0.) {
    bool street = road.z > 0.;
    float pool = street ? inRoad(road, g1, g2) : smoothstep(.5, .56, g1.a + (g2.r - .5) * .08);
    c *= 1. - uWet * open * (.29 + .19 * pool);
    localRough -= uWet * open * (.34 + (street ? .47 : .6) * pool);
    if (pat == ${PATTERN.asphalt} || pat == ${PATTERN.paving} || pat == ${PATTERN.cobbles} || pat == ${PATTERN.setts}) {
      // A cool, broken reflection of the sky remains between the pools of lamplight.
      float glance = 1. - clamp((cameraPosition.y - vLP.y) / max(.1,far),0.,1.);
      float shade = smoothstep(1.6,2.5,uLit);
      float shine = .09 + (street ? .52 : .76) * pool;
      if (street && uWet > .8 && far < 19.) {
        float ring = drops(q, uTime) * (1. - smoothstep(10., 19., far)) * pool;
        shine += ring * 1.8;
        localRough += ring * .2;
      }
      c += uWet * open * shine * (.15 + glance * glance) * mix(vec3(.06,.094,.13), vec3(.052,.12,.25), shade);
    }
  }
  if (uSnow > 0.) { float lie = uSnow * open * smoothstep(.3, .46, g1.r + (g2.g - .5) * .16); c = mix(c, vec3(.86, .9, .97) * (.94 + g2.r * .1), lie * .95); }
  vec4 g3 = texture2D(uGrain, q * .55); float px = length(fwidth(q));
  for (int i = 0; i < ${CRACKS}; i++) {
    if (i >= uCrackCount) break;
    vec4 k = uCracks[i];
    if (k.w <= 0.) continue;
    vec3 off = vLP - k.xyz; float d = length(off);
    if (d > k.w) continue;
    vec2 o = an.y > .6 ? off.xz : an.x > an.z ? off.zy : off.xy;
    float r = length(o) + .001, seed = fract(k.x * 7.31 + k.z * 3.17), left = 1. - d / k.w;
    // rays wander as they go; rings only join some of them
    float turn = atan(o.y, o.x) / 6.2832 * 11. + seed * 9. + (g3.r - .5) * 2.6 + (g2.g - .5) * .5;
    float ray = abs(fract(turn) - .5) * 6.2832 * r / 11., spoke = floor(turn);
    float ring = abs(fract(r / .62 + fract(sin(spoke * 12.9) * 43.7) + (g2.r - .5) * .5) - .5) * .62;
    float wide = .012 + .05 * left, soft = px + .004;
    float line = smoothstep(wide + soft, wide - .004, ray) * smoothstep(0., .25, left + (g2.b - .5) * .4);
    line = max(line, smoothstep(wide * .7 + soft, wide * .7 - .004, ring) * step(.45, fract(sin(spoke * 78.2 + floor(r / .62)) * 437.5)) * smoothstep(.2, .6, left));
    float crater = smoothstep(.86, .97, left + (g2.r - .5) * .16);
    c = mix(c, c * .16 + vec3(.015, .01, .01), min(1., line)); c = mix(c, c * .5 + vec3(.1, .08, .06), crater * .8);
  }
  #endif
  // sun-bleached corners and soot under ledges keep plain colours from looking like plastic
  float bend = length(fwidth(vLN)) / (length(fwidth(vLP)) + 1e-5);
  c = mix(c, min(c * 1.35 + .05, vec3(.88)), smoothstep(9., 30., bend) * near * (.25 + g2.b * .6) * step(.3, finish.x));
  c *= 1. - .22 * clamp(-normalize(vLN).y, 0., 1.);
  c *= mix(vec3(.3, .31, .36), vec3(1.), min(roomLight, 1.));
  diffuseColor.rgb = max(c, 0.);
}`

/** Everything that may have to make way for the player. */
const peepers = new Set<THREE.Material>()
/** A copy, for something that needs to change a few things. */
export function variant(cracked = false): THREE.MeshStandardMaterial {
  const from = surface(cracked), m = from.clone()
  m.onBeforeCompile = from.onBeforeCompile
  m.customProgramCacheKey = from.customProgramCacheKey
  peepers.add(m)
  return m
}
/** Glass, for a shape that has been through `pane`: what is behind it, and the sky and the street in front of it. */
export function glass(opacity: number): THREE.MeshStandardMaterial {
  const m = variant()
  m.transparent = true
  m.opacity = opacity
  m.depthWrite = false
  m.defines = { ...m.defines, MIRROR: '' }
  return m
}
/** White all over, for whatever colours it in later, and the same look everywhere. */
export function plain(g: THREE.BufferGeometry, kind: Look): THREE.BufferGeometry {
  const n = g.getAttribute('position').count, look = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) look.set(kind, i * 4)
  return g.setAttribute('color', tints(new Float32Array(n * 3).fill(1))).setAttribute('aLook', looks(look))
}
export const pane = (g: THREE.BufferGeometry): THREE.BufferGeometry => plain(g, LOOK.gloss)
let peeping = false, brisk = false
/** Walls can have a hole in them. A graphics card that knows they might has to paint everything behind every wall, so only say so when it is true. */
export function peep(on: boolean): void {
  if (on === peeping) return
  peeping = on
  define('PEEP', on)
}
function define(name: string, on: boolean): void {
  for (const m of peepers) {
    m.defines = { ...m.defines }
    if (on) m.defines[name] = ''
    else delete m.defines[name]
    m.needsUpdate = true
  }
}
/** A copy that has the hole in it already, or nothing if this never makes way. It is drawn with the very same shader. */
export function pierced(m: THREE.Material): THREE.Material | null {
  if (!peepers.has(m)) return null
  const c = m.clone(), { PEEP: _, ...rest } = m.defines ?? {}
  c.onBeforeCompile = m.onBeforeCompile
  c.customProgramCacheKey = m.customProgramCacheKey
  // last, as `peep` does it: three goes by the order as well
  c.defines = { ...rest, PEEP: '' }
  return c
}
/** Light worked out the short way, for phones: matt things look the same, and shiny ones nearly. */
export function hurry(on: boolean): void {
  if (on === brisk) return
  brisk = on
  define('BRISK', on)
  const grain = surfaceUniforms.uGrain.value
  if (!grain) return
  grain.anisotropy = on ? 1 : 4
  grain.needsUpdate = true
}
const BRISK = /* glsl */ `#include <lights_physical_pars_fragment>
#ifdef BRISK
#undef RE_Direct
#undef RE_IndirectDiffuse
#undef RE_IndirectSpecular
void clodDirect(const in IncidentLight l, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cn, const in PhysicalMaterial m, inout ReflectedLight r) {
  float nl = saturate(dot(n, l.direction)); if (nl <= 0.) return;
  vec3 lit = nl * l.color; float a = m.roughness * m.roughness, nh = saturate(dot(n, normalize(l.direction + v))), a2 = a * a, d = nh * nh * (a2 - 1.) + 1.;
  r.directDiffuse += lit * RECIPROCAL_PI * m.diffuseColor;
  r.directSpecular += lit * m.specularColor * min(RECIPROCAL_PI * a2 / (d * d) * .25 / max(.25, a), 8.);
}
void clodDiffuse(const in vec3 light, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cn, const in PhysicalMaterial m, inout ReflectedLight r) { r.indirectDiffuse += light * RECIPROCAL_PI * (m.diffuseColor + m.specularColor); }
#define RE_Direct clodDirect
#define RE_IndirectDiffuse clodDiffuse
#endif
#if defined(BRISK) || defined(MIRROR)
uniform vec3 uTop, uMid, uHorizon;
// what the sky looks like in that direction, and under it the street
vec3 clodSky(const in vec3 d, const in float blur) {
  vec3 c = mix(mix(uHorizon, uMid, smoothstep(-blur * .3, .26 + blur, d.y)), uTop, smoothstep(.16 - blur, .8 + blur, d.y));
  return mix(uHorizon * vec3(.3, .28, .34), c, smoothstep(-.12 - blur, .04 + blur, d.y));
}
#endif`
/** Shiny things show the sky, and panes of glass the other side of the street as well. */
const SHINE = /* glsl */ `#include <lights_fragment_end>
#if defined(BRISK) || defined(MIRROR)
{
  vec3 ref = inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix); float facing = 1. - saturate(dot(geometryNormal, geometryViewDir)); facing *= facing; facing *= facing;
  #ifdef CAR_GLASS
  // Broad reflections on curved windscreens. Moving the horizon
  // across a passenger's face shouldn't cut a hard stripe through it.
  vec3 seen = clodSky(ref, .13);
  float row = smoothstep(-.17, .09, ref.y) * (1. - smoothstep(.07, .43, ref.y));
  seen = mix(seen, uHorizon * vec3(.43, .4, .42), row * (.65 + .15 * sin(dot(ref.xz, vec2(17., 8.)))));
  glassy = min(.76, .062 + facing * .95);
  reflectedLight.directDiffuse *= 1. - glassy; reflectedLight.indirectSpecular = seen * glassy;
  #elif defined(MIRROR)
  vec3 seen = clodSky(ref, 0.); float turn = atan(ref.x, ref.z) * 7., roof = .1 + .22 * fract(sin(floor(turn) * 91.7) * 437.5);
  vec3 town = mix(uHorizon, uMid, .35) * vec3(.5, .42, .44) * (.75 + .4 * fract(sin(floor(turn) * 47.1) * 91.3));
  seen = mix(seen, town, smoothstep(roof + .02, roof - .02, ref.y) * step(-.05, ref.y));
  glassy = min(.85, .1 + facing * 1.1); reflectedLight.directDiffuse *= 1. - glassy; reflectedLight.indirectSpecular = seen * glassy * min(roomLight, 1.);
  #else
  float gloss = 1. - material.roughness; gloss *= gloss;
  reflectedLight.indirectSpecular += clodSky(ref, material.roughness) * (max(material.specularColor, vec3(.12 * gloss)) + (1. - material.specularColor) * facing * .6) * gloss * min(roomLight, 1.);
  #endif
}
#endif`
/** Whatever a pane reflects is there however thin the glass is. */
const PANE = `#ifdef MIRROR
diffuseColor.a = min(1., diffuseColor.a + glassy); outgoingLight = (outgoingLight - reflectedLight.indirectSpecular) * (1. - glassy) + reflectedLight.indirectSpecular / diffuseColor.a;
#endif
#include <opaque_fragment>`

const shared: { plain?: THREE.MeshStandardMaterial; cracked?: THREE.MeshStandardMaterial } = {}

/**
 * Every solid thing in the game uses this one material; colour, finish and pattern live in the vertices.
 * The cracked version also draws `cracks`, and only makes sense for geometry in world space.
 */
export function surface(cracked = false): THREE.MeshStandardMaterial {
  const known = cracked ? shared.cracked : shared.plain
  if (known) return known
  surfaceUniforms.uGrain.value ??= grainTexture()
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, surfaceUniforms, dipped)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aLook; varying vec4 vLook; varying vec3 vLP, vLN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLook = vec4(aLook.xyz * .001, aLook.w); vLP = position; vLN = normal;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec4 vLook; varying vec3 vLP, vLN;\n// worked out per dot: whatever is handed over from the corners is paid for by every corner in town\n#define vWN inverseTransformDirection(normalize(vNormal), viewMatrix)\n#define vWY (cameraPosition.y - dot(viewMatrix[1].xyz, vViewPosition))\nuniform float uFeet; uniform vec4 uPeep; uniform vec2 uFrame;\n${cracked ? `#define CLOD_CRACKS\nuniform int uCrackCount; uniform vec4 uCracks[${CRACKS}]; uniform highp sampler2D uRooms;` : ''}\nuniform float uTime, uLit, uWet, uSnow; uniform sampler2D uGrain; float glassy = 0., localRough = 0., localGlow = 0., roomLamp = 1.; vec3 roomLight = vec3(1.);`)
      .replace('#include <lights_physical_pars_fragment>', BEAMS + BRISK + HOLLOWS + (cracked ? RIPPLES : ''))
      .replace('#include <lights_fragment_end>', SHINE + LIT_SURFACE)
      .replace('#include <opaque_fragment>', PANE)
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 finish = vLook.xyz;\n${COLOUR}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(finish.x + localRough, .05, 1.);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = finish.y;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * (finish.z + localGlow) * (finish.z > 1. ? vec3(roomLamp) : uLit * roomLight);
        { float edge = 1. - saturate(dot(normalize(normal), normalize(vViewPosition))); totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .86, .68) * pow(edge, 4.) * .28 * (1. - smoothstep(20., 60., length(vViewPosition)));
          float rim = smoothstep(1.5, 2.5, uLit) * (1. - smoothstep(5., 13., length(vViewPosition)));
          // Keep the warm silhouette on the people. Wet tar picks
          // up the night sky and the lamps reflected on it instead.
          float wetTar = uWet * float(abs(vLook.w - ${PATTERN.asphalt}.) < .5 && vWY < .04);
          totalEmissiveRadiance += mix(vec3(1., .52, .19), vec3(.027,.054,.13), wetTar)
            * rim * (.24 * edge * edge + .19 * diffuseColor.rgb); }`)
  }
  if (brisk) m.defines = { ...m.defines, BRISK: '' }
  peepers.add(m)
  m.customProgramCacheKey = () => (cracked ? 'clod-cracked' : 'clod-surface')
  if (cracked) shared.cracked = m
  else shared.plain = m
  return m
}
