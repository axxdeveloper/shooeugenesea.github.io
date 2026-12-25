import { clamp, lerp, smooth, STAGES } from '../track.js';
import { races } from '../races.js';
import { cornerSpeed, wetPace, brakeMax } from '../grip.js';
import { SIGHTS } from './sights.js';
import { C } from './cfg.js';

export const HALF = 1, FACE = 1.08;
export const F = { tunnel: 1, bridge: 2, oneway: 4, shed: 8, old: 16 };
const brake = brakeMax;
const BLURB = ['老街出發，鑽進北宜的樹蔭', '九彎十八拐下蘭陽', '蘭陽平原全油門', '南方澳俯瞰與東澳灣', '舊蘇花的石牆與海', '清水斷崖', '立霧溪到花蓮市區', '海岸公路的樹隧道', '芭崎髮夾彎看磯崎灣', '石梯坪到北回歸線', '八仙洞與長濱浪線', '三仙台八拱橋', '東河橋到都蘭', '椰子與檳榔進台東', '太麻里的海', '多良與大武海岸', '南迴高橋直下楓港'];
export const REGIONS = [[0, 'xindian', '新店'], [2, 'beiyi', '北宜山路'], [26, 'pinglin', '坪林'], [28, 'beiyi', '北宜山路'], [45, 'nineturns', '九彎十八拐'], [57, 'lanyang', '蘭陽平原'], [93, 'suao', '蘇澳-東澳'], [112, 'nanao', '南澳-和平'], [150, 'qingshui', '清水斷崖'], [166, 'hualien', '新城-花蓮'], [193, 'baqi', '鹽寮-水璉-芭崎'], [226, 'shiti', '磯崎-石梯坪'], [262, 'changbin', '北回歸線-八仙洞-長濱'], [282, 'sanxian', '三仙台-東河'], [326, 'dulan', '都蘭-加路蘭-台東'], [358, 'taimali', '太麻里-金崙-多良'], [396, 'dawu', '大武'], [420, 'nanhui', '南迴']];
export const SHORES = [[0, 'none'], [93, 'bay'], [101, 'cliff'], [145, 'sandspit'], [150, 'cliff'], [166, 'sandspit'], [175, 'pebble'], [193, 'cliff'], [226, 'bay'], [238, 'platform'], [262, 'reef'], [270, 'seawall'], [290, 'terrace'], [296, 'reef'], [305, 'terrace'], [340, 'reef'], [352, 'sandspit'], [370, 'seawall'], [382, 'cliff'], [396, 'pebble'], [420, 'none'], [437, 'sandspit']];

