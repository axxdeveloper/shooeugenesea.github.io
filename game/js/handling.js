import { clamp, lerp, smooth } from './track.js';

export const coast = v => lerp(3.6, .8, smooth(35, 75, v));

export const makeDrift = () => ({ on: false, dir: 0, amt: 0, held: 0, time: 0, turn: 0, rec: 0 });

const bend = (G, course, span) => { let k = 0; for (let e = 0; e <= span; e += 10) { const q = course.curve(G.br ? { br: G.br, u: G.u + e } : { s: G.s + e }); if (Math.abs(q) > Math.abs(k)) k = q; } return k; };

const toward = (G, course, sign) => { for (let e = 0; e <= 60; e += 10) { const q = course.curve(G.br ? { br: G.br, u: G.u + e } : { s: G.s + e }); if (Math.abs(q) > 1 / 200 && Math.sign(q) === sign) return true; } return false; };

export function driftState(dt, G, course, inp, brake, can) {
  const d = G.drift, k = bend(G, course, 60);
  let ended = 0;
  d.rec = Math.max(0, d.rec - dt);
  if (d.on && !(can && brake && inp * d.dir > -.25 && G.v > 13 && Math.abs(k) > 1 / 200)) { d.on = false; d.rec = .8; if (d.time > .7 && d.turn > .5) ended = d.time; }
  if (!d.on) {
    d.held = can && brake && Math.abs(inp) > .65 && G.v > 19.4 && toward(G, course, Math.sign(inp)) ? d.held + dt : 0;
    if (d.held > .1) Object.assign(d, { on: true, dir: Math.sign(inp), time: 0, turn: 0, held: 0 });
  }
  if (d.on) d.time += dt, d.turn += Math.abs(course.curve(G)) * G.v * dt;
  d.amt = clamp(d.amt + (d.on ? dt / .22 : -dt / .24), 0, 1);
  return ended;
}

export function driftSpeed(G, course, T) {
  const k = bend(G, course, 40);
  let to = 19;
  if (Math.abs(k) > 1 / 200 && Math.sign(k) === G.drift.dir) {
    to = clamp(Math.sqrt(24 / Math.abs(k)), 29, 70);
    if (T.vt && !G.br) { to = 95; for (let e = 0; e <= 30; e += 10) to = Math.min(to, T.vturn(Math.min(T.length - 1, G.s + e)) * 1.08); }
  }
  if (to === 19) return G.v > to ? -12 : -1;
  return G.v > to ? -Math.min(20, (G.v - to) * 1.6 + 3) : Math.min(5, (to - G.v) * 2);
}

export function driftSteer(dt, G, course, T, inp) {
  const d = G.drift;
  if (!d.on && !d.rec) return;
  let [lo, hi] = course.bounds(G);
  if (!G.br) { const [a, b] = course.bounds({ s: G.s + G.v * .2 }); lo = Math.max(lo, a); hi = Math.min(hi, b); }
  if (d.on) {
    const k = bend(G, course, 40);
    let want = inp * Math.min(G.v * .2, 6);
    if (Math.abs(k) > 1 / 200 && Math.sign(k) === d.dir) want = T.lineD && !G.br ? clamp((T.lineD(G.s + G.v * .25) + d.dir * .4 - G.d) * 3, -9, 9) : d.dir * 1.5;
    G.vd += (want - G.vd) * Math.min(1, dt * 14);
  }
  const m = .7;
  if (hi - lo > 2 * m) G.vd = clamp(G.vd, (lo + m - G.d) * 4, (hi - m - G.d) * 4);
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
  const side = G.d < lo ? -1 : 1, imp = Math.abs(G.vd), fresh = !G.rail, v = G.v;
  G.rail = .35; G.d = clamp(G.d, lo, hi);
  G.scrape = inp * side < 0 ? 0 : fresh ? 0 : (G.scrape || 0) + dt;
  if (fresh) {
    const hard = imp > 11;
    G.v = hard ? Math.max(v * .55, Math.min(v, 17)) : v * (1 - clamp(imp * .012, .03, .1));
    G.vd = -side * (hard ? 6 : Math.min(3, imp * .3)); G.knock = .8;
  } else G.vd *= -.25;
  G.v = Math.max(0, G.v - Math.min(.35 * G.v, 2 + .04 * G.v + Math.max(0, Math.abs(k) * G.v * G.v - 14) * .5) * dt);
  if (G.scrape > .2 && G.v > 19) G.v = Math.max(19, G.v - (10 + (G.v - 19) * .6) * dt);
  return fresh ? imp : -1;
}

