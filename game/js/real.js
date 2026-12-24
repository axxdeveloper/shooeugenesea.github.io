import * as THREE from 'three';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const A = 1.9, B = 1.7, L = A + B, K2 = 3.2, PEAK = .09;
const curve = x => { const m = Math.abs(x); return Math.sign(x) * (m < 1 ? Math.sin(m * 1.5708) : 1 - .18 * Math.min(1, (m - 1) / 4)); };

export const HANDLING = ['一般', '擬真'];
export const tyres = () => ({ t: 62, w: 0 });
export const tyreGrip = q => (1 - .07 * clamp((90 - q.t) / 30, 0, 1) - .06 * clamp((q.t - 120) / 40, 0, 1)) * (1 - .06 * q.w);
export const tyreStep = (q, dt, v, load, slide) => {
  if (v < 1) return;
  q.t += (70 + 30 * Math.min(1, v / 80) + 22 * load + 55 * slide - q.t) * (1 - Math.exp(-dt / 12));
  q.w = Math.min(1, q.w + dt * Math.min(1, v / 60) * (.0004 + .0012 * load * load + .006 * slide));
};
export const state = () => ({ psi: 0, rr: 0, pedal: 0, slide: 0, front: 0, spin: 0, spins: 0, warn: 0, fit: 0, abuse: 0, calm: 0 });

export const steer = (cur, inp, v, dt) => {
  const rate = inp ? (cur * inp < 0 ? 14 : 10 - 3 * smooth(15, 70, v)) : 14;
  return cur + clamp(inp - cur, -rate * dt, rate * dt);
};

export const drive = (G, dt, o) => {
  const R = G.real, n = Math.max(1, Math.ceil(dt * 240)), h = dt / n, f = tyreGrip(G.tyre), more = G.br ? 2.55 : 2.25, bite = .74;
  const shoved = !R.spin && Math.abs(G.vd) > .6 * G.v;
  let along = 0, axb = 0, ayb = 0, slide = 0, front = 0, ud = shoved ? Math.sign(G.vd) * .3 * G.v : G.vd, us = shoved ? G.v : Math.sqrt(Math.max(0, G.v * G.v - ud * ud));
  R.pedal = clamp(R.pedal + (o.brake ? 4 : -9) * dt, 0, 1);
  for (let i = 0; i < n; i++) {
    const c = Math.cos(R.psi), s = Math.sin(R.psi), V = Math.hypot(us, ud), grip = o.grip(V) * f * more;
    let vx = us * c + ud * s, vy = -us * s + ud * c;
    const av = Math.max(Math.abs(vx), 3);
    let stop = 0, drive = 0;
    if (o.brake) stop = o.stop(V) * R.pedal;
    else if (o.gas && V < o.vmax) drive = o.power(V);
    else if (V > 1) stop = o.coast(V);
    const Nf = clamp(B / L + stop * .0028 - drive * .002, .4, .6), turning = clamp(Math.abs(R.rr) * V / grip * 1.3, 0, 1);
    let lf = 1, lr = 1.09;
    if (drive) lr *= Math.max(.66, Math.sqrt(Math.max(0, 1 - (drive / (grip * bite * .72)) ** 2 * turning)));
    else if (stop) lr *= Math.sqrt(1 - Math.min(.36, (stop / (grip * bite) * .62) ** 2 * turning));
    const loose = smooth(1 / 1800, 1 / 600, Math.abs(o.k)), wash = o.drift + Math.max(0, .42 - o.drift) * smooth(1 / 4000, 1 / 1500, Math.abs(o.k)) * (o.hands ?? 1), need = Math.max(.12, .35 * Math.tanh(Math.abs(o.k) * V * V / 14)), into = Math.max(0, o.input * Math.sign(o.k)), help = smooth(0, 1, clamp(into / need, 0, 1)), follow = 1 - loose * (1 - help) * .45, hold = 1 - Math.min(1, loose * 2) * (1 - Math.max(help, Math.min(1, Math.abs(o.input) * 3)));
    const own = o.input - Math.sign(o.k) * Math.min(into, need) * loose;
    const want = clamp(own * Math.min(V * o.auth, 7 - V * .015) - o.k * V * V * wash * .83 * (1 - Math.abs(o.input)) * (1 - loose), -V * .22, V * .22);
    const aim = Math.asin(clamp(want / Math.max(V, 8), -.22, .22)), top = 1.2 * grip / Math.max(V, 8);
    const rt = clamp(o.k * us * follow + clamp((aim - R.psi) * 4.5, -1.6, 1.6) * hold, -top, top);
    const ar0 = Math.atan2(vy - B * R.rr, av), gross = R.abuse > .6, over = Math.abs(R.rr) > Math.abs(rt) + .15 || Math.abs(R.psi) > .25;
    let delta = rt * L / Math.max(Math.abs(vx), 8) + rt * Math.max(Math.abs(vx), 8) / grip * .06 + (rt - R.rr) * .12;
    if (over && Math.abs(ar0) > .055) delta += (ar0 - Math.sign(ar0) * .055) * (gross ? -.3 : .6);
    if (gross) lr *= .25, lf = 1.1;
    delta = clamp(delta, -.4, .4);
    const rough = !o.rail && V > 20 && Math.abs(o.input) > .9 && Math.abs(o.k) * V * V > 1.15 * grip && (o.boost && drive > 0 || drive > 0 && R.front > .5 && V < 45);
    R.calm = R.spin ? 15 : Math.max(0, R.calm - h);
    R.abuse = rough && !R.calm ? Math.min(1.4, R.abuse + h * .9) : Math.max(0, R.abuse - h * (o.input * R.psi < -.02 || !o.brake && !o.gas ? 5 : 2.5));
    if (gross) R.rr += Math.sign(o.input || R.psi) * 8 * h;
    const af = Math.atan2(vy + A * R.rr, av) - delta * Math.sign(vx || 1), ar = ar0;
    const Ff = -grip * Nf * lf * curve(af / PEAK), Fr = -grip * (1 - Nf) * lr * curve(ar / PEAK);
    const ux = V > .5 ? vx / V : 1, uy = V > .5 ? vy / V : 0, resist = stop + o.drag * V * V;
    const ax = drive - resist * ux - o.slope, ay = Ff + Fr - resist * uy;
    R.rr += ((A * Ff - B * Fr) / K2 - R.rr * (R.spin ? 2 : .3)) * h;
    if (!gross && !R.spin) R.rr += (rt - R.rr) * Math.min(1, h * 14);
    const as = ax * c - ay * s, ad = ax * s + ay * c;
    us += (as + o.k * us * ud) * h; ud += (ad - o.k * us * us) * h;
    if (us < 0) us = 0;
    const w = smooth(5, 14, Math.hypot(us, ud));
    if (w < 1 && !R.spin) {
      const V1 = Math.hypot(us, ud), kin = V1 * Math.tan(delta) / L, e = (1 - Math.exp(-h * 9)) * (1 - w);
      R.rr += (kin - R.rr) * e; us += (V1 * c - us) * e; ud += (V1 * s - ud) * e;
    }
    R.psi += (R.rr - o.k * us) * h;
    R.psi = Math.atan2(Math.sin(R.psi), Math.cos(R.psi));
    if (!R.spin && Math.abs(ar0) > .3 && (Math.abs(R.psi) > 1.35 || Math.abs(R.psi) > .85 && V < 16)) R.spin = 1e-4, R.spins++;
    if (R.spin) {
      R.spin += h;
      const keep = Math.exp(-h * 1.1); us *= keep; ud *= keep;
      if (R.spin > .7) {
        const e = 1 - Math.exp(-h * 6); R.psi -= R.psi * e; R.rr -= R.rr * e; ud -= ud * e; us += Math.max(0, 11 - us) * e;
      }
      if (R.spin > 1.5) R.spin = 0, R.rr = 0;
    }
    G.d += ud * h; along += us * h; axb += ax * h; ayb += ay * h;
    if (Math.hypot(us, ud) > 10) {
      slide = Math.max(slide, clamp((Math.abs(ar) / PEAK - .8) / 1.2, 0, 1)); front = Math.max(front, clamp((Math.abs(af) / PEAK - 1.05) / 1.2, 0, 1));
    }
  }
  const V = Math.min(Math.hypot(us, ud), o.limit);
  G.v = V; G.vd = clamp(ud, -V, V);
  G.ax += ((V > 0 ? axb / dt : 0) - G.ax) * (1 - Math.exp(-dt * 8));
  G.ay += (ayb / dt - G.ay) * (1 - Math.exp(-dt * 8));
  R.slide = slide; R.front = front; if (R.abuse > .3) R.slide = Math.max(R.slide, Math.min(1, R.abuse));
  tyreStep(G.tyre, dt, V, Math.min(1, Math.abs(G.ay) / (o.grip(V) * more)), Math.max(slide, front * .3));
  return along;
};

