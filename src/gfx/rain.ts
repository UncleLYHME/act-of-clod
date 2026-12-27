/** The wear in the asphalt, the water it holds and reflected lamplight
 * need to line up, even when viewed along the side road. */
export const HOLLOWS = /* glsl */ `
  vec3 lane(vec2 p) {
    if (p.y > 62.) return vec3(p.y - 67.4, p.x, 3.);
    if (abs(p.y + 8.) < 4.2) return vec3(p.y + 8., p.x, 4.1);
    return vec3(p, 5.);
  }
  float rut(vec3 road, float drift) {
    float tyre = abs(road.x) - road.z * .43 + (drift - .5) * .33;
    return 1. - smoothstep(.045, .48, abs(abs(tyre) - .83));
  }
  float standingWater(vec2 p, vec4 g, vec4 h) {
    vec3 road = lane(p);
    float gutter = smoothstep(road.z - .48, road.z - .14, abs(road.x));
    float wear = max(rut(road, g.r), gutter);
    float depth = .68 * (g.a - .5) + .14 * (h.r - .5) + .15 * wear;
    return smoothstep(-.067, .14, depth);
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
    float pool = standingWater(p.xz, g, h);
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
