import { DataTexture, LinearFilter, RGFormat } from 'three'
import { offset, STREETS } from '../world/city/avenues.ts'
import { BORDER, CROSS, LOOP, SPURS, STUNT, WASH, YARD } from '../world/layout.ts'

// Encode distance to the lane centre and half width at metre intervals.
// A small shared texture keeps the full street search out of every pixel.
const LEFT = 54, TOP = -300, WIDTH = 1024, HEIGHT = 576
export function roadTexture(): DataTexture {
  const data = new Uint8Array(2 * WIDTH * HEIGHT)
  for (const s of STREETS) {
    const x0 = Math.floor(Math.min(s.x, s.u)) - 5, x1 = Math.ceil(Math.max(s.x, s.u)) + 5
    const z0 = Math.floor(Math.min(s.z, s.v)) - 5, z1 = Math.ceil(Math.max(s.z, s.v)) + 5
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const edge = offset(s, x, z), i = ((z - TOP) * WIDTH + x - LEFT) * 2
      if (edge > 1 || data[i + 1] && data[i]! - data[i + 1]! <= edge * 48) continue
      data[i] = Math.round((s.half + edge) * 48)
      data[i + 1] = Math.round(s.half * 48)
    }
  }
  const t = new DataTexture(data, WIDTH, HEIGHT, RGFormat)
  t.magFilter = t.minFilter = LinearFilter
  t.needsUpdate = true
  return t
}

// GLSL ES 1.0 needs a decimal point even for a whole number.
const m = (x: number) => x.toFixed(5)

/** The street shader, reflection pass and pools below lights all use
 * this same map. A lane gives the signed distance from the road's
 * centre, the traffic offset and the half width, in metres. */
export const HOLLOWS = /* glsl */ `
  uniform sampler2D uRoads;
  vec3 lane(vec2 p) {
    float x = abs(p.x), z = p.y;
    float crossRoad = z - (${m(CROSS)});
    if (abs(crossRoad) < 4.2 && x < ${m(BORDER.end)}) return vec3(crossRoad, 2.70, 4.2);
    if (x < 5.2 && z > -42. && z < 48.) return vec3(p.x, 1.70, 5.2);

    // The rounded rectangle matches the four bends between the tangents.
    vec2 d = vec2(x - ${m(LOOP.x - LOOP.bend)},
      max(${m(LOOP.north + LOOP.bend)} - z, z - ${m(LOOP.south - LOOP.bend)}));
    float ring = length(max(d, 0.)) + min(0., max(d.x, d.y)) - ${m(LOOP.bend)};
    if (abs(ring) < ${m(LOOP.half)}) return vec3(ring, ${m(LOOP.lane)}, ${m(LOOP.half)});

    if (x < ${m(LOOP.x)} && abs(z - ${m(YARD)}) < 3.) return vec3(z - ${m(YARD)}, 1.45, 3.);
    if (z > ${m(YARD)} && z < ${m(LOOP.south)} && abs(x - ${m(SPURS.south)}) < 3.45)
      return vec3(x - ${m(SPURS.south)}, 1.68, 3.45);
    if (x < ${m(SPURS.north + 3.45)} && abs(z - (${m(SPURS.top)})) < 2.24)
      return vec3(z - (${m(SPURS.top)}), 0., 2.24);
    if (z < ${m(SPURS.top)} && z > ${m(LOOP.north)} && abs(x - ${m(SPURS.north)}) < 3.45)
      return vec3(x - ${m(SPURS.north)}, 1.68, 3.45);
    if (z < ${m(CROSS - 4.2)} && z >= ${m(STUNT.end)} && abs(p.x - (${m(STUNT.x)})) <= ${m(STUNT.lane)})
      return vec3(p.x - (${m(STUNT.x)}), 1.62, ${m(STUNT.lane)});

    // At the car wash both wheels straddle one central guide.
    if (p.x > ${m(LOOP.x)} && z <= ${m(CROSS - 4.2)}) {
      vec2 arm = vec2(p.x - ${m(WASH.x - WASH.bend)}, ${m(WASH.exit + WASH.bend)} - z);
      float turn = length(max(arm, 0.)) - ${m(WASH.bend)};
      if (abs(turn) <= ${m(WASH.half)}) return vec3(turn, 0., ${m(WASH.half)});
    }
    if (p.x >= 60.) {
      vec2 uv = (p + vec2(${m(.5 - LEFT)}, ${m(.5 - TOP)})) / vec2(${m(WIDTH)}, ${m(HEIGHT)});
      vec2 road = texture2D(uRoads, uv).rg * (255. / 48.);
      if (road.y > 2. && road.x <= road.y) return vec3(road.x, road.y * .5, road.y);
    }
    return vec3(1000., 0., 0.);
  }
  float rut(vec3 road, float drift) {
    float tyre = abs(road.x) - road.y + (drift - .5) * .33;
    return 1. - smoothstep(.045, .48, abs(abs(tyre) - .83));
  }
  float inRoad(vec3 road, vec4 g, vec4 h) {
    float gutter = smoothstep(road.z - .48, road.z - .14, abs(road.x));
    float wear = road.z > 0. ? max(rut(road, g.r), gutter) : 0.;
    float depth = .68 * (g.a - .5) + .14 * (h.r - .5) + .15 * wear;
    return smoothstep(-.067, .14, depth);
  }
  float standingWater(vec2 p, vec4 g, vec4 h) {
    return inRoad(lane(p), g, h);
  }
`

