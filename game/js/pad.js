const $ = s => document.querySelector(s), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const DEAD = .12, curve = x => Math.abs(x) <= DEAD ? 0 : Math.sign(x) * ((Math.abs(x) - DEAD) / (1 - DEAD)) ** 1.4;
const NAMES = { sony: ['R2', 'L2', '✕', '△', 'Options'], nintendo: ['ZR', 'ZL', 'B', 'X', '+'], other: ['RT', 'LT', 'A', 'Y', 'Start'] };
const family = id => /054c|dualsense|dualshock|^wireless controller/i.test(id) ? 'sony' : /057e|pro controller|joy-con/i.test(id) ? 'nintendo' : 'other';
const STEPS = [['steer', '把方向盤或搖桿往右打到底'], ['gas', '把油門踩到底'], ['brake', '把煞車踩到底']];
const snap = p => ({ axes: [...p.axes], buttons: p.buttons.map(b => b.value) });
export class Pad {
  constructor(o) {
    this.o = o; this.key = o.key; this.active = false; this.id = null; this.index = null; this.prev = []; this.last = null; this.rumbles = o.store.get('rumble', true); this.setup = null; this.nav = 0; this.hits = 0; this.rail = 0; this.shake = 0; this.buzzAt = 0; this.noteT = 0;
    const show = () => { $('#rumble').textContent = '搖桿震動：' + (this.rumbles ? '開' : '關'); };
    $('#rumble').onclick = () => { this.rumbles = !this.rumbles; o.store.set('rumble', this.rumbles); show(); }; show();
    if (navigator.vibrate && matchMedia('(pointer: coarse)').matches) $('#rumble').hidden = false;
    $('#padset').onclick = () => this.open(); $('#padcancel').onclick = () => this.close();
  }
  get pad() { return this.index === null ? null : navigator.getGamepads?.()[this.index] ?? null; }
  get map() { return this.id ? this.o.store.get('pad:' + this.id, null) : null; }
  note(text) { const e = $('#padnote'); e.textContent = text; e.hidden = false; this.noteT = performance.now() + 2500; }
  connect(p) {
    this.index = p.index; this.id = p.id; this.last = snap(p); this.prev = p.buttons.map(b => b.pressed); this.note('已接上搖桿'); this.menu();
    if (p.mapping !== 'standard' && !this.map && this.o.mode() === 'menu') this.open();
  }
  disconnect() {
    const was = this.active; this.index = this.id = null; this.drop(); this.close(); this.menu();
    const m = this.o.mode(); if (was && (m === 'race' || m === 'count')) { this.o.pause(); $('#mid h2').textContent = '搖桿已拔除'; } else this.note('搖桿已拔除');
  }
  menu() {
    const p = this.pad, on = !!p; for (const s of ['#rumble', '#padset', '#padhint']) $(s).hidden = !on && !(s === '#rumble' && navigator.vibrate && matchMedia('(pointer: coarse)').matches);
    if (!on) return void document.querySelector('.pf')?.classList.remove('pf');
    $('#padset').hidden = p.mapping === 'standard';
    const [gas, brake, a, y, start] = NAMES[p.mapping === 'standard' ? family(p.id) : 'other'];
    $('#padhint').textContent = `左搖桿 轉向｜${gas} 油門｜${brake} 煞車｜${a} 加速、確定｜${y} 視角｜${start} 暫停`;
  }
  drop() { if (!this.active) return; this.active = false; for (const k of ['axis', 'thr', 'brk', 'gas', 'brake', 'boost', 'left', 'right']) this.key[k] = 0; }
  open() { const p = this.pad; if (!p) return; this.setup = { step: 0, base: snap(p), map: {}, wait: false }; $('#padmap').hidden = false; $('#padstep').textContent = STEPS[0][1]; $('#padcancel').focus(); }
  close() { this.setup = null; $('#padmap').hidden = true; }
  learn(p) {
    const q = this.setup, now = snap(p);
    const moved = [...now.axes.map((v, i) => ({ type: 'axes', i, rest: q.base.axes[i], full: v, far: Math.abs(v - q.base.axes[i]) })), ...now.buttons.map((v, i) => ({ type: 'buttons', i, rest: q.base.buttons[i], full: v, far: Math.abs(v - q.base.buttons[i]) }))].sort((a, b) => b.far - a.far)[0];
    if (q.wait) { if (Math.abs(now[q.wait.type][q.wait.i] - q.wait.rest) < .15) q.wait = false, q.base = now; return; }
    if (!moved || moved.far < .6) return void (q.best = null);
    if (!q.best || q.best.type !== moved.type || q.best.i !== moved.i || moved.far > q.best.far + .02) return void (q.best = { ...moved, at: performance.now() });
    if (performance.now() - q.best.at < 250) return;
    const { type, i, rest, full } = q.best; q.map[STEPS[q.step][0]] = { type, i, rest, full }; q.wait = { type, i, rest }; q.best = null;
    if (++q.step < STEPS.length) return void ($('#padstep').textContent = STEPS[q.step][1]);
    this.o.store.set('pad:' + p.id, q.map); this.close(); this.note('搖桿設定完成');
  }
  read(p) {
    const b = i => p.buttons[i]?.value ?? 0, m = this.map, std = p.mapping === 'standard' && !m;
    const of = (q, lo) => { if (!q) return 0; const v = p[q.type][q.i]; return clamp(((q.type === 'buttons' ? v.value : v) - q.rest) / (q.full - q.rest || 1), lo, 1); };
    const x = std ? curve(p.axes[0] ?? 0) + (b(15) > .5) - (b(14) > .5) : curve(of(m?.steer, -1)), trig = v => v < .05 ? 0 : v;
    return { steer: clamp(x, -1, 1), gas: trig(std ? b(7) : of(m?.gas, 0)), brake: trig(std ? b(6) : of(m?.brake, 0)) };
  }
  buzz(strong, weak, ms) {
    const p = this.pad; if (!this.rumbles || !this.active || !p) return;
    p.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak })?.catch?.(() => {});
  }
  focus(dx, dy) {
    const root = $('#fb:not([hidden])') ?? (this.setup ? $('#padmap') : $('#settings:not([hidden])') ? $('#settings') : !$('#sights').hidden ? $('#sights') : !$('#mid').hidden ? $('#mid') : $('#menu'));
    const all = [...root.querySelectorAll('button, a[href]')].filter(e => e.getClientRects().length && !e.closest('[hidden]'));
    let at = all.includes(document.activeElement) ? document.activeElement : null;
    if (!at) at = all.find(e => e.id === 'start' || e.id === 'b1') ?? all[0];
    else if (dx || dy) {
      const mid = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [x, y] = mid(at);
      at = all.filter(e => e !== at).map(e => { const [a, c] = mid(e), along = (a - x) * dx + (c - y) * dy, side = Math.abs((a - x) * dy) + Math.abs((c - y) * dx); return { e, along, cost: along + side * 2 }; }).filter(q => q.along > 4).sort((q, r) => q.cost - r.cost)[0]?.e ?? at;
    }
    if (!at) return; document.querySelector('.pf')?.classList.remove('pf'); at.classList.add('pf'); at.focus(); at.scrollIntoView({ block: 'nearest', inline: 'nearest' }); return at;
  }
  back() { if ($('#fb:not([hidden])')) return $('#fbx').click(); if (this.setup) return this.close(); if ($('#settings:not([hidden])')) return $('#setclose').click(); if (!$('#sights').hidden) return $('#sightback').click(); if (this.o.mode() === 'pause') return this.o.resume(); if (this.o.mode() === 'done' || this.o.mode() === 'crash') $('#b3').click(); }
  poll() {
    const now = performance.now(); if (this.noteT && now > this.noteT) $('#padnote').hidden = true, this.noteT = 0;
    let p = this.pad; if (this.index !== null && (!p || p.id !== this.id)) { this.disconnect(); p = null; }
    if (!p) { const q = [...navigator.getGamepads?.() ?? []].find(q => q?.connected !== false && q); if (q) this.connect(q); return; }
    const down = p.buttons.map(b => b.pressed), was = this.prev, hit = i => down[i] && !was[i], fresh = down.some((v, i) => v && !was[i]); this.prev = down;
    if (this.setup) { if (hit(1)) this.close(); else this.learn(p); return; }
    const v = this.read(p), mode = this.o.mode(), driving = mode === 'race' || mode === 'count';
    if (fresh) this.o.press();
    if (mode !== this.was) this.was = mode, this.guard = now + 400;
    if (fresh || Math.abs(v.steer) > .2 || v.gas > .2 || v.brake > .2) { if (!this.active) this.active = true; }
    if (this.active && driving) { const k = this.key; this.o.drive(); k.axis = v.steer; k.thr = v.gas; k.brk = v.brake; k.gas = v.gas > .05 ? 1 : 0; k.brake = v.brake > .05 ? 1 : 0; k.boost = down[0] ? 1 : 0; k.left = k.right = 0; }
    if (hit(9)) { if (driving) this.o.pause(); else if (mode === 'pause') this.o.resume(); return; }
    if (driving) { if (hit(3)) this.o.view(); this.nav = 0; }
    else {
      const x = p.mapping === 'standard' ? p.axes[0] ?? 0 : v.steer, y = p.mapping === 'standard' ? p.axes[1] ?? 0 : 0;
      const dx = down[14] || x < -.6 ? -1 : down[15] || x > .6 ? 1 : 0, dy = down[12] || y < -.6 ? -1 : down[13] || y > .6 ? 1 : 0;
      if (!dx && !dy) this.nav = 0; else if (now > this.nav) { this.nav = now + (this.nav ? 130 : 280); this.focus(dx, dy); }
      if (hit(0) && now >= this.guard) { const e = this.focus(0, 0); if (e && e === document.activeElement) e.click(); } else if (hit(1)) this.back();
    }
    const c = this.o.car();
    if (driving) { if (c.hits > this.hits || c.shake > .7 && this.shake <= .7) this.buzz(1, .8, 250), this.buzzAt = now + 250; else if (c.rail > .3 && now > this.buzzAt) this.buzz(0, .35, 120), this.buzzAt = now + 150; }
    this.hits = c.hits; this.shake = c.shake;
  }
}
