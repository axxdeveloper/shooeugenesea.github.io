import { night } from '../relief.js';
import { GROUNDTEX, tufts, bushes } from '../flora-tex.js';
import * as THREE from 'three';
import { clamp, lerp, smooth, noise } from '../track.js';
import { landMaterial } from '../relief.js';
import { height, cAt, coarseH, tiles, CX, CZ, CC, CNX, CNZ, FC, N } from './erelief.js';
import { F } from './etrack.js';
import { C, AIRED, SUHUA } from './cfg.js';

export const CELL = FC, MID = FC * N, SUB = 24, COARSE = 6;
export const key = (i, j) => (i + 8192) * 16384 + j + 8192;
const GROUND = `
vec3 tri(sampler2D t, vec3 q, vec3 k, float size){ q /= size; return texture2D(t, q.zy).rgb * k.x + texture2D(t, q.xz).rgb * k.y + texture2D(t, q.xy).rgb * k.z; }
vec3 gBump = vec3(0.);
vec3 ground(vec2 p, float h, vec3 n, vec4 w, float px){
  vec3 g = land(p, w, px);
  float nat = (1. - clamp(w.x, 0., 1.)) * (1. - smoothstep(.12, .42, w.y)) * (1. - clamp(w.w, 0., 1.));
  float steep = 1. - smoothstep(.66, .92, n.y), bare_ = smoothstep(.3, .7, -w.w);
  vec3 P = vec3(p.x, h, p.y), k = n * n; k *= k; k /= k.x + k.y + k.z + 1e-5;
  float m1 = ln2(p / 53.), m2 = ln2(p / 17. + 5.), m3 = ln2(vec2(p.x + p.y * .7, h * 2.) / 23.), high = smoothstep(2400., 2750., h);
  float wood = smoothstep(.12, .42, w.z) * (1. - bare_) * smoothstep(2., 5., h);
  vec3 gd = tri(uGrass, P, k, 3.1) / GRASS_AVG, gw = tri(uGrass, P.zyx + 7., k.zyx, 17.) / GRASS_AVG;
  vec3 leafs = tri(uCanopy, P, k, 4.3), crowns = tri(uCanopy, P.zyx + 31., k.zyx, 37.);
  vec3 stone = tri(uRock, P, k, 9.) * (tri(uRock, P, k, 43.).g / ROCK_AVG.g * .5 + .5) * 1.5;
  vec3 tone = mix(rgb(44., 66., 30.), rgb(84., 100., 46.), smoothstep(.25, .75, m1));
  tone = mix(tone, mix(rgb(132., 130., 62.), rgb(158., 142., 86.), m2), high * .9);
  vec3 c = tone * mix(vec3(1.), gd, .7) * mix(vec3(1.), gw, .45);
  vec3 scrubCol = leafs * (.28 + .6 * m2 * m1 + .34 * ln2(p / 5.3 + 41.)) * mix(vec3(1.), vec3(1.5, 1.35, .9), high);
  float scrub = max(steep * .85, smoothstep(.5, .68, m2 * .6 + m3 * .4)) * (1. - high * .7);
  c = mix(c, scrubCol, scrub);
  c = mix(c, tri(uLitter, P, k, 4.) * .85, smoothstep(.66, .8, ln2(p / 7. + 19.)) * (1. - scrub) * .55);
  c = mix(c, stone, max(bare_ * .9, max(smoothstep(.45, .7, 1. - n.y), high) * steep * smoothstep(.6, .7, m3 * .65 + ln2(vec2(p.x - p.y, h * 3.) / 6.) * .35)));
  g = mix(g, c * mix(.8, .6, steep * (1. - high) * (1. - bare_)), nat);
  if (wood < .01) return g;
  vec3 forest = mix(leafs * (.55 + 7. * crowns.g), crowns, smoothstep(.12, .7, px)) * (.6 + 1. * ln2(p / 71. + 2.)) * (.45 + .55 * min(leafs.g / .05, 2.));
  forest = mix(forest, forest * vec3(1.35, 1.2, .8), smoothstep(.55, .8, m1));
  return mix(g, forest * mix(.46, .8, smoothstep(.15, .8, px)), wood * .94);
}
`;
export const air = { uSea: { value: -1e6 }, uAmount: { value: 0 }, uTime: { value: 0 }, uHaze: { value: 0 }, uLake: { value: -1e6 }, uOrg: { value: new THREE.Vector3() }, uCrag: { value: 0 }, uLow: { value: 0 }, uNoise: { value: null }, uNt: night };
const noiseTex = () => { const N = 256, d = new Uint8Array(N * N * 4), lat = (n, seed) => { const g = Float32Array.from({ length: n * n }, (_, i) => { const v = Math.sin((i + seed) * 12.9898) * 43758.5453; return v - Math.floor(v); }); return (x, y) => { const u = x / N * n, v = y / N * n, i = u | 0, j = v | 0, a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), at = (s, t) => g[(t % n) * n + s % n]; return (at(i, j) * (1 - p) + at(i + 1, j) * p) * (1 - q) + (at(i, j + 1) * (1 - p) + at(i + 1, j + 1) * p) * q; }; }; const o = [lat(16, 1), lat(35, 301), lat(76, 907), lat(165, 2203)], single = lat(16, 4001); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = (y * N + x) * 4; d[k] = 255 * (.5 * o[0](x, y) + .25 * o[1](x, y) + .125 * o[2](x, y) + .0625 * o[3](x, y)); d[k + 1] = 255 * single(x, y); d[k + 3] = 255; } const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };
const AIR_HEAD = `uniform float uSea, uAmount, uTime, uHaze, uLake, uCrag, uLow, uNt; uniform vec3 uOrg; varying vec3 vAbs, vEye;
uniform sampler2D uNoise;
vec4 vSea = vec4(0.);
float cn(vec2 p){ return texture2D(uNoise, p / 16.).g; }
float cf(vec2 p){ return texture2D(uNoise, p / 16.).r; }
float cloudTop(vec2 p){ return uSea - 75. + smoothstep(.3, .72, cf(p / 620.)) * 165. + (cn(p / 170.) - .5) * 30.; }
`;
const AIR = `#include <opaque_fragment>
{ vec3 ray = vAbs - vEye; float dist = length(ray.xz);
  gl_FragColor.rgb *= mix(vec3(1.), vec3(.66, .74, .72), smoothstep(1200., 2000., vAbs.y));
  if (uCrag > 0.) { vec3 fn = normalize(cross(dFdx(vAbs), dFdy(vAbs))); float steep = 1. - abs(fn.y), lum = dot(gl_FragColor.rgb, vec3(.3, .6, .1));
    float u = vAbs.x * .8 + vAbs.z * .6, bare = cf(vec2(u / 38., vAbs.y / 150.)) * .65 + cf(vec2(u / 7., vAbs.y / 46.)) * .35;
    float k = uCrag * smoothstep(.34, .62, steep) * smoothstep(.5, .6, bare);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.36, .355, .33) * (.45 + lum * 2.6) * (.7 + .6 * cn(vec2(u / 2.2, vAbs.y / 11.))), k); }
  if (vAbs.y < uLake && vEye.y > uLake) { float t = (vEye.y - uLake) / (vEye.y - vAbs.y); vec2 p = vEye.xz + ray.xz * t; float w = cn(p / 6. + vec2(uTime * .4, 0.)) * .6 + cn(p / 23. - uTime * .1) * .4, fr = pow(1. - clamp((vEye.y - uLake) / length(vec3(ray.xz * t, vEye.y - uLake)), 0., 1.), 3.);
    gl_FragColor.rgb = mix(vec3(.05, .17, .15), vec3(.42, .55, .66), fr * .85 + (w - .5) * .18); dist *= t; }
  float hz = uHaze * smoothstep(220., 4200., dist);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(vec3(.16, .27, .47), vec3(.5, .62, .78), smoothstep(2500., 14000., dist)) * (1. - .92 * smoothstep(.4, 1., uNt)), hz * .86);
  if (uAmount > 0. && vAbs.y < uSea + 110. && vEye.y > uSea + 20.) {
    float fall = vEye.y - vAbs.y, t = max(0., (vEye.y - uSea - 110.) / fall), span = 1. - t, hit = -1., prev = t;
    vec2 drift = vec2(uTime * 5., uTime * 1.4);
    for (int i = 1; i <= 8; i++) { float u = float(i) / 8., at = t + span * u * u; if (vEye.y - fall * at < cloudTop(vEye.xz + ray.xz * at + drift)) { hit = at; break; } prev = at; }
    if (hit > 0.) { for (int i = 0; i < 2; i++) { float mid = (prev + hit) * .5; if (vEye.y - fall * mid < cloudTop(vEye.xz + ray.xz * mid + drift)) hit = mid; else prev = mid; }
      vec2 p = vEye.xz + ray.xz * hit + drift; float top = cloudTop(p), wisp = cf(p / 95.);
      float a = smoothstep(0., 55. + 45. * uLow, vEye.y - fall * hit - vAbs.y + (wisp - .5) * 40.) * .97;
      float lit = clamp(.5 - .12 * uLow + ((top - cloudTop(p + vec2(120., 70.))) * .011 + (wisp - .5) * .55) * (1. + 1.1 * uLow) + (top - uSea) * .0042, 0., 1.);
      vec3 col = mix(mix(vec3(.36, .45, .62), vec3(.27, .31, .47), uLow), mix(vec3(.99, .97, .94), vec3(.93, .72, .56), uLow), lit) * (1. - .92 * smoothstep(.4, 1., uNt));
      col = mix(col, vec3(.66, .73, .85), smoothstep(2500., 14000., dist * hit) * .7);
      float k = min(1., uAmount * 2.4); gl_FragColor.rgb = mix(gl_FragColor.rgb, col, a * k * (1. - uLow)); vSea = vec4(col, a * k * uLow); } } }`;
