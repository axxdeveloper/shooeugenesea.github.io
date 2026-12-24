import { weather } from './weather.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const KINDS = {
  calm: { pace: .95, time: 1.3, react: .8, a: 2, b: 2.5, lat: 4.8, polite: .8, wander: .09, side: .8 },
  steady: { pace: 1.01, time: 1, react: .6, a: 2.8, b: 3, lat: 5.8, polite: .55, wander: .12, side: .9 },
  hurried: { pace: 1.08, time: .7, react: .4, a: 4, b: 4, lat: 6.8, polite: .15, wander: .16, side: 1.1 },
  truck: { pace: 1, time: 1.4, react: .9, a: 1.3, b: 2.2, lat: 4.2, polite: .6, wander: .07, side: .65, heavy: 1 },
  bus: { pace: 1, time: 1.3, react: .8, a: 1.6, b: 2.3, lat: 4.5, polite: .6, wander: .07, side: .7, heavy: 1 },
};

export function driver(c) {
  const t = c.type, u = Math.random(), kind = t === 'bus' ? 'bus' : t === 'truck' || t === 'trailer' ? 'truck' : u < .34 ? 'calm' : u < .74 ? 'steady' : 'hurried';
  c.drv = { kind, ...KINDS[kind], phase: Math.random() * 9 };
  if (c.cruise) c.cruise *= c.drv.pace;
  if (c.dir < 0) c.v *= c.drv.pace;
  c.ax = 0; c.lv = 0; c.braking = 0; c.yieldT = 0; c.behind = null;
  return c;
}

export function cruising(c, slope) {
  const climb = c.drv.heavy ? clamp(slope * c.dir * 4.5, 0, .32) : clamp(slope * c.dir * .8, 0, .06);
  return c.cruise * weather.pace * (1 - climb);
}

export function bendSpeed(c, curveAt) {
  const k = c.drv, reach = Math.min(160, c.v * c.v / (2 * k.b) + c.v + 20);
  let v = 200;
  for (let x = 0; x <= reach; x += 10) {
    const q = Math.abs(curveAt(c.s + x * c.dir));
    if (q > 1 / 700) v = Math.min(v, Math.sqrt(k.lat * weather.gripAt(c.s) / q + 2 * k.b * Math.max(0, x - 12)));
  }
  return v;
}

export function pedal(c, v0, gap, lead, dt) {
  const k = c.drv, v = c.v;
  let want = clamp((v0 - v) * (v0 < v ? 1.2 : .8), -k.b * 1.3, k.a);
  if (gap < 250) {
    const room = 2 + Math.max(0, v * k.time * weather.gap + v * (v - lead) / (2 * Math.sqrt(k.a * k.b)));
    want = Math.min(want, k.a * (1 - (room / Math.max(gap, .5)) ** 2));
  }
  want = Math.max(want, -9);
  c.ax = want < -k.b * 1.6 ? want : c.ax + (want - c.ax) * Math.min(1, dt / (k.react * .6));
  c.braking = want < -.9 || c.ax < -.9 ? .4 : c.braking - dt;
  c.v = Math.max(0, v + c.ax * dt);
}

export function steerTo(c, target, dt, fast) {
  const x = target - c.d, a = fast ? 3 : c.drv.side, top = fast ? 3 : c.drv.heavy ? 1.15 : 1.45;
  const want = Math.sign(x) * Math.min(Math.sqrt(2 * a * Math.abs(x)) * .9, Math.abs(x) * 1.6, top);
  c.lv += clamp(want - c.lv, -a * 1.6 * dt, a * dt);
  return c.d + (Math.abs(x) < .004 ? x : c.lv * dt);
}

export function wobble(seed, s) { return Math.sin(s / 131 + seed) * .6 + Math.sin(s / 57 + seed * 2.3) * .4; }

export const beside = (r, o) => Math.abs(o.c - r.c) < 5.5 && Math.abs(o.d - r.d) < 3.6 ? Math.sign(r.d - o.d) || 1 : 0;

export function courtesy(c, fast, dt) {
  c.yieldT -= dt;
  for (const o of fast) {
    if (o.on === false) continue;
    const back = (c.s - o.s) * c.dir, closing = o.v - c.v;
    if (back < 6 || back > 110 || closing < 8 || Math.abs(o.d - c.d) > 2.4) continue;
    if (c.behind !== o) c.behind = o, c.polite = Math.random() < c.drv.polite && back > closing * 1.3, c.how = Math.random() < .35 ? 'brake' : 'shift';
    if (c.polite && o.d <= c.d + .3) c.yieldT = 2;
  }
  return c.yieldT > 0 ? c.how : null;
}
