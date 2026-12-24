import { height } from './relief.js';
export const LANE = 3.65;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function geo(lat, lon) { return [(lon - 121.4979022) * 111320 * Math.cos(23.8 * Math.PI / 180), (25.0766762 - lat) * 110700]; }
export const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
export const noise = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j);
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
};
const blur = (a, r) => {
  const n = a.length, c = new Float64Array(n + 1), o = new Float64Array(n);
  for (let i = 0; i < n; i++) c[i + 1] = c[i] + a[i];
  for (let i = 0; i < n; i++) { const p = Math.max(0, i - r), q = Math.min(n, i + r + 1); o[i] = (c[q] - c[p]) / (q - p); }
  return o;
};

export class Track {
  constructor(r, via) {
    this.step = r.step; this.x = r.x; this.z = r.z; this.n = r.x.length; this.length = (this.n - 1) * r.step;
    this.areas = []; this.hl = r.hl; this.hr = r.hr; this.ic = r.ic;
    const at = name => r.ic.find(q => q[1].startsWith(name))?.[0]; const cuts = NAMES.map(([m], i) => i === 0 ? 0 : i === NAMES.length - 1 ? this.length - 170 : at(m + '交流道') ?? at(m)); STAGES.length = 0; NAMES.slice(0, -1).forEach(([m, t], i) => STAGES.push([cuts[i], cuts[i + 1], m, NAMES[i + 1][0], t]));
    this.via = via ? 1 : 0; this.gap = via?.gap ?? 0; const E0 = this.e0 = via?.e0 ?? at('機場系統'), rise = via?.rise ?? [E0 + 150, E0 + 1350], E1 = this.e1 = at('楊梅端'), n = this.n, lanes = new Float64Array(n), drop = new Float64Array(n), up = new Float64Array(n);
    let prev = 3;
    r.seg.forEach((g, k) => {
      const a = g[0], b = k + 1 < r.seg.length ? r.seg[k + 1][0] : n, elev = a * r.step < E1 && a * r.step >= E0 - 100;
      if ((b - a) * r.step > 1000 || !k) prev = clamp(g[3], elev ? 2 : 3, 4);
      for (let i = a; i < b; i++) { lanes[i] = prev; if (g[1] && !elev && (b - a) * r.step > 250) drop[i] = 1; }
    });
    if (via) for (let i = 0; i < n; i++) lanes[i] = via.lanes(i * r.step) || lanes[i];
    for (let i = 0; i < n; i++) up[i] = 15 * smooth(...rise, i * r.step) * (1 - smooth(E1 - 1300, E1 - 100, i * r.step));
    this.lanes = lanes; this.water = blur(drop, 2);
    this.w = blur(lanes.map(v => v * LANE), 6);
    this.up = up;
    this.ry = Float64Array.from(r.y, (v, i) => v + up[i]);
    this.gy = Float64Array.from(r.y, (v, i) => v - 0.35 - 9 * this.water[i]);
    const h = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
      let v = Math.atan2(this.x[b] - this.x[a], -(this.z[b] - this.z[a]));
      if (i) while (v - h[i - 1] > Math.PI) v -= 2 * Math.PI;
      if (i) while (v - h[i - 1] < -Math.PI) v += 2 * Math.PI;
      h[i] = v;
    }
    this.h = h;
    this.k = blur(h.map((v, i) => (h[Math.min(n - 1, i + 1)] - h[Math.max(0, i - 1)]) / (2 * r.step)), 3);
    const pts = [];
    for (const [s, name, ref] of r.ic) { const m = /(\d+)/.exec(ref); if (m && name !== '五股交流道' && (!pts.length || (+m[1] > pts.at(-1)[1] && s > pts.at(-1)[0] + 500))) pts.push([s, +m[1]]); }
    this.kmPts = [[0, 26.75], ...pts];
    this.grid = new Map(); this.zs = new Map();
    for (let i = 0; i < n; i += 4) { const k = Math.floor(this.x[i] / 600) * 4096 + Math.floor(this.z[i] / 600); (this.grid.get(k) ?? this.grid.set(k, []).get(k)).push(i); const zk = Math.floor(this.z[i] / 1000); if (!this.zs.has(zk)) this.zs.set(zk, i); }
  }
  near(x, z) {
    const a = Math.floor(x / 600), b = Math.floor(z / 600); let best = 1e18, at = -1;
    for (let i = a - 2; i <= a + 2; i++) for (let j = b - 2; j <= b + 2; j++) for (const k of this.grid.get(i * 4096 + j) ?? []) { const e = (this.x[k] - x) ** 2 + (this.z[k] - z) ** 2; if (e < best) { best = e; at = k; } }
    if (at < 0) return { s: this.sideIndex(z) * this.step, dist: 1e9 };
    let dist = best ** .5, s = at * this.step;
    for (const k of [at - 4, at]) { if (k < 0 || k + 4 >= this.n) continue; const ax = this.x[k], az = this.z[k], dx = this.x[k + 4] - ax, dz = this.z[k + 4] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1), e = Math.hypot(x - ax - dx * t, z - az - dz * t); if (e < dist) { dist = e; s = (k + 4 * t) * this.step; } }
    return { s, dist };
  }
  sideIndex(z) { this.zr ??= [Math.min(...this.zs.keys()), Math.max(...this.zs.keys())]; const [lo, hi] = this.zr; let k = clamp(Math.floor(z / 1000), lo, hi); while (k > lo && !this.zs.has(k)) k--; return this.zs.get(k); }
  sideDist(x, z) { return Math.abs(x - this.x[this.sideIndex(z)]); }
  blend(h, s, a, x, z, side) {
    const g = this.at(this.gy, s); if (a <= 0) return g;
    const climb = s > 5500 && s < 15000 ? 1.4 : 1; let v = g + (h - g) * (h > g ? climb * smooth(-6, 46, a) : smooth(0, 130, a)); v = clamp(v, g - 3 - a * .7, g + .5 + a * .85) + (noise(x / 55, z / 55) - .5) * Math.min(3.5, a * .03);
    // Keeps Huoyanshan in view: the low rise beside the road would hide it.
    if (side > 0 && s > 125000 && s < 129900) v = Math.min(v, g + 2 + a * .015);
    const w = this.at(this.water, s); return v > g ? lerp(v, g, w * .9 * (1 - smooth(300, 700, a))) : v;
  }
  surface(x, z) {
    const q = this.near(x, z), h = height(x, z); if (q.dist > 900) return h;
    const c = this.pos(q.s, 0, TMP), v = this.blend(h, q.s, q.dist - 30, x, z, (x - c.x) * Math.cos(c.h) + (z - c.z) * Math.sin(c.h)); return q.dist > 460 ? v - 1.5 : lerp(this.at(this.gy, q.s) - 16, v - 1.5, smooth(370, 460, q.dist));
  }
  land(x, z, h, hf, e) {
    const q = this.near(x, z), c = q.dist < 6000 ? zone(q.s) : { b: .2, f: .75, t: .3 }, slope = Math.hypot(hf(x + e, z) - hf(x - e, z), hf(x, z + e) - hf(x, z - e)) / (2 * e), rel = h - this.at(this.gy, q.s);
    const forest = Math.max(smooth(.055, .17, slope), smooth(30, 90, rel), smooth(260, 420, h)), far = q.dist > 4000, open = 1 - forest;
    const b = far ? c.b * .55 + .12 * smooth(.3, .7, noise(x / 2600, z / 2600)) : c.b, f = far ? Math.max(c.f, .5) : Math.max(c.f, .22);
    const r = h <= 0 ? 2 : river(x, z);
    return [f * open * (1 - r), b * open * (1 - smooth(.04, .1, slope)) * (r ? 0 : 1), forest * (r ? 1 - Math.min(1, r) : 1), r];
  }
  at(a, s) { const f = clamp(s / this.step, 0, this.n - 1.0001), i = f | 0; return a[i] + (a[i + 1] - a[i]) * (f - i); }
  laneCount(s) { return this.lanes[clamp(Math.round(s / this.step), 0, this.n - 1)]; }
  width(s) { return this.at(this.w, s); }
  heading(s) { return this.at(this.h, s); }
  curve(s) { return this.at(this.k, s); }
  roadY(s) { return this.at(this.ry, s); }
  pos(s, d, o = {}) {
    const f = s / this.step, i = clamp(Math.floor(f), 0, this.n - 2), t = f - i, c = a => {
      const p1 = a[i], p2 = a[i + 1], p0 = i ? a[i - 1] : 2 * p1 - p2, p3 = i + 2 < this.n ? a[i + 2] : 2 * p2 - p1;
      return p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
    };
    const h = this.heading(s);
    o.x = c(this.x) + Math.cos(h) * d; o.z = c(this.z) + Math.sin(h) * d; o.y = this.roadY(s); o.h = h;
    return o;
  }
  berm(s, d) {
    const w = this.width(s), e = d > 0 ? d - w - 4.5 : -d - w - 7.5; if (e <= 0 || e > 150 || this.at(this.up, s) > .5) return 0;
    const z = zone(s), h = clamp(z.t - z.f * .7 - z.b * .45, 0, 1) * (.8 + 2.6 * noise(s / 170, d > 0 ? 3.5 : 9.5)) * (1 - this.at(this.water, s)) * smooth(250, 700, Math.min(...this.ic.map(q => Math.abs(q[0] - s)))) * (s < this.e1 ? .35 : 1) * smooth(300, 700, s);
    return h * smooth(0, 11, e) * (1 - smooth(60, 150, e));
  }
  // 1 inside the flat ground of a service area, fading to 0 around it
  flat(s, d) { let v = 0; if (d > 0) for (const a of this.areas) if (!a.ramp && s > a.sMin - 130 && s < a.sMax + 130) v = Math.max(v, smooth(a.sMin - 120, a.sMin - 30, s) * (1 - smooth(a.sMax + 30, a.sMax + 120, s)) * (1 - smooth(a.dMax + 25, a.dMax + 120, d))); return v; }
  onLoop(s, d, m = 8.6) { if (d < this.width(s) + 2.6) return false; for (const a of this.areas) if (!a.ramp && s > a.sMin && s < a.sMax) { const p = this.pos(s, d); if (a.dist(p.x, p.z) < m) return true; } return false; }
  blocked(s, d) { return d > this.width(s) + 4.4 && this.areas.some(a => !a.ramp && s > a.sMin - 25 && s < a.sMax + 25 && d < a.dMax + 45); }
  ground(s, d) { const v = this.base(s, d) + this.berm(s, d), f = this.flat(s, d); return f ? lerp(v, this.at(this.gy, s), f) : v; }
  // Viaducts beside the at-grade mainline: [inner edge, outer edge, absolute deck height, extra upper level], or null.
  deckR(s) { const k = smooth(this.e0 - 150 - this.gap, this.e0 - 1500 - this.gap, s); if (k < .15) return null; const w = this.width(s) + 8.5 + 15 * (1 - smooth(250, 800, s)); return [w, w + 11.5, this.roadY(s) - this.at(this.up, s) + 4 + 9 * k]; }
  deckL(s) { if (s > this.e1 - 1500) return null; const t = smooth(this.e0 - 900, this.e0 + 900, s), u = this.width(s) + 14.5, a = -lerp(u, 38, t), b = -lerp(u + 11.5, 53, t); return [b, a, this.roadY(s) - this.at(this.up, s) + lerp(13, 15.3, t)]; }
  // Starts and finishes are real ramps (ramps.js); the mainline itself never shifts.
  ramp() { return 0; }
  rampYaw() { return 0; }
  lo() { return .1; }
  lit(s) { const c = Math.floor(s / 400) * 400 + 200; return this.at(this.up, c) > 5 || zone(c).b > .28 || this.ic.some(q => Math.abs(q[0] - c) < 1800); }
  base(s, d) {
    const w = this.width(s); let m = 40;
    if (d > 0) { let k = 1e9; for (const q of this.ic) k = Math.min(k, Math.abs(q[0] + 100 - s)); m = w + lerp(29, 5.2, smooth(430, 620, k)); }
    else if (this.at(this.up, s) < .5) m = w + 10.5;
    const a = Math.abs(d) - m;
    if (a <= 0) return this.at(this.gy, s);
    const p = this.pos(s, d, TMP); return this.blend(height(p.x, p.z), s, a, p.x, p.z, d);
  }
  realKm(s) {
    const p = this.kmPts; let i = 0; while (i < p.length - 2 && s > p[i + 1][0]) i++;
    return p[i][1] + (s - p[i][0]) * (p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]);
  }
}
// km, buildings, fields, trees, palms
const Z = [[0, 1, 0, .15, 0], [7, .6, 0, .5, 0], [13, .3, 0, 1, 0], [24, .5, .2, .5, 0], [43, .5, .3, .5, 0], [58, .3, .5, .6, 0], [66, .75, .1, .4, 0], [73, .25, .1, 1, 0],
  [98, .08, .1, 1, 0], [126, .06, .1, 1, 0], [133, .07, .1, 1, 0], [137, .45, .4, .5, 0], [150, .95, 0, .3, .1], [165, .4, .4, .4, .2], [175, .25, 1, .15, .3], [205, .1, 1, .12, .5], [237, .3, .8, .2, .6],
  [262, .1, 1, .15, .8], [285, .3, .7, .2, .8], [297, .65, .2, .2, .7], [312, .35, .5, .3, 1], [330, .7, .1, .3, .9], [340, 1, 0, .15, .9], [350, 1, 0, .15, .9]];
