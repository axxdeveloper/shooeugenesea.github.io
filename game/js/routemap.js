import { clamp, STAGES } from './track.js';
import { START_U } from './ramps.js';
import { placeAt } from './place.js';
const FONT = '"Barlow Condensed","Noto Sans TC","PingFang TC",sans-serif';
const short = s => s.replace(/(系統)?(交流道|轉接道)$/, '').replace(/(服務區|休息站)$/, '');
const hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const layer = (w, h, k) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); x.lineCap = x.lineJoin = 'round'; return [c, x]; };
const stroke = (x, pts, w, col) => { x.beginPath(); for (const p of pts) x.lineTo(p[0], p[1]); x.lineWidth = w; x.strokeStyle = col; x.stroke(); };
const fit = (pts, x0, y0, w, h, pad) => { let a = 1e18, b = 1e18, c = -1e18, d = -1e18; for (const [x, z] of pts) a = Math.min(a, x), b = Math.min(b, z), c = Math.max(c, x), d = Math.max(d, z); const z = Math.min((w - pad[0] - pad[2]) / (c - a || 1), (h - pad[1] - pad[3]) / (d - b || 1)), ox = x0 + pad[0] + (w - pad[0] - pad[2] - (c - a) * z) / 2 - a * z, oy = y0 + pad[1] + (h - pad[1] - pad[3] - (d - b) * z) / 2 - b * z; return (px, pz) => [ox + px * z, oy + pz * z]; };
const aspect = pts => { let a = 1e18, b = 1e18, c = -1e18, d = -1e18; for (const [x, z] of pts) a = Math.min(a, x), b = Math.min(b, z), c = Math.max(c, x), d = Math.max(d, z); return (c - a || 1) / (d - b || 1); };
export class RouteMap {
  constructor(T, course, cv) { this.T = T; this.K = course; this.cv = cv; this.x = cv.getContext('2d'); this.key = ''; this.Q = {}; }
  line(G) {
    const T = this.T, K = this.K, [on, off] = K.ramps, pts = [], Q = {}, add = (p, c) => pts.push([p.x, p.z, c]), mid = s => T.pos(s, T.axis?.(s) ?? T.width(s) / 2, Q);
    const from = G.full ? STAGES[0][0] : STAGES[G.stage][0], to = G.full ? STAGES.at(-1)[1] : STAGES[G.stage][1], a = on ? on.s1 : from, b = off ? off.s0 : to, step = clamp((b - a) / 1500, 15, 60);
    if (on) for (let u = START_U; u < on.L; u += 15) add(on.pos(u, 0, Q), on.s0 + K.off(on.s0) + u);
    for (let s = a; s < b; s += step) add(mid(s), K.of(s));
    if (off) for (let u = 0; ; u = Math.min(off.fin, u + 15)) { add(off.pos(u, 0, Q), off.s0 + K.off(off.s0) + u); if (u >= off.fin) break; } else add(mid(b), K.of(b));
    return { pts, from, to };
  }
  box(portrait, low) {
    const w = innerWidth, h = innerHeight;
    if (document.body.classList.contains('phone')) return portrait ? [Math.min(196, w - 180), 170] : [Math.min(230, w * .34), Math.min(220, h - (document.querySelector('#touch.manual') ? 208 : 142))];
    if (portrait) return [clamp(w - 202, 150, 196), Math.round(clamp(h * .178, 142, 150))];
    if (low) { const gap = (q, p, base) => Math.max(0, (parseFloat(getComputedStyle(q)[p]) || base) - base); return [clamp(w * .27, 170, 250), clamp(h - 222 - gap(this.cv, 'top', 8) - gap(document.querySelector('#speed'), 'bottom', 112), 122, 176)]; }
    return [clamp(w * .25, 270, 390), clamp(h * .46, 290, 440)];
  }
  build(G, key) {
    const T = this.T, cv = this.cv, k = Math.min(devicePixelRatio, 2), portrait = innerWidth <= 700 && innerHeight > innerWidth, low = innerHeight <= 640, small = portrait || low, L = this.line(G);
    this.all ??= (() => { const Q = {}, p = [], end = STAGES.at(-1)[1], a = STAGES[0][0]; for (let i = 0; i <= 600; i++) { const s = a + (end - a) * i / 600, q = T.pos(s, T.axis?.(s) ?? T.width(s) / 2, Q); p.push([q.x, q.z, s]); } return p; })();
    const [maxW, H] = this.box(portrait, low), side = G.full ? 0 : Math.round(clamp((H - 16) * aspect(this.all) + 14, small ? 30 : 46, small ? 50 : 76)), W = Math.round(side + clamp(H * aspect(L.pts) * 1.25, small ? G.full ? Math.min(188, maxW) - side : 110 : 190, maxW - side));
    cv.style.width = W + 'px'; cv.style.height = H + 'px'; cv.width = Math.round(W * k); cv.height = Math.round(H * k);
    const foot = small ? 31 : 43, M = H - foot; Object.assign(this, { W, H, M, foot, k, side, small, pts: L.pts, key, trailAt: 0, r: small ? 6 : 8 });
    const pad = small ? 13 : 20, m = this.map = fit(L.pts, side, 0, W - side, M, [pad, pad, pad, pad]), P = L.pts.map(([x, z, c]) => [...m(x, z), c]); this.P = P;
    const used = this.used = [];
    const [base, b] = layer(cv.width, cv.height, k), [trail, t] = layer(cv.width, cv.height, k), [top, x] = layer(cv.width, cv.height, k); this.base = base; this.trail = trail; this.top = top; this.t = t;
    stroke(b, P, small ? 7 : 9, '#04110b'); stroke(b, P, small ? 3.5 : 5, '#aeb9b3');
    if (G.took) stroke(b, P.filter((_, i) => L.pts[i][2] > 9300 && L.pts[i][2] < 43600), small ? 4 : 6, '#ffd23a');
    const size = small ? 11 : 14, road = P.filter((_, i) => i % 3 === 0);
    x.font = `700 ${size}px ${FONT}`; x.textBaseline = 'middle'; x.textAlign = 'center';
    const label = (p, text, col, must) => {
      const w = x.measureText(text).width / 2 + 2, h = size / 2 + 1, gap = small ? 9 : 12, at = [[w + gap, 0], [-w - gap, 0], [0, -h - gap], [0, h + gap], [w + gap, -h - gap], [-w - gap, h + gap], [w + gap, h + gap], [-w - gap, -h - gap], [w + gap * 2.5, 0], [-w - gap * 2.5, 0]].map(([u, v]) => [clamp(p[0] + u, side + w, W - w), clamp(p[1] + v, h, M - h)]);
      const free = q => !used.some(o => hit([q[0] - w, q[1] - h, q[0] + w, q[1] + h], o)), clear = q => !road.some(r => r[0] > q[0] - w - 2 && r[0] < q[0] + w + 2 && r[1] > q[1] - h - 2 && r[1] < q[1] + h + 2);
      const q = at.find(q => free(q) && clear(q)) ?? (must ? at.find(free) : null); if (!q) return;
      used.push([q[0] - w, q[1] - h, q[0] + w, q[1] + h]); x.lineWidth = 3.5; x.strokeStyle = '#04110be0'; x.strokeText(text, ...q); x.fillStyle = col; x.fillText(text, ...q);
    };
    const way = G.took && P[P.findIndex(q => q[2] > 17000)];
    const s0 = P[0], s1 = P.at(-1), n = small ? 4 : 6, areas = this.K.areas.filter(q => { const c = this.K.of(q.s0); return c > s0[2] && c < s1[2]; }).map(q => ({ q, p: m(...((o) => [o.x, o.z])(this.T.pos(q.s0 + (q.s1 - q.s0) / 2, this.T.width(q.s0) / 2, {}))) }));
    used.push([s0[0] - 6, s0[1] - 6, s0[0] + 6, s0[1] + 6], [s1[0] - 8, s1[1] - 8, s1[0] + 8, s1[1] + 8]); for (const { p } of areas) used.push([p[0] - 4, p[1] - 4, p[0] + 4, p[1] + 4]);
    const nameOf = i => STAGES[i]; label(s0, nameOf(G.full ? 0 : G.stage)[2], '#fff', true); label(s1, (G.full ? STAGES.at(-1) : nameOf(G.stage))[3], '#fff', true); if (way) label(way, '五楊高架', '#ffd23a', true);
    for (const { q, p } of areas) label(p, short(q.name), '#9cc8ff', !G.full);
    const seen = (G.sights ?? []).map(q => ({ q, c: this.K.of(q.s) })).filter(q => q.c > s0[2] + 200 && q.c < s1[2] - 200).map(({ q }) => ({ q, p: m(...(o => [o.x, o.z])(this.T.pos(q.s, this.T.width(q.s), {}))) }));
    for (const { p } of seen) { b.beginPath(); b.arc(p[0], p[1], small ? 2.5 : 3, 0, 7); b.fillStyle = '#ffd23a'; b.fill(); b.lineWidth = 1.2; b.strokeStyle = '#04110b'; b.stroke(); }
    if (!small) for (const { q, p } of seen) label(p, q.name, '#ffd23a');
    const names = new Set([nameOf(G.full ? 0 : G.stage)[2], (G.full ? STAGES.at(-1) : nameOf(G.stage))[3]].map(short)), ics = T.ic.filter(q => q[0] > L.from + (L.to - L.from) * .08 && q[0] < L.to - (L.to - L.from) * .08 && !/服務區|休息站/.test(q[1]));
    for (let i = 1, done = 0; i < n && done < n - 1; i++) { const want = L.from + (L.to - L.from) * i / n, near = ics.filter(q => !names.has(short(q[1]))).sort((u, v) => Math.abs(u[0] - want) - Math.abs(v[0] - want))[0]; if (!near || Math.abs(near[0] - want) > (L.to - L.from) / n) continue; names.add(short(near[1])); const q = T.pos(near[0], T.axis?.(near[0]) ?? T.width(near[0]) / 2, {}), p = m(q.x, q.z), before = used.length; label(p, short(near[1]), '#d4ddd7'); if (used.length > before) { done++; x.fillStyle = '#d4ddd7'; x.beginPath(); x.arc(p[0], p[1], 2, 0, 7); x.fill(); } }
    for (const { p } of areas) { x.beginPath(); x.arc(p[0], p[1], small ? 3.5 : 4.5, 0, 7); x.fillStyle = '#4f9dff'; x.fill(); x.lineWidth = 1.5; x.strokeStyle = '#fff'; x.stroke(); }
    x.beginPath(); x.arc(s0[0], s0[1], small ? 4 : 5, 0, 7); x.fillStyle = '#2fe08a'; x.fill(); x.lineWidth = 2; x.strokeStyle = '#fff'; x.stroke();
    const c = small ? 3.5 : 4.5; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#111' : '#fff'; x.fillRect(s1[0] + (i - 2) * c, s1[1] + (j - 2) * c, c, c); }
    if (side) {
      const im = this.inset = fit(this.all, 0, 0, side, M, [6, 8, 6, 8]), all = this.all.map(q => [...im(q[0], q[1]), q[2]]), now = all.filter(q => q[2] >= L.from - 400 && q[2] <= L.to + 400);
      b.fillStyle = '#0007'; b.fillRect(0, 0, side - 2, M); stroke(b, all, small ? 2.5 : 3, '#77867e'); stroke(b, now, small ? 6 : 8, '#ffd23a');
    } else this.inset = null;
  }
  mini(G, order) {
    const size = innerWidth > innerHeight && innerHeight >= 380 || innerHeight >= 700 ? 84 : 76, k = Math.min(devicePixelRatio, 2), cv = this.cv, key = ['mini', size, k, G.stage, G.full, this.K.on, this.K.ramps.length].join();
    if (key !== this.key) {
      const L = this.line(G); this.key = key; cv.style.width = cv.style.height = size + 'px'; cv.width = cv.height = Math.round(size * k);
      this.map = fit(L.pts, 0, 0, size, size, [9, 9, 9, 9]); this.P = L.pts.map(([x, z, c]) => [...this.map(x, z), c]); const [base, b] = layer(cv.width, cv.height, k); this.base = base;
      stroke(b, this.P, 6, '#04110b'); stroke(b, this.P, 3, '#aeb9b3'); const g = this.P.at(-1); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { b.fillStyle = (i + j) % 2 ? '#111' : '#fff'; b.fillRect(g[0] + (i - 2) * 2.5, g[1] + (j - 2) * 2.5, 2.5, 2.5); }
    }
    const x = this.x, me = order.find(r => r.me).get(), q = this.K.pose(me, 0, me.d, this.Q), [X, y] = this.map(q.x, q.z), run = this.P.filter(p => p[2] <= me.c);
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height); x.drawImage(this.base, 0, 0); x.setTransform(k, 0, 0, k, 0, 0); x.lineCap = x.lineJoin = 'round'; if (run.length > 1) stroke(x, run, 3, '#2fe08a');
    x.save(); x.translate(X, y); x.rotate(q.h); x.beginPath(); x.moveTo(0, -8); x.lineTo(6, 6); x.lineTo(0, 3); x.lineTo(-6, 6); x.closePath(); x.lineWidth = 3; x.strokeStyle = '#04110b'; x.stroke(); x.fillStyle = '#2fe08a'; x.fill(); x.restore();
    this.dots = [{ r: order.find(r => r.me), X, y, h: q.h }];
  }
  draw(G, order) {
    const cv = this.cv; if (!cv.offsetParent) return;
    const c = document.body.classList; if (c.contains('phone') && !c.contains('bigmap')) return this.mini(G, order);
    const key = [innerWidth, innerHeight, devicePixelRatio, G.stage, G.full, this.K.on, this.K.ramps.length, G.full ? 0 : this.K.areas.length].join(); if (key !== this.key) this.build(G, key);
    const { x, k, W, H, P, r: R, small } = this, K = this.K, Q = this.Q, me = order.find(r => r.me).get();
    let n = this.trailAt; if (n && P[n - 1][2] > me.c) { n = 0; this.t.clearRect(0, 0, W, H); } let e = n; while (e < P.length && P[e][2] <= me.c) e++; if (e > n) { stroke(this.t, P.slice(Math.max(0, n - 1), e), small ? 3.5 : 5, '#2fe08a'); this.trailAt = e; } else this.trailAt = n;
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height); x.drawImage(this.base, 0, 0); x.drawImage(this.trail, 0, 0); x.drawImage(this.top, 0, 0); x.setTransform(k, 0, 0, k, 0, 0); x.lineCap = x.lineJoin = 'round';
    const cars = order.map((r, i) => { const s = r.get(), q = K.pose(s, 0, s.d, Q), [X, y] = this.map(q.x, q.z); return { r, i, X, y, h: q.h }; }); this.dots = cars;
    x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const d of [...cars].reverse()) { if (d.r.me) continue; x.beginPath(); x.arc(d.X, d.y, R, 0, 7); x.fillStyle = d.r.color; x.fill(); x.lineWidth = 1.5; x.strokeStyle = '#fff'; x.stroke(); x.fillStyle = d.r.ink || '#fff'; x.font = `800 ${R * 1.7 | 0}px ${FONT}`; x.fillText(d.i + 1, d.X, d.y + .5); }
    const you = cars.find(d => d.r.me), a = R * 1.45;
    x.save(); x.translate(you.X, you.y); x.rotate(you.h + Math.atan2(me.vd || 0, Math.max(me.v, 12))); x.beginPath(); x.moveTo(0, -a); x.lineTo(a * .72, a * .75); x.lineTo(0, a * .38); x.lineTo(-a * .72, a * .75); x.closePath(); x.lineWidth = 3.5; x.strokeStyle = '#04110b'; x.stroke(); x.fillStyle = you.r.color; x.fill(); x.lineWidth = 1.5; x.strokeStyle = '#fff'; x.stroke(); x.restore();
    const groups = [], left = new Set(cars);
    for (const d of cars) { if (!left.delete(d)) continue; const g = [d]; for (let i = 0; i < g.length; i++) for (const o of left) if (Math.hypot(o.X - g[i].X, o.y - g[i].y) < R * 1.7) left.delete(o), g.push(o); if (g.length > 1) groups.push(g.sort((u, v) => u.i - v.i)); }
    this.chips = [];
    if (document.body.classList.contains('phone')) { x.font = `700 11px ${FONT}`; const taken = []; for (const d of cars) { let t = d.r.name; if (x.measureText(t).width > 66) { const c = [...t]; while (c.length > 1 && x.measureText(c.join('') + '…').width > 66) c.pop(); t = c.join('') + '…'; } const w = x.measureText(t).width + 2, at = [[d.X + R + 2, d.y - 6], [d.X - R - 2 - w, d.y - 6], [d.X - w / 2, d.y + R + 1], [d.X - w / 2, d.y - R - 13]].map(([u, v]) => [u, v, u + w, v + 12]), box = at.find(b => b[0] > this.side + 1 && b[2] < W - 1 && b[1] > 1 && b[3] < this.M - 1 && !taken.some(o => hit(b, o)) && !cars.some(o => o !== d && hit(b, [o.X - R, o.y - R, o.X + R, o.y + R]))); if (!box) continue; taken.push(box); x.lineWidth = 3; x.strokeStyle = '#04110b'; x.strokeText(t, box[0] + w / 2, box[1] + 6); x.fillStyle = d.r.me ? '#2fe08a' : '#fff'; x.fillText(t, box[0] + w / 2, box[1] + 6); } this.named = taken.length; }
    for (const g of groups) {
      const cw = small ? 11 : 15, ch = small ? 13 : 17, w = g.length * cw, cx = g.reduce((s, d) => s + d.X, 0) / g.length, cy = g.reduce((s, d) => s + d.y, 0) / g.length;
      const at = [1, 1.7, 2.6, 3.6].flatMap(f => [[cx + R * 2 * f, cy - ch / 2], [cx - R * 2 * f - w, cy - ch / 2], [cx - w / 2, cy - R * 2 * f - ch], [cx - w / 2, cy + R * 2 * f]]).map(([u, v]) => [clamp(u, this.side + 1, W - w - 1), clamp(v, 1, this.M - ch - 1)]);
      const q = at.find(([u, v]) => !cars.some(d => hit([u, v, u + w, v + ch], [d.X - R, d.y - R, d.X + R, d.y + R])) && !this.chips.some(o => hit([u, v, u + w, v + ch], o)) && !this.used.some(o => hit([u, v, u + w, v + ch], o))) ?? at.find(([u, v]) => !cars.some(d => hit([u, v, u + w, v + ch], [d.X - R, d.y - R, d.X + R, d.y + R]))) ?? at[0]; this.chips.push([q[0], q[1], q[0] + w, q[1] + ch]);
      stroke(x, [[cx, cy], [clamp(cx, q[0], q[0] + w), clamp(cy, q[1], q[1] + ch)]], 1.5, '#fff');
      x.fillStyle = '#04110b'; x.fillRect(q[0] - 1.5, q[1] - 1.5, w + 3, ch + 3); x.font = `800 ${small ? 11 : 15}px ${FONT}`;
      g.forEach((d, i) => { x.fillStyle = d.r.color; x.fillRect(q[0] + i * cw + .5, q[1], cw - 1, ch); x.fillStyle = d.r.ink || (d.r.me ? '#04110b' : '#fff'); x.fillText(d.i + 1, q[0] + i * cw + cw / 2, q[1] + ch / 2 + .5); if (d.r.me) { x.lineWidth = 1.5; x.strokeStyle = '#fff'; x.strokeRect(q[0] + i * cw, q[1] - .5, cw, ch + 1); } });
    }
    if (this.inset) { const q = K.pose(me, 0, me.d, Q), [X, y] = this.inset(q.x, q.z); x.beginPath(); x.arc(X, y, small ? 3 : 3.5, 0, 7); x.fillStyle = you.r.color; x.fill(); x.lineWidth = 1.5; x.strokeStyle = '#fff'; x.stroke(); }
    const total = Math.max(1, G.end - G.c0), run = clamp(me.c - G.c0, 0, total), place = placeAt(this.T, me.s, STAGES[G.full ? 0 : G.stage][2]), gone = `${G.full ? `第 ${G.stage + 1}/${STAGES.length} 段　` : ''}已跑 ${(run / 1000).toFixed(1)} / ${(total / 1000).toFixed(1)} km　${Math.floor(run / total * 100)}%`; this.text = [place, gone];
    x.fillStyle = '#04110bd8'; x.fillRect(0, this.M, W, this.foot); x.fillStyle = '#2fe08a'; x.fillRect(0, this.M, W * run / total, 2); x.textAlign = 'center';
    x.font = `700 ${small ? 14 : 19}px ${FONT}`; x.fillStyle = '#fff'; x.fillText(place, W / 2, this.M + (small ? 10 : 14), W - 8); x.font = `700 ${small ? 12 : 15}px ${FONT}`; x.fillStyle = '#cfe9da'; x.fillText(gone, W / 2, H - (small ? 8 : 11), W - 8);
  }
}