export function ram(G, o, rel, dd, width, lo, hi, head) {
  const side = dd >= 0 ? 1 : -1, room = side > 0 ? G.d - lo : hi - G.d, away = room > 1.2 ? -side : side, v = G.v, fresh = G.t - (o.touch ?? -9) > 2;
  const kind = Math.abs(dd) > width * .6 ? 'side' : head ? 'head' : rel > 0 ? 'rear' : 'tail';
  o.ghost = .9; o.away = away; o.touch = G.t;
  if (!fresh) return null;
  G.knock = .8; if (G.law?.(o, kind, dd, width, rel)) return o.away = 0, kind;
  G.vd = away * clamp((away > 0 ? hi - G.d : G.d - lo) * 2.5, 0, kind === 'tail' ? 2 : 7);
  if (kind === 'side') G.v = v * .94;
  else if (kind === 'head') G.v = Math.max(v * .45, Math.min(v, 17));
  else if (kind === 'rear') { const imp = Math.max(0, v - o.v); G.v = v * (1 - clamp(imp / Math.max(v, 1) * .6, .08, .35)); o.v += imp * (o.heavy ? .15 : .3); }
  else G.v = v * .97, o.v = Math.min(o.v, v * .9);
  return kind;
}

export function part(G, o, dt, lo, hi) {
  o.ghost -= dt;
  if (o.ghost > 0 && hi - lo > 1) { const a = lo + .4, b = hi - .4; if (o.away > 0 ? G.d < b : G.d > a) G.d = clamp(G.d + o.away * 4 * dt, lo, hi); G.vd = clamp(G.vd, Math.min(0, (a - G.d) * 5), Math.max(0, (b - G.d) * 5)); }
}

export const shove = (G, o, rel, dd, long, dt) => rel > 0 && rel < long - .3 && Math.abs(dd) < (o.W || 1.9) / 2 + .45 ? Math.min(long - .3 - rel, (G.v + 4) * dt) : 0;

export function chase(G, r, i, gp) {
  const level = G.level ?? 1;
  r.phase ??= Math.random() * 6.28;
  const want = [-60, 30, 45][level] + (i - 2) * 24 + 65 * Math.sin(G.t * 6.28 / (36 + 7 * i) + r.phase) + [0, 45, 80][level] * clamp((1600 - (G.end - G.c)) / 1000, 0, 1), err = want - gp, on = G.mode === 'race' && !r.ft ? clamp((G.t - 5) / 10, 0, 1) : 0;
  return { push: on * clamp((err - 8) / 45, 0, 1) * [.6, 1.2, 1.4][level], ease: on * clamp((-err - 15) / 90, 0, 1) * [1, .85, .8][level] };
}

export const makeEngine = () => ({ gear: 1, rpm: .42, hold: 0, blip: 0 });

export function engine(G, dt, gears, gas) {
  const e = G.eng, v = G.v;
  G.knock = Math.max(0, (G.knock || 0) - dt); e.hold -= dt; e.blip -= dt;
  let up = false;
  while (v > gears[e.gear] && e.gear < 8) e.gear++, up = true;
  if (!up && e.hold <= 0 && e.gear > 1 && v < gears[e.gear - 1] * .93) e.gear--, e.hold = .18, e.blip = .09;
  let to = clamp(.42 + .58 * (v - gears[e.gear - 1] * .75) / (gears[e.gear] - gears[e.gear - 1] * .75), .3, 1);
  if (gas && G.knock) to = Math.max(to, .82);
  if (G.drift.on) to = Math.min(1, to + .12);
  if (e.blip > 0) to = Math.min(1, to + .1);
  e.rpm = up ? to : e.rpm + clamp(to - e.rpm, -(gas ? 1 : .75) * dt, 2.4 * dt);
  return e;
}
