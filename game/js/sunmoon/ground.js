const GLSL = `
float lyH(vec2 q){ vec3 k = fract(vec3(q.xyx) * .1031); k += dot(k, k.yzx + 33.33); return fract((k.x + k.y) * k.z); }
float lyN(vec2 q){ vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f); return mix(mix(lyH(i), lyH(i + vec2(1., 0.)), f.x), mix(lyH(i + vec2(0., 1.)), lyH(i + vec2(1.)), f.x), f.y); }
vec3 lanyuGround(vec3 c, vec2 p, float h, float up){
  float g = smoothstep(0., .012, c.g - max(c.r * .97, c.b * 1.08));
  float lum = dot(c, vec3(.3, .6, .1)), grain = clamp(pow(max(lum, .001) / .09, .28), .78, 1.22);
  float m5 = lyN(p / 6.), m20 = lyN(p / 21. + 7.), m50 = lyN(p / 57. + 3.), fine = lyN(p / 1.6);
  vec3 green = mix(vec3(.028, .068, .013), vec3(.072, .132, .026), smoothstep(.25, .75, m20));
  green = mix(green, vec3(.011, .034, .01), smoothstep(.52, .74, m5 * .7 + fine * .3));
  green = mix(green, vec3(.09, .118, .03), smoothstep(.56, .82, m50) * .65);
  green = mix(green, vec3(.175, .16, .05), smoothstep(.48, .72, lyN(p / 11. + 31.) * .75 + lyN(p / 3.1) * .25) * .85 * smoothstep(.75, .95, up));
  c = mix(c, green * grain * (.78 + .44 * lyN(p / .7)), g);
  float steep = (1. - smoothstep(.6, .84, up)) * step(3., h);
  if (steep > 0.) {
    vec2 sp = vec2(p.x + p.y, h * 2.4);
    float rock = lyN(sp / 4.5) * .45 + lyN(sp / 1.4 + 5.) * .35 + lyN(sp / .45) * .2;
    c = mix(c, vec3(.16, .15, .042) * (.7 + .6 * lyN(sp / .6)), steep * smoothstep(.5, .72, lyN(sp / 3.3 + 9.) * .65 + lyN(sp / .7) * .35) * .6);
    c = mix(c, vec3(.13, .115, .088) * (.45 + 1.1 * lyN(sp / .9)) * (.7 + .5 * lyN(vec2(sp.x / 3., h * 3.))), steep * smoothstep(.47, .58, rock));
    c *= 1. - .45 * steep * smoothstep(.55, .75, lyN(sp / 2.4 + 17.));
  }
  float flat_ = smoothstep(.9, .97, up) * (1. - smoothstep(9., 13., h));
  if (flat_ > 0.) {
    vec2 q = vec2(p.x * .83 + p.y * .56, p.y * .83 - p.x * .56) / vec2(24., 15.), cell = floor(q), in_ = fract(q);
    float kind = lyH(cell), farm = flat_ * step(3.2, h) * smoothstep(.52, .58, lyN(p / 95. + 11.)) * step(.3, kind);
    float edge = smoothstep(0., .07, min(min(in_.x, 1. - in_.x), min(in_.y, 1. - in_.y)));
    float rows = .5 + .5 * sin(q.y * 31.);
    vec3 soil = kind < .55 ? mix(vec3(.085, .052, .03), vec3(.12, .08, .046), rows) : kind < .8 ? mix(vec3(.04, .05, .02), vec3(.06, .14, .03), smoothstep(.35, .65, rows)) : vec3(.13, .14, .045) * (.8 + .4 * rows);
    c = mix(c, soil * (.85 + .3 * fine), farm * edge);
    float pave = flat_ * (1. - farm) * smoothstep(.6, .72, lyN(p / 14. + 23.) * .65 + fine * .2 + lyN(p / 4.3) * .15) * (1. - smoothstep(7., 11., h));
    float crack = smoothstep(.25, .7, lyN(p / 1.3) * .6 + lyN(p / .55 + 4.) * .4);
    c = mix(c, vec3(.175, .158, .122) * (.55 + .7 * lyN(p / 3.7)) * (.45 + .55 * crack) * (.8 + .4 * fine), pave);
  }
  return c;
}
`;
export function regreen(mat) {
  const base = mat.onBeforeCompile, key = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = s => {
    base(s);
    s.fragmentShader = s.fragmentShader.replace('float lights(', GLSL + 'float lights(').replace('#include <emissivemap_fragment>', 'diffuseColor.rgb = lanyuGround(diffuseColor.rgb, vWp, vHt, normalize(vNw).y);\n#include <emissivemap_fragment>');
  };
  mat.customProgramCacheKey = () => key() + '-lanyu';
  mat.roughness = 1; mat.envMapIntensity = .4;
  mat.needsUpdate = true;
}
