import { BODY } from './body.js';
import { gripCurve, bump, engineForce } from './chassis.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const GR = 9.81, OMEGA = 2 * Math.PI * 1.9, ZETA = .62, TURN = 1.75;
export const CARSIM = {
  coupe: { mu: 1.15, k: .0004, front: .485, cg: .36, iz: 1, rollF: .57, balance: .5, bias: .7, brake: (x, v) => x * GR * 1.3, tbr: 2.6, preload: 60, af: .11, ar: .077, kpeak: .1, gyk: 2, sens: .09, relax: .23, latF: 1, latR: 1.07,
    rw: .31, iw: .9, ie: .12, redline: 7000 * Math.PI / 30, boost: 1.18, thr: [2, 6], shift: [.16, .12], low: 5.5, astern: -2600,
    lockMax: .55, counter: .65, key: { lock: [.022, .035], rate: [11, 5.5], back: 14, part: [.95, .57], hold: .5, rise: .7, exp: [1.15, 1.2] }, analog: { exp: 1.6, lock: v => lerp(.04, .016, smooth(18, 45, v)) } },
  f1: { mu: 1.55, k: .0067, front: .455, cg: .3, iz: 1, rollF: .53, balance: .45, bias: .6, brake: (x, v) => x * Math.min(17.55 + .0046 * v * v, 52), tbr: 2.6, preload: 100, af: .096, ar: .057, kpeak: .1, gyk: 2.3, sens: .02, relax: .22, latF: 1.135, latR: 1.39,
    rw: .36, iw: 1.2, ie: .02, redline: 12000 * Math.PI / 30, boost: 1.4, thr: [1.1, .6], shift: [.05, .05], low: 14, astern: -2000,
    lockMax: .4, counter: .5, eb: .05, key: { kus: .019, full: 1.7, ramp: .77, exp: 1, back: 2, reach: .81, first: .85 }, analog: { exp: 1.6, lock: v => lerp(.035, .014, smooth(18, 60, v)) } },
};

