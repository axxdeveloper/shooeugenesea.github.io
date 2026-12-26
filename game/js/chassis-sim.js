import { gripCurve, bump, engineForce } from './chassis.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const GR = 9.81, FRONT = .485, ROLL_F = .57, BIAS = .7, PEDAL = 1.3, OMEGA = 2 * Math.PI * 1.9, ZETA = .62, TBR = 2.6, PRELOAD = 60, AF = .11, AR = .077, KPEAK = .1, GYK = 2, SENS = .09, RELAX = .23;
const KEY = { LOCK: [.022, .035], RATE: [11, 5.5], BACK: 14, PART: [.95, .57], HOLD: .5, RISE: .7, EXP: [1.15, 1.2] };
const RW = .31, IW = .9, IE = .12, REDLINE = 7000 * Math.PI / 30, TURN = 1.75;

export const chassisSim = (G, dt, o) => {
  const C = G.car, R = G.real, n = Math.max(1, Math.ceil(dt * 200)), h = dt / n;
  const m = C.mass, L = C.wheelbase, a = L * (1 - FRONT), b = L - a, T = C.track, high = C.size.H * .36, Iz = m * a * b * 1, mu = C.mu * (o.wet ?? 1), Fz0 = m * GR / 4;
  if (R.gear === undefined) Object.assign(R, { gear: 1, thr: 0, shift: 0, s: 0, delta: 0, qx: 0, qy: 0, vx_: 0, vy_: 0, al: [0, 0, 0, 0], ffb: 0, odo: 0, sig: [0, 0], load: [Fz0, Fz0, Fz0, Fz0] });
  const hit = R.vo !== undefined && Math.abs(G.vd - R.vo) > .5 && G.v > 5 && Math.abs(G.vd) > .6 * G.v && Math.abs(Math.asin(clamp(G.vd / G.v, -1, 1)) - R.psi) > .5;
  let ud = hit ? Math.sign(G.vd) * .3 * G.v : clamp(G.vd, -G.v, G.v), us = hit ? G.v : Math.sqrt(Math.max(0, G.v * G.v - ud * ud)) * (R.back ? -1 : 1), along = 0, axs = 0, ays = 0, sigF = 0, sigR = 0, use = 0, ffb = 0;
  const reroll = !R.w || Math.abs(G.v - R.vOut) > .5;
  if (reroll) { const vx = us * Math.cos(R.psi) + ud * Math.sin(R.psi); R.w = [vx / RW, vx / RW, vx / RW, vx / RW]; }
  R.pedal = clamp(R.pedal + (o.brake ? 5 : -9) * dt, 0, 1);
  R.thr += clamp((o.gas && !o.brake ? o.thr ?? 1 : 0) - R.thr, -9 * dt, (o.tc === false && o.device !== 'analog' ? 2 : 6) * dt);
  R.shift = Math.max(0, R.shift - dt);
  {
    const v = G.v, top = C.gears.length - 1;
    if (!R.shift && R.gear < top && v > C.gears[R.gear] * .965) R.gear++, R.shift = .16;
    else if (!R.shift && R.gear > 1 && v < (R.gear === 2 ? 5.5 : C.gears[R.gear - 1] * (o.brake ? .86 : R.thr > .7 ? .72 : .6))) R.gear--, R.shift = .12;
  }
  R.hold = o.brake && G.v < .4 && Math.abs(R.psi) > .6 ? (R.hold ?? 0) + dt : 0;
  if (R.hold > .35) R.astern = true;
  if (!o.brake) R.astern = false;
  for (let i = 0; i < n; i++) {
    const c = Math.cos(R.psi), s = Math.sin(R.psi), V = Math.hypot(us, ud), vx = us * c + ud * s, vy = -us * s + ud * c, fast = smooth(14, 60, V);
    const aero = C.k * V * V, amax = mu * (GR + aero), input = o.input;
    if (o.device === 'analog') R.s += clamp(input - R.s, -9 * h, 9 * h);
    else { const rate = (!input || R.s * input < 0 ? KEY.BACK : lerp(KEY.RATE[0], KEY.RATE[1], fast)) * (o.device === 'touch' ? .75 : 1); R.hk = input && input * (R.hs ?? 0) > 0 ? (R.hk ?? 0) + h : 0; R.hs = input; R.s += clamp(input - R.s, -rate * h, rate * h); }
    const av_f = Math.atan2(vy + a * R.rr, Math.max(Math.abs(vx), 3));
    const keys = o.device !== 'analog', lock = Math.min(.55, L * amax / Math.max(V, 6) ** 2 + (keys ? lerp(KEY.LOCK[0], KEY.LOCK[1], fast) * amax / GR : lerp(.04, .016, smooth(18, 45, V)))), slid = smooth(.06, .14, Math.abs(Math.atan2(vy, Math.max(Math.abs(vx), 3)))), range = R.s * av_f > 0 ? Math.max(lock, lerp(lock, Math.min(.65, Math.abs(av_f) + lock * .5), slid)) : lock;
    const part = keys ? lerp(lerp(KEY.PART[0], KEY.PART[1], fast), 1, Math.max(slid, smooth(KEY.HOLD, KEY.HOLD + KEY.RISE, R.hk ?? 0))) : 1;
    const delta = part * Math.sign(R.s) * Math.abs(R.s) ** (keys ? lerp(KEY.EXP[0], KEY.EXP[1], fast) : 1.6) * range;
    R.delta += (delta - R.delta) * Math.min(1, h / .03);
    const tx = .8 * R.qx + .2 * R.vx_, ty = .8 * R.qy + .2 * R.vy_, dz = m * tx * high / L, dy = m * ty * high / T, down = m * aero / 2;
    const base = [m * GR * b / L / 2 + down / 2 - dz / 2 + dy * ROLL_F, m * GR * b / L / 2 + down / 2 - dz / 2 - dy * ROLL_F, m * GR * a / L / 2 + down / 2 + dz / 2 + dy * (1 - ROLL_F), m * GR * a / L / 2 + down / 2 + dz / 2 - dy * (1 - ROLL_F)];
    R.odo += V * h;
    const rough = .028 * smooth(3, 20, V);
    const load = base.map((z, w) => Math.max(.06 * Fz0, z * (1 + rough * bump(R.odo - (w > 1 ? L : 0)))));
    const cap = load.map(z => mu * z * (1 - SENS * (z / Fz0 - 1)));
    const roll = (R.w[2] + R.w[3]) / 2 * RW, top = C.gears[R.gear];
    let drive = R.astern ? (vx > -6 ? -2600 : 0) : engineForce(C, roll, R.gear, R.shift ? 0 : R.thr) * (o.boost ? 1.18 : 1);
    if (R.shift && drive < 0 || drive > 0 && roll > top * 1.04) drive = 0;
    const geared = !R.shift && !R.astern && V > 2, ratio = REDLINE * RW / top, Ie = geared ? IE * ratio * ratio / 2 : 0;
    const press = R.astern ? 0 : R.pedal * (o.brk ?? 1) * m * GR * PEDAL;
    const wheel = [0, 1, 2, 3].map(w => {
      const front = w < 2, px = front ? a : -b, py = w & 1 ? T / 2 : -T / 2, wx = vx - R.rr * py, wy = vy + R.rr * px, d = front ? R.delta : 0, cd = Math.cos(d), sd = Math.sin(d);
      const u = wx * cd + wy * sd, v = wy * cd - wx * sd, ref = Math.max(Math.abs(u), 3);
      R.al[w] += (Math.atan2(v, ref) - R.al[w]) * Math.min(1, h * Math.max(V, 7) / RELAX);
      const sy = R.al[w] / ((front ? AF : AR) * Math.pow(load[w] / Fz0, .25)), peak = cap[w], side = front ? 1 : 1.07 * (o.hand ? .8 : 1);
      const force = om => { const sx = (om * RW - u) / ref / KPEAK, q = Math.hypot(sx, sy); if (q < 1e-6) return [0, 0, 0]; const F = peak * gripCurve(q), fx = F * sx / q; let fy = F * sy / q;
        if (sx > 0) fy = Math.sign(sy) * Math.max(Math.abs(fy), peak * Math.abs(gripCurve(sy)) * Math.cos(Math.atan(GYK * sx * KPEAK)));
        const k = Math.min(1, peak / Math.hypot(fx, fy)); return [fx * k, -fy * k * side, q]; };
      return { px, py, cd, sd, u, ref, sy, force, front, cap: peak };
    });
    let lockT = 0;
    if (!R.astern) {
      const most = PRELOAD + (TBR - 1) / (TBR + 1) * Math.abs(drive) * RW;
      lockT = clamp((R.w[2] - R.w[3]) * (IW + Ie) / (2 * h), -most, most);
    }
    for (let w = 0; w < 4; w++) {
      const q = wheel[w], om = R.w[w], [fx0, , s0] = q.force(om), inertia = IW + (q.front ? 0 : Ie);
      const sx = (om * RW - q.u) / q.ref / KPEAK, stiff = s0 < 1 ? q.cap * Math.PI / 2 / KPEAK : Math.abs(fx0 / Math.max(Math.abs(sx * KPEAK), 1e-3));
      const damp = inertia + h * RW * RW * stiff / q.ref, torque = (q.front ? 0 : drive * RW / 2 + (w === 2 ? -lockT : lockT)) - fx0 * RW;
      let next = om + h * torque / damp;
      const stop = h * press * (q.front ? BIAS : 1 - BIAS) / 2 * RW / damp;
      next = Math.abs(next) <= stop ? 0 : next - Math.sign(next) * stop;
      const lateral = Math.sqrt(Math.max(.12, 1 - Math.min(1, q.sy * q.sy)));
      if (o.abs !== false && press && Math.abs(q.u) > 2) { const least = (Math.abs(q.u) - KPEAK * .95 * lateral * q.ref) / RW; if (next * Math.sign(q.u) < least) next = Math.sign(q.u) * least; }
      if (o.tc !== false && !q.front && drive > 0 && !R.astern) { const most = (q.u + KPEAK * .9 * lateral * q.ref) / RW; if (next > most) next = Math.max(most, Math.min(om, most)); }
      R.w[w] = next;
    }
    let Fx = 0, Fy = 0, N = 0;
    for (let w = 0; w < 4; w++) {
      const q = wheel[w], [f, lat, slip] = q.force(R.w[w]), bx = f * q.cd - lat * q.sd, by = f * q.sd + lat * q.cd;
      Fx += bx; Fy += by; N += q.px * by - q.py * bx;
      if (q.front) { sigF = Math.max(sigF, slip); ffb += -lat / (cap[0] + cap[1]) * (.3 + .7 * Math.max(0, 1 - Math.abs(q.sy) * .9)) / n; }
      else sigR = Math.max(sigR, slip);
      if (V > 10) use = Math.max(use, Math.abs(lat) / q.cap * Math.min(1, Math.abs(q.sy) * 1.4));
    }
    const resist = o.drag * V * V + (V > .5 ? .15 : 0), ux = V > .5 ? vx / V : 1, uy = V > .5 ? vy / V : 0;
    const ax = Fx / m - resist * ux, ay = Fy / m - resist * uy;
    R.vx_ = Fx / m; R.vy_ = Fy / m;
    R.dqx = (R.dqx ?? 0) + (OMEGA * OMEGA * (R.vx_ - R.qx) - 2 * ZETA * OMEGA * (R.dqx ?? 0)) * h; R.qx += R.dqx * h;
    R.dqy = (R.dqy ?? 0) + (OMEGA * OMEGA * (R.vy_ - R.qy) - 2 * ZETA * OMEGA * (R.dqy ?? 0)) * h; R.qy += R.dqy * h;
    R.rr += N / Iz * h;
    const as = ax * c - ay * s - o.slope, ad = ax * s + ay * c, k = o.k * us;
    us += (as + k * ud) * h; ud += (ad - k * us) * h;
    if (us < 0 && !G.br && G.s < 60) us = 0;
    R.psi += (R.rr - o.k * us) * h;
    R.psi = Math.atan2(Math.sin(R.psi), Math.cos(R.psi));
    R.stall = Math.hypot(us, ud) < 1.5 && Math.abs(R.psi) > TURN && !R.astern ? (R.stall ?? 0) + h : 0;
    if (R.stall > 3) R.turning = true;
    if (R.turning) {
      if (Math.abs(R.psi) < .1 || Math.hypot(us, ud) > 3) R.turning = false;
      else R.psi -= Math.sign(R.psi) * h, R.rr = 0, us = 0, ud = 0, R.w.fill(0);
    }
    G.d += ud * h; along += us * h; axs += ax * h; ays += ay * h;
    if (i === n - 1) R.load = load;
  }
  const V = Math.min(Math.hypot(us, ud), o.limit);
  G.v = V; G.vd = clamp(ud, -V, V); G.use = use; R.sig = [sigF, sigR]; R.ffb = ffb; R.back = us < 0; R.vo = G.vd; R.vOut = V;
  R.slide = V > 6 ? smooth(1.15, 2.4, sigR) : 0; R.front = V > 6 ? smooth(1.3, 2.6, sigF) : 0;
  R.rpm = clamp(Math.max(V, Math.abs(R.w[2] + R.w[3]) / 2 * RW) / C.gears[R.gear], .12, 1.04);
  G.ax += ((V > 0 ? axs / dt : 0) - G.ax) * (1 - Math.exp(-dt * 10));
  G.ay += (ays / dt - G.ay) * (1 - Math.exp(-dt * 10));
  return along;
};
