import * as THREE from 'three';
import { clamp, lerp, smooth, noise } from '../track.js';
import { height, coarseH, FC } from './erelief.js';
import { C } from './cfg.js';

const ROWS = [
  [0, .14, 0, .1, 60, .3, .05, 0, 0, 0, 0],
  [93, .34, .4, .15, 12, 1.2, .3, .2, 0, 0, .85],
  [101, .3, .8, .2, 7, 3, .55, .7, .1, 0, 0],
  [105.8, .42, .55, .3, 45, .5, .1, .25, .5, 0, .3],
  [111.2, .4, .9, .35, 24, 1, .2, .6, .8, 0, .2],
  [114, .4, .3, .2, 70, .25, .08, .1, 0, 0, 0],
  [124, .3, .8, .25, 8, 3, .55, .7, .1, 0, 0],
  [145, .4, .5, .3, 45, .3, .08, .1, 0, 0, 0],
  [150, .5, .9, 1, 6, 3.2, .7, 1, .15, 0, 0],
  [163, .5, .55, .7, 48, .5, .1, .15, 0, 0, 0],
  [175, .45, .7, .2, 40, .4, .08, .1, 0, 0, 0],
  [193, .44, .8, .15, 34, .6, .12, .2, .1, 0, 0],
  [226.6, .66, 0, .5, 52, .25, .1, .05, 0, 0, .2],
  [233.5, .34, .8, .2, 14, .8, .2, .4, .6, 0, 0],
  [252, .56, .7, .3, 42, .5, .12, .15, .25, 1, 0],
  [259.3, .96, 0, .7, 40, .5, .1, 0, 0, 0, .3],
  [260.1, .5, .8, .6, 22, .7, .15, .4, .6, 0, 0],
  [270.5, .42, .7, .45, 16, .5, .1, .2, .2, 0, 0],
  [283.8, .42, .8, .3, 24, .6, .12, .3, .7, 0, 0],
  [303, .62, .85, .4, 46, .4, .08, .1, .25, 0, 0],
  [306.5, .4, .8, .2, 20, .8, .15, .3, .5, 0, 0],
  [323.8, .46, .4, .95, 55, .4, .1, .2, 0, 0, 0],
  [326, .42, .7, .2, 20, .8, .15, .3, .5, 0, 0],
  [337, .46, .35, .35, 42, .4, .08, .1, .2, 0, .2],
  [345, .68, 0, .6, 40, .4, .08, 0, .1, 0, .2],
  [347.6, .6, .5, .3, 40, .5, .1, .1, .3, 1, 0],
  [352, .4, .5, .6, 90, .25, .06, .05, 0, 0, 0],
  [370, .37, .45, .25, 55, .3, .07, .05, 0, 0, 0],
  [384, .34, .7, .05, 10, 2, .45, .5, .1, 0, 0],
  [396, .53, 1, .15, 66, .3, .06, .15, 0, 0, 0],
  [420, .45, .8, .2, 30, .5, .1, .1, 0, 0, .7],
];
const KEYS = ['tone', 'grain', 'milky', 'W', 'rise', 'slope', 'rocks', 'reef', 'plat', 'calm'];
export function params(s, out = {}) {
  const k = s / 1000, ROWS_ = C?.SHORE ?? ROWS; let i = 0; while (i < ROWS_.length - 1 && k >= ROWS_[i + 1][0]) i++;
  const a = ROWS_[i], prev = ROWS_[i - 1], next = ROWS_[i + 1], e = .35;
  let b = a, t = 0; if (prev && k - a[0] < e) b = prev, t = .5 - (k - a[0]) / (2 * e); else if (next && next[0] - k < e) b = next, t = .5 - (next[0] - k) / (2 * e);
  for (let j = 0; j < KEYS.length; j++) out[KEYS[j]] = lerp(a[j + 1], b[j + 1], t);
  return out;
}
export const coastal = (T, s) => (C?.SHORE || s > 93000 && s < 421000 || s > 436500) && T.coast(s).dist < 1500;

