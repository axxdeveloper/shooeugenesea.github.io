const GLSL = `
float kmH(vec2 q){ return fract(sin(dot(q, vec2(41.3, 289.1))) * 43758.5453); }
float kmN(vec2 q){ vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f); return mix(mix(kmH(i), kmH(i + vec2(1., 0.)), f.x), mix(kmH(i + vec2(0., 1.)), kmH(i + vec2(1.)), f.x), f.y); }
vec3 kinmenGround(vec3 c, vec2 p, float h, float up){
  float g = smoothstep(0., .012, c.g - max(c.r * .97, c.b * 1.08));
  float lum = dot(c, vec3(.3, .6, .1)), grain = clamp(pow(max(lum, .001) / .09, .25), .82, 1.18);
  float m3 = kmN(p / 3.1), m14 = kmN(p / 14. + 5.), m60 = kmN(p / 63. + 3.), fine = kmN(p / .8);
  vec3 green = mix(vec3(.032, .056, .014), vec3(.085, .11, .028), smoothstep(.25, .75, m14));
  green = mix(green, vec3(.16, .13, .05), smoothstep(.55, .82, m60) * .6);
  green *= .82 + .36 * (m3 * .6 + fine * .4);
  vec3 red = mix(vec3(.15, .064, .03), vec3(.23, .12, .055), m14) * (.8 + .4 * (m3 * .5 + fine * .5));
  float bare = smoothstep(.64, .76, kmN(p / 26. + 17.) * .7 + m3 * .3);
  c = mix(c, mix(green * grain, red, bare * .9), g);
  float flat_ = smoothstep(.93, .98, up) * smoothstep(2.6, 3.6, h) * (1. - smoothstep(28., 45., h));
  if (flat_ > 0.) {
    vec2 q = vec2(p.x * .91 + p.y * .41, p.y * .91 - p.x * .41) / vec2(38., 24.), cell = floor(q), in_ = fract(q);
    float kind = kmH(cell), farm = flat_ * smoothstep(.34, .42, kmN(p / 160. + 11.)) * step(.25, kind) * g;
    float edge = smoothstep(.015, .05, min(min(in_.x, 1. - in_.x) * 1.6, min(in_.y, 1. - in_.y)));
    float rows = smoothstep(.25, .75, kmN(p / 4.3 + 31.));
    vec3 soil = kind < .42 ? mix(vec3(.15, .065, .032), vec3(.23, .115, .052), rows) : kind < .72 ? mix(vec3(.13, .08, .035), vec3(.045, .105, .022), smoothstep(.3, .7, rows)) : kind < .88 ? mix(vec3(.07, .1, .025), vec3(.12, .14, .04), rows) : mix(vec3(.17, .12, .045), vec3(.24, .17, .06), rows);
    c = mix(c, soil * (.8 + .4 * (fine * .6 + m3 * .4)), farm * edge);
  }
  return c;
}
`;
export function regreen(mat) {
  const base = mat.onBeforeCompile, key = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = s => {
    base(s);
    s.fragmentShader = s.fragmentShader.replace('float lights(', GLSL + 'float lights(').replace('#include <emissivemap_fragment>', 'diffuseColor.rgb = kinmenGround(diffuseColor.rgb, vWp, vHt, normalize(vNw).y);\n#include <emissivemap_fragment>');
  };
  mat.customProgramCacheKey = () => key() + '-kinmen';
  mat.needsUpdate = true;
}
