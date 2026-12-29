/** Windows in the relief scenery. Coordinates stay with a falling flat. */
export const TERRACES = /* glsl */ `
  // These walls carry an exact bay count rather than a world-space
  // projection. Filter the fine bars away before they can shimmer.
  vec2 f = fract(vLook.xy), k = floor(vLook.xy), w = .68 * fwidth(vLook.xy) + .001;
  float house = floor(vLook.z * 100. + .5);
  vec3 seed = fract(vec3(k, house) * vec3(.1031,.103,.0973));
  seed += dot(seed, seed.yzx + 33.33);
  float id = fract((seed.x + seed.y) * seed.z);
  float phase = uTime * (.017 + id * .017) + id * 13.413;
  float choice = fract(floor(phase) * .38197 + id * 34.377);
  float dusk = smoothstep(1.35, 2.65, uLit);
  float threshold = .81 - dusk * .31;
  float lit = mix(smoothstep(threshold - .02, threshold + .02, fract(choice - .38197)),
    smoothstep(threshold - .02, threshold + .02, choice), smoothstep(0., .019, fract(phase)));
  // The joinery matches down the entire building. Occupants choose
  // their own curtains, blinds and lights.
  float style = fract(house * .61803);
  float arch = step(style, .341), shutter = step(.795, style);
  vec2 d = abs(f - vec2(.5, .49));
  d.x *= .91 + .23 * fract(house * .03141);
  float crown = length(vec2(d.x * 1.065, max(0., f.y - .617) * 1.68));
  d.y = mix(d.y, max(.49 - f.y, crown), arch);
  vec2 edge = max(w, vec2(.001));
  edge.y += arch * max(0., w.x - w.y);
  vec2 trim = 1. - smoothstep(vec2(.30,.317) - edge, vec2(.30,.317) + edge, d);
  vec2 inner = 1. - smoothstep(vec2(.255,.281) - edge, vec2(.255,.281) + edge, d);
  float sill = (1. - smoothstep(.35 - w.x, .35 + w.x, d.x)) * (1. - smoothstep(.036 - w.y, .036 + w.y, abs(f.y - .172)));
  float frame = 1. - smoothstep(.023, .063, max(w.x,w.y));
  float centre = mix(1., smoothstep(.011 - w.x, .011 + w.x, d.x), step(style, .72));
  float bars = min(centre, smoothstep(.014 - w.y, .014 + w.y, abs(f.y - (.526 + arch * .092))));
  float glass = inner.x * inner.y * mix(1., bars, frame);
  vec3 cool = mix(vec3(.021,.039,.084),vec3(.192,.299,.398), f.y * (.66 + .34 * id));
  vec3 warm = mix(vec3(.96,.38,.107),vec3(.98,.83,.52), fract(id * 8.1));
  float blind = smoothstep(.46 - w.y, .46 + w.y, f.y - .67 * fract(id * 3.871));
  float pleat = .21 - abs(f.y - .384) * .292;
  float drapes = smoothstep(pleat - w.x, pleat + w.x, d.x) * step(.57, id) * frame;
  vec3 windowColor = mix(cool * (1. - dusk * .66), warm * (.58 + .39 * f.y), lit);
  windowColor = mix(windowColor, mix(c * .7, warm, .36 * lit), max(blind * .79, drapes * .71));
  float wings = 1. - smoothstep(.078 - w.x, .078 + w.x, abs(d.x - .353));
  float lintel = (1. - arch) * (1. - smoothstep(.333 - w.x, .333 + w.x, d.x)) *
    (1. - smoothstep(.039 - w.y, .039 + w.y, abs(f.y - .817)));
  float reveal = 1. - smoothstep(.33 - w.x, .33 + w.x, d.x);
  c *= 1. - .183 * smoothstep(.855,.99,f.y) - .247 * reveal * smoothstep(.023,.134,f.y) * (1. - smoothstep(.129,.17,f.y));
  c = mix(c, vec3(.046,.099,.11), shutter * wings * trim.y * .85);
  c = mix(c, c * .42 + vec3(.021,.024,.04), trim.x * trim.y);
  c = mix(c, windowColor, glass * .945);
  c += lintel * vec3(.145,.115,.085) * frame;
  c += sill * vec3(.19,.155,.114);
  finish = vec3(.78 - glass * .29, 0., 0.);
  localGlow += glass * lit * (.20 + .24 * dusk) * (1. - .72 * blind);
`