export class ETrack {
  constructor(j, bin) {
    const n = this.n = j.n; this.step = j.step; this.length = (n - 1) * j.step; this.data = j;
    let o = 0; const dv = new DataView(bin), i16 = () => { const a = new Float64Array(n); for (let i = 0; i < n; i++) a[i] = dv.getInt16(o + 2 * i, true); o += 2 * n; return a; }, u8 = () => { const a = new Uint8Array(bin, o, n).slice(); o += n; return a; };
    const acc = (d, v0) => { let v = v0; for (let i = 0; i < n; i++) { v += d[i]; d[i] = v / 100; } return d; };
    this.x = acc(i16(), j.x0); this.z = acc(i16(), j.z0); this.ry = acc(i16(), j.y0); const wd = u8(); this.lanesAll = u8(); this.flags = u8(); if (n & 1) o++; this.k = i16().map(v => v / 1e4);
    this.gy = this.ry.map(v => v - .6); this.areas = []; this.key = 'east.'; this.title = '東部公路'; this.sub = '新店到楓港 447 公里，北宜、蘇花、台11、南迴'; this.fullName = '全程 新店 → 楓港'; this.fullKm = '447 km'; this.endName = '楓港';
    if (C) Object.assign(this, C.META);
    this.tunnels = j.tunnels.filter(t => !(t.len < 45 && t.maxCover < 6)); this.bridges = j.bridges; this.places = j.places; this.gorgeTunnels = [];
    for (const t of j.tunnels) if (!this.tunnels.includes(t)) for (let i = t.s0 / 5 | 0; i <= t.s1 / 5 && i < n; i++) this.flags[i] &= ~(F.tunnel | F.shed);
    if (C) {
      this.gorgeTunnels = this.tunnels.filter(t => C.inGorge((t.s0 + t.s1) / 2)); this.tunnels = this.tunnels.filter(t => !this.gorgeTunnels.includes(t));
      for (let i = 0; i < n; i++) if (C.inGorge(i * 5)) this.flags[i] |= 32;
    }
    const h = new Float64Array(n);
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); let v = Math.atan2(this.x[b] - this.x[a], -(this.z[b] - this.z[a])); if (i) { while (v - h[i - 1] > Math.PI) v -= 2 * Math.PI; while (v - h[i - 1] < -Math.PI) v += 2 * Math.PI; } h[i] = v; }
    this.h = h; this.wd = wd; this.widths(wd); this.stages(j); this.line(); this.speeds(); this.boards(); this.signs(j);
    this.grid = new Map(); for (let i = 0; i < n; i += 4) { const k = Math.floor(this.x[i] / 250) * 65536 + Math.floor(this.z[i] / 250); (this.grid.get(k) ?? this.grid.set(k, []).get(k)).push(i); }
  }
  widths(wd) {
    const n = this.n, W = new Float64Array(n), L = new Float64Array(n), R = new Float64Array(n);
    const slide = (a, r, f) => a.map((_, i) => { let v = a[i]; for (let m = Math.max(0, i - r); m <= Math.min(n - 1, i + r); m++) v = f(v, a[m]); return v; });
    const blur = (a, r) => { const c = new Float64Array(n + 1); for (let i = 0; i < n; i++) c[i + 1] = c[i] + a[i]; return a.map((_, i) => { const p = Math.max(0, i - r), q = Math.min(n, i + r + 1); return (c[q] - c[p]) / (q - p); }); };
    for (let i = 0; i < n; i++) W[i] = Math.max(8.4, wd[i] / 10, lerp(8.4, 11.6, smooth(1 / 34, 1 / 17, Math.abs(this.k[i]))));
    const w = blur(slide(W, 3, Math.max), 3);
    const sharp = blur(this.k, 2);
    for (let i = 0; i < n; i++) { const k = this.k[i]; let r = w[i] / 2, l = w[i] / 2; if (Math.abs(k) > 1 / 24) { const inner = clamp(1 / Math.max(Math.abs(k), Math.abs(sharp[i])) - 7.1, 3.6, w[i] / 2); if (k > 0) r = inner, l = w[i] - inner; else l = inner, r = w[i] - inner; } L[i] = l; R[i] = r; }
    const bl = blur(L, 2), br = blur(R, 2);
    for (let i = 0; i < n; i++) { const k = this.k[i], cap = Math.abs(k) > 1 / 24 ? Math.max(3.6, 1 / Math.abs(k) - 7) : 99; this.wl ??= new Float64Array(n); this.wr ??= new Float64Array(n); this.wl[i] = k < 0 ? Math.min(bl[i], cap) : bl[i]; this.wr[i] = k > 0 ? Math.min(br[i], cap) : br[i]; }
    this.w = this.wl.map((v, i) => v + this.wr[i]);
  }
  flag(s) { return this.flags[clamp(Math.round(s / this.step), 0, this.n - 1)]; }
  inTunnel(s) { const f = this.flag(s); return !!(f & F.tunnel) && !(f & F.shed); }
  inShed(s) { return !!(this.flag(s) & F.shed); }
  onBridge(s) { return !!(this.flag(s) & F.bridge); }
  oneway(s) { return !!(this.flag(s) & F.oneway); }
  stages(j) {
    const n = this.n, ok = s => { for (let v = s - 40; v <= s + 90; v += 5) { if (v < 0 || v > this.length) continue; const i = Math.round(v / 5); if (this.flags[i] & (F.tunnel | F.bridge | F.shed) || Math.abs(this.k[i]) > 1 / 70) return false; } return true; };
    const nudge = s => { for (let e = 0; e <= 1500; e += 5) for (const q of [s + e, s - e]) if (q > 60 && q < this.length - 320 && ok(q)) return q; return s; };
    const cuts = j.stages.map(q => nudge(Math.max(60, q.s0))); cuts.push(nudge(this.length - 350));
    STAGES.length = 0; j.stages.forEach((q, i) => STAGES.push([cuts[i], C?.ENDS?.[i] ?? cuts[i + 1], q.from, q.to, (C?.BLURB ?? BLURB)[i]])); this.cuts = cuts;
    for (const [at, name] of C?.SPLITS ?? []) { const s = nudge(at), i = STAGES.findIndex(q => s > q[0] && s < q[1]); if (i < 0) continue; const [a, b, from, to, blurb] = STAGES[i]; STAGES.splice(i, 1, [a, s, from, name, blurb], [s, b, name, to, blurb]); cuts.push(s); }
    cuts.sort((a, b) => a - b);
  }
  line() {
    const n = this.n, e = new Float64Array(n), c = this.h.map(Math.cos), s = this.h.map(Math.sin), X = this.x.slice(), Z = this.z.slice();
    const set = (i, v) => { e[i] = v; X[i] = this.x[i] + c[i] * v; Z[i] = this.z[i] + s[i] * v; };
    const cost = (i, m) => { const ax = X[i] - X[i - m], az = Z[i] - Z[i - m], bx = X[i + m] - X[i], bz = Z[i + m] - Z[i], A = Math.sqrt(ax * ax + az * az), B = Math.sqrt(bx * bx + bz * bz), t = (ax * bz - az * bx) / (A * B), k = 2 * t / (A + B); return k * k * (A + B); };
    const bend = []; for (let i = 24; i < n - 24; i++) if ([-24, -12, 0, 12, 24].some(q => Math.abs(this.k[i + q]) > 1 / 500)) bend.push(i);
    for (const [m, it, step] of [[8, 30, .8], [4, 30, .45], [2, 20, .2], [1, 8, .08]]) for (let t = 0; t < it; t++) for (const i of bend) {
      if (i < 2 * m || i >= n - 2 * m) continue;
      const lo = 1.25 - this.wl[i], hi = this.wr[i] - 1.25, was = e[i], f = () => cost(i - m, m) + cost(i, m) + cost(i + m, m) + 2e-7 * e[i] * e[i];
      let best = f(), at = was; for (const q of [was + step, was - step]) { const v = clamp(q, lo, hi); set(i, v); const x = f(); if (x < best) best = x, at = v; } set(i, at);
    }
    const soft = e.slice(); for (let i = 1; i < n - 1; i++) soft[i] = (e[i - 1] + 2 * e[i] + e[i + 1]) / 4; for (let i = 0; i < n; i++) set(i, soft[i]);
    this.le = e.map((v, i) => v + this.wl[i]);
    const kl = new Float64Array(n);
    for (let i = 2; i < n - 2; i++) { const ax = X[i] - X[i - 2], az = Z[i] - Z[i - 2], bx = X[i + 2] - X[i], bz = Z[i + 2] - Z[i]; kl[i] = Math.atan2(ax * bz - az * bx, ax * bx + az * bz) / ((Math.hypot(ax, az) + Math.hypot(bx, bz)) / 2); }
    this.kl = kl;
  }
  speeds(sim = false) {
    const n = this.n, turn = new Float64Array(n); this.sim = sim;
    for (let i = 0; i < n; i++) turn[i] = Math.min(95, cornerSpeed(1 / Math.max(Math.abs(this.kl[i]), Math.abs(this.k[i]) * .95, 1e-5), sim));
    this.v0 ??= turn.slice(); this.vsign = Float64Array.from(this.k, k => { const q = Math.abs(k); return Math.min(95, cornerSpeed(1 / Math.max(q / (1 - Math.min(.3, 2 * q)), 1e-5), sim)); });
    const v = turn.slice(); for (let i = n - 2; i >= 0; i--) { const g = (this.ry[i + 1] - this.ry[i]) / this.step; v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * this.step * Math.max(6, .55 * brake(v[i + 1]) + 9.8 * g))); }
    this.vt = turn; this.vl = v;
  }
  boards() {
    this.warn = []; let last = -1e9;
    for (let i = 40; i < this.n - 20; i++) { const v = this.v0[i]; if (v > 23 || v > this.v0[i - 1] || v > this.v0[i + 1]) continue; let q = i; while (q > i - 30 && this.v0[q] < v * 1.3) q--; if (q === i - 30) continue; const s = Math.max(20, q * this.step - 45); if (s - last < 90) continue; last = s; this.warn.push({ s, at: i * this.step, v: Math.max(20, Math.floor(v * 3.6 / 5) * 5), dir: Math.sign(this.k[i]) || 1 }); }
  }
  signs(j) {
    const posts = [...j.kmPosts].sort((a, b) => a.s - b.s).filter((p, i, a) => !i || p.s - a[i - 1].s > 100);
    this.kmPts = posts.filter((p, i) => [posts[i - 1], posts[i + 1]].some(q => q && Math.abs(Math.abs(q.km - p.km) - Math.abs(q.s - p.s) / 1000) < .6));
    const ic = []; for (const p of j.places) if (/town|village|city/.test(p.kind) && p.dist < 300) ic.push([p.s, p.name.replace(/[ (（].*/, ''), '']);
    for (const q of STAGES) ic.push([q[1], q[3], '']); ic.sort((a, b) => a[0] - b[0]); this.ic = ic.filter((q, i) => !i || q[0] - ic[i - 1][0] > 250 || q[1] !== ic[i - 1][1]);
  }
  ref(s) { const r = this.data.refs; let v = r[0].ref; for (const q of r) if (q.s <= s) v = q.ref; const l = v.split(';'); return l.find(q => /^(8|9|11|26)/.test(q)) ?? l[0]; }
  roadName(s) { return C?.ROADNAME ?? '台' + this.ref(s) + '線'; }
  realKm(s) {
    const p = this.kmPts; let lo = 0, hi = p.length - 1; while (lo < hi) { const m = lo + hi + 1 >> 1; if (p[m].s <= s) lo = m; else hi = m - 1; }
    const a = p[lo], b = p[lo + 1]; if (b && s >= a.s && Math.abs(b.km - a.km - (b.s - a.s) / 1000) < 1.5) return a.km + (b.km - a.km) * (s - a.s) / (b.s - a.s);
    const q = b && b.s - s < Math.abs(s - a.s) ? b : a; return Math.max(0, q.km + (s - q.s) / 1000);
  }
  label(s) { if (C?.LABEL) return C.LABEL(s, this); return `${this.roadName(s)} ${C ? C.HEADING ?? '東行' : '南下'} ${this.realKm(s).toFixed(1)}K`; }
  region(s) { const list = C?.REGIONS ?? REGIONS; let r = list[0]; for (const q of list) if (s >= q[0] * 1000) r = q; return { id: r[1], name: r[2], s0: r[0] * 1000 }; }
  gorge(s) { return !!C && C.inGorge(s); }
  shore(s) { if (C) return { type: 'none', other: 'none', mix: 0 }; let i = 0; while (i < SHORES.length - 1 && s >= SHORES[i + 1][0] * 1000) i++; const a = SHORES[i][0] * 1000, b = (SHORES[i + 1]?.[0] ?? 447.1) * 1000, prev = s - a < 600 && i, next = b - s < 600 && i < SHORES.length - 1; return { type: SHORES[i][1], other: prev ? SHORES[i - 1][1] : next ? SHORES[i + 1][1] : null, mix: prev ? .5 - (s - a) / 1200 : next ? .5 - (b - s) / 1200 : 0 }; }
  coast(s) { if (C) { if (C.coast) return C.coast(s); const sign = this.valley?.(s) ?? 1; return { side: sign > 0 ? 'R' : 'L', sign, dist: 99999 }; } const c = this.data.coast, f = clamp(s / 100, 0, c.length - 1.001), i = f | 0, t = f - i, a = c[i], b = c[i + 1], side = t < .5 ? a[1] : b[1]; return { side, sign: side === 'R' ? 1 : -1, dist: lerp(a[2], b[2], t) }; }
  at(a, s) { const f = clamp(s / this.step, 0, this.n - 1.0001), i = f | 0; return a[i] + (a[i + 1] - a[i]) * (f - i); }
  width(s) { return this.at(this.w, s); }
  axis(s) { return this.at(this.wl, s); }
  heading(s) { return this.at(this.h, s); }
  curve(s) { return this.at(this.k, s); }
  roadY(s) { return this.at(this.ry, s); }
  laneCount(s) { const i = clamp(Math.round(s / this.step), 0, this.n - 1), l = this.lanesAll[i]; return Math.max(1, this.flags[i] & F.oneway ? l : l >> 1); }
  laneD(s, lane, dir = 1) { const n = this.laneCount(s), L = this.axis(s), W = this.width(s); if (this.oneway(s)) return (lane + .5) * W / n; return dir > 0 ? L + (lane + .5) * (W - L) / n : L - (lane + .5) * L / n; }
  lineD(s) { return this.at(this.le, s); }
  vline(s) { return this.at(this.vl, s) * wetPace(s); }
  vturn(s) { return this.at(this.vt, s) * wetPace(s); }
  pos(s, d, o = {}) {
    const f = s / this.step, i = clamp(Math.floor(f), 0, this.n - 2), t = f - i, c = a => {
      const p1 = a[i], p2 = a[i + 1], p0 = i ? a[i - 1] : 2 * p1 - p2, p3 = i + 2 < this.n ? a[i + 2] : 2 * p2 - p1;
      return p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
    };
    const h = this.heading(s), e = d - this.axis(s);
    o.x = c(this.x) + Math.cos(h) * e; o.z = c(this.z) + Math.sin(h) * e; o.y = this.roadY(s); o.h = h;
    return o;
  }
  near(x, z) {
    const a = Math.floor(x / 250), b = Math.floor(z / 250); let best = 1e18, at = -1;
    for (let r = 1; r <= 9 && at < 0; r += 4) for (let i = a - r; i <= a + r; i++) for (let j = b - r; j <= b + r; j++) for (const k of this.grid.get(i * 65536 + j) ?? []) { const e = (this.x[k] - x) ** 2 + (this.z[k] - z) ** 2; if (e < best) { best = e; at = k; } }
    if (at < 0) return { s: 0, dist: 1e9 };
    let dist = best ** .5, s = at * this.step;
    for (let k = Math.max(0, at - 4); k < Math.min(this.n - 1, at + 4); k++) { const ax = this.x[k], az = this.z[k], dx = this.x[k + 1] - ax, dz = this.z[k + 1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1), e = Math.hypot(x - ax - dx * t, z - az - dz * t); if (e < dist) { dist = e; s = (k + t) * this.step; } }
    return { s, dist };
  }
  day(s) { if (!C) return lerp(.07, .86, s / this.length); const k = s / 1000, q = C.DAY; let i = 0; while (i < q.length - 2 && k > q[i + 1][0]) i++; return lerp(q[i][1], q[i + 1][1], clamp((k - q[i][0]) / (q[i + 1][0] - q[i][0]), 0, 1)); }
  ramp() { return 0; }
  rampYaw() { return 0; }
  barrier(s, side) { const T = this, pad = Math.min(.18, 3 * Math.max(0, -this.curve(s) * side)); return { e: FACE + pad, pad, get kind() { return T.kindOf?.(s, side) ?? null; } }; }
  lo(s) { const b = this.barrier(s, -1); return HALF + .05 + b.pad - b.e; }
  hi(s) { const b = this.barrier(s, 1); return this.width(s) + b.e - b.pad - HALF - .05; }
  lit() { return false; }
  zone(s) { if (C) return { b: .1, f: .1, t: .9, p: 0 }; const id = this.region(s).id, town = { xindian: 1, pinglin: .8, lanyang: .3, hualien: .45, dulan: .35, taimali: .2 }[id] ?? .05, farm = { lanyang: .9, hualien: .4, changbin: .4, sanxian: .3, dulan: .35 }[id] ?? .05; return { b: town, f: farm, t: 1 - town * .7 - farm * .5, p: s > 280000 ? .6 : .1 }; }
}
const nine = T => {
  const [from, to] = [T.cuts[1], T.cuts[2]], clear = s => { for (let v = s - 40; v <= s + 90; v += 5) if (T.inTunnel(v) || T.onBridge(v) || Math.abs(T.curve(v)) > 1 / 70) return false; return true; };
  let top = 45400; for (let e = 0; e <= 1500; e += 5) { const q = [45400 + e, 45400 - e].find(clear); if (q) { top = q; break; } }
  STAGES.length = 0; STAGES.push([from, top, '坪林', '石牌縣界', '北宜公路爬升，翻越雪山山脈到北宜縣界'], [top, to, '石牌縣界', '礁溪', '九彎十八拐下山，蘭陽平原與龜山島']);
  Object.assign(T, { key: 'nine.', title: '九彎十八拐', sub: `坪林到礁溪 ${Math.round((to - from) / 1000)} 公里，北宜公路、九彎十八拐`, fullName: '全程 坪林 → 礁溪', fullKm: `${Math.round((to - from) / 1000)} km`, endName: '礁溪', span: [from, to] });
  T.ic = T.ic.filter(q => q[0] >= from - 100 && q[0] <= to + 100); if (!T.ic.some(q => q[0] === top)) T.ic.push([top, '石牌縣界', '']); T.ic.sort((a, b) => a[0] - b[0]);
  const seen = SIGHTS.filter(q => q.s >= from && q.s <= to); seen.push({ name: '石牌縣界', s: top, side: '右', note: '台北、宜蘭縣界，九彎十八拐起點' }); seen.sort((a, b) => a.s - b.s); SIGHTS.splice(0, SIGHTS.length, ...seen);
};

