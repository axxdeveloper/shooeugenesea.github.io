import { chassisSim } from './chassis-sim.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const GR = 9.81, FRONT = .485, ROLL_F = .57, BIAS = .66, OMEGA = 2 * Math.PI * 1.9, ZETA = .62, LOCK = 2.6, PEAK = .122, SENS = .09, RELAX = .1;
const torque = n => n < .62 ? .62 + .38 * smooth(.1, .62, n) : 1 - .24 * smooth(.62, 1, n);
export const gripCurve = x => { const m = Math.abs(x); return Math.sign(x) * (m < 1 ? Math.sin(m * Math.PI / 2) : 1 - .17 * smooth(1, 3.2, m)); };
export const bump = s => .5 * Math.sin(s * 1.9) + .3 * Math.sin(s * .73 + 1.7) + .2 * Math.sin(s * 4.3 + .6);
export const engineForce = (car, v, g, thr) => { const top = car.gears[g], n = clamp(Math.abs(v) / top, .12, 1.04); return thr * car.power * 1000 * torque(n) / (torque(.93) * .93 * top) - (1 - thr) * .17 * car.power * 1000 * n / top * (v > 2 ? 1 : 0); };
export const TOUCH = { REACH: 4.5, MORE: 9, BACK: 3, T0: .08, T1: .22 };
export const coupeDrag = car => (car.power * 1000 * .9 / car.mass / (car.top / 3.6) - .15) / (car.top / 3.6) ** 2;

