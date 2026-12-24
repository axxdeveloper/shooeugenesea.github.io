const at = (a, f) => a.length ? a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, a.length * f | 0)] : 0;
export class Governor {
  constructor(apply, min = .6) { this.apply = apply; this.min = min; this.scale = 1; this.rest(3); this.good = 0; this.need = 5; this.hold = 0; this.trial = null; this.upAt = -1e9; this.clock = 0; }
  rest(sec = 1.5) { this.quiet = sec; this.win = []; this.sum = 0; }
  set(v) { this.scale = v; this.apply(); this.rest(.5); }
  frame(dt) {
    if (!(dt > 0) || dt > .25) return this.rest();
    this.clock += dt;
    if (this.quiet > 0) { this.quiet -= dt; return; }
    this.win.push(dt * 1000); this.sum += dt; if (this.sum < 1 || this.win.length < 12) return;
    const med = at(this.win, .5), p90 = at(this.win, .9); this.win = []; this.sum = 0;
    if (this.trial) { const t = this.trial; this.trial = null; if (med > t.med * .92) { this.hold = this.clock + 30; return this.set(t.scale); } }
    if (med > 19.5) {
      this.good = 0; if (this.scale <= this.min || this.clock < this.hold) return;
      if (this.clock - this.upAt < 10) this.need = Math.min(60, this.need * 2);
      this.trial = { med, scale: this.scale }; return this.set(Math.max(this.min, this.scale * .85));
    }
    this.good = med < 17.6 && p90 < 21 ? this.good + 1 : 0;
    if (this.scale < 1 && this.good >= this.need) { this.good = 0; this.upAt = this.clock; this.set(Math.min(1, this.scale * 1.09)); }
  }
}
export class Meter {
  constructor(el) { this.el = el; this.recent = []; this.since = 0; this.start(); }
  start() { this.all = []; this.worst = 0; this.done = null; this.skip = 1.5; }
  finish() { const a = this.all; this.done = a.length ? `本場 中位 ${at(a, .5).toFixed(1)}  p95 ${at(a, .95).toFixed(1)}  最長 ${this.worst.toFixed(0)} ms` : ''; this.since = 1; }
  frame(dt, racing, scale) {
    if (!(dt > 0) || dt > 1) return;
    const ms = dt * 1000; this.recent.push(ms); if (this.recent.length > 120) this.recent.shift();
    if (racing && (this.skip -= dt) < 0) { if (this.all.length < 200000) this.all.push(ms); this.worst = Math.max(this.worst, ms); }
    if ((this.since += dt) < .5) return; this.since = 0;
    const r = this.recent, mean = r.reduce((a, b) => a + b, 0) / r.length;
    this.el.textContent = `${Math.round(1000 / mean)} fps  中位 ${at(r, .5).toFixed(1)}  p95 ${at(r, .95).toFixed(1)} ms\n解析度 ${Math.round(scale * 100) / 100}x  本場最長 ${this.worst.toFixed(0)} ms${this.done ? '\n' + this.done : ''}`;
  }
}
