import { weather } from '../weather.js';
import { C } from './cfg.js';
import { clamp, lerp, STAGES } from '../track.js';
import { makeVehicle } from '../cars.js';
import { driver, cruising, bendSpeed, pedal, steerTo, wobble } from '../drivers.js';
import { latMax, grade, pull, brakeMax, powerAt, DRAGK, COUPE, BL, BW, TOPV } from '../grip.js';
import { ram, part, shove, pace } from '../handling.js';
import { unseenTraffic } from '../vtraffic.js';

const FREEWAY = C?.FREEWAY, brake = brakeMax, drive = powerAt, DRAG = DRAGK;
const MIX = C?.TRAFFIC ?? [['sedan', .48], ['suv', .24], ['van', .18], ['truck', .1]];
const pick = () => { let r = Math.random(); for (const [t, w] of MIX) if ((r -= w) < 0) return t; return 'sedan'; };
const long = o => ((o.L || BL) + BL) / 2, wide = o => ((o.W || BW) + BW) / 2;
export const DRIFT = .16, AUTH = .5;

export function makeDrive({ G, T, course, scene, rivals, cars, burst, toast }) {
  const P = {};
  const banned = new Uint8Array(T.n);
  for (let i = 0; i < T.n; i++) {
    if (Math.abs(T.k[i]) > 1 / 32) banned.fill(1, Math.max(0, i - 30), Math.min(T.n, i + 31));
    if (T.flags[i] & 4 && T.lanesAll[i] < 2) banned[i] = 1;
  }
  const bannedAt = s => banned[clamp(Math.round(s / 5), 0, T.n - 1)] === 1;
  const clock = new Float64Array(T.n); for (let i = 1; i < T.n; i++) clock[i] = clock[i - 1] + 5 / Math.max(8, Math.min(75, T.vl[i]) * .93);
  const meet = (s, v, dir) => { const t0 = T.at(clock, G.s); let lo = G.s, hi = Math.min(T.length, dir > 0 ? G.s + 6000 : s); for (let n = 0; n < 18; n++) { const m = (lo + hi) / 2, t = T.at(clock, m) - t0; if (m < s + dir * v * t) lo = m; else hi = m; } return lo; };
  const open = (a, b) => { for (let s = Math.min(a, b); s <= Math.max(a, b) + 5; s += 5) if (bannedAt(s)) return false; return true; };
  const dens = () => G.density ?? 1, spread = () => 1 / clamp(dens() || 1, .5, 1.45);
  const fits = (s, v, dir, self) => s > 200 && s < T.length - 200 && open(s, meet(s, v, dir) + (dir > 0 ? 220 : -60)) && cars.every(o => o === self || !o.on || (o.dir === dir ? Math.abs(o.s - s) > (C?.GAP ?? 110) * spread() : Math.abs(meet(o.s, o.v, o.dir) - meet(s, v, dir)) > 90 * spread()));
  const place = (c, first) => {
    for (let t = 0; t < 8; t++) {
      const k = clamp(spread(), .7, 2);
      const s = G.s + (c.dir > 0 ? (first ? C?.CARS ? 80 : 220 : C?.CARS ? 450 : 650) + Math.random() * 900 * k : (first ? 380 : 800) + Math.random() * 1400 * k), v = C?.HEAVY && /truck|bus|trailer/.test(c.type) ? C.HEAVY : (C?.PACE ?? 12) + Math.random() * (C?.SPREAD ?? 7);
      if (!fits(s, v, c.dir, c)) continue;
      G.unwreck?.(c);
      Object.assign(c, { s, v, cruise: v * c.drv.pace, on: true, lv: 0, ax: 0, hit: 0, lane: C?.HEAVYOUT && /truck|bus|trailer/.test(c.type) ? T.laneCount(s) - 1 : T.laneCount(s) > 1 ? Math.random() * T.laneCount(s) | 0 : 0, seen: false }); c.d = T.laneD(s, c.lane, c.dir); return;
    }
    c.on = false; c.g.visible = false; c.wait = 1 + Math.random() * 3;
  };
  let flock = null;
  const flocks = () => {
    const P = C?.PLAN; if (!P || G.s < P.from - P.ahead || G.s > P.to) return false;
    const k = Math.floor(G.s / P.every); if (k === flock) return true;
    for (const at of flock === null ? [G.s + 230, G.s + 230 + P.every] : [G.s + P.ahead]) {
      let free = cars.filter(c => c.dir > 0 && (!c.on || c.s < G.s - 25 || c.s > G.s + 2600));
      const group = P.groups ? P.groups[((Math.floor(at / P.every) % P.groups.length) + P.groups.length) % P.groups.length] : P.group;
      if (P.groups) free = group.map(([, , type]) => { const heavy = c => /truck|bus|trailer/.test(c.type), c = free.find(c => type ? c.type === type : !heavy(c)) ?? free[0]; free = free.filter(o => o !== c); return c; });
      free.slice(0, group.length).forEach((c, i) => { if (!c) return; const [lane, off, , pace] = group[i], s = at + off, v = P.groups ? pace : P.v; if (s > P.to + 200) return; G.unwreck?.(c); Object.assign(c, { s, v, cruise: v, on: true, lv: 0, ax: 0, hit: 0, wreck: null, lane: C.KEEPOUT && /truck|bus|trailer/.test(c.type) ? T.laneCount(s) - 1 : Math.min(lane, T.laneCount(s) - 1), seen: false }); c.d = T.laneD(s, c.lane, 1); });
    }
    flock = k; return true;
  };
  const reset = () => { for (const _ of resetting()); };
  function* resetting() {
    flock = null;
    for (const c of cars) scene.remove(c.g); cars.length = 0;
    const n = Math.round((C?.CARS ?? 9) * dens()), along = C?.CARS ? n : Math.round(n * 4 / 9), all = C?.AGAINST ? along + Math.round(C.AGAINST * dens()) : n;
    for (let i = 0; i < all; i++) { const c = driver(Object.assign(makeVehicle(pick(), Math.random()), { dir: i < along ? 1 : -1, on: false, wait: 0, s: 0, d: 0, v: 0 })); scene.add(c.g); cars.push(c); if (!T.oneway(G.s) || c.dir > 0) place(c, true); yield; }
  }
  const obstacles = self => {
    const out = [];
    for (const r of rivals) if (r.on && r !== self && Math.abs(r.s - self.s) < 260) out.push(r);
    if (self !== G) out.push(G);
    for (const c of cars) if (c.on && Math.abs(c.s - self.s) < 420) out.push(c);
    return out;
  };
  const plan = (r, near) => {
    const s = r.s, v = r.v, W = T.width(s), lo = .9, hi = W - .9, L = T.axis(s);
    let min = lo, crawl = null;
    if (r !== G) for (const o of near) { const e = o.s - s; if (o.dir < 0 || o.v > 17 || o.acc || e < -long(o) - 2 || e > 40 || crawl && e > crawl.s - s) continue; if (Math.abs(o.d - r.d) < wide(o) + 2.6) crawl = o; }
    const dash = crawl ? crawl.s - s + long(crawl) + 4 : 0, quick = crawl ? .35 + Math.sqrt(2 * Math.max(2, dash) / 9) : 0;
    if (!T.oneway(s)) for (const o of near) if (o.dir < 0) { const e = o.s - s; if (e > -8 && e < (crawl ? Math.min((v + o.v) * (6 - 4 * (r.bold || 0)), Math.max(crawl.v, v * .7) * quick + dash + o.v * quick + 8) : (v + o.v) * (6 - 4 * (r.bold || 0)))) { min = Math.max(min, L + 1.15); break; } }
    const ahead = s + clamp(v * .22, 3, 20), rival = r !== G, slip = rival && r.fault < 0 ? -Math.sign(T.curve(Math.min(T.length - 1, s + 15))) * .8 : 0, line = clamp(T.lineD(ahead) + (rival ? wobble(r.seed || 0, s) * .35 + slip : 0), min, hi);
    let d = line, cap = 200, block = null, gap = 1e9;
    for (const o of near) {
      const e = o.s - s; if (o.dir < 0) { if (e > 0 && e < 160 && Math.abs(o.d - r.d) < wide(o) + .3) cap = Math.min(cap, Math.max(8, (e - long(o) - 8) * .5)); continue; }
      if (e <= long(o) * .6 || e > (12 + Math.max(0, v - o.v) * 2.4 + v * .3) * (1 + (r.bold || 0))) continue;
      if (Math.abs(o.d - line) > wide(o) + .25 && Math.abs(o.d - r.d) > wide(o) + .25) continue;
      if (e < gap) gap = e, block = o;
    }
    const lane = FREEWAY && rival ? lanes(r, near) : null; if (lane != null) d = clamp(lane, min, hi);
    if (block) {
      const o = block, w = wide(o) + (o === crawl ? .3 : o.dir ? .55 : .45), slow = o.v < 14;
      if (rival && r.foe !== o) r.foe = o, r.since = G.t, r.way = 0;
      const looking = rival && G.t - r.since < .3 && gap - long(o) > 6;
      let straight = true; for (let e = 0; e <= 70; e += 10) if (Math.abs(T.curve(Math.min(T.length, s + e))) > 1 / 70) straight = false;
      const wideRoad = T.width(s) >= 11 && T.width(s + 40) >= 11;
      const opt = [o.d - w, o.d + w].filter(x => x >= Math.max(min, lo) - .01 && x <= hi + .01).sort((a, b) => Math.abs(a - r.d) - Math.abs(b - r.d));
      if (r.bold && opt.length > 1) { const room = x => Math.min(gap + 80, near.reduce((m, q) => q !== o && !(q.dir < 0) && Math.abs(q.d - x) < wide(q) && q.s - s > -long(q) ? Math.min(m, q.s - s) : m, 999)); opt.sort((a, b) => room(b) - room(a)); }
      if (rival && r.way && opt.length > 1 && Math.sign(opt[0] - o.d) !== r.way && Math.abs(opt[0] - r.d) > Math.abs(opt[1] - r.d) - 1) opt.reverse();
      if (!looking && lane == null && opt.length && (straight || slow || wideRoad || r.bold > .2 || Math.abs(r.d - o.d) > w - .5)) d = opt[0], r.way = Math.sign(d - o.d);
      if (Math.abs(r.d - o.d) < w - .1) { const g = gap - long(o) - 2, was = cap; cap = Math.min(cap, g > 0 ? Math.min(Math.sqrt(o.v * o.v + ((FREEWAY && rival ? 2 : .65) + (r.bold || 0)) * brake((v + o.v) / 2) * g), o.v + g * (2 + 2 * (r.bold || 0)) + (d === line ? 0 : 3)) : Math.max(o.v - 3, 4)); if (r.bold && Math.abs(d - o.d) >= w - .05 && g > 0) cap = Math.max(cap, Math.min(was, o.v + g / (Math.max(0, w - .1 - Math.abs(r.d - o.d)) / 5 + .1 / r.bold))); }
    }
    let side = 0;
    for (const o of near) {
      const e = o.s - s; if (o.dir < 0 || Math.abs(e) > long(o) + 2.5 || e > long(o) - .5 && Math.abs(o.d - r.d) < wide(o) - .1) continue;
      const w = wide(o) + (o === crawl ? .3 : o.dir ? .5 : !rival ? .2 : o === G ? .6 : .45), k = r.d >= o.d ? 1 : -1;
      if (k > 0) d = Math.max(d, Math.min(hi, o.d + w)); else d = Math.min(d, Math.max(lo, o.d - w));
      side = 1;
    }
    let turn = T.vline(s + v * .09 + 1); if (side || min > lo && !r.bold) turn = Math.min(turn, T.vline(s + v * .12 + 2) * .92);
    const want = Math.abs(d - line) < .3 && !side;
    return { d: clamp(d, lo, hi), crawl, cap, turn, ff: want ? (T.lineD(s + v * .16 + 3) - T.lineD(s + 3)) / Math.max(v * .16 / Math.max(v, 1), .16) : 0 };
  };
  const open_ = q => { const t = clamp((q - 70) / 23, 0, 1); return t * t * (3 - 2 * t); };
  const lanes = (r, near) => {
    const s = r.s, n = T.laneCount(s); if (n < 2) return null;
    const reach = x => { let t = 6; for (const o of near) { if (o.dir < 0) continue; const e = o.s - s; if (e > -long(o) && Math.abs(o.d - x) < wide(o) + .4) t = Math.min(t, Math.max(0, e - long(o)) / Math.max(4, r.v - o.v)); } return t; };
    const clear = x => near.every(o => { if (o.dir < 0 || Math.abs(o.d - r.d) < wide(o) || o.d < Math.min(x, r.d) - wide(o) || o.d > Math.max(x, r.d) + wide(o)) return true; const e = o.s - s; return e < -long(o) - 2 - Math.max(0, o.v - r.v) || e > long(o) + 2 + Math.max(0, r.v - o.v) * .6; });
    const at = l => T.laneD(s, l, 1); let have = r.pick != null && r.pick < n ? r.pick : clamp(Math.floor(r.d / (T.width(s) / n)), 0, n - 1), top = reach(at(have)) + .5;
    for (let l = 0; l < n; l++) { const t = reach(at(l)) - Math.abs(at(l) - r.d) * .05; if (l !== have && t > top && clear(at(l))) top = t, have = l; }
    r.pick = have; if (reach(at(have)) < (1.2)) return null; return reach(at(clamp(Math.floor(T.lineD(s) / (T.width(s) / n)), 0, n - 1))) < 6 || reach(at(have)) < 6 ? at(have) : null;
  };
  const corners = (r, p) => {
    const tight = Math.min(1, p.turn / T.vline(r.s + r.v * .09 + 1)); let v = 200; const late = r.late * (1 + wobble((r.seed || 0) + 4, r.s * 1.7) * .09) * (COUPE ? COUPE.brake / 45 : 1) * weather.gripAt(r.s) * (1 + Math.max(-.2, Math.min(0, 3 * grade(course, r))));
    for (let x = 0; x <= r.v * r.v / (2 * late) + 10; x += 5) { const q = T.vturn(Math.min(T.length - 1, r.s + x + r.v * .05)); let b = q * Math.min(1, r.corner); if (FREEWAY && r.top) b = Math.min(r.top, b + (q - b) * open_(q)); v = Math.min(v, Math.sqrt((b * (COUPE ? .99 : 1)) ** 2 + 2 * late * x)); }
    return v * tight;
  };
  const lateral = (r, p, max) => clamp((p.d - r.d) * 2.6, -max, max) + clamp(p.ff, -max, max) * .5;
  let pp = { turn: 200, cap: 200 };
  const pilot = () => {
    pp = plan(G, obstacles(G)); const v = G.v, k = T.curve(G.s + v * .1), auth = Math.max(3, Math.min(v * AUTH, 15 - v * .04));
    return clamp((lateral(G, pp, 5.5) + k * v * v * DRIFT) / auth, -1, 1);
  };
  const limit = () => Math.min(pp.turn, pp.cap + .3, G.mode === 'done' ? Math.sqrt(Math.max(0, T.length - 90 - G.s) * 24) : 200);
  const grid = (style, aim) => {
    rivals.forEach((r, i) => {
      const s = G.s + 8 * (i + 1), line = i % 2 ? 2.1 : -2.1;
      Object.assign(r, { seed: Math.random() * 100, foe: null, br: null, s, d: T.axis(s) + line, v: 0, vd: 0, ft: 0, age: 0, stuck: 0, hold: .25 + Math.random() * .3, aim: aim[i] * .9 - 190 + (Math.random() - .5) * 80, ers: .6, boost: false, corner: .975 + style[(i + 1) % 5] * .0135, launch: .93 + style[(i + 3) % 5] * .0175 });
      r.c = course.c(r);
    });
  };
  const start = stage => { Object.assign(G, { stun: 0, weak: 0 }); const s = STAGES[stage][0]; Object.assign(G, { s, br: null, u: 0, d: T.axis(s) + 2.1 }); course.sync(G); };
  function race(dt, rivalsVisible, O, sky) {
    for (const r of rivals) {
      r.car.root.visible = false; if (!r.on || G.mode === 'menu') continue;
      if (G.mode === 'race' || G.mode === 'done') {
        r.age += dt;
        if (r.acc) G.rivalAcc.step(r, dt); else {
        const near = obstacles(r), p = plan(r, near);
        const slip = pace(G, r, dt), form = FREEWAY ? 1 - (1 - slip) * (.35) : slip, turn = corners(r, p); let want = Math.min(COUPE ? TOPV : 200, turn * form, p.cap, unseenTraffic(r, r.c - G.c, dens()));
        const tow = [G, ...rivals].some(o => o !== r && o.on !== false && o.s - r.s > 6 && o.s - r.s < 45 && Math.abs(o.d - r.d) < 1.2) && r.v > 45;
        r.ers = Math.min(1, r.ers + r.regen * dt);
        if (r.ft && r.s > T.length - 500) want = Math.min(want, Math.sqrt(Math.max(0, T.length - 40 - r.s) * 30));
        if (r.ft) want = Math.min(want, 45);
        if ((r.hold -= dt) > 0) want = 0;
        const braking = want < r.v - .5;
        r.boost = !braking && !r.ft && r.hold <= 0 && r.ers > (r.boost ? 0 : .25) && r.v > 15 && want > r.v + (r.boost ? .5 : r.bold ? 1.5 : 4);
        r.ers = r.boost ? Math.max(0, r.ers - dt / 7) : Math.min(1, r.ers + dt / 90 + (braking ? dt / 14 : 0));
        const bend = Math.min(Math.abs(course.curve(r)) * r.v * r.v, 48), acc = drive(r.v, r.boost) * (COUPE ? 1.01 : 1) * r.launch - DRAG * (tow ? .88 : 1) * r.v * r.v - pull(grade(course, r), r.v, 1.5) - bend * .05 * (1 - (r.bold || 0));
        r.v = Math.max(0, r.v + Math.max(-brake(r.v) * weather.gripAt(r.s) * dt, Math.min(want - r.v, acc * dt)));
        const max = Math.max(Math.min((FREEWAY ? 10 : 6.4) + 2 * (r.bold || 0), .3 + r.v * .28), r.stuck > 2 && r.v < 6 ? 2.5 : 0, p.crawl && r.v > 4 ? 4 : 0), vt = r.hold > 0 ? 0 : lateral(r, p, max);
        r.vd += clamp((vt - r.vd) * 8, -18, 18) * dt;
        let d = r.d + r.vd * dt, m = r.v * dt;
        for (const o of near) {
          const w = wide(o) + (o.dir ? .1 : .28), e = o.s - r.s;
          if (Math.abs(e) < long(o) - .15 && Math.abs(o.d - d) < w && Math.abs(o.d - d) < Math.abs(o.d - r.d)) { d = Math.abs(o.d - r.d) < w ? r.d : o.d + Math.sign(r.d - o.d) * w; r.vd = 0; }
          if (o.dir < 0) continue;
          if (e > 0 && Math.abs(o.d - d) < w - .1) { const room = e - long(o) - .1; if (room < m) { m = Math.max(0, room); r.v = Math.max(0, Math.min(r.v, o.v), r.v - 60 * dt); } }
        }
        r.stuck = G.mode === 'race' && r.v < 4 && r.hold <= 0 && G.t > 8 ? r.stuck + dt : 0;
        r.d = clamp(d, T.lo(r.s) + .7, T.hi(r.s) - .7); course.move(r, m); r.d = clamp(r.d, T.lo(r.s) + .7, T.hi(r.s) - .7); r.s = Math.min(r.s, T.length - 10); course.sync(r);
        if (!r.ft && r.c >= G.end) r.ft = G.t + G.over;
        }
        const ds = r.c - G.c, dd = r.d - G.d, [lo_, hi_] = course.bounds(G); part(G, r, dt, lo_, hi_); const push = G.mode === 'race' ? shove(G, r.car, ds, dd, BL, dt) : 0; if (push) course.move(r, push), course.sync(r);
        if (G.mode === 'race' && !G.acc && Math.abs(ds) < BL - .1 && Math.abs(dd) < BW + .05 && !(r.ghost > 0)) {
          const kind = ram(G, r, ds, dd, 1.83, lo_, hi_, false); r.vd = -r.away * (kind === 'side' ? 4 : 3); if (kind) { G.shake = Math.max(G.shake, .4); burst('hit', .35, .3, 'car'); if (ds < 0) r.v *= .94; }
        }
      }
      const o = r.car; course.pose(r, 0, r.d, P); const rel = r.c - G.c; if (Math.abs(rel) > 1500) continue;
      o.root.visible = true; o.root.position.set(P.x - O.x, P.y - O.y + .02, P.z - O.z); o.root.rotation.set(Math.atan(course.slope(r)), -P.h - (r.acc ? 0 : Math.atan2(r.vd, Math.max(r.v, 14))), 0, 'YXZ'); G.rivalAcc.show(r);
      r.spin += r.v * dt / .36; o.wheels.forEach(w => { w.m.rotation.x = -r.spin; if (w.front) w.piv.rotation.y = -course.curve(r) * 3.4; }); o.flame.visible = false; o.rain.visible = sky.night > .25; if (o.lod) o.lod(Math.hypot(o.root.position.x - G.cam3.position.x, o.root.position.z - G.cam3.position.z)), o.lights(sky.night > .35, r.ax < -6);
      const acc = dt > 0 ? clamp((r.v - (r.pv ?? r.v)) / dt, -45, 15) : 0; r.pv = r.v; r.ax = (r.ax || 0) + (acc - (r.ax || 0)) * Math.min(1, dt * 8); o.animate({ dt, v: r.v, ax: r.ax, ay: clamp(course.curve(r) * r.v * r.v, -45, 45), brake: r.ax < -8, sky });
    }
  }
  function traffic(dt, O) {
    const go = G.mode === 'race';
    if (C?.PLAN) flocks();
    for (const c of cars) {
      if (!c.on) { c.g.visible = false; if ((c.wait -= dt) < 0 && !(c.dir < 0 && T.oneway(G.s)) && !(C?.PLAN && flocks())) place(c, false); continue; }
      const rel = c.s - G.s, unseen = rel < -30 || rel > 450;
      if (rel < -160 || rel > 2400 || unseen && (bannedAt(c.s + c.dir * 6) || c.dir < 0 && T.oneway(c.s))) { c.on = false; c.g.visible = false; c.wait = .5 + Math.random() * 3; continue; }
      if (!c.wreck) {
        const road = e => T.curve(clamp(e, 0, T.length));
        let want = Math.min(cruising(c, course.slope({ s: c.s, d: c.d })), bendSpeed(c, road)), gap = 1e3, lead = c.v;
        for (const o of [...cars, ...rivals, G]) { if (o === c || o.on === false) continue; if ((o.dir ?? 1) !== c.dir) { const e = (o.s - c.s) * c.dir; if (!o.dir && e > 0 && e < 90 && Math.abs(o.d - c.d) < wide(o) + .8) want = Math.min(want, 7), c.give = 2; continue; } const e = (o.s - c.s) * c.dir, g = e - long(o) - (o.dir ? 0 : 3); if (e > 0 && g < gap && Math.abs(o.d - c.d) < wide(o)) gap = g, lead = o.dir ? o.v : o.v * .9; }
        c.ay = road(c.s) * c.v * c.v * c.dir; pedal(c, want, gap, lead, dt); if (gap < .15 && c.v > lead) c.v = lead; c.s += c.v * dt * c.dir / Math.max(.5, 1 - (c.d - T.axis(c.s)) * T.curve(c.s));
        const lane = C?.KEEPOUT && /truck|bus|trailer/.test(c.type) ? T.laneCount(c.s) - 1 : Math.min(c.lane, T.laneCount(c.s) - 1), pull = lane === (c.dir > 0 ? T.laneCount(c.s) - 1 : 0) && [G, ...rivals].some(r => r.on !== false && (c.s - r.s) * c.dir > -6 && (c.s - r.s) * c.dir < (c.dir > 0 ? 90 : 180)); c.give -= dt; const give = c.dir < 0 && c.give > 0, home = T.laneD(c.s, lane, c.dir), edge = c.dir > 0 ? T.width(c.s) - .5 : .5; c.d = steerTo(c, give ? c.W / 2 - .4 : pull ? c.drv.polite > .3 ? edge : (edge + home) / 2 : home, dt, give);
      }
      c.g.visible = c.s > 0 && c.s < T.length - 5 && !(G.mode === 'menu' && c.dir > 0 && Math.abs(c.s - G.s) < 40); if (!c.g.visible) continue;
      T.pos(c.s, c.d, P); c.g.position.set(P.x - O.x, P.y - O.y, P.z - O.z); c.g.rotation.set(Math.atan((T.roadY(Math.min(T.length, c.s + 4)) - T.roadY(Math.max(0, c.s - 4))) / 8) * c.dir, -P.h + (c.dir < 0 ? Math.PI : 0), 0, 'YXZ');
      const now = c.s - G.s, L = long(c), wd = wide(c), dd = c.d - G.d; c.hit -= dt;
      const [lo_, hi_] = course.bounds(G); part(G, c, dt, lo_, hi_);
      const push = go && (c.dir > 0 || c.v < 3 || c.wreck) ? shove(G, c, now, dd, L, dt) : 0; if (push) c.s += push, c.d += (c.wreck || c.v < 3 ? 5 : 3) * (dd < 0 ? -1 : 1) * dt;
      if (go && !G.acc && !(c.ghost > 0) && Math.abs(now) < L && Math.abs(dd) < wd) {
        const closing = Math.abs(G.v - c.v * c.dir), kind = ram(G, c, now, dd, wd, lo_, hi_, c.dir < 0); if (kind) { G.hits++; burst('hit', Math.max(.3, Math.min(.9, .3 + closing / 30)), .5, c.heavy || /truck|trailer|bus/.test(c.type) ? 'truck' : 'car'); G.shake = kind === 'head' ? 1.2 : .5; }
        if (c.dir < 0) c.give = 4;
      } else if (go && !c.seen && now < 0) { c.seen = true; const gap = Math.abs(dd) - wd; if (gap < 1.3 && G.v - c.v * c.dir > 25) { G.near++; const add = gap < .5 ? .22 : .12; G.ers = Math.min(1, G.ers + add); burst('pass', .5, .35); if (gap < .5) toast('極限超車', COUPE ? '' : `電池 +${add * 100 | 0}%`, .7); } }
    }
  }
  return {
    free: FREEWAY, banned: bannedAt, plan, obstacles, pilot, limit, grid, start, race, traffic, reset, resetting,
    seaOpen(world) {
      const s = G.s, c = T.coast(s); if (c.dist > 250 || T.inTunnel(s) || T.inShed(s) || (world.townAt?.(s) ?? 'farm') !== 'farm') return 0;
      const e = c.sign > 0 ? T.width(s) : 0, y = T.roadY(s), p = {}; for (const out of [14, 40]) { T.pos(s, e + c.sign * out, p); const h = world.land.meshY(p.x, p.z); if (h !== null && h > y + .5) return 0; } return world.seaWall?.(s, c.sign) ? 1.8 : 1;
    },
    aim(side) { const s = Math.min(T.length - 1, G.s + 13); return T.pos(s, lerp(side + T.axis(s) - T.axis(G.s), T.lineD(s), .45), {}); },
    lamps: null,
  };
}
