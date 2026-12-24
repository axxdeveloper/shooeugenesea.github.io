import { CAR } from './cardata.js';
import { coupeDrag } from './chassis.js';
export const COUPE = CAR.id === 'coupe' ? CAR : null;
export const GRIP = { MU: 1.7, K: .0035, BONUS: 1.15, LOW: 1.35, LOW_V: 100 / 3.6, HIGH_V: 180 / 3.6, CAP: 5, G: 9.81, ROAD_SIM: .9, sim: false, wet: 1 };
let wet = () => 1;
export const setWet = fn => { wet = fn ?? (() => 1); };
export const wetAt = s => wet(s);
export const wetPace = s => Math.sqrt(wet(s));
const bonus = v => { const t = Math.max(0, Math.min(1, (v - GRIP.LOW_V) / (GRIP.HIGH_V - GRIP.LOW_V))); return GRIP.LOW + (GRIP.BONUS - GRIP.LOW) * t * t * (3 - 2 * t); };
const mu = (v, sim, scale) => GRIP.MU * scale * (sim ? 1 : bonus(v));
export const latMax = (v, sim, scale = 1) => Math.min(mu(v, sim, scale * GRIP.wet) * (GRIP.G + GRIP.K * v * v), GRIP.CAP * GRIP.G);
export const cornerSpeed = (R, sim, scale = 1) => {
  let lo = 0, hi = Math.sqrt(GRIP.CAP * GRIP.G * R);
  for (let i = 0; i < 24; i++) { const v = (lo + hi) / 2; if (v * v <= R * Math.min(mu(v, sim, scale) * (GRIP.G + GRIP.K * v * v), GRIP.CAP * GRIP.G)) lo = v; else hi = v; }
  return lo;
};
if (COUPE) Object.assign(GRIP, { MU: COUPE.mu * .74, K: COUPE.k, BONUS: 1.08, LOW: 1.08, ROAD_SIM: .95 });
export const BL = COUPE ? COUPE.size.L : 5.4, BW = COUPE ? COUPE.size.W : 1.9;
export const TOPV = COUPE ? COUPE.top / 3.6 : 200;
export const DRAGK = COUPE ? coupeDrag(COUPE) : .00113;
export const brakeMax = v => COUPE ? COUPE.brake * .93 + .0005 * v * v : Math.min(16 + .0044 * v * v, 50);
export const powerAt = (v, boost) => COUPE ? Math.min(6.8, COUPE.power * 900 * (boost ? 1.18 : 1) / COUPE.mass / Math.max(v, 8)) : Math.min(10.8 + .0024 * v * v, 938 * (boost ? 1.4 : 1) / Math.max(v, 8));
export const GRADE = 4;
const clip = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (a, b, v) => { const t = clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const grade = (course, o) => { let q = 0; for (let e = -20; e <= 20; e += 10) q += course.slope(o.br ? { br: o.br, u: o.u + e, s: o.s + e, d: o.d } : { s: o.s + e, d: o.d, via: o.via }); return q / 5; };
export const pull = (sl, v, base) => clip(9.8 * sl * (base + (GRADE - base) * ease(8, 35, v)), -6, 6);
export const idle = (ax, sl) => ax + (Math.max(ax, (-sl - .055) * 20) - ax) * ease(.04, .06, -sl);
