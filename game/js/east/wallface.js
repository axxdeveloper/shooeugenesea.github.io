import * as THREE from 'three';
import { uNight } from './towns.js';

const HEAD = `
uniform float uNight;
float wh(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float wn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(wh(i), wh(i + vec2(1, 0)), f.x), mix(wh(i + vec2(0, 1)), wh(i + vec2(1, 1)), f.x), f.y); }
float wl(float x, float per, float w, float fw) { float d = abs(fract(x / per + .5) - .5) * per; return (1. - smoothstep(w, w + fw * 1.5, d)) * min(1., per / (fw * 5. + .001)); }
`;

const BODY = `
float s = vUv.x, h = vUv.y;
vec2 fw = vec2(fwidth(s), fwidth(h)) + .002;
float near = 1. - smoothstep(.05, .22, fw.x);
float kind = KIND < 0 ? floor(wh(vec2(floor(s / 170.), 7.)) * 3.999) : float(KIND);
float n1 = wn(vec2(s * .28, h * .6)), n2 = wn(vec2(s * 2.1, h * 2.4)), n3 = wn(vec2(s * 5.7, h * 6.1)), n4 = wn(vec2(s * 1.3, h * .22));
float speck = (n2 - .5) * .35 + (n3 - .5) * .3 * near;
vec3 col;
if (kind < .5) {
  vec2 c = vec2(s / 2.1, (h + .45) / 1.45);
  float beam = max(wl(s, 2.1, .15, fw.x), wl(h + .45, 1.45, .15, fw.y));
  float leaf = wn(vec2(s * 4.3, h * 4.9)) * .6 + wn(vec2(s * 11., h * 13.)) * .4 * near + .2 * (1. - near);
  float bare = smoothstep(.62, .8, wh(floor(c) + 3.) * .6 + n1 * .5);
  vec3 grow = mix(vec3(.018, .042, .008), vec3(.13, .22, .045), smoothstep(.2, .8, leaf));
  grow = mix(grow, vec3(.17, .13, .08) * (.6 + n2), bare * smoothstep(.75, .35, leaf));
  grow *= .55 + .45 * smoothstep(.0, .45, 1. - fract(c.y));
  vec3 bar = vec3(.3, .29, .26) * (1. + speck) * (.8 + .4 * n1);
  float lip = wl(h + .45 - .2, 1.45, .04, fw.y);
  col = mix(grow * (1. - .5 * lip), bar, beam);
  col = mix(col, grow, beam * smoothstep(.66, .84, wn(vec2(s * 1.9, h * 2.3) + 9.)));
} else if (kind < 1.5) {
  col = vec3(.34, .33, .29) * (1. + speck * 1.2) * (.68 + .65 * n1);
  vec2 g = vec2(s / 2.3 + .5 * floor(h / 1.15), h / 1.15);
  vec2 d = (fract(g) - vec2(.5, .55)) * vec2(2.3, 1.15);
  float have = step(.25, wh(floor(g)));
  float drip = have * smoothstep(.22, .03, abs(d.x + .06 * (n2 - .5))) * smoothstep(.02, -.1, d.y) * smoothstep(-.68, -.05, d.y);
  col = mix(col, mix(vec3(.05, .045, .03), vec3(.14, .075, .025), step(.7, wh(floor(g) + 5.))), drip * (.55 + .4 * n2));
  col = mix(col, vec3(.4, .39, .35), have * (1. - smoothstep(.085, .085 + fw.x, length(d))));
  col = mix(col, vec3(.006), have * (1. - smoothstep(.052, .052 + fw.x, length(d))));
  col *= 1. - .25 * smoothstep(.55, .85, n4);
  float leafy = wn(vec2(s * 9., h * 10.)), patch_ = wn(vec2(s * .8 + 13., h * 1.3)) * .55 + wn(vec2(s * 3.1, h * 3.7)) * .3 + leafy * .15 * near;
  col = mix(col, mix(vec3(.025, .05, .01), vec3(.11, .18, .04), leafy * near + .4 * (1. - near)), .85 * smoothstep(.64, .7, patch_ + .06 * smoothstep(1.2, 3.2, h)));
  col = mix(col, vec3(.33, .32, .29), .35 * smoothstep(.72, .9, wn(vec2(s * .9 + 4., h * .35))));
} else if (kind < 2.5) {
  float row = floor((h + .5) / .4);
  float x = s / .62 + wh(vec2(row, 1.)) * 7. + .28 * sin(s * 2.7 + row * 4.1);
  float id = floor(x);
  float gap = max(1. - smoothstep(.022, .022 + fw.x, min(fract(x), 1. - fract(x)) * .62), wl(h + .5 + .035 * (n2 - .5), .4, .022, fw.y));
  float tone = wh(vec2(id, row));
  vec3 rock = mix(vec3(.13, .12, .105), vec3(.34, .31, .25), tone) * (1. + speck * 1.3);
  rock *= 1. + .22 * near * smoothstep(.1, .35, fract((h + .5) / .4) - .5) - .25 * near * smoothstep(.35, .05, fract((h + .5) / .4));
  col = mix(rock, vec3(.075, .07, .058), gap * near + .25 * (1. - near));
} else {
  col = vec3(.27, .26, .23) * (1. + speck) * (.75 + .5 * n1);
  col *= 1. - .5 * max(wl(s, 3., .02, fw.x), wl(h - .1, 1.5, .015, fw.y));
  vec2 g = vec2(s / 1.5, (h + .4) / 1.5);
  vec2 d = (fract(g) - .5) * 1.5;
  float streak = smoothstep(.12, .02, abs(d.x + .05 * (n2 - .5))) * smoothstep(-.2, -.32, d.y) * smoothstep(-.75, -.3, d.y);
  col = mix(col, vec3(.14, .065, .022), streak * (.4 + .6 * wh(floor(g))));
  float shade = 1. - smoothstep(0., fw.x, max(abs(d.x - .06), abs(d.y + .08)) - .29);
  col *= 1. - .5 * shade;
  col = mix(col, vec3(.4, .39, .35) * (1. + speck * .5), 1. - smoothstep(0., fw.x, max(abs(d.x), abs(d.y)) - .28));
  col = mix(col, vec3(.04, .03, .022), 1. - smoothstep(.11, .11 + fw.x, length(d)));
  col = mix(col, vec3(.16, .14, .11), 1. - smoothstep(.045, .045 + fw.x, length(d)));
}
col *= 1. - .35 * smoothstep(.5, .9, n4) * step(.5, kind);
col = mix(col, vec3(.028, .045, .012) * (.6 + n2), smoothstep(.55, -.1, h + .45 * (n2 - .5) + .2 * (1. - n1)) * .85);
diffuseColor.rgb = col * 1.12;
totalEmissiveRadiance += col * .22 * (1. - uNight);
`;

const made = new Map();
export function wallFace(kind = -1) {
  if (made.has(kind)) return made.get(kind);
  const m = new THREE.MeshStandardMaterial({ roughness: .93, side: THREE.DoubleSide });
  m.defines = { ...m.defines, USE_UV: '', KIND: kind };
  m.onBeforeCompile = sh => { sh.uniforms.uNight = uNight; sh.fragmentShader = HEAD + sh.fragmentShader.replace('#include <map_fragment>', BODY); };
  m.customProgramCacheKey = () => 'wallface' + kind;
  made.set(kind, m); return m;
}
