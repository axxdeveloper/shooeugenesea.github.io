import { curve, A, B, L, PEAK } from './real.js';
import { latMax } from './grip.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export const BODY = { CALM: 16, K2: 2.9, FRONT: .065, TAU: .008, RELAX: .4, REAR: 1.12, DAMP: .41, DAMP_TOUCH: .9, ON: 10, ON_MID: 5.5, ON_FAST: 6, EXP: 1.5, EXP_ANALOG: 1.8, SLOW: 1.1, OFF: 16, FLIP: 28, DRIFT: .36, BRAKE: 1.265, FIRST: 1, HOLD: 1.2, SHARE: 1, REACH: 5, MORE: 12, SLIDE: .6, EASE: 1 };

export const drive = (G, dt, o) => {
  const R = G.real, n = Math.max(1, Math.ceil(dt * 240)), h = dt / n, touch = o.device === 'touch', drift = G.drift.amt, dir = G.drift.dir;
  R.s ??= 0; R.sf ??= 0; R.sr ??= 0; R.delta ??= 0;
  const shoved = Math.abs(G.vd) > .6 * G.v && Math.abs(Math.asin(clamp(G.vd / Math.max(G.v, 1), -1, 1)) - R.psi) > .5;
  let along = 0, ayb = 0, axb = 0, use = 0, ud = shoved ? Math.sign(G.vd) * .3 * G.v : G.vd, us = shoved ? G.v : Math.sqrt(Math.max(0, G.v * G.v - ud * ud));
  R.pedal = clamp(R.pedal + (o.brake ? 4 : -9) * dt, 0, 1);
  for (let i = 0; i < n; i++) {
    const c = Math.cos(R.psi), s = Math.sin(R.psi), V = Math.hypot(us, ud), grip = latMax(V, false) * [1.18, 1.1, 1][G.level ?? 1], fast = smooth(20, 85, V), near = smooth(.8, 1.05, G.use || 0);
    const vx = us * c + ud * s, vy = -us * s + ud * c, av = Math.max(Math.abs(vx), 3), to = o.input;
    if (o.device === 'analog') R.s += clamp(to - R.s, -14 * h, 14 * h);
    else { const rate = (to ? R.s * to < 0 ? BODY.FLIP : (V < 44 ? lerp(BODY.ON, BODY.ON_MID, smooth(22, 44, V)) : lerp(BODY.ON_MID, BODY.ON_FAST, smooth(44, 69, V))) * (1 - .2 * near) * lerp(BODY.FIRST, 1, smooth(.1, .6, Math.abs(R.s))) : BODY.OFF * lerp(1, BODY.EASE, R.s * o.k > 0 ? smooth(1 / 500, 1 / 150, Math.abs(o.k)) : 0)) * (touch ? .6 : 1); R.s += clamp(to - R.s, -rate * h, rate * h); }
    const rearPeak = Math.asin(1 / BODY.REAR) / 1.5708 * PEAK, most = Math.max(.012, Math.min(.34, L * grip / Math.max(V, 10) ** 2 + BODY.FRONT - rearPeak)), full_ = most, av_f = Math.atan2(vy + A * R.rr, av);
    let reach = 1; R.hk = o.input && o.input * (R.hs ?? 0) > 0 ? (R.hk ?? 0) + h : 0; R.hs = o.input;
    if (BODY.REACH && o.device !== 'analog' && V > 8 && drift < .5) {
      const sg = Math.sign(R.s), need = Math.max(0, sg * (o.ahead ?? o.k)) * V * V, back = Math.max(0, -sg * ud) * 3, q = clamp((need * 1.08 + BODY.REACH + BODY.MORE * smooth(.12, .35, R.hk) * (1 - smooth(1 / 1500, 1 / 500, Math.max(Math.abs(o.k), Math.abs(o.ahead ?? 0)))) + back) / grip, .1, 1);
      reach = clamp((L * q * grip / Math.max(V, 10) ** 2 + (BODY.FRONT * Math.asin(q) - PEAK * Math.asin(q / BODY.REAR)) / 1.5708) / full_, .08, 1); reach = lerp(1, reach, smooth(8, 14, V) * (1 - drift));
    }
    let want = Math.sign(R.s) * Math.abs(R.s) ** lerp(BODY.SLOW, o.device === 'analog' ? BODY.EXP_ANALOG : BODY.EXP, fast) * most * reach;
    want = want > 0 ? Math.min(want, Math.max(0, av_f + BODY.FRONT)) : Math.max(want, Math.min(0, av_f - BODY.FRONT));
    R.delta += (want - R.delta) * Math.min(1, h / BODY.TAU);
    let stop = 0, push = 0;
    if (o.brake) stop = o.stop(V) * R.pedal;
    else if (o.gas && V < o.vmax) push = o.power(V), push = Math.min(push, lerp(push, .56 * grip * Math.max(.12, Math.sqrt(1 - Math.min(1, R.lat ?? 0) ** 2)), BODY.SHARE * smooth(8, 14, V) * (1 - drift)));
    else if (V > 1) stop = o.coast(V);
    const Nf = clamp(B / L + Math.max(0, stop) * .0018 - push * .0018, .44, .53), cut = Math.sqrt(1 - Math.min(.18, (Math.max(0, stop) / (grip * 2.25)) ** 2 * .5 * Math.min(1, Math.abs(R.rr) * V / grip)));
    const relax = Math.min(1, h * Math.max(V, 8) / BODY.RELAX);
    R.sf += (av_f - R.delta - R.sf) * relax; R.sr += (Math.atan2(vy - B * R.rr, av) - R.sr) * relax;
    const Ff = -grip * Nf * cut * curve(R.sf / BODY.FRONT), Fr = -grip * (1 - Nf) * (BODY.REAR + Math.max(0, stop) * .004) * cut * curve(R.sr / PEAK);
    R.lat = (R.lat ?? 0) + (Math.abs(Ff + Fr) / grip - (R.lat ?? 0)) * Math.min(1, h / .05);
    const ux = V > .5 ? vx / V : 1, uy = V > .5 ? vy / V : 0, resist = stop + o.drag * V * V, long = push - resist - o.slope, beta = Math.atan2(vy, av);
    let ax = push - resist * ux - o.slope, ay = Ff + Fr - resist * uy, as = ax * c - ay * s, ad = ax * s + ay * c;
    R.rr += ((A * Ff - B * Fr) / BODY.K2 - R.rr * (touch ? BODY.DAMP_TOUCH : BODY.DAMP)) * h;
    const path = (Ff + Fr) / Math.max(V, 8);
    R.rr += (path - R.rr) * Math.min(1, h * (o.input ? 1.2 + BODY.CALM * fast : 4));
    if (drift < .5) R.rr += (path + beta * 5 - R.rr) * Math.min(1, h * 9 * smooth(.09, .2, Math.abs(beta)) * (1 - drift));
    if (drift > 0 && V > 8) {
      const a = dir * clamp(dir * (o.k * us * us + (o.tx - G.d) * 2.5 - ud * 2.5) + o.input * dir * 7, 0, grip), lon = o.hold ?? long, vs = us / V, vd = ud / V;
      as = lerp(as, lon * vs - a * vd, drift); ad = lerp(ad, lon * vd + a * vs, drift); ay = lerp(ay, a, drift);
      const nose = Math.atan2(ud, us) + dir * BODY.DRIFT * drift;
      R.rr += (o.k * us + a / V - o.k * us + (nose - R.psi) * 7 - R.rr) * Math.min(1, h * 16 * drift);
    }
    us += (as + o.k * us * ud) * h; ud += (ad - o.k * us * us) * h;
    if (us < 0) us = 0;
    const w = smooth(5, 14, Math.hypot(us, ud));
    if (w < 1) {
      const V1 = Math.hypot(us, ud), kin = V1 * Math.tan(clamp(R.s * .34, -.34, .34)) / L, e = (1 - Math.exp(-h * 9)) * (1 - w);
      R.rr += (kin - R.rr) * e; us += (V1 * c - us) * e; ud += (V1 * s - ud) * e;
    }
    R.psi += (R.rr - o.k * us) * h;
    if (BODY.HOLD && !o.input && !o.brake && o.device !== 'analog' && drift < .1 && V > 8) { const q = BODY.HOLD * h * (1 - smooth(1 / 1500, 1 / 500, Math.abs(o.k))) * (1 - smooth(.12, .25, Math.abs(R.psi))); ud -= ud * q; R.psi -= R.psi * q; }
    R.psi = Math.atan2(Math.sin(R.psi), Math.cos(R.psi));
    G.d += ud * h; along += us * h; ayb += ay * h; axb += ax * h;
    if (V > 15) use = Math.max(use, Math.abs(ay) / grip, Math.abs(R.sf) / BODY.FRONT * .9);
  }
  const V = Math.min(Math.hypot(us, ud), o.limit);
  G.v = V; G.vd = clamp(ud, -V, V); G.use = use;
  G.ax += ((V > 0 ? axb / dt : 0) - G.ax) * (1 - Math.exp(-dt * 8));
  G.ay += (ayb / dt - G.ay) * (1 - Math.exp(-dt * 8));
  return along;
};