const SEA = `if (vSea.a > 0.) gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(mix(vSea.rgb * clamp(dot(fogColor, vec3(.6)), .3, 1.), fogColor, smoothstep(5000., 30000., length(vAbs.xz - vEye.xz)) * .55), 1.)).rgb, vSea.a * .94);
#include <dithering_fragment>`;
const aired = s => { air.uNoise.value ??= noiseTex(); Object.assign(s.uniforms, air);
  s.vertexShader = 'uniform vec3 uOrg; varying vec3 vAbs, vEye;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vAbs = (modelMatrix * vec4(position, 1.)).xyz + uOrg; vEye = cameraPosition + uOrg;');
  s.fragmentShader = AIR_HEAD + s.fragmentShader.replace('#include <opaque_fragment>', AIR).replace('#include <dithering_fragment>', SEA); };
const land = () => {
  const m = landMaterial(), base = m.onBeforeCompile; m.customProgramCacheKey = () => 'eastland';
  m.onBeforeCompile = s => {
    base(s); s.vertexShader = 'varying float vHt; varying vec3 vNw;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vHt = position.y; vNw = normal;');
    s.fragmentShader = 'varying float vHt; varying vec3 vNw;\n' + s.fragmentShader.replace('diffuseColor.rgb = land(vWp, vLw, px)', 'diffuseColor.rgb = ground(vWp, vHt, normalize(vNw), vLw, px)')
      .replace('float lights(', GROUND + 'float lights(').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(normal + (viewMatrix * vec4(vec3(0., .4, 0.) + gBump, 0.)).xyz);');
    if (C || SUHUA) aired(s);
  };
  return m;
};
const geometry = (v, n, u, w, ix) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('lw', new THREE.Float32BufferAttribute(w, 4)); g.setIndex(ix); return g; };

