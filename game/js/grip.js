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
export const GRADE = 4;
const clip = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (a, b, v) => { const t = clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const grade = (course, o) => { let q = 0; for (let e = -20; e <= 20; e += 10) q += course.slope(o.br ? { br: o.br, u: o.u + e, s: o.s + e, d: o.d } : { s: o.s + e, d: o.d, via: o.via }); return q / 5; };
export const pull = (sl, v, base) => clip(9.8 * sl * (base + (GRADE - base) * ease(8, 35, v)), -6, 6);
export const idle = (ax, sl) => ax + (Math.max(ax, (-sl - .055) * 20) - ax) * ease(.04, .06, -sl);
