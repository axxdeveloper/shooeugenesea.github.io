import { clamp, lerp, smooth } from './track.js';
import { cornerSpeed, BW, BL } from './grip.js';

export const coast = v => lerp(3.6, .8, smooth(35, 75, v));

export const makeDrift = () => ({ turning: 0, was: false, armed: 0, loose: 0, on: false, dir: 0, amt: 0, held: 0, time: 0, turn: 0, rec: 0 });

const bend = (G, course, span) => { let k = 0; for (let e = 0; e <= span; e += 10) { const q = course.curve(G.br ? { br: G.br, u: G.u + e } : { s: G.s + e }); if (Math.abs(q) > Math.abs(k)) k = q; } return k; };

const toward = (G, course, sign) => { for (let e = 0; e <= 60; e += 10) { const q = course.curve(G.br ? { br: G.br, u: G.u + e } : { s: G.s + e }); if (Math.abs(q) > 1 / 200 && Math.sign(q) === sign) return true; } return false; };

export function driftState(dt, G, course, inp, brake, can) {
  const d = G.drift, k = bend(G, course, 60);
  let ended = 0;
  d.rec = Math.max(0, d.rec - dt);
  d.tap = Math.min(9, (d.tap ?? 9) + dt);
  if (brake && !d.was) { d.armed = d.turning > .08 && d.tap < .45 ? Math.sign(inp) : 0; d.tap = 0; }
  if (!brake) d.armed = 0;
  d.was = brake; d.turning = Math.abs(inp) > .65 ? d.turning + dt : 0;
  d.loose = brake || G.gas ? 0 : d.loose + dt; d.free = d.on && inp * d.dir < .15 ? (d.free || 0) + dt : 0;
  if (d.on && !(can && d.loose < .25 && d.free < .3 && inp * d.dir > -.25 && G.v > 13 && Math.abs(k) > 1 / 200)) { d.on = false; d.rec = .8; if (d.time > .7 && d.turn > .5) ended = d.time; }
  if (!d.on) {
    d.held = can && d.armed && Math.sign(inp) === d.armed && Math.abs(inp) > .65 && G.v > 19.4 && toward(G, course, d.armed) ? d.held + dt : 0;
    if (d.held > .1) Object.assign(d, { on: true, dir: Math.sign(inp), time: 0, turn: 0, held: 0, armed: 0 });
  }
  if (d.on) d.time += dt, d.turn += Math.abs(course.curve(G)) * G.v * dt;
  d.amt = clamp(d.amt + (d.on ? dt / .22 : -dt / .24), 0, 1);
  return ended;
}

export function driftSpeed(G, course, T) {
  const k = bend(G, course, 40);
  let to = 19;
  if (Math.abs(k) > 1 / 200 && Math.sign(k) === G.drift.dir) {
    to = Math.min(cornerSpeed(1 / Math.abs(k), false), 70);
    if (T.vt && !G.br) { to = 95; for (let e = 0; e <= 30; e += 10) to = Math.min(to, T.vturn(Math.min(T.length - 1, G.s + e))); }
  }
  if (to === 19) return G.v > to ? -12 : -1;
  return G.v > to ? -Math.min(20, (G.v - to) * 1.6 + 3) : Math.min(5, (to - G.v) * 2);
}

export const makeSlopeCam = () => ({ p: 0, lift: 0 });

export function slopePitch(s, road, dt) {
  s.p += (road * .35 - s.p) * (dt ? 1 - Math.exp(-dt * 3) : 1);
  return s.p;
}

export function slopeLift(s, dt, ahead, behind, v) {
  s.lift += (clamp((ahead - behind) / 16 * v * v, -12, 12) - s.lift) * (1 - Math.exp(-dt * 7));
  return s.lift * .009;
}
export function rail(G, dt, lo, hi, k, inp = 0) {
  const side = G.d < lo ? -1 : 1, imp = Math.abs(G.vd), fresh = !G.rail, v = G.v, el = G.phys && !fresh && inp * side >= 0 ? Math.max(dt, .35 - G.rail) : dt;
  G.rail = .35; G.d = clamp(G.d, lo, hi);
  G.scrape = inp * side < 0 ? 0 : fresh ? 0 : (G.scrape || 0) + el;
  if (fresh) {
    const hard = imp > (G.phys ? 13.4 : 11);
    G.v = G.phys ? v * (1 - clamp(imp * [.013, .016, .02][G.sim ? 1 : G.level ?? 1], .008, .45)) : hard ? Math.max(v * .55, Math.min(v, 17)) : v * (1 - clamp(imp * .012, .03, .1));
    G.vd = -side * (G.phys ? Math.min(1.3, imp * .1) : hard ? 6 : Math.min(3, imp * .3)); G.knock = .8;
  } else G.vd *= -.25;
  G.v = Math.max(0, G.v - Math.min(.35 * G.v, G.phys ? 1 + .012 * G.v + Math.min(1, G.scrape * 1.5) * .3 * G.v : 2 + .04 * G.v + Math.max(0, Math.abs(k) * G.v * G.v - 14) * .5) * el);
  if (!G.phys && G.scrape > .2 && G.v > 19) G.v = Math.max(19, G.v - (10 + (G.v - 19) * .6) * dt);
  return fresh ? imp : -1;
}

