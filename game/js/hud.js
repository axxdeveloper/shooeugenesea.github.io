import * as THREE from 'three';
import { clamp } from './track.js';
import { RouteMap } from './routemap.js';
export const ME = { name: '你', tag: '你', color: '#2fe08a' };
const el = (t, c, p) => { const e = document.createElement(t); if (c) e.className = c; p?.append(e); return e; };
export const dist = m => { m = Math.abs(m); return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`; };
export class Standings {
  constructor(T, racers, course) { this.course = course;
    this.T = T; this.racers = racers; const root = document.querySelector('#hud'); this.box = document.querySelector('#board'); this.cv = document.querySelector('#radar'); this.map = new RouteMap(T, course, this.cv); this.side = document.querySelector('#near'); this.lay = el('div', '', root); this.lay.id = 'tags';
    this.rows = racers.map(() => { const r = el('li', '', this.box); r.p = el('b', '', r); r.c = el('i', '', r); r.n = el('span', '', r); r.g = el('em', '', r); return r; });
    for (const r of racers) if (!r.me) { r.tagEl = el('div', 'tag', this.lay); r.tagEl.style.setProperty('--c', r.color); r.tagEl.style.setProperty('--i', r.ink || '#fff'); r.tagEl.hidden = true; r.tagN = el('b', '', r.tagEl); r.tagD = el('span', '', r.tagEl); }
    this.v = new THREE.Vector3(); this.rects = []; this.rectAt = 0; addEventListener('resize', () => this.rectAt = 0);
  }
  order() { return this.racers.filter(r => r.me || r.on()).sort((a, b) => !!a.get().retired - !!b.get().retired || (a.get().ft || 1e9) - (b.get().ft || 1e9) || b.get().c - a.get().c || (a.me ? -1 : 1)); }
  place() { return 1 + this.order().findIndex(r => r.me); }
  board() {
    const o = this.order(), me = o.find(r => r.me).get(); this.rows.forEach((r, i) => { const q = o[i]; r.hidden = !q; if (!q) return; const s = q.get(); r.className = q.me ? 'me' : s.retired ? 'out' : ''; r.p.textContent = i + 1; r.c.style.background = q.color; r.n.textContent = q.name + (s.pit ? '・站內' : ''); r.g.textContent = q.me ? (o.length > 1 ? `${i + 1}/${o.length}` : '') : s.retired ? '退賽' : (s.c >= me.c ? '前 ' : '後 ') + dist(s.c - me.c); });
    this.box.hidden = o.length < 2;
  }
  radar(G) { this.map.draw(G, this.order()); this.dots = this.map.dots; }
  tags(G, cam, w, h) {
    const o = this.order(), me = o.find(r => r.me).get(), back = o.filter(r => !r.me && !r.get().via === !me.via && r.get().c <= me.c + 4 && me.c - r.get().c < 60).sort((p, q) => q.get().c - p.get().c)[0], b = this.side; b.hidden = !back; if (back) { const q = back.get(), dd = q.d - me.d; b.style.setProperty('--c', back.color); b.textContent = `${dd < -1.6 ? '◀ 左後' : dd > 1.6 ? '右後 ▶' : '▼ 後方'} ${back.name} ${dist(q.c - me.c)}`; }
    const msg = document.querySelector('#msg.on'), key = (msg?.textContent ?? '') + b.textContent + b.hidden + document.body.classList.contains('rear') + G.mode + w + 'x' + h, now = performance.now();
    if (now > this.rectAt || key !== this.rectKey) { this.rectAt = now + 200; this.rectKey = key; const g = document.createRange(); this.rects = [...document.querySelectorAll('#time,#board,#next,#cue,#radar,#near,#speed,#pause,#touch.go div,#rearview.on'), ...(msg ? [msg.firstChild, msg.lastChild?.firstChild] : [])].map(e => { if (e?.nodeType !== 3) return e?.getBoundingClientRect(); g.selectNodeContents(e); return g.getBoundingClientRect(); }).filter(q => q?.width).map(q => [q.left - 4, q.top - 4, q.right + 4, q.bottom + 4]); }
    this.chips(G, cam, w, h, o, me, G.mode === 'count' || document.querySelector('#hud').hidden);
  }
  roadTop(G, cam, w, h) {
    const K = this.course, T = this.T, O = G.O, v = this.v, segs = []; let last;
    for (const dc of [4, 8, 12, 18, 26, 36, 50, 70, 95, 130, 180, 250, 350, 500, 700]) {
      const s = Math.min(G.s + dc, T.length - 1), pair = (G.br ? [G.br.d0 - 6.2, G.br.d0 + 6.2] : [-1.5, T.width(s) + 1.7]).map(d => { const p = K.pose(G, dc, d, {}); v.set(p.x - O.x, p.y - O.y, p.z - O.z).applyMatrix4(cam.matrixWorldInverse); if (v.z > -1) return null; v.applyMatrix4(cam.projectionMatrix); return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h]; });
      if (pair[0] && pair[1]) { segs.push(pair); if (last) segs.push([last[0], pair[0]], [last[1], pair[1]]); last = pair; } else last = null;
    }
    return (x0, x1) => { let top = h; for (const [a, b] of segs) { const [p, q] = a[0] < b[0] ? [a, b] : [b, a]; if (q[0] < x0 || p[0] > x1) continue; const at = x => q[0] - p[0] < 1e-6 ? Math.min(p[1], q[1]) : p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0]); top = Math.min(top, at(Math.max(x0, p[0])), at(Math.min(x1, q[0]))); } return top; };
  }
  chips(G, cam, w, h, o, me, off) {
    const now = performance.now(), used = [...this.rects], near = off ? [] : this.racers.filter(r => !r.me && r.on() && r.root.visible).map(r => ({ r, rel: r.get().c - me.c })).filter(q => q.rel > (q.r.shown ? 22 : 27) && q.rel < (q.r.shown ? 365 : 345)).sort((p, q) => p.rel - (p.r.shown ? 12 : 0) - q.rel + (q.r.shown ? 12 : 0)).slice(0, 2).sort((p, q) => p.rel - q.rel);
    const top = near.length ? this.roadTop(G, cam, w, h) : null, done = new Set();
    for (const { r, rel } of near) {
      const e = r.tagEl, v = this.v, root = r.root.position; v.set(root.x, root.y + 1.35, root.z).project(cam); const X = (v.x + 1) / 2 * w, roof = (1 - v.y) / 2 * h, far = v.z >= 1;
      const px = h / 2 / Math.tan(cam.fov * Math.PI / 360) / Math.max(1, root.distanceTo(cam.position)), named = px * 2 > (r.named ? 36 : 42), text = String(o.indexOf(r) + 1), name = '', k = text + name;
      r.named = named; if (e.key !== k) { e.key = k; r.tagN.textContent = text; r.tagD.textContent = name; e.hidden = false; e.w = e.offsetWidth; e.h = e.offsetHeight; e.hidden = !r.shown; }
      if (!e.w) { e.hidden = false; e.w = e.offsetWidth; e.h = e.offsetHeight; e.hidden = !r.shown; }
      const x0 = X - e.w / 2, bottom = Math.min(roof - 3, top(x0 - 2, x0 + e.w + 2) - 2), box = [x0, bottom - e.h, x0 + e.w, bottom];
      const fits = !far && box[0] >= 2 && box[2] <= w - 2 && box[1] >= 2 && roof - bottom < h * .16 && !used.some(u => box[0] < u[2] && box[2] > u[0] && box[1] < u[3] && box[3] > u[1]);
      if (!fits) { r.wait = now + 400; continue; }
      if (!r.shown && now < (r.wait || 0)) continue;
      used.push(box); done.add(r); e.style.transform = `translate(${x0.toFixed(1)}px,${(bottom - e.h).toFixed(1)}px)`;
    }
    for (const r of this.racers) if (!r.me) { const show = done.has(r); if (r.shown !== show) r.shown = show; r.tagEl.hidden = !show; }
  }
}