export const chassisSim = (G, dt, o) => {
  const C = G.car, P = CARSIM[C.id], KEY = P.key, R = G.real, n = Math.max(1, Math.ceil(dt * 200)), h = dt / n;
  const m = C.mass, L = C.wheelbase, a = L * (1 - P.front), b = L - a, T = C.track, high = C.size.H * P.cg, Iz = m * a * b * P.iz, mu = P.mu * (o.wet ?? 1) * (o.tyre ?? 1), Fz0 = m * GR / 4, RW = P.rw, IW = P.iw, KPEAK = P.kpeak;
  if (R.gear === undefined) Object.assign(R, { gear: 1, thr: 0, shift: 0, s: 0, delta: 0, qx: 0, qy: 0, vx_: 0, vy_: 0, al: [0, 0, 0, 0], ffb: 0, odo: 0, sig: [0, 0], load: [Fz0, Fz0, Fz0, Fz0] });
  const hit = R.vo !== undefined && Math.abs(G.vd - R.vo) > .5 && G.v > 5 && Math.abs(G.vd) > .6 * G.v && Math.abs(Math.asin(clamp(G.vd / G.v, -1, 1)) - R.psi) > .5;
  let ud = hit ? Math.sign(G.vd) * .3 * G.v : clamp(G.vd, -G.v, G.v), us = hit ? G.v : Math.sqrt(Math.max(0, G.v * G.v - ud * ud)) * (R.back ? -1 : 1), along = 0, axs = 0, ays = 0, sigF = 0, sigR = 0, use = 0, ffb = 0;
  const reroll = !R.w || Math.abs(G.v - R.vOut) > .5;
  if (reroll) { const vx = us * Math.cos(R.psi) + ud * Math.sin(R.psi); R.w = [vx / RW, vx / RW, vx / RW, vx / RW]; }
  R.pedal = clamp(R.pedal + (o.brake ? 5 : -9) * dt, 0, 1);
  R.thr += clamp((o.gas && !o.brake ? o.thr ?? 1 : 0) - R.thr, -9 * dt, (o.tc === false ? P.thr[o.device === 'analog' ? 1 : 0] : 6) * dt);
  R.shift = Math.max(0, R.shift - dt);
  {
    const v = G.v, top = C.gears.length - 1;
    if (!R.shift && R.gear < top && v > C.gears[R.gear] * .965) R.gear++, R.shift = P.shift[0];
    else if (!R.shift && R.gear > 1 && v < (R.gear === 2 ? P.low : C.gears[R.gear - 1] * (o.brake ? .86 : R.thr > .7 ? .72 : .6))) R.gear--, R.shift = P.shift[1];
  }
  R.hold = o.brake && G.v < .4 && Math.abs(R.psi) > .6 ? (R.hold ?? 0) + dt : 0;
  if (R.hold > .35) R.astern = true;
  if (!o.brake) R.astern = false;
  for (let i = 0; i < n; i++) {
    const c = Math.cos(R.psi), s = Math.sin(R.psi), V = Math.hypot(us, ud), vx = us * c + ud * s, vy = -us * s + ud * c, fast = smooth(14, 60, V);
    const aero = P.k * V * V, amax = mu * (GR + aero), turn = amax * P.latF, input = o.input;
    if (o.device === 'analog') R.s += clamp(input - R.s, -9 * h, 9 * h);
    else { R.hk = input && input * (R.hs ?? 0) > 0 ? (R.hk ?? 0) + h : 0; R.hs = input; const against = input * (vy + a * R.rr) > 0 && (R.sig?.[1] ?? 0) > 1; const rate = (KEY.kus ? (!input ? KEY.back : against || R.s * input < 0 ? BODY.FLIP : (V < 44 ? lerp(BODY.ON, BODY.ON_MID, smooth(22, 44, V)) : lerp(BODY.ON_MID, BODY.ON_FAST, smooth(44, 69, V))) * KEY.ramp * lerp(KEY.first ?? 1, 1, smooth(.08, .2, R.hk))) : !input || R.s * input < 0 ? KEY.back : lerp(KEY.rate[0], KEY.rate[1], fast)) * (o.device === 'touch' ? (KEY.kus ? .6 : .75) : 1); R.s += clamp(input - R.s, -rate * h, rate * h); }
    const av_f = Math.atan2(vy + a * R.rr, Math.max(Math.abs(vx), 3));
    const keys = o.device !== 'analog', df = GR + .0035 * V * V, full = Math.min(55, (KEY.full ?? 0) * df), lock = keys && KEY.kus ? Math.min(P.lockMax, full * (L / Math.max(V, 6) ** 2 + KEY.kus / df)) : Math.min(P.lockMax, L * turn / Math.max(V, 6) ** 2 + (keys ? (lerp(KEY.lock[0], KEY.lock[1], fast)) * turn / GR : P.analog.lock(V))), slid = smooth(.06, .14, Math.abs(Math.atan2(vy, Math.max(Math.abs(vx), 3)))), range = R.s * av_f > 0 ? Math.max(lock, lerp(lock, Math.min(P.counter, Math.abs(av_f) + lock * .5), slid)) : lock;
    const part = keys && !KEY.kus ? lerp(lerp(KEY.part[0], KEY.part[1], fast), 1, Math.max(slid, smooth(KEY.hold, KEY.hold + KEY.rise, R.hk ?? 0))) : 1;
    let reach = 1;
    if (keys && KEY.kus && V > 8 && !((R.sig?.[1] ?? 0) > 1 && R.s * av_f > 0)) { const sg = Math.sign(R.s), need = Math.max(0, sg * (o.ahead ?? o.k)) * V * V, back = Math.max(0, -sg * ud) * 3, q = clamp((need * 1.08 + BODY.REACH + BODY.MORE * smooth(.12, .35, R.hk ?? 0) * (1 - smooth(1 / 1500, 1 / 500, Math.max(Math.abs(o.k), Math.abs(o.ahead ?? 0)))) + back) / full, .08, 1); reach = lerp(1, q, smooth(8, 14, V) * KEY.reach); }
    const delta = part * reach * Math.sign(R.s) * Math.abs(R.s) ** (keys ? KEY.kus ? lerp(BODY.SLOW, KEY.exp, smooth(20, 85, V)) : lerp(KEY.exp[0], KEY.exp[1], fast) : P.analog.exp) * range;
    R.delta += (delta - R.delta) * Math.min(1, h / .03);
    const tx = .8 * R.qx + .2 * R.vx_, ty = .8 * R.qy + .2 * R.vy_, dz = m * tx * high / L, dy = m * ty * high / T, down = m * aero / 2;
    const nose = down * P.balance, tail = down * (1 - P.balance);
    const base = [m * GR * b / L / 2 + nose - dz / 2 + dy * P.rollF, m * GR * b / L / 2 + nose - dz / 2 - dy * P.rollF, m * GR * a / L / 2 + tail + dz / 2 + dy * (1 - P.rollF), m * GR * a / L / 2 + tail + dz / 2 - dy * (1 - P.rollF)];
    R.odo += V * h;
    const rough = .028 * smooth(3, 20, V);
    const load = base.map((z, w) => Math.max(.06 * Fz0, z * (1 + rough * bump(R.odo - (w > 1 ? L : 0)))));
    const cap = load.map(z => mu * z * (1 - P.sens * (z / Fz0 - 1)));
    const roll = (R.w[2] + R.w[3]) / 2 * RW, top = C.gears[R.gear];
    let drive = R.astern ? (vx > -6 ? P.astern : 0) : engineForce(C, roll, R.gear, R.shift ? 0 : R.thr) * (o.boost ? P.boost : 1) * (o.limp ?? 1);
    if (P.eb !== undefined && !R.astern && !R.shift && roll > 2) drive += (1 - R.thr) * (.17 - P.eb) * C.power * 1000 * clamp(roll / top, .12, 1.04) / top;
    if (R.shift && drive < 0 || drive > 0 && roll > top * 1.04) drive = 0;
    const geared = !R.shift && !R.astern && V > 2, ratio = P.redline * RW / top, Ie = geared ? P.ie * ratio * ratio / 2 : 0;
    const press = R.astern ? 0 : P.brake(R.pedal * (o.brk ?? 1) * m, V);
    const wheel = [0, 1, 2, 3].map(w => {
      const front = w < 2, px = front ? a : -b, py = w & 1 ? T / 2 : -T / 2, wx = vx - R.rr * py, wy = vy + R.rr * px, d = front ? R.delta : 0, cd = Math.cos(d), sd = Math.sin(d);
      const u = wx * cd + wy * sd, v = wy * cd - wx * sd, ref = Math.max(Math.abs(u), 3);
      R.al[w] += (Math.atan2(v, ref) - R.al[w]) * Math.min(1, h * Math.max(V, 7) / P.relax);
      const sy = R.al[w] / ((front ? P.af : P.ar) * Math.pow(load[w] / Fz0, .25)), peak = cap[w], side = front ? P.latF : P.latR * (o.hand ? .8 : 1);
      const force = om => { const sx = (om * RW - u) / ref / KPEAK, q = Math.hypot(sx, sy); if (q < 1e-6) return [0, 0, 0]; const F = peak * gripCurve(q), fx = F * sx / q; let fy = F * sy / q;
        if (sx > 0) fy = Math.sign(sy) * Math.max(Math.abs(fy), peak * Math.abs(gripCurve(sy)) * Math.cos(Math.atan(P.gyk * sx * KPEAK)));
        const k = Math.min(1, peak / Math.hypot(fx, fy)); return [fx * k, -fy * k * side, q]; };
      return { px, py, cd, sd, u, ref, sy, force, front, cap: peak };
    });
    let lockT = 0;
    if (!R.astern) {
      const most = P.preload + (P.tbr - 1) / (P.tbr + 1) * Math.abs(drive) * RW;
      lockT = clamp((R.w[2] - R.w[3]) * (IW + Ie) / (2 * h), -most, most);
    }
    for (let w = 0; w < 4; w++) {
      const q = wheel[w], om = R.w[w], [fx0, , s0] = q.force(om), inertia = IW + (q.front ? 0 : Ie);
      const sx = (om * RW - q.u) / q.ref / KPEAK, stiff = s0 < 1 ? q.cap * Math.PI / 2 / KPEAK : Math.abs(fx0 / Math.max(Math.abs(sx * KPEAK), 1e-3));
      const damp = inertia + h * RW * RW * stiff / q.ref, torque = (q.front ? 0 : drive * RW / 2 + (w === 2 ? -lockT : lockT)) - fx0 * RW;
      let next = om + h * torque / damp;
      const stop = h * press * (q.front ? P.bias : 1 - P.bias) / 2 * RW / damp;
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