export function ram(G, o, rel, dd, width, lo, hi, head) {
  const side = dd >= 0 ? 1 : -1, room = side > 0 ? G.d - lo : hi - G.d, away = room > 1.2 ? -side : side, v = G.v, fresh = G.t - (o.touch ?? -9) > 2;
  const kind = o.car && rel > BL * .45 && Math.abs(dd) < width * .92 ? 'rear' : Math.abs(dd) > width * .6 ? 'side' : head ? 'head' : rel > 0 ? 'rear' : 'tail';
  if (o.car && kind === 'rear' && !o.acc && !o.retired && o.v > 8) {
    o.away = 0; o.ghost = 0;
    if (!fresh) { G.v = Math.min(G.v, o.v); o.touch = G.t; return null; }
    o.touch = G.t; G.knock = .8; if (G.law?.(o, kind, dd, width, rel)) return kind;
    const imp = Math.max(0, v - o.v); G.v = v - Math.max(imp * .56, v * .02); o.v += imp * .56; return kind;
  }
  const solid = !o.car && rel > BL * .45 && Math.abs(dd) < width * .8 && !(head && o.v > 4 && !o.wreck);
  o.ghost = solid ? 0 : .9; o.away = solid ? 0 : away; o.touch = G.t;
  if (!fresh) { if (solid) G.v = Math.min(G.v, Math.max(o.v, 4)); return null; }
  G.knock = .8; if (G.law?.(o, kind, dd, width, rel)) return o.away = 0, kind;
  G.vd = solid ? 0 : away * clamp((away > 0 ? hi - G.d : G.d - lo) * 2.5, 0, kind === 'tail' ? 1.5 : 3);
  if (kind === 'side') G.v = v - Math.max(v * .06, Math.abs(v - o.v * (o.dir ?? 1)) * .2);
  else if (kind === 'head') G.v = Math.max(v * .45, Math.min(v, 17));
  else if (kind === 'rear') { const imp = Math.max(0, v - o.v); G.v = v * (1 - clamp(imp / Math.max(v, 1) * (o.heavy ? .9 : .75), .08, .5)); o.v += imp * (o.heavy ? .15 : .3); }
  else G.v = v * .97, o.v = Math.min(o.v, v * .9);
  return kind;
}

export function part(G, o, dt, lo, hi) {
  o.ghost -= dt;
  if (o.ghost > 0 && hi - lo > 1) { const a = lo + .4, b = hi - .4; if (o.away > 0 ? G.d < b : G.d > a) G.d = clamp(G.d + o.away * 4 * dt, lo, hi); G.vd = clamp(G.vd, Math.min(0, (a - G.d) * 5), Math.max(0, (b - G.d) * 5)); }
}

export const shove = (G, o, rel, dd, long, dt) => rel > 0 && rel < long - .3 && Math.abs(dd) < (o.W || BW) / 2 + .45 ? Math.min(long - .3 - rel, (G.v + 4) * dt) : 0;

const PACE = [[9, 22, .07], [14, 34, .055], [28, 60, .03]];
export function pace(G, r, dt) {
  const [every, spread, amp] = PACE[G.level ?? 1];
  if (G.mode !== 'race' || G.t < 8 || r.ft) return 1;
  if ((r.moodT = (r.moodT || 0) - dt) <= 0) r.mood = Math.random() * amp, r.moodT = 12 + Math.random() * 22;
  if ((r.fault = (r.fault ?? every + Math.random() * spread) - dt) < -1.8) r.fault = (every + Math.random() * spread) * (1.4 - .18 * (r.rank || 0));
  return (1 - r.mood) * (r.fault < 0 ? .7 : 1);
}

export const makeEngine = () => ({ gear: 1, rpm: .42, hold: 0, blip: 0 });

export function engine(G, dt, gears, gas) {
  const e = G.eng, v = G.v, hold = 1 + clamp((G.grade || 0) * 2.5, 0, .2), top = i => i > 0 ? gears[i] * hold : gears[i];
  G.knock = Math.max(0, (G.knock || 0) - dt); e.hold -= dt; e.blip -= dt;
  let up = false;
  while (v > top(e.gear) && e.gear < 8) e.gear++, up = true;
  if (!up && e.hold <= 0 && e.gear > 1 && v < top(e.gear - 1) * .93) e.gear--, e.hold = .18, e.blip = .09;
  let to = clamp(.42 + .58 * (v - top(e.gear - 1) * .75) / (top(e.gear) - top(e.gear - 1) * .75), .3, 1);
  if (gas && G.knock) to = Math.max(to, .82);
  if (G.drift.on) to = Math.min(1, to + .12);
  if (e.blip > 0) to = Math.min(1, to + .1);
  e.rpm = up ? to : e.rpm + clamp(to - e.rpm, -(gas ? 1 : .75) * dt, 2.4 * dt);
  return e;
}
