const RAD = Math.PI / 180, FULL = [35, 27, 20], DEAD = 2;
export const SENS = ['低', '中', '高'];
export const rollOf = (beta, gamma, angle) => {
  const x = -Math.sin(gamma * RAD) * Math.cos(beta * RAD), y = Math.sin(beta * RAD), a = angle * RAD, sx = x * Math.cos(a) - y * Math.sin(a), sy = x * Math.sin(a) + y * Math.cos(a), flat = Math.hypot(sx, sy);
  return { roll: Math.atan2(-sx, sy) / RAD, flat };
};
export const steerOf = (deg, sens) => { const m = Math.min(1, Math.max(0, Math.abs(deg) - DEAD) / (FULL[sens] - DEAD)); return Math.sign(deg) * m ** 1.4; };
const wrap = d => ((d + 540) % 360) - 180, angle = () => ((screen.orientation?.angle ?? window.orientation ?? 0) + 360) % 360;
export class Tilt {
  constructor() { this.sens = 1; this.zero = 0; this.roll = 0; this.at = 0; this.asked = null; this.on = e => this.read(e); this.listening = false; }
  ask() {
    if (this.asked === 'granted') return Promise.resolve(true);
    const need = window.DeviceOrientationEvent?.requestPermission;
    if (!window.DeviceOrientationEvent) return Promise.resolve(false);
    const q = need ? need.call(window.DeviceOrientationEvent).catch(() => 'denied') : Promise.resolve('granted');
    return q.then(r => (this.asked = r) === 'granted');
  }
  listen(v) { if (v === this.listening) return; this.listening = v; (v ? addEventListener : removeEventListener)('deviceorientation', this.on); if (!v) this.at = 0; }
  read(e) {
    if (e.beta === null || e.gamma === null) return;
    const q = rollOf(e.beta, e.gamma, angle()), now = performance.now(), dt = this.at ? Math.min(.1, (now - this.at) / 1000) : 1;
    if (q.flat < .08) return void (this.at = now);
    const tau = .012 + .012 * Math.max(0, 1 - q.flat / .6);
    this.roll = dt === 1 ? q.roll : wrap(this.roll + wrap(q.roll - this.roll) * (1 - Math.exp(-dt / tau))); this.at = now;
  }
  get live() { return this.at > 0 && performance.now() - this.at < 1000; }
  level(k = 1) { const d = Math.max(-40, Math.min(40, wrap(this.roll - this.zero))); this.zero += d * k; }
  get value() { return steerOf(wrap(this.roll - this.zero), this.sens); }
}
