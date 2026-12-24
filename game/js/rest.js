import { GRIP, cornerSpeed, wetPace } from './grip.js';
import * as THREE from 'three';
import { clamp, lerp, smooth } from './track.js';
export const HALF = 5.9;
const STEP = 2;
// A race loop through a service area. u: metres along the loop, e: metres right of its centre line.
export class Branch {
  constructor(T, a) {
    Object.assign(this, { T, name: a.name, s0: a.pts[0][0], s1: a.pts.at(-1)[0], fun: a.fun, raw: a });
    const p = a.pts.map(([s, d, x, z]) => { const D = d + T.width(s) / 2, q = x === undefined ? T.pos(s, D, {}) : { x, z }; return [s, D, q.x, q.z]; }), U = [0]; for (let i = 1; i < p.length; i++) U.push(U[i - 1] + Math.hypot(p[i][2] - p[i - 1][2], p[i][3] - p[i - 1][3]));
    const n = this.n = Math.round(U.at(-1) / STEP) + 1, st = this.step = U.at(-1) / (n - 1); this.L = U.at(-1); let j = 0; const P = [];
    for (let i = 0; i < n; i++) { const u = i * st; while (j < U.length - 2 && U[j + 1] < u) j++; const t = (u - U[j]) / (U[j + 1] - U[j]); P.push(p[j].map((v, m) => lerp(v, p[j + 1][m], t))); }
    const soft = (v, r) => v.map((_, i) => { const q = Math.min(r, i, n - 1 - i); let z = 0; for (let m = i - q; m <= i + q; m++) z += v[m]; return z / (2 * q + 1); });
    [this.s, this.d, this.x, this.z] = [0, 1, 2, 3].map(m => soft(soft(P.map(q => q[m]), 3), 3)); this.y = soft(this.s.map(s => T.roadY(s)), 6); this.d0 = this.d[0]; this.d1 = this.d[n - 1];
    const h = []; for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); let v = Math.atan2(this.x[b] - this.x[a], -(this.z[b] - this.z[a])); const w = i ? h[i - 1] : T.heading(this.s0); while (v - w > Math.PI) v -= 2 * Math.PI; while (v - w < -Math.PI) v += 2 * Math.PI; h.push(v); }
    this.h = soft(h, 3); this.k = soft(this.h.map((_, i) => (this.h[Math.min(n - 1, i + 1)] - this.h[Math.max(0, i - 1)]) / ((Math.min(n - 1, i + 1) - Math.max(0, i - 1)) * st)), 2);
    const v = this.k.map(k => Math.min(95, cornerSpeed(1 / Math.max(Math.abs(k), 1e-5), false))); this.turn = v.slice(); for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * st * .62 * Math.min(16 + .0044 * v[i + 1] ** 2, 50))); this.v = v;
    this.dMax = Math.max(...this.d); this.extra = this.L - (this.s1 - this.s0); this.sMin = Math.min(...this.s) - 14; this.sMax = Math.max(...this.s) + 14;
    const W = s => T.width(s), span = (a, b) => { const q = []; for (let i = a; i < b; i++) if (this.d[i] + 7.4 > W(this.s[i]) + 3 && this.d[i] - 8 < W(this.s[i]) + 4) q.push(this.s[i]); return [Math.min(...q) + 14, Math.max(...q) + 8]; }; this.mouth = [span(0, n >> 1), span(n >> 1, n)]; this.mouth[1][1] -= 22;
  }
  at(a, u) { const f = clamp(u / this.step, 0, this.n - 1.0001), i = f | 0; return a[i] + (a[i + 1] - a[i]) * (f - i); }
  curve(u) { return u < 0 || u > this.L ? 0 : this.at(this.k, u); }
  speed(u) { return (u < 0 ? Math.sqrt(this.v[0] ** 2 - u * 46) : this.at(this.v, u)) * (GRIP.sim ? GRIP.ROAD_SIM : 1) * wetPace(this.s ? this.at(this.s, Math.max(0, u)) : this.s0 + u); }
  pos(u, e, o = {}) {
    if (u < 0) return this.T.pos(Math.max(0, this.s0 + u), this.d0 + e, o); if (u > this.L) return this.T.pos(this.s1 + u - this.L, this.d1 + e, o);
    const h = this.at(this.h, u); o.x = this.at(this.x, u) + Math.cos(h) * e; o.z = this.at(this.z, u) + Math.sin(h) * e; o.y = this.at(this.y, u) + .02; o.h = h; return o;
  }
  lo(u) { return -HALF * Math.min(1, .72 + Math.min(u, 1e9) / 260); }
  hi(u) { const m = this.T.width(this.s0) + 1.7 - this.d0, t = Math.min(1, Math.min(u, this.L - u) / 90); return lerp(m, HALF, clamp(t, 0, 1)); }
  dist(x, z) { let b = 1e9; for (let i = 0; i < this.n; i += 3) b = Math.min(b, (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2); return Math.sqrt(b); }
}
// One coordinate for the whole race: metres really driven. Rank, gaps and contact all use it.
export class Course {
  constructor(T, defs) { this.T = T; this.ramps = []; this.all = defs.map(a => new Branch(T, a)); this.set(true); }
  set(on) { this.on = on; const [from, to] = this.ramps; this.areas = on ? this.all.filter(a => !from || a.s0 - a.fun > from.s1 && a.s1 < to.s0) : []; this.T.areas = [...this.areas, ...this.ramps]; }
  race(on, off) { this.ramps = on ? [on, off] : []; this.exit = off; this.set(this.on); this.goal = off ? off.s0 + this.off(off.s0) + off.fin : 0; }
  gone(o) { return o.br?.kind === 'off' && o.u > o.br.L - 45; }
  off(s) { let v = 0; for (const a of this.areas) if (s >= a.s1) v += a.extra; return v; }
  c(o) { return o.br ? o.br.s0 + this.off(o.br.s0) + o.u : o.s + this.off(o.s); }
  of(s) { return s + this.off(s); }
  next(s) { const a = this.areas.find(a => a.s0 >= s), e = this.exit; return e && e.s0 >= s && !(a && a.s0 < e.s0) ? e : a; }
  lo(s) { let v = this.T.lo(s); const a = this.next(s); if (a?.kind === 'off') return Math.max(v, funnel(a, s)); if (a && s > a.s0 - a.fun) v = Math.max(v, lerp(.1, a.d0 + a.lo(0), smooth(a.s0 - a.fun, a.s0 - a.fun * .3, s))); return v; }
  hi(s) { return this.T.hi?.(s) ?? this.T.width(s) + 1.7 + this.T.ramp(s); }
  bounds(o) { const b = o.br; return b ? [Math.max(b.d0 + b.lo(o.u), b.kind === 'off' && o.u < 300 ? .1 - b.at(b.d, o.u) + b.d0 : -1e9), b.d0 + b.hi(o.u)] : [this.lo(o.s), this.hi(o.s)]; }
  curve(o) { return o.br ? o.br.curve(o.u) : this.T.curve(o.s); }
  mid(o) { const b = o.br, m = this.T.width(o.s) / 2 + this.T.ramp(o.s); return b ? lerp(m, b.d0, smooth(0, 90, b.kind === 'on' ? b.L - o.u : b.kind === 'off' ? o.u : Math.min(o.u, b.L - o.u))) : m; }
  sync(o) { if (o.br) { const b = o.br, e = o.d - b.d0; o.s = b.at(b.s, o.u) - Math.sin(b.at(b.h, o.u) - this.T.heading(b.at(b.s, o.u))) * e; } o.c = this.c(o); o.pit = !!o.br && !o.br.kind; }
  // Move o along the course by m metres measured on its own line.
  move(o, m) {
    const k = this.curve(o); if (o.br) o.u += m / Math.max(.45, 1 - (o.d - o.br.d0) * k); else { const a = this.next(o.s), s = o.s; o.s += m / Math.max(.4, 1 - (o.d - (this.T.axis?.(o.s) ?? 0)) * k); o.d += this.T.ramp(o.s) - this.T.ramp(s); if (a && o.s >= a.s0) { o.br = a; o.u = o.s - a.s0; } }
    if (o.br?.kind === 'off') o.u = Math.min(o.u, o.br.L - 1); if (o.br && o.u >= o.br.L) { const b = o.br; o.s = b.s1 + o.u - b.L; o.d += b.d1 - b.d0; o.br = null; } else if (o.br && o.u < 0) { o.s = o.br.s0 + o.u; o.br = null; } this.sync(o);
  }
  pose(o, dc, d, p = {}) {
    const T = this.T; if (o.br) return o.br.pos(o.u + dc, d - o.br.d0, p); const s = clamp(o.s + dc, 0, T.length - 1);
    for (const a of T.areas) { if (o.s < a.s0 && s > a.s0) return a.pos(s - a.s0, d - a.d0, p); if (o.s >= a.s1 && s < a.s1) return a.pos(a.L + s - a.s1, d - a.d1, p); }
    T.pos(s, d + T.ramp(s) - T.ramp(o.s), p); p.h += T.rampYaw(s); return p;
  }
  slope(o) { return (this.pose(o, 8, o.d).y - this.pose(o, -8, o.d).y) / 16; }
  shut(s, d, car) {
    const a = this.areas.find(a => s > a.s0 - a.fun - 60 && s < a.s1 + 150); if (a) return a;
    for (const r of this.ramps) { if (r.kind === 'off') continue; const on = r.kind === 'on', from = on ? r.s0 : r.s0 - r.fun - 60, to = on ? r.s1 + 300 : r.s1; if (s <= from - 320 || s >= to) continue; if (s < from) { if (car) car.lane = Math.min(car.lane, Math.max(0, this.T.laneCount(s) - 3)); } else if (on && s < r.s1 + 80 || d > this.T.width(s) - 2 * 3.65) return r; }
  }
}
export const TAPER = 620, funnel = (a, s) => { const to = a.d0 + a.lo(0), n = Math.max(1, Math.ceil((to - .1) / 3.7)), len = 170, gap = n > 1 ? (TAPER - 60 - len) / (n - 1) : 0; let v = 0; for (let i = 0; i < n; i++) v += smooth(a.s0 - TAPER + i * gap, a.s0 - TAPER + i * gap + len, s) / n; return lerp(.1, to, Math.min(1, v)); };
export { buildRest } from './stations.js';