const nodes = new Map();
const landAt = (i, j) => height(i * FC, j * FC) > -1;
function node(i, j) {
  const key = (i + 32768) * 65536 + j + 32768; let v = nodes.get(key); if (v !== undefined) return v;
  const land = landAt(i, j); let best = 9 * 9;
  for (let r = 1; r <= 8 && r * r < best; r++) for (let a = -r; a <= r; a++) for (const [u, w] of [[a, -r], [a, r], [-r, a], [r, a]]) { const d = u * u + w * w; if (d < best && landAt(i + u, j + w) !== land) best = d; }
  v = (land ? 1 : -1) * (Math.sqrt(best) - .5) * FC; if (nodes.size > 90000) nodes.clear(); nodes.set(key, v); return v;
}
let carve = null;
export const setCarve = f => { carve = f; };
export function shoreDist(x, z, grain = .5) {
  const u = x / FC, v = z / FC, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
  const d = lerp(lerp(node(i, j), node(i + 1, j), a), lerp(node(i, j + 1), node(i + 1, j + 1), a), b);
  return Math.min(basin(x, z), carve ? carve(x, z) : 1e9, d + (noise(x / 43, z / 43) - .5) * (10 + 16 * grain) + (noise(x / 11, z / 11) - .5) * 5);
}

export function viewCap(T) {
  const views = []; for (let s = 45000; s <= 57200; s += 80) { if (T.inTunnel(s)) continue; const q = T.pos(s, T.axis(s), {}); views.push([q.x, q.z, q.y, clamp(q.y / 5200, .035, .085)]); }
  const xs = views.map(v => v[0]), zs = views.map(v => v[1]), G = 32, x0 = Math.min(...xs) - 600, z0 = Math.min(...zs) - 1800, nx = (Math.max(...xs) + 3600 - x0) / G | 0, nz = (Math.max(...zs) + 1800 - z0) / G | 0, grid = new Float32Array(nx * nz).fill(1e9);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * G, z = z0 + j * G; let best = 1e9;
    for (let n = 0; n < views.length; n++) {
      const v = views[n], dx = x - v[0], dz = z - v[1]; if (dx < 0) continue; const d = Math.sqrt(dx * dx + dz * dz); if (d < 25 || d > 3600) continue;
      const off = Math.max(0, Math.abs(Math.atan2(dx, -dz) - 1.745) - .56), c = v[2] - 1.5 - d * v[3] + off * d * .8 + Math.max(0, d - 2700) * .7; if (c < best) best = c;
    }
    if (best < 1e9) grid[j * nx + i] = Math.max(8, best - noise(x / 90, z / 90) * 16);
  }
  for (let s = 44000; s <= 58500; s += 30) {
    const q = T.pos(s, T.axis(s), {}); for (let i = Math.floor((q.x - x0 - 220) / G); i <= (q.x - x0 + 220) / G; i++) for (let j = Math.floor((q.z - z0 - 220) / G); j <= (q.z - z0 + 220) / G; j++) {
      if (i < 0 || j < 0 || i >= nx || j >= nz || grid[j * nx + i] >= 1e9) continue; const c = q.y - 4 - Math.max(0, Math.hypot(x0 + i * G - q.x, z0 + j * G - q.z) - 14) * .62; if (c > grid[j * nx + i]) grid[j * nx + i] = c;
    }
  }
  return (x, z) => {
    const u = (x - x0) / G, v = (z - z0) / G; if (u < 0 || v < 0 || u >= nx - 1 || v >= nz - 1) return 1e9;
    const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * nx + i;
    return Math.min(1e5, lerp(lerp(Math.min(grid[k], 3000), Math.min(grid[k + 1], 3000), a), lerp(Math.min(grid[k + nx], 3000), Math.min(grid[k + nx + 1], 3000), a), b));
  };
}