export const chassis = (G, dt, o) => {
  if (o.sim) return chassisSim(G, dt, o);
  const C = G.car, R = G.real, n = Math.max(1, Math.ceil(dt * 200)), h = dt / n, sim = o.sim, easy = (G.level ?? 1) < 2;
  const m = C.mass, L = C.wheelbase, a = L * (1 - FRONT), b = L - a, T = C.track, high = C.size.H * .36, Iz = m * a * b * (o.sim ? .9 : .75), mu = C.mu * (sim ? 1 : 1.24) * (o.wet ?? 1) * [1.18, 1.1, 1][G.level ?? 1], Fz0 = m * GR / 4;
  if (R.gear === undefined) Object.assign(R, { gear: 1, thr: 0, shift: 0, s: 0, delta: 0, qx: 0, qy: 0, vx_: 0, vy_: 0, al: [0, 0, 0, 0], ffb: 0, odo: 0, sig: [0, 0], load: [Fz0, Fz0, Fz0, Fz0] });
  const shoved = G.v > 5 && Math.abs(G.vd) > .6 * G.v && Math.abs(Math.asin(clamp(G.vd / Math.max(G.v, 1), -1, 1)) - R.psi) > .5;
  let ud = shoved ? Math.sign(G.vd) * .3 * G.v : G.vd, us = shoved ? G.v : Math.sqrt(Math.max(0, G.v * G.v - ud * ud)), along = 0, axs = 0, ays = 0, sigF = 0, sigR = 0, use = 0, ffb = 0;
  R.pedal = clamp(R.pedal + (o.brake ? 5 : -9) * dt, 0, 1);
  const want_thr = o.gas && !o.brake ? o.thr ?? 1 : 0;
  R.push = (R.push ?? 0) + ((sim || !o.input ? 0 : smooth(1.05, 1.45, R.sig[0]) * smooth(.2, .5, R.sig[0] - R.sig[1]) * smooth(6, 9, G.v)) - (R.push ?? 0)) * Math.min(1, dt * 7);
  const push = R.push;
  R.thr += clamp(want_thr * (1 - .6 * push) - R.thr, -9 * dt, (sim ? 6 : 4.5) * dt);
  R.shift = Math.max(0, R.shift - dt);
  {
    const v = G.v, top = C.gears.length - 1;
    if (!R.shift && R.gear < top && v > C.gears[R.gear] * .965) R.gear++, R.shift = .16;
    else if (!R.shift && R.gear > 1 && v < (R.gear === 2 ? 5.5 : C.gears[R.gear - 1] * (o.brake ? .86 : R.thr > .7 ? .72 : .6))) R.gear--, R.shift = .12;
  }
  R.lost = !R.spin && o.gas && !o.brake && G.v < 2 && Math.abs(R.psi) > 1.2 ? (R.lost ?? 0) + dt : 0;
  if (R.lost > 1.5) R.spin = 1e-4;
  for (let i = 0; i < n; i++) {
    if (R.spin) {
      R.spin += h;
      const V0 = Math.hypot(us, ud), keep = V0 > .3 ? Math.max(0, V0 - (9 + .4 * V0) * (easy ? 1.8 : 1) * h) / V0 : 0;
      us *= keep; ud *= keep; R.rr = keep ? R.rr * Math.exp(-h * 1.2) : 0; R.delta = 0; R.s = 0; R.thr = 0; R.pedal = 0;
      R.psi = Math.atan2(Math.sin(R.psi + (R.rr - o.k * us) * h), Math.cos(R.psi + (R.rr - o.k * us) * h));
      R.halt = keep ? 0 : (R.halt ?? 0) + h;
      if (R.halt > (easy ? .35 : .8) && R.spin > (easy ? 1.6 : 3.2) || easy && R.spin > 2.3) R.spinDone = true;
      R.qx += (0 - R.qx) * h * 4; R.qy += (0 - R.qy) * h * 4;
      G.d += ud * h; along += us * h;
      continue;
    }
    const c = Math.cos(R.psi), s = Math.sin(R.psi), V = Math.hypot(us, ud), vx = us * c + ud * s, vy = -us * s + ud * c, fast = smooth(14, 60, V);
    const aero = C.k * V * V, amax = mu * (GR + aero), input = o.input;
    if (o.device === 'analog') R.s += clamp(input - R.s, -9 * h, 9 * h);
    else { const rate = (input ? R.s * input < 0 ? 12 : sim ? lerp(14, 10, fast) : lerp(20, 18, fast) : sim ? 14 : 20) * (o.device === 'touch' ? .75 : 1); R.s += clamp(input - R.s, -rate * h, rate * h); }
    const av_f = Math.atan2(vy + a * R.rr, Math.max(Math.abs(vx), 3));
    const lock = Math.min(.55, L * amax / Math.max(V, 6) ** 2 + (sim ? .04 : lerp(.016, .004, smooth(18, 40, V)))), slid = smooth(.06, .14, Math.abs(Math.atan2(vy, Math.max(Math.abs(vx), 3)))), range = R.s * av_f > 0 ? Math.max(lock, lerp(lock, Math.min(.55, Math.abs(av_f) + lock * .5), slid)) : lock;
    let reach = 1; const keys = !sim && o.device !== 'analog' && !o.hand;
    R.hk = o.input && o.input * (R.hs ?? 0) > 0 ? (R.hk ?? 0) + h : 0; R.hs = o.input;
    if (keys && V > 8 && slid < .5) {
      const sg = Math.sign(R.s), need = Math.max(0, sg * (o.ahead ?? o.k)) * V * V, back = Math.max(0, -sg * ud) * TOUCH.BACK, q = clamp((need * 1.08 + TOUCH.REACH + TOUCH.MORE * smooth(TOUCH.T0, TOUCH.T1, R.hk) * (1 - smooth(1 / 1500, 1 / 500, Math.max(Math.abs(o.k), Math.abs(o.ahead ?? 0)))) + back) / amax, .1, 1);
      reach = lerp(1, clamp((L * q * amax / Math.max(V, 6) ** 2 + (range - L * amax / Math.max(V, 6) ** 2) * q * q) / range, .08, 1), smooth(8, 14, V) * (1 - slid));
    }
    let delta = Math.sign(R.s) * Math.abs(R.s) ** (o.device === 'analog' ? 1.6 : 1.15) * range * reach;
    if (!sim && V > 8) delta = delta > 0 ? Math.min(delta, Math.max(0, av_f + PEAK * 1.02)) : Math.max(delta, Math.min(0, av_f - PEAK * 1.02));
    R.delta += (delta - R.delta) * Math.min(1, h / (sim ? .03 : .012));
    const tx = .8 * R.qx + .2 * R.vx_, ty = .8 * R.qy + .2 * R.vy_, dz = m * tx * high / L, dy = m * ty * high / T, down = m * aero / 2;
    const base = [m * GR * b / L / 2 + down / 2 - dz / 2 + dy * ROLL_F, m * GR * b / L / 2 + down / 2 - dz / 2 - dy * ROLL_F, m * GR * a / L / 2 + down / 2 + dz / 2 + dy * (1 - ROLL_F), m * GR * a / L / 2 + down / 2 + dz / 2 - dy * (1 - ROLL_F)];
    R.odo += V * h;
    const rough = .028 * smooth(3, 20, V);
    const load = base.map((z, w) => Math.max(.06 * Fz0, z * (1 + rough * bump(R.odo - (w > 1 ? L : 0)))));
    const cap = load.map(z => mu * z * (1 - SENS * (z / Fz0 - 1)));
    let drive = engineForce(C, vx, R.gear, R.shift ? 0 : R.thr) * (o.boost ? 1.18 : 1);
    if (R.shift && drive < 0) drive = 0;
    if (!sim && !o.gas && !o.brake) drive -= m * Math.abs(R.s) * smooth(8, 14, V);
    const bias = BIAS - (sim ? 0 : .1 * Math.abs(R.s));
    const brake = m * C.brake * R.pedal * (o.brk ?? 1) * (o.wet ?? 1) * (V > .5 ? 1 : 0) + m * 1.2 * push * (o.brake ? 0 : 1);
    let fx = [-brake * bias / 2, -brake * bias / 2, -brake * (1 - bias) / 2 + drive / 2, -brake * (1 - bias) / 2 + drive / 2];
    let spin = 0;
    if (drive > 0) {
      const lim = w => .97 * cap[w];
      for (const [w, q] of [[2, 3], [3, 2]]) { const over = fx[w] - lim(w) * .9; if (over > 0) { const give = Math.min(over, Math.max(0, lim(q) * .9 - fx[q]), fx[w] * (LOCK - 1) / LOCK); fx[w] -= give; fx[q] += give; } }
      const total = fx[2] + fx[3], most = cap[2] + cap[3];
      spin = clamp(total / most - (sim ? .92 : .8), 0, 1);
      const tc = sim ? .96 : .86; if (total > most * tc) { const k = most * tc / total; fx[2] *= k; fx[3] *= k; }
    }
    let Fx = 0, Fy = 0, N = 0;
    for (let w = 0; w < 4; w++) {
      const front = w < 2, px = front ? a : -b, py = w & 1 ? T / 2 : -T / 2, wx = vx - R.rr * py, wy = vy + R.rr * px, d = front ? R.delta : 0;
      const slip = Math.atan2(wy, Math.max(Math.abs(wx), 3)) - d;
      R.al[w] += (slip - R.al[w]) * Math.min(1, h * Math.max(V, 7) / (sim ? .2 : RELAX));
      const peak = PEAK * Math.pow(load[w] / Fz0, .25), x = R.al[w] / peak, f = clamp(fx[w], -.95 * cap[w], .97 * cap[w]), q = f / cap[w];
      const room = Math.sqrt(Math.max(.05, 1 - (front ? .72 : .8) * q * q)) * (front ? 1 : 1 - (sim ? .28 : .26) * spin) * (!front && o.hand ? .8 : 1);
      const lat = -cap[w] * gripCurve(x) * room * (front ? 1 : 1.07), cd = Math.cos(d), sd = Math.sin(d), bx = f * cd - lat * sd, byy = f * sd + lat * cd;
      Fx += bx; Fy += byy; N += px * byy - py * bx;
      if (front) { sigF = Math.max(sigF, Math.hypot(x, q)); ffb += -lat / (cap[0] + cap[1]) * (.3 + .7 * Math.max(0, 1 - Math.abs(x) * .9)) / n; }
      else sigR = Math.max(sigR, Math.hypot(x, q));
      if (V > 10) use = Math.max(use, Math.abs(lat) / cap[w] * Math.min(1, Math.abs(x) * 1.4));
    }
    const resist = o.drag * V * V + (V > .5 ? .15 : 0), ux = V > .5 ? vx / V : 1, uy = V > .5 ? vy / V : 0;
    const ax = Fx / m - resist * ux - o.slope, ay = Fy / m - resist * uy;
    R.vx_ = Fx / m; R.vy_ = Fy / m;
    R.dqx = (R.dqx ?? 0) + (OMEGA * OMEGA * (R.vx_ - R.qx) - 2 * ZETA * OMEGA * (R.dqx ?? 0)) * h; R.qx += R.dqx * h;
    R.dqy = (R.dqy ?? 0) + (OMEGA * OMEGA * (R.vy_ - R.qy) - 2 * ZETA * OMEGA * (R.dqy ?? 0)) * h; R.qy += R.dqy * h;
    R.rr += (N / Iz - R.rr * (sim ? 1.1 : o.device === 'touch' ? 1.6 : 2.2)) * h;
    const beta = Math.atan2(vy, Math.max(Math.abs(vx), 3));
    if (!sim && V > 8) {
      const top = amax / V * 1.12;
      if (Math.abs(R.rr) > top) R.rr += (Math.sign(R.rr) * top - R.rr) * Math.min(1, h * 5);
      const path = (Fy / m) / V;
      R.rr += (path + beta * 2.5 - R.rr) * Math.min(1, h * 7 * smooth(.09, .24, Math.abs(beta)));
      if (!input) R.rr += (path - R.rr) * Math.min(1, h * 3);
    }
    const as = ax * c - ay * s, ad = ax * s + ay * c;
    us += (as + o.k * us * ud) * h; ud += (ad - o.k * us * us) * h;
    if (us < 0) us = 0;
    const w = smooth(2, 7, Math.hypot(us, ud));
    if (w < 1) {
      const V1 = Math.hypot(us, ud), kin = V1 * Math.tan(R.delta) / L, e = (1 - Math.exp(-h * 9)) * (1 - w);
      R.rr += (kin - R.rr) * e; us += (V1 * c - us) * e; ud += (V1 * s - ud) * e;
    }
    R.psi += (R.rr - o.k * us) * h;
    R.psi = Math.atan2(Math.sin(R.psi), Math.cos(R.psi));
    if (!R.spin && V > 4.2 && sigR > 2 && Math.abs(beta) > .3 && (Math.abs(R.psi) > 1.35 || Math.abs(R.psi) > .85 && V < 16)) R.spin = 1e-4;
    G.d += ud * h; along += us * h; axs += ax * h; ays += ay * h;
    if (i === n - 1) R.load = load, R.spin_ = spin;
  }
  const V = Math.min(Math.hypot(us, ud), o.limit);
  G.v = V; G.vd = clamp(ud, -V, V); G.use = use; R.sig = [sigF, sigR]; R.ffb = ffb;
  R.rpm = clamp(V / C.gears[R.gear], .12, 1.04);
  G.ax += ((V > 0 ? axs / dt : 0) - G.ax) * (1 - Math.exp(-dt * 10));
  G.ay += (ays / dt - G.ay) * (1 - Math.exp(-dt * 10));
  return along;
};