const suhua = T => {
  const [from, to] = [T.cuts[3], T.cuts[7]], clear = s => { for (let v = s - 40; v <= s + 90; v += 5) if (T.inTunnel(v) || T.onBridge(v) || T.inShed(v) || Math.abs(T.curve(v)) > 1 / 70) return false; return true; }, spot = at => { for (let e = 0; e <= 1500; e += 5) { const q = [at + e, at - e].find(clear); if (q) return q; } return at; };
  const list = STAGES.slice(3, 7), splits = [[106500, '東澳', '南方澳俯瞰與東澳灣', '翻過南澳嶺到南澳'], [132545, '觀音', '蘭陽到花蓮的山海之間', '舊蘇花的石牆與大濁水溪'], [159360, '清水', '和平到清水，斷崖前的隧道', '清水斷崖到太魯閣口'], [183965, '新城', '立霧溪出海口到新城', '新城到花蓮市區']];
  STAGES.length = 0; list.forEach((q, i) => { const [at, name, first, second] = splits[i], mid = spot(at); STAGES.push([q[0], mid, q[2], name, first], [mid, q[1], name, q[3], second]); });
  const km = `${Math.round((to - from) / 1000)}`;
  Object.assign(T, { key: 'suhua.', title: '蘇花公路', sub: `蘇澳到花蓮 ${km} 公里，蘇花公路、清水斷崖`, fullName: '全程 蘇澳 → 花蓮', fullKm: `${km} km`, endName: '花蓮', span: [from, to] });
  T.ic = T.ic.filter(q => q[0] >= from - 100 && q[0] <= to + 100); for (const q of STAGES) if (!T.ic.some(c => Math.abs(c[0] - q[0]) < 250)) T.ic.push([q[0], q[2], '']); T.ic.sort((a, b) => a[0] - b[0]);
  const seen = SIGHTS.filter(q => q.s >= from && q.s <= to); SIGHTS.splice(0, SIGHTS.length, ...seen);
};

export const loadTrack = async route => {
  const j = await (await fetch(C?.DATA.json ?? 'east/east.json')).json(), raw = await (await fetch(C?.DATA.bin ?? 'east/east.bin')).blob();
  const T = new ETrack(j, await new Response(raw.stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  if (route === 'nine') nine(T);
  if (route === 'suhua') suhua(T);
  races(STAGES, route);
  return T;
};