export function coastRibbon(source, coarse) {
  const k = 111320 * Math.cos(23.8 * Math.PI / 180), v = [], c = [], ix = [], sand = new THREE.Color('#34332f'), wet = new THREE.Color('#201f1d'), surf = new THREE.Color('#dfe4e2'), line = [];
  for (let lat = 24.9; lat >= 24.6; lat -= .003) { const z = (25.0766762 - lat) * 110700; let x = (121.76 - 121.4979022) * k; while (x < (121.95 - 121.4979022) * k && coarse(x, z) > 0) x += 30; line.push([x, z]); }
  line.forEach(([, z], i) => {
    let x = 0, n = 0; for (let j = Math.max(0, i - 3); j <= Math.min(line.length - 1, i + 3); j++) x += line[j][0], n++; x /= n;
    for (const [off, col] of [[-460, sand], [-30, sand], [-30, wet], [40, wet], [40, surf], [170, surf]]) { v.push(x + off, 16, z); c.push(col.r, col.g, col.b); }
    if (i) for (let j = 0; j < 5; j += 2) { const a = (i - 1) * 6 + j, b = i * 6 + j; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals();
  const mat = source.clone(); mat.side = THREE.DoubleSide; mat.onBeforeCompile = source.onBeforeCompile; mat.customProgramCacheKey = () => 'coast-ribbon';
  const m = new THREE.Mesh(g, mat); m.renderOrder = -1.2; m.frustumCulled = false; return m;
}

const RING = [0, 1, 2, 3, 4, 5].map(i => [Math.cos(i * 1.047) * 170, Math.sin(i * 1.047) * 170]);
export function despike(T) {
  return (x, z, h) => {
    if (h < 12) return h;
    if (x > 9000 && coarseH(x, z) < 0) { const q = T.near(x, z); if (q.dist > 900 && q.s > 135000 && q.s < 152000) return 4; }
    let m = 0; for (const [u, v] of RING) m += height(x + u, z + v); const d = h - m / 6;
    return d > 6 ? h - d + 6 + (d - 6) / (1 + (d - 6) / 14) : h;
  };
}

export function roadFinder(T) {
  const cache = new Map(), pool = [0, 1, 2].map(() => ({ s: 0, a: 0, side: 1, y: 0 })), out = [];
  const legs = (cx, cz) => {
    const near = [], gx = Math.floor(cx / 250), gz = Math.floor(cz / 250);
    for (let i = gx - 3; i <= gx + 3; i++) for (let j = gz - 3; j <= gz + 3; j++) for (const k of T.grid.get(i * 65536 + j) ?? []) { const d = Math.hypot(T.x[k] - cx, T.z[k] - cz); if (d < 800) near.push([d, k]); }
    near.sort((a, b) => a[0] - b[0]); const got = []; for (const [, k] of near) { if (got.every(v => Math.abs(v - k) > 60)) got.push(k); if (got.length === 3) break; }
    return got;
  };
  return (x, z) => {
    const cx = Math.floor(x / 32), cz = Math.floor(z / 32), key = (cx + 65536) * 131072 + cz; let list = cache.get(key);
    if (!list) { list = legs((cx + .5) * 32, (cz + .5) * 32); if (cache.size > 200000) cache.clear(); cache.set(key, list); }
    if (!list.length) return null; out.length = 0;
    list.forEach((k, n) => {
      let j = k, best = (T.x[k] - x) ** 2 + (T.z[k] - z) ** 2; for (let step = 16; step; step >>= 1) for (const dir of [-1, 1]) for (let i = j + dir * step; i >= 0 && i < T.n; i += dir * step) { const e = (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2; if (e >= best) break; best = e; j = i; }
      const q = pool[n]; q.side = (x - T.x[j]) * Math.cos(T.h[j]) + (z - T.z[j]) * Math.sin(T.h[j]) > 0 ? 1 : -1;
      q.s = j * T.step; q.a = Math.sqrt(best) - (q.side > 0 ? T.wr[j] : T.wl[j]) - 1.1; q.y = T.ry[j]; out.push(q);
    });
    out.sort((a, b) => a.a - b.a); return out;
  };
}

export const HARBOUR = { x: (121.866 - 121.4979022) * 111320 * Math.cos(23.8 * Math.PI / 180) + 450, z: (25.0766762 - 24.5825) * 110700 + 100 };
const basin = (x, z) => {
  const u = x - HARBOUR.x, v = z - HARBOUR.z; if (u < -500 || u > 900 || v < -450 || v > 800) return 1e9;
  const pond = (Math.hypot(u / 330, v / 250) - 1) * 250, t = clamp((u * 420 + v * 460) / (420 * 420 + 460 * 460), 0, 1.3);
  return Math.min(pond, Math.hypot(u - 420 * t, v - 460 * t) - 75);
};

const bench = (D, p) => D <= 0 ? Math.max(-2, D * .12) : Math.min(D, 12) * .09 + Math.max(0, Math.min(D, p.W) - 12) * .035 + Math.max(0, D - p.W) * p.rise;

export function shaper(T, road) {
  const p = {};
  return (x, z, h) => {
    const list = road(x, z); if (!list) return h;
    const { s, a, side, y } = list[0];
    if (basin(x, z) < 0 && a > 25) return -2;
    if (!coastal(T, s)) return h;
    const c = T.coast(s);
    if (side !== c.sign || a < -2) return h;
    params(s, p); const D = shoreDist(x, z, p.grain), C = Math.max(20, c.dist);
    if (a > C + 260 && D < -20) return Math.min(h, -2);
    let B = bench(D, p);
    if (p.plat > .05 && D > -18 && D < p.W) { const n = noise(x / 14, z / 14), m = noise((x + z) / 31, (x - z) / 7); B = lerp(B, D < -6 && m < .55 ? -1 : n < .27 ? -.35 : .25 + Math.floor(m * 4) * .42 + noise(x / 3, z / 3) * .3, p.plat); }
    let out = D <= 0 ? B : Math.min(h, B);
    const F = D > p.W ? bench(p.W, p) : B;
    if (D > 0 && out < F && D < p.W + 40) out = Math.max(out, Math.min(F, Math.max(.2, y - 1.2)));
    const far = C * 1.3;
    if (a < far + 140 && D > 0) {
      let cap = -1e9;
      for (const q of list) {
        const sea = q.side === T.coast(q.s).sign, m = clamp(q.y / Math.max(20, T.coast(q.s).dist) * 1.2, p.slope, 1.6);
        cap = Math.max(cap, sea ? q.y - .9 - Math.max(0, q.a - 2) * m : q.y + Math.max(0, q.a - 2) * 1.1);
      }
      cap = Math.max(cap, Math.min(F, y - 1));
      if (y > 1.5 && out > cap) out = lerp(out, cap, 1 - smooth(far + 40, far + 140, a));
    }
    if (s > 258050 && s < 258850 && D > 4 && D < 52) out = Math.max(out, 15 * Math.sin(Math.PI * (s - 258050) / 800) * (D < 40 ? smooth(4, 40, D) : 1 - smooth(40, 52, D)) * (.8 + .4 * noise(x / 17, z / 17)));
    return out;
  };
}

export const uniforms = { uCoastA: { value: null }, uCoastB: { value: null }, uCoastW: { value: new THREE.Vector2(1e9, 1e9) }, uCoastO: { value: new THREE.Vector2() } };

export class CoastMap {
  constructor(T, road) {
    this.T = T; this.road = road; this.N = 512; this.size = 6144; this.job = null; this.cx = 1e12; this.cz = 1e12; this.corner = new THREE.Vector2(1e12, 1e12);
    const make = n => { const t = new THREE.DataTexture(new Uint8Array(n * n * 4), n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
    this.tex = [[make(this.N), make(this.N)], [make(this.N), make(this.N)]]; this.rough = [make(96), make(96)]; this.front = 0; this.near = new Map();
  }
  paramsAt(x, z) {
    const key = Math.floor(x / 256) * 65536 + Math.floor(z / 256); let p = this.near.get(key);
    if (!p) { const r = this.T.near((Math.floor(x / 256) + .5) * 256, (Math.floor(z / 256) + .5) * 256); p = params(r.dist > 1e8 ? this.fallback : r.s); if (this.near.size > 4000) this.near.clear(); this.near.set(key, p); }
    return p;
  }
  *build(cx, cz, rough) {
    const [A, B] = rough ? this.rough : this.tex[1 - this.front], N = A.image.width, step = this.size / N, x0 = Math.floor((cx - this.size / 2) / step) * step, z0 = Math.floor((cz - this.size / 2) / step) * step, a = A.image.data, b = B.image.data;
    const byte = v => v < 0 ? 0 : v > 1 ? 255 : v * 255 + .5 | 0;
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const x = x0 + (i + .5) * step, z = z0 + (j + .5) * step, p = this.paramsAt(x, z), D = shoreDist(x, z, p.grain), k = (j * N + i) * 4;
        a[k] = byte(D / 640 + .5); a[k + 1] = byte(p.tone); a[k + 2] = byte(p.grain); a[k + 3] = byte(p.W / 128);
        b[k] = byte(p.milky); b[k + 1] = byte(p.calm); b[k + 2] = byte(p.plat); b[k + 3] = 255;
      }
      if (j % 4 === 3) yield;
    }
    A.needsUpdate = B.needsUpdate = true; if (!rough) this.front = 1 - this.front; this.corner.set(x0, z0); uniforms.uCoastA.value = A; uniforms.uCoastB.value = B;
  }
  update(x, z, s, o) {
    this.fallback = s;
    const jump = Math.hypot(x - this.cx, z - this.cz) > 2200;
    if (jump || !this.job && Math.hypot(x - this.cx, z - this.cz) > 800) { this.cx = x; this.cz = z; this.near.clear(); const full = this.build(x, z); this.job = jump ? (function* (rough) { yield* rough; yield* full; })(this.build(x, z, true)) : full; }
    else if (this.job && this.job.next().done) this.job = null;
    uniforms.uCoastO.value.set(this.corner.x - o.x, this.corner.y - o.z); uniforms.uCoastW.value.copy(this.corner);
  }
}

const BEACH = `
uniform sampler2D uCoastA, uCoastB; uniform vec2 uCoastW;
vec3 beachTone(float t){ return t < .4 ? mix(rgb(50.,49.,47.), rgb(112.,110.,103.), t / .4) : t < .65 ? mix(rgb(112.,110.,103.), rgb(150.,142.,124.), (t - .4) * 4.) : mix(rgb(150.,142.,124.), rgb(216.,207.,184.), clamp((t - .65) * 3.3, 0., 1.)); }
float pebbles(vec2 p, float size, float px){ vec2 g = p / size, i = floor(g), f = fract(g); float best = 9., id = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = vec2(x, y), o = vec2(lh(i + c), lh(i + c + 37.)); float d = length(c + o - f); if (d < best) { best = d; id = lh(i + c + 71.); } } float v = (.55 + .9 * id) * (1.12 - .55 * best * best); return mix(1., v, fine(size, px)); }
vec3 beach(vec3 col, vec2 p, float h, float px){
  vec2 cu = (p - uCoastW) / 6144.; if (cu.x < 0. || cu.y < 0. || cu.x > 1. || cu.y > 1.) return col;
  vec4 a = texture2D(uCoastA, cu); float D = (a.r - .5) * 640., tone = a.g, grain = a.b, W = a.a * 128.;
  float edge = D - W - (ln2(p / 13.) - .5) * 16. - (ln2(p / 3.) - .5) * 4.;
  float k = (1. - smoothstep(-2., 2., edge)) * (1. - smoothstep(9., 14., h));
  if (k <= 0.) return col;
  float plat = texture2D(uCoastB, cu).b;
  vec3 c = beachTone(tone) * (.84 + .32 * ln2(p / 7.)) * (.9 + .2 * ln2(vec2(p.x + p.y, p.x - p.y) / vec2(31., 4.)));
  float ps = mix(.12, .75, grain * grain) * (.7 + .6 * smoothstep(.3, .7, ln2(p / 5.)));
  c *= grain > .15 ? pebbles(p, ps, px) * mix(1., pebbles(p + 5., ps * 3.1, px), .3 * grain) : .86 + .28 * mix(.5, ln2(p / .23), fine(.23, px)) * 1. + (ln2(p / 1.1) - .5) * .22;
  float strata = abs(fract((p.x * .8 + p.y * .45 + ln2(p / 9.) * 5.) / 1.7) - .5) * 2.;
  c = mix(c, mix(rgb(132.,130.,122.), rgb(204.,201.,190.), ln2(p / 4.3)) * (.62 + .46 * smoothstep(.12, .5, strata) + .12 * ln2(p / 11.)) * pebbles(p + ln2(p / 3.) * 2., 2.7, px) * (.75 + .5 * mix(.5, ln2(p / .5), fine(.5, px))), plat * .95);
  c = mix(c, c * vec3(.5, .52, .55), 1. - smoothstep(2., 7. + 4. * ln2(p / 6.), D));
  c = mix(c, rgb(120.,124.,82.) * (.6 + .8 * ln2(p / 1.7)), smoothstep(W * .62, W * .95, D) * (1. - plat) * smoothstep(.45, .62, ln2(p / 8.)));
  return mix(col, c * .92, k);
}
bool coastCut(vec2 p){ vec2 cu = (p - uCoastW) / 6144.; if (cu.x < 0. || cu.y < 0. || cu.x > 1. || cu.y > 1.) return false; return (texture2D(uCoastA, cu).r - .5) * 640. < 3. + (ln2(p / 41.) - .5) * 44. + (ln2(p / 9.) - .5) * 9. && texture2D(uCoastB, cu).b < .5; }
float lights(`;

export function paintLand(mat) {
  const base = mat.onBeforeCompile; mat.customProgramCacheKey = () => 'eastland-coast';
  mat.onBeforeCompile = s => {
    base(s); Object.assign(s.uniforms, uniforms);
    s.fragmentShader = s.fragmentShader.replace('float lights(', BEACH).replace('#include <emissivemap_fragment>', 'if (vHt < -.6 || vHt < 2.5 && coastCut(vWp)) discard;\ndiffuseColor.rgb = beach(diffuseColor.rgb, vWp, vHt, px);\n#include <emissivemap_fragment>');
  };
  mat.needsUpdate = true;
}

export function paint(T, road) {
  const p = {};
  return (w, x, z, h, slope, s0) => {
    const q = road(x, z)?.[0]; if (!q || !coastal(T, q.s)) return;
    const { s, side } = q; if (side !== T.coast(s).sign) return;
    params(s, p); const D = shoreDist(x, z, p.grain);
    if (D > p.W && h < 70 && slope < .4 && (s > 233500 && s < 252000)) { w[0] = 1; w[1] = 0; w[2] = 0; w[3] = 0; }
    else if (D < p.W + 6 && h < 6 && h > -.5) { w[0] = 0; w[3] = 0; }
    else if (D < p.W + 70 && h < 14) { w[0] = 0; w[2] = Math.max(w[2], .55 * noise(x / 19, z / 19)); w[3] = 0; }
    else if (D > p.W + 8 && h > 4 && slope < .7 && q.a > 3 && s > 93000) { const k = smooth(p.W + 8, p.W + 40, D) * (.75 + .25 * noise(x / 23, z / 23)); w[0] *= 1 - k; w[1] *= 1 - k; w[2] = Math.max(w[2], k); }
  };
}