export const zone = s => {
  const k = s / 1000; let i = 0; while (i < Z.length - 2 && k > Z[i + 1][0]) i++;
  const t = clamp((k - Z[i][0]) / (Z[i + 1][0] - Z[i][0]), 0, 1), v = j => lerp(Z[i][j], Z[i + 1][j], t);
  return { b: v(1), f: v(2), t: v(3), p: v(4) };
};
const TMP = {};
// name, bed width (m), lat,lon pairs from upstream to the sea
const RIVERS = [['頭前溪', 420, 24.79, 121.07, 24.816, 121.014, 24.842, 120.93], ['中港溪', 260, 24.648, 120.93, 24.668, 120.886, 24.69, 120.84], ['後龍溪', 420, 24.49, 120.85, 24.505, 120.798, 24.55, 120.75],
  ['大安溪', 950, 24.34, 120.82, 24.356, 120.734, 24.362, 120.69, 24.385, 120.63, 24.402, 120.57], ['大甲溪', 820, 24.25, 120.79, 24.286, 120.696, 24.315, 120.64, 24.335, 120.56], ['大肚溪', 900, 24.085, 120.66, 24.116, 120.575, 24.15, 120.53, 24.195, 120.47],
  ['濁水溪', 2300, 23.812, 120.69, 23.815, 120.57, 23.806, 120.484, 23.826, 120.43, 23.845, 120.34, 23.855, 120.22], ['北港溪', 240, 23.69, 120.53, 23.706, 120.475, 23.69, 120.38], ['八掌溪', 260, 23.42, 120.41, 23.404, 120.355, 23.385, 120.28],
  ['急水溪', 340, 23.28, 120.33, 23.269, 120.264, 23.25, 120.18], ['曾文溪', 620, 23.125, 120.33, 23.134, 120.236, 23.085, 120.18, 23.055, 120.07], ['二仁溪', 150, 22.85, 120.36, 22.835, 120.303, 22.90, 120.19]]
  .map(([n, w, ...p]) => { const q = Array.from({ length: p.length / 2 }, (_, i) => geo(p[i * 2], p[i * 2 + 1])), xs = q.map(v => v[0]), zs = q.map(v => v[1]); return { n, w, p: q, box: [Math.min(...xs) - w, Math.max(...xs) + w, Math.min(...zs) - w, Math.max(...zs) + w] }; });
export function river(x, z) {
  let v = 0;
  for (const r of RIVERS) if (x > r.box[0] && x < r.box[1] && z > r.box[2] && z < r.box[3]) for (let i = 1; i < r.p.length; i++) { const a = r.p[i - 1], b = r.p[i], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1), e = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t), h = r.w / 2 * (.8 + .4 * noise(x / 400, z / 400)); if (e < h + 90) v = Math.max(v, 1 - smooth(h - 40, h + 90, e)); }
  return v;
}
const NAMES = [['三重', '從三和路上交流道，五股、泰山高架旁'], ['桃園', '開上五楊高架，桃園與中壢上空'], ['湖口', '工業區出發，跨過頭前溪'], ['頭份', '竹苗丘陵'], ['頭屋', '爬上全線最高點'], ['三義', '木雕街出發，長下坡進台中盆地'], ['台中', '臺灣大道出發，王田彎道進彰化'], ['員林', '中沙大橋跨濁水溪'], ['虎尾', '雲嘉平原全油門'], ['嘉義', '水田與檳榔樹'], ['麻豆', '文旦鄉到台南'], ['仁德', '夕陽在右手邊'], ['岡山', '入夜進港都'], ['高雄端', '']];
export const STAGES = [];