const SLICE = 3, drain = g => { let r; while (!(r = g.next()).done); return r.value; };
export class ETerrain {
  constructor(scene, T, world) {
    this.scene = scene; this.T = T; this.world = world; this.mat = land(); this.cand = new Map(); this.level = new Map(); this.heights = new Map();
    for (let i = 0; i < T.n; i++) {
      const x = T.x[i], z = T.z[i];
      for (let a = Math.floor((x - 66) / FC); a <= Math.floor((x + 66) / FC); a++) for (let b = Math.floor((z - 66) / FC); b <= Math.floor((z + 66) / FC); b++) { const k = key(a, b); (this.cand.get(k) ?? this.cand.set(k, []).get(k)).push(i); }
      if (i % 2) continue;
      for (let a = Math.floor((x - 150) / FC); a <= Math.floor((x + 150) / FC); a++) for (let b = Math.floor((z - 150) / FC); b <= Math.floor((z + 150) / FC); b++) { const d = Math.hypot((a + .5) * FC - x, (b + .5) * FC - z); if (d > 150) continue; const k = key(a, b), l = d < 80 ? 2 : 1; if (l > (this.level.get(k) ?? 0)) this.level.set(k, l); }
    }
    this.sides(); this.made = new Map(); this.mid = new Map(); this.water = new Map(); this.farMesh(); this.q = { h: 0, ty: NaN, a: 1e9 };
  }
  sides() {
    const T = this.T, n = T.n, open = [new Float32Array(n), new Float32Array(n)], STEP = 6;
    for (let i = 0; i < n; i += STEP) {
      const c = Math.cos(T.h[i]), s = Math.sin(T.h[i]), y = T.ry[i], sea = T.coast(i * 5), side = [-1, 1].map(k => [30, 60, 100, 150].map(d => height(T.x[i] + c * d * k, T.z[i] + s * d * k)));
      const mean = side.map(q => (q[1] + q[2] + q[3]) / 3), low = side.map(q => Math.min(...q) < y - 3);
      for (let k = 0; k < 2; k++) { const v = low[k] || sea.sign === (k ? 1 : -1) && sea.dist < 400 || !low[1 - k] && mean[k] < mean[1 - k] - 12 ? 1 : 0; open[k].fill(v, i, i + STEP); }
    }
    this.open = open.map(a => { let v = a; for (let pass = 0; pass < 2; pass++) { const o = new Float32Array(n); let sum = 0; for (let i = -10; i < n; i++) { if (i + 10 < n) sum += v[i + 10]; if (i - 11 >= 0) sum -= v[i - 11]; if (i >= 0) o[i] = sum / (Math.min(n - 1, i + 10) - Math.max(0, i - 10) + 1); } v = o; } return v; });
    this.wall = new Float32Array(n); for (let i = 0; i < n; i++) this.wall[i] = 6 + 6 * noise(i / 60, .5);
  }
  raw(x, z) { let h = height(x, z); for (const f of this.world.shapers) h = f(x, z, h); return h; }
  surface(x, z, list = this.cand.get(key(Math.floor(x / FC), Math.floor(z / FC)))) {
    const T = this.T, q = this.q; let h = this.raw(x, z), sink = 1e9, sy = 0, up = 1e9, lo = -1e9, tl = -1e9, ty = NaN, amin = 1e9, near = 1e9, deck = -1e9, am = 1e9, ay = 0, lid = 1e9;
    if (list) for (let m = 0; m < list.length; m++) {
      const i = list[m], j = i + 1 < T.n ? i + 1 : i, ax = T.x[i], az = T.z[i], dx = T.x[j] - ax, dz = T.z[j] - az;
      let t = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1); t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = x - ax - dx * t, pz = z - az - dz * t, dist = Math.hypot(px, pz); if (dist > 72) continue;
      const hh = T.h[i] + (T.h[j] - T.h[i]) * t, right = px * Math.cos(hh) + pz * Math.sin(hh) > 0, half = right ? T.wr[i] : T.wl[i], a = dist - half - 1.1, y = T.ry[i] + (T.ry[j] - T.ry[i]) * t, f = T.flags[i];
      if (a < near) near = a;
      if (C && a < 0 && y > deck) deck = y;
      if (f & 32) { if (a < sink) sink = a, sy = y; continue; }
      if (f & F.tunnel && !(f & F.shed)) { const v = y + 8.5 - Math.max(0, a - 9) * .6; if (v > tl) tl = v; if (dist < half + 2.6 && !(C && ty > y)) ty = y; continue; }
      if (a < amin) amin = a;
      if (f & F.bridge) { const v = y - 3.4 + Math.max(0, a - 2) * 1.2; if (v < up) up = v; continue; }
      if (a < am) am = a, ay = y; if (a < 1.5 && y < lid) lid = y;
      const e = a > 2.4 ? a - 2.4 : 0, hw = this.wall[i], cut = Math.min(e * 2.2, hw) + Math.max(0, e - hw / 2.2) * .9, flat = Math.min(.85, e * .3) + Math.max(0, a - 24) * .6, u = y - .55 + cut + (flat - cut) * this.open[right ? 1 : 0][i], l = y - .7 - Math.max(0, a - .5) * 1.35; if (u < up) up = u; if (l > lo) lo = l;
    }
    const base = h;
    h = Math.max(h, lo, tl); if (h > up) h = up;
    if (C?.FILL && am < 30 && am <= amin) h = Math.max(h, ay - .7 - Math.max(0, am - .5) * 1.35);
    if (C?.FILL && h > lid - .55) h = lid - .55;
    if (sink < 1e8) h = lerp(Math.min(h, sy - 90), h, smooth(45, 70, sink));
    if (amin > 40 && amin < 1e8 && sink > 45) h = lerp(h, Math.max(base, tl), smooth(40, 58, amin));
    if (near > 7 && near < 58) h += (noise(x / 9, z / 9) - .5) * Math.min(2.2, (near - 7) * .07) * (1 - smooth(40, 58, near));
    if (h > deck - .55 && h < deck + 6.8) h = deck - .55;
    q.h = h; q.ty = ty; q.a = near; return q;
  }
  segs(own, i, j) { const l = this.level.get(key(i, j)); return Math.min(own, l === 2 ? SUB : l ? COARSE : 1); }
  cell(i, j) { return this.heights.get(key(i, j)) ?? drain(this.cellGen(i, j)); }
  *cellGen(i, j) {
    const k = key(i, j); let c = this.heights.get(k); if (c) return c;
    const n = this.level.get(k) === 2 ? SUB : COARSE, st = FC / n, s = n + 1, h = new Float32Array(s * s), ty = new Float32Array(s * s), ad = new Float32Array(s * s), list = this.cand.get(k) ?? [];
    for (let b = 0, t = performance.now(); b <= n; b++) { for (let a = 0; a <= n; a++) { const q = this.surface(i * FC + a * st, j * FC + b * st, list); h[b * s + a] = q.h; ty[b * s + a] = q.ty; ad[b * s + a] = q.a; } if (performance.now() - t > SLICE) { yield; t = performance.now(); } }
    for (const [m, at] of [[this.segs(n, i - 1, j), t => t * s], [this.segs(n, i + 1, j), t => t * s + n], [this.segs(n, i, j - 1), t => t], [this.segs(n, i, j + 1), t => n * s + t]]) {
      if (m >= n) continue; const r = n / m; for (let t = 0; t <= n; t++) { const e = t % r; if (e) h[at(t)] = lerp(h[at(t - e)], h[at(t - e + r)], e / r); }
    }
    c = { i, j, n, h, ty, ad }; this.heights.set(k, c); if (this.heights.size > 700) this.heights.delete(this.heights.keys().next().value); return c;
  }
  dropped(c, a, b, d) { const t = [c.ty[a], c.ty[b], c.ty[d]].filter(v => v === v); if (!t.length) return false; const y = Math.max(...t), hi = Math.max(c.h[a], c.h[b], c.h[d]), lo = Math.min(c.h[a], c.h[b], c.h[d]); return hi > y - .3 && lo < y + 6.8; }
  meshY(x, z) {
    const i = Math.floor(x / FC), j = Math.floor(z / FC); if (!this.level.has(key(i, j))) return null;
    const c = this.cell(i, j), s = c.n + 1, u = (x / FC - i) * c.n, v = (z / FC - j) * c.n, a = Math.min(c.n - 1, u | 0), b = Math.min(c.n - 1, v | 0), p = u - a, q = v - b, k = b * s + a;
    if (p + q <= 1) return this.dropped(c, k, k + s, k + 1) ? null : c.h[k] + (c.h[k + 1] - c.h[k]) * p + (c.h[k + s] - c.h[k]) * q;
    return this.dropped(c, k + 1, k + s, k + s + 1) ? null : c.h[k + s + 1] + (c.h[k + s] - c.h[k + s + 1]) * (1 - p) + (c.h[k + 1] - c.h[k + s + 1]) * (1 - q);
  }
  weights(x, z, h, slope, s, a) {
    const T = this.T, id = T.region(s).id; let field = 0, town = 0, wood = 1, water = 0;
    const flat = 1 - smooth(.05, .16, slope);
    if (/lanyang|hualien|dulan|changbin|sanxian|taimali/.test(id)) field = flat * (id === 'lanyang' ? 1 : .6) * (1 - smooth(60, 140, h));
    if (/xindian|pinglin|hualien|dulan/.test(id) && a < 220) town = flat * (T.zone(s).b) * (1 - smooth(120, 220, a));
    wood = clamp(1 - field - town, 0, 1) * (.35 + .65 * smooth(.04, .3, slope));
    const open = 1 - smooth(1, 9, a); wood *= 1 - .6 * open; field *= 1 - .7 * open;
    const cliff = C && !T.gorge?.(s) ? 1.25 : .75;
    if (slope > cliff) { water = -smooth(cliff, cliff + .85, slope) * (/qingshui|suao|nanao|sanxian/.test(id) ? 1 : /nine|beiyi|pinglin|xindian/.test(id) ? .35 : .6) * (a < 45 ? 1 : .6); wood *= 1 + water * .5; }
    if (h < 3.2 && /pebble|sandspit|reef|platform|seawall|bay/.test(T.shore(s).type)) water = Math.max(water, 1);
    if (h < -.5) water = 2;
    const w = [field, town, wood, water]; for (const f of this.world.paint) f(w, x, z, h, slope, s); return w;
  }
  nearMesh(i, j) { drain(this.nearGen(i, j)); }
  *nearGen(i, j) {
    const c = yield* this.cellGen(i, j), n = c.n, s = n + 1, st = FC / n, x0 = i * FC, z0 = j * FC, v = [], nn = [], u = [], w = [], ix = [], at = (a, b) => c.h[clamp(b, 0, n) * s + clamp(a, 0, n)];
    const S = this.T.near(x0 + FC / 2, z0 + FC / 2);
    yield;
    for (let b = 0, t = performance.now(); b <= n; b++, performance.now() - t > SLICE && (yield, t = performance.now())) for (let a = 0; a <= n; a++) {
      const p = (at(a + 1, b) - at(a - 1, b)) / ((Math.min(n, a + 1) - Math.max(0, a - 1)) * st), q = (at(a, b + 1) - at(a, b - 1)) / ((Math.min(n, b + 1) - Math.max(0, b - 1)) * st), l = Math.hypot(p, 1, q), h = c.h[b * s + a];
      v.push(a * st, h, b * st); nn.push(-p / l, 1 / l, -q / l); u.push(x0 + a * st, z0 + b * st); w.push(...this.weights(x0 + a * st, z0 + b * st, h, Math.hypot(p, q), S.s, c.ad[b * s + a]));
    }
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const k = b * s + a; if (!this.dropped(c, k, k + s, k + 1)) ix.push(k, k + s, k + 1); if (!this.dropped(c, k + 1, k + s, k + s + 1)) ix.push(k + 1, k + s, k + s + 1); }
    for (const at_ of [t => t, t => n * s + t, t => t * s, t => t * s + n]) for (let t = 0; t <= n; t++) { const k = at_(t), m = v.length / 3; v.push(v[3 * k], v[3 * k + 1] - 5, v[3 * k + 2]); nn.push(nn[3 * k], nn[3 * k + 1], nn[3 * k + 2]); u.push(u[2 * k], u[2 * k + 1]); w.push(w[4 * k], w[4 * k + 1], w[4 * k + 2], w[4 * k + 3]); if (t && Number.isNaN(c.ty[k]) && Number.isNaN(c.ty[at_(t - 1)])) { const p = at_(t - 1); ix.push(p, k, m - 1, k, m, m - 1, p, m - 1, k, k, m - 1, m); } }
    const m = new THREE.Mesh(geometry(v, nn, u, w, ix), this.mat); m.renderOrder = 2; m.receiveShadow = true; m.geometry.computeBoundingSphere(); m.userData.pos = [x0, z0]; yield; this.tuft(m, c, x0, z0, i, j); this.scene.add(m); this.made.set(key(i, j), m); this.midDirty(i, j); return m;
  }
  dropNear(k) { const m = this.made.get(k); this.scene.remove(m); m.geometry.dispose(); for (const q of m.children) q.levels[0].object.dispose(); this.made.delete(k); const [x, z] = m.userData.pos; this.midDirty(Math.round(x / FC), Math.round(z / FC)); }
  tuft(m, c, x0, z0, i, j) {
    if (c.n !== SUB) return;
    const s = c.n + 1, st = FC / c.n, list = [], shrubs = [], D = new THREE.Object3D(), tint = new THREE.Color();
    const low = this.T.coast(this.T.near(x0 + FC / 2, z0 + FC / 2).s).dist < 500 ? 1.5 : -Infinity;
    let seed = (Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) >>> 0; const R = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let k = 0, many = matchMedia('(pointer: coarse)').matches ? 500 : 1300; k < many; k++) {
      const u = R() * c.n, v = R() * c.n, a = u | 0, b = v | 0, p = u - a, q = v - b, o = b * s + a, off = c.ad[o];
      if (!(off > -.35 && off < 15) || R() < off / 22) continue;
      const corners = [c.h[o], c.h[o + 1], c.h[o + s], c.h[o + s + 1]], y = p + q <= 1 ? corners[0] + (corners[1] - corners[0]) * p + (corners[2] - corners[0]) * q : corners[3] + (corners[2] - corners[3]) * (1 - p) + (corners[1] - corners[3]) * (1 - q);
      const rise = (Math.max(...corners) - Math.min(...corners)) / st;
      if (rise > .4 || y < low) continue;
      if (R() < (C?.THIN ?? .65)) continue;
      const wide = Math.min((off + .8) / .62, .55 + R() * R() * 1.3 + (off > 5 ? R() * .5 : 0));
      list.push([u * st, y + (off < 1 ? .12 : 0), v * st, wide, wide * (.6 + R() * .7) * (off < 3 ? .65 : 1), R() * 3.14, R()]);
    }
    const each = matchMedia('(pointer: coarse)').matches ? 2 : 5, far = matchMedia('(pointer: coarse)').matches ? 100 : 170, mid = FC / 2;
    for (let b = 0; b < c.n; b++) for (let a = 0; a < c.n; a++) {
      const o = b * s + a, off = c.ad[o], h0 = c.h[o], h1 = c.h[o + 1], h2 = c.h[o + s], h3 = c.h[o + s + 1], rise = (Math.max(h0, h1, h2, h3) - Math.min(h0, h1, h2, h3)) / st;
      if (!(off > -.6 && off < 11 && rise > .4 && rise < 3.4 && h0 >= low)) continue;
      for (let k = 0; k < each; k++) {
        const p = R(), q = R(), y = p + q <= 1 ? h0 + (h1 - h0) * p + (h2 - h0) * q : h3 + (h2 - h3) * (1 - p) + (h1 - h3) * (1 - q), size = Math.min((Math.max(0, off) + .8) / .9, .55 + R() * R());
        shrubs.push([(a + p) * st, y - size * .3, (b + q) * st, size, size * (.6 + R() * .6), R() * 3.14, R() * .8]);
      }
    }
    const open = ([u, y, v, sx]) => {
      const T = this.T, x = x0 + u, z = z0 + v, at = T.near(x, z).s; if (!C?.CLEAR?.some(([a, b]) => at > a && at < b) && !C?.coast && ![-6, 0, 6].some(e => T.inTunnel(clamp(at + e, 0, T.length - 1)))) return true;
      const p = T.pos(at, T.axis(at), {}), lat = Math.abs((x - p.x) * Math.cos(p.h) + (z - p.z) * Math.sin(p.h));
      if (C?.coast && sx > .9 && T.view?.(at, (x - p.x) * Math.cos(p.h) + (z - p.z) * Math.sin(p.h) < 0 ? -1 : 1)) return false;
      return lat > T.width(at) / 2 + 1.1 + sx * 1.4 || y > T.roadY(at) + 7 + sx * 1.4;
    };
    const paved = tall => ([u, y, v, sx, sy]) => {
      const T = this.T, x = x0 + u, z = z0 + v, at = T.near(x, z).s, W = T.width(at), p = T.pos(at, W / 2, {}), up = y + sy * tall - T.roadY(at);
      return up < 0 || y > T.roadY(at) + 2.5 || Math.abs((x - p.x) * Math.cos(p.h) + (z - p.z) * Math.sin(p.h)) > W / 2 + .2 || T.onBridge(at);
    };
    if (C?.BALD?.some(([a, b]) => { const s = this.T.near(x0 + FC / 2, z0 + FC / 2).s; return s > a && s < b; })) shrubs.length = 0;
    for (const [kind, all] of [[tufts, list], [bushes, shrubs]]) {
      const items = (C?.MOUND || C?.coast ? all.filter(open) : all).filter(paved(kind === bushes ? 1.15 : .95));
      if (!items.length) continue;
      const im = new THREE.InstancedMesh(kind.g, kind.mat, items.length);
      items.forEach(([x, y, z, sx, sy, ry, t], k) => { D.position.set(x - mid, y, z - mid); D.rotation.y = ry; D.scale.set(sx, sy, sx); D.updateMatrix(); im.setMatrixAt(k, D.matrix); im.setColorAt(k, tint.setRGB(.7 + t * .55, .78 + t * .38, .68 + (1 - t) * .28)); });
      im.computeBoundingSphere(); im.receiveShadow = true;
      const lod = new THREE.LOD(); lod.position.set(mid, 0, mid); lod.addLevel(im, 0); lod.addLevel(new THREE.Object3D(), far + mid * .5); m.add(lod);
    }
  }
  midDirty(i, j) { const q = this.mid.get(key(Math.floor(i / N), Math.floor(j / N))); if (q) q.dirty = true; }
  midTile(ti, tj) { drain(this.midGen(ti, tj)); }
  *midGen(ti, tj) {
    const T = this.T, x0 = ti * MID, z0 = tj * MID, s = N + 3, hs = new Float32Array(s * s), v = [], nn = [], u = [], w = [], at = (a, b) => hs[(b + 1) * s + a + 1];
    const S = T.near(x0 + MID / 2, z0 + MID / 2);
    for (let b = -1, t = performance.now(); b <= N + 1; b++, performance.now() - t > SLICE && (yield, t = performance.now())) for (let a = -1; a <= N + 1; a++) { const x = x0 + a * FC, z = z0 + b * FC; let h = this.raw(x, z); const list = this.cand.get(key(Math.floor(x / FC), Math.floor(z / FC))); if (list) for (const i of list) { if (T.flags[i] & F.tunnel && !(T.flags[i] & 32)) continue; const d = Math.hypot(T.x[i] - x, T.z[i] - z); if (T.flags[i] & 32) { if (d < 60) h = Math.min(h, T.ry[i] - 90); continue; } if (d < 80 && T.ry[i] - 6 < h) h = T.ry[i] - 6; } hs[(b + 1) * s + a + 1] = h; }
    for (let b = 0, t = performance.now(); b <= N; b++, performance.now() - t > SLICE && (yield, t = performance.now())) for (let a = 0; a <= N; a++) {
      const x = x0 + a * FC, z = z0 + b * FC, p = at(a + 1, b) - at(a - 1, b), q = at(a, b + 1) - at(a, b - 1), l = Math.hypot(p, 2 * FC, q), h = at(a, b);
      v.push(a * FC, h, b * FC); nn.push(-p / l, 2 * FC / l, -q / l); u.push(x, z); w.push(...this.weights(x, z, h, Math.hypot(p, q) / (2 * FC), S.s, 1e4));
    }
    const m = new THREE.Mesh(geometry(v, nn, u, w, []), this.mat); m.renderOrder = 2; this.scene.add(m); const t = { m, ti, tj, x0, z0, dirty: true }; this.mid.set(key(ti, tj), t); this.index(t); m.geometry.computeBoundingSphere(); return t;
  }
  index(t) {
    const ix = [], s = N + 1; for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) { if (this.made.has(key(t.ti * N + a, t.tj * N + b))) continue; const k = b * s + a; ix.push(k, k + s, k + 1, k + 1, k + s, k + s + 1); }
    t.m.geometry.setIndex(ix); t.dirty = false;
  }
  wantMid(x, z) {
    const R = 4000, out = [];
    for (let i = Math.floor((x - R) / MID); i <= Math.floor((x + R) / MID); i++) for (let j = Math.floor((z - R) / MID); j <= Math.floor((z + R) / MID); j++) { const d = Math.hypot((i + .5) * MID - x, (j + .5) * MID - z); if (d < R && !this.mid.has(key(i, j)) && tiles.has((i + 4096) * 8192 + j + 4096)) out.push({ d, i, j }); }
    for (const [k, t] of this.mid) if (Math.hypot(t.x0 + MID / 2 - x, t.z0 + MID / 2 - z) > R + 1200) { this.scene.remove(t.m); t.m.geometry.dispose(); this.mid.delete(k); }
    return out.sort((a, b) => a.d - b.d);
  }
  farMesh() {
    const central = AIRED, B = 4, bx = (CNX - 1) / B | 0, bz = (CNZ - 1) / B | 0, step = new Uint8Array(bx * bz), T = this.T;
    const roadAt = new Map(); for (let i = 0; i < T.n; i += 20) { const k = key(Math.floor(T.x[i] / (B * CC)), Math.floor(T.z[i] / (B * CC))); (roadAt.get(k) ?? roadAt.set(k, []).get(k)).push(i); }
    const H = (i, j) => { const x = CX + i * CC, z = CZ + j * CC; let h = cAt(i, j); const a = Math.floor(x / (B * CC)), b = Math.floor(z / (B * CC)); for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (const k of roadAt.get(key(a + u, b + v)) ?? []) if (Math.abs(T.x[k] - x) < 700 && Math.abs(T.z[k] - z) < 700) h = Math.min(h, T.ry[k] - 30); return h; };
    for (let J = 0; J < bz; J++) for (let I = 0; I < bx; I++) { let lo = 1e9, hi = -1e9; for (let j = 0; j <= B; j++) for (let i = 0; i <= B; i++) { const h = cAt(I * B + i, J * B + j); lo = Math.min(lo, h); hi = Math.max(hi, h); } let d = 9; const x = Math.floor((CX + (I + .5) * B * CC) / (B * CC)), z = Math.floor((CZ + (J + .5) * B * CC) / (B * CC)); for (let u = -12; u <= 12 && d > 1; u++) for (let v = -12; v <= 12; v++) if (roadAt.has(key(x + u, z + v))) d = Math.min(d, Math.max(Math.abs(u), Math.abs(v)) < 7 ? 1 : 2); step[J * bx + I] = hi - lo < 7 ? 4 : d === 9 ? 4 : d; }
    const v = [], c = [], ix = [], C = new THREE.Color(), low = new THREE.Color('#4d6b38'), high = new THREE.Color('#2f4a30'), rock = new THREE.Color('#7b7c74'), sea = new THREE.Color('#2a5a70'), plain = new THREE.Color('#7e8f52'); let m = 0;
    for (let J = 0; J < bz; J++) for (let I = 0; I < bx; I++) {
      const s = step[J * bx + I], k = B / s;
      for (let j = 0; j <= k; j++) for (let i = 0; i <= k; i++) {
        const gi = I * B + i * s, gj = J * B + j * s, x = CX + gi * CC, z = CZ + gj * CC; let h = H(gi, gj);
        const edge = i === 0 ? [I - 1, J, gj, 1] : i === k ? [I + 1, J, gj, 1] : j === 0 ? [I, J - 1, gi, 0] : j === k ? [I, J + 1, gi, 0] : null;
        if (edge && edge[0] >= 0 && edge[1] >= 0 && edge[0] < bx && edge[1] < bz) { const [ei, ej, g, vert] = edge, os = step[ej * bx + ei], r = g % os; if (r) h = vert ? H(gi, gj - r) * (1 - r / os) + H(gi, gj - r + os) * (r / os) : H(gi - r, gj) * (1 - r / os) + H(gi - r + os, gj) * (r / os); }
        const real = cAt(gi, gj), slope = Math.hypot(cAt(gi + 1, gj) - cAt(gi - 1, gj), cAt(gi, gj + 1) - cAt(gi, gj - 1)) / (2 * CC);
        if (real < 0) C.copy(sea); else C.copy(real < 90 && slope < .08 ? plain : low).lerp(high, central ? smooth(700, 2300, real) : smooth(150, 900, real)).lerp(rock, central ? smooth(1.25, 1.9, slope) : smooth(.6, 1, slope)).multiplyScalar(.82 + .36 * noise(x / 900, z / 900));
        v.push(x, h, z); c.push(C.r, C.g, C.b);
      }
      for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const a = m + j * (k + 1) + i, b = a + 1, d = a + k + 1; ix.push(a, d, b, b, d, d + 1); }
      m += (k + 1) * (k + 1);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals();
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    mat.onBeforeCompile = s => { s.uniforms.uPn = night; s.vertexShader = 'varying vec2 vFar; varying vec2 vFw;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vFw = position.xz; vec4 w4 = modelMatrix * vec4(transformed, 1.); float rr = length(w4.xz - cameraPosition.xz); vFar = vec2(rr, w4.y); w4.y -= rr * rr / 14640000. + 22. * (1. - smoothstep(2600., 4800., rr)); gl_Position = projectionMatrix * viewMatrix * w4; gl_Position.z = (clamp(rr / 200000., 0., 1.) * 2. - 1.) * gl_Position.w;'); s.fragmentShader = 'uniform float uPn; varying vec2 vFar; varying vec2 vFw;\nfloat fh(vec2 p){ p = fract(mod(p, 911.) * vec2(.1031, .1173)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }\nfloat fn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(fh(i), fh(i + vec2(1, 0)), f.x), mix(fh(i + vec2(0, 1)), fh(i + 1.), f.x), f.y); }\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n float px = length(fwidth(vFw)); float green = step(diffuseColor.r, diffuseColor.g); diffuseColor.rgb *= 1. + green * ((fn(vFw / 23.) - .5) * .9 * (1. - smoothstep(6., 20., px)) + (fn(vFw / 71.) - .5) * .6 * (1. - smoothstep(20., 60., px)) + (fn(vFw / 230.) - .5) * .35);').replace('#include <fog_fragment>', 'float hz = 1. - exp(-vFar.x / 42000.); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * vec3(.55, .68, .9), smoothstep(2500., 14000., vFar.x) * .45); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, max(hz, smoothstep(fogNear, fogFar, vFar.x) * (1. - smoothstep(2500., 12000., fogFar)))); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * vec3(.9, .97, 1.08), min(.6, 1. - exp(-max(vFar.x - 50., 0.) / 2200.)) * (1. - .45 * smoothstep(1500., 3500., vFar.x)) * smoothstep(1500., 6000., fogFar) * (1. - .85 * uPn) * (1. - smoothstep(5000., 14000., vFar.x)));'); };
    if (SUHUA) { const base = mat.onBeforeCompile; mat.onBeforeCompile = s => { base(s); aired(s); }; mat.customProgramCacheKey = () => 'far-suhua'; }
    if (central) { const base = mat.onBeforeCompile; mat.onBeforeCompile = s => { base(s); aired(s); }; mat.customProgramCacheKey = () => 'far-air';
      const p = g.attributes.position, n = g.attributes.normal, seen = new Map(), at = i => `${Math.round(p.getX(i))},${Math.round(p.getZ(i))}`;
      for (let i = 0; i < p.count; i++) { const k = at(i), v = seen.get(k) ?? [0, 0, 0]; v[0] += n.getX(i); v[1] += n.getY(i); v[2] += n.getZ(i); seen.set(k, v); }
      for (let i = 0; i < p.count; i++) { const [x, y, z] = seen.get(at(i)), l = Math.hypot(x, y, z) || 1; n.setXYZ(i, x / l, y / l, z / l); } }
    this.far = new THREE.Mesh(g, mat); this.far.frustumCulled = false; this.far.renderOrder = -1; this.far.onAfterRender = r => r.clearDepth(); this.scene.add(this.far);
    this.sea = new THREE.Group(); this.seaMat = new THREE.MeshStandardMaterial({ color: '#1d5872', roughness: .22, metalness: .15 }); this.scene.add(this.sea);
  }
  seaBlock(I, J) {
    const B = 16, v = [], nn = [], ix = [];
    for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) { const a = I * B + i, b = J * B + j; if (![cAt(a, b), cAt(a + 1, b), cAt(a, b + 1), cAt(a + 1, b + 1)].some(h => h < 0)) continue; const k = v.length / 3; for (const [u, w] of [[0, 0], [0, 1], [1, 0], [1, 1]]) { v.push((i + u) * CC, 0, (j + w) * CC); nn.push(0, 1, 0); } ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
    if (!ix.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, this.seaMat); m.userData.pos = [CX + I * B * CC, CZ + J * B * CC]; return m;
  }
  update(x, z, o) {
    this.far.position.set(-o.x, -o.y, -o.z);
    const S = 16 * CC, want = new Set();
    for (let I = Math.floor((x - CX - 8000) / S); I <= Math.floor((x - CX + 8000) / S); I++) for (let J = Math.floor((z - CZ - 8000) / S); J <= Math.floor((z - CZ + 8000) / S); J++) { const k = key(I, J); want.add(k); if (!this.water.has(k)) { const m = this.seaBlock(I, J); this.water.set(k, m); if (m) this.sea.add(m); } }
    for (const [k, m] of this.water) { if (!want.has(k)) { if (m) { this.sea.remove(m); m.geometry.dispose(); } this.water.delete(k); } else if (m) m.position.set(m.userData.pos[0] - o.x, -o.y, m.userData.pos[1] - o.z); }
    for (const m of this.made.values()) m.position.set(m.userData.pos[0] - o.x, -o.y, m.userData.pos[1] - o.z);
    for (const t of this.mid.values()) { if (t.dirty) this.index(t); t.m.position.set(t.x0 - o.x, -o.y, t.z0 - o.z); }
  }
}
export { height, coarseH };