/** One small, widening ring per shower cell, at a different position
 * and time in each cell. Fade before the crest becomes sub-pixel. */
export const RIPPLES = /* glsl */ `
  float drops(vec2 p, float t) {
    vec2 q = p * 1.47;
    float w = max(.009, .53 * length(fwidth(q)));
    vec3 seed = fract(vec3(floor(q), floor(q.x)) * vec3(.1031,.103,.0973));
    seed += dot(seed, seed.yzx + 33.33);
    vec3 r = fract((seed.xxy + seed.yxx) * seed.zyx);
    float age = fract(t * (1.17 + .68 * r.y) + r.z);
    float d = length(fract(q) - .5 + (r.xy - .5) * .37) - .31 * age;
    float k = 1. - smoothstep(.01, .023 + w, abs(d));
    return k * smoothstep(0., .08, age) * (1. - age) * (1. - smoothstep(.037, .14, w));
  }
`

/** Trace from a puddle up through the existing street depth buffer.
 * The reflected ray points away from the eye mirrored under the road.
 * In clip space that is a straight line from the pixel towards streetUp.
 * Stop at silhouettes and blend back to the sky towards screen edges. */
export const REFLECTIONS = HOLLOWS + /* glsl */ `
  uniform mat4 worldFromClip;
  uniform vec4 streetUp;
  uniform vec3 streetEye;
  uniform sampler2D roadGrain;
  uniform float reflecting;

  float behind(vec4 p) {
    float z = textureLod(tStreetZ, .5 + .5 * p.xy / p.w, 0.).r;
    return p.z - (2. * z - 1.) * p.w;
  }
  vec3 wetRoad(vec3 c) {
    float z = texture2D(tStreetZ, vUv).r;
    vec4 start = vec4(vec3(vUv, z) * 2. - 1., 1.);
    vec4 place = worldFromClip * start;
    vec3 p = place.xyz / place.w;
    if (p.y < .015 || p.y > .044 || place.w < .03125) return c;
    vec3 road = lane(p.xz);
    if (abs(road.x) > road.z) return c;
    vec3 view = streetEye - p;
    float angle = view.y / length(view);
    float fade = (1. - smoothstep(.43, .84, angle)) * (1. - smoothstep(15., 32., length(view)));
    // Always sample a fixed metre-scale ripple. Screen derivatives jump
    // at silhouettes where the depth suddenly changes by several metres.
    vec4 g = textureLod(roadGrain, p.xz * .11, 0.), h = textureLod(roadGrain, p.xz * .9 + .3, 2.);
    float pool = inRoad(road, g, h);
    if (pool * fade < .01) return c;
    start /= place.w;
    vec4 ray = streetUp;
    ray.xy += vec2(.081, .21) * (h.gb - .5);
    float t = .04, gap = 0.;
    for (int j = 0; j < 13; j++) {
      gap = behind(start + t * ray);
      if (gap > 0.) break;
      t += .075;
    }
    if (gap <= 0.) return c;
    float stepSize = .075;
    for (int j = 0; j < 4; j++) {
      stepSize *= .5;
      float d = behind(start + (t - stepSize) * ray);
      if (d > 0.) { t -= stepSize; gap = d; }
    }
    vec4 hit = start + ray * t;
    vec2 uv = .5 + .5 * hit.xy / hit.w;
    vec2 edge = abs(uv - .5);
    fade *= 1. - smoothstep(.41, .495, max(edge.x, edge.y));
    fade *= 1. - smoothstep(.004, .033, gap);
    fade *= smoothstep(.0, .067, t);
    // The thin film of water stretches highlights towards the viewer.
    vec2 blur = max(stride, vec2(.00078, .0027)) * (1.6 - .6 * pool);
    vec3 seen = texture2D(tDiffuse, uv + blur).rgb + texture2D(tDiffuse, uv - blur).rgb;
    blur.x *= -1.;
    seen += texture2D(tDiffuse, uv + blur).rgb + texture2D(tDiffuse, uv - blur).rgb;
    return mix(c, min(seen * .25, vec3(.98)), .34 * pool * fade);
  }
`