export class Marks {
  constructor(scene, n = 160) {
    this.list = Array.from({ length: n }, () => null); this.at = new Float32Array(n * 18); this.i = 0; this.live = 0;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(this.at, 3));
    this.mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#0c0c0d', transparent: true, opacity: .5, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh); this.last = [null, null]; this.o = null;
  }
  clear() { this.list.fill(null); this.at.fill(0); this.live = 0; this.last = [null, null]; this.o = null; this.mesh.visible = false; }
  add(side, p) {
    const a = this.last[side], b = { x: p.x, y: p.y + .03, z: p.z };
    this.last[side] = b;
    if (!a) return;
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz);
    if (l < .05 || l > 12) return;
    const wx = -dz / l * .2, wz = dx / l * .2;
    this.i = (this.i + 1) % this.list.length;
    this.list[this.i] = [[a.x - wx, a.y, a.z - wz], [a.x + wx, a.y, a.z + wz], [b.x - wx, b.y, b.z - wz], [a.x + wx, a.y, a.z + wz], [b.x + wx, b.y, b.z + wz], [b.x - wx, b.y, b.z - wz]];
    this.live = 1; this.o = null;
  }
  lift(side) { this.last[side] = null; }
  update(O) {
    if (!this.live) return;
    this.mesh.visible = true;
    if (!this.o) {
      this.o = { x: O.x, y: O.y, z: O.z };
      this.list.forEach((q, i) => q?.forEach((v, j) => this.at.set([v[0] - O.x, v[1] - O.y, v[2] - O.z], i * 18 + j * 3)));
      this.mesh.geometry.attributes.position.needsUpdate = true;
    }
    this.mesh.position.set(this.o.x - O.x, this.o.y - O.y, this.o.z - O.z);
  }
}
