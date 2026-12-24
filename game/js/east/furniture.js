import * as THREE from 'three';
import { clamp, STAGES } from '../track.js';
import { M, tools } from '../world.js';

const unit = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), disc = new THREE.CircleGeometry(.27, 18);
export const LAMP_OFF = new THREE.Color('#2c0a0a'), LAMP_ON = new THREE.Color(1.4, 0, 0);
const cache = new Map(), board = (id, w, h, bg, draw) => { let m = cache.get(id); if (!m) { const p = tools.panel(w, h, bg, draw); m = [p.geometry, p.material]; m[1].map.needsUpdate = true; cache.set(id, m); } const mesh = new THREE.Mesh(...m); mesh.userData.shared = true; return mesh; };
const check = (() => { const t = tools.canvas(512, 64, (x, w, h) => { const c = h / 4; for (let r = 0; r < 4; r++) for (let e = 0; e < w / c; e++) { x.fillStyle = (r + e) % 2 ? '#141414' : '#f4f4ee'; x.fillRect(e * c, r * c, c, c); } }); return new THREE.MeshStandardMaterial({ map: t, roughness: .7, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }); })();

function roadside(world) {
  const lamps = new Map();
  world.lamps = n => { for (const list of lamps.values()) list.forEach((m, i) => m.color.copy(i < n ? LAMP_ON : LAMP_OFF)); };
  world.layers.push({
    build(q) {
      const { T, s0, s1, group, at, ground, inst, strip } = q, W = s => T.width(s), inside = s => s >= s0 && s < s1;
      const put = (m, s, d, y, back = 0) => { const p = at(s, d); m.position.set(p.x, p.y + y, p.z); m.rotation.set(0, -p.h + back, 0); group.add(m); return m; };
      const post = (s, d, h, t = .12) => inst(unit, M.steel, [[s, d, Math.min(ground(s, d), T.roadY(s)) - .3, t, T.roadY(s) - Math.min(ground(s, d), T.roadY(s)) + h + .3, t]]);
      for (const w of T.warn) if (inside(w.s) && !T.inTunnel(w.s)) {
        const d = W(w.s) + 1.55; post(w.s, d, 2);
        put(board(`w${w.dir}${w.v}`, 1.25, 1.55, '#f2b705', (x, a, h) => { x.strokeStyle = x.fillStyle = '#151515'; x.lineWidth = a * .11; x.lineCap = 'butt'; const k = w.dir, c = a / 2; x.beginPath(); x.moveTo(c - k * a * .18, h * .58); x.lineTo(c - k * a * .18, h * .34); x.quadraticCurveTo(c - k * a * .18, h * .14, c + k * a * .14, h * .2); x.stroke(); x.beginPath(); x.moveTo(c + k * a * .33, h * .22); x.lineTo(c + k * a * .08, h * .08); x.lineTo(c + k * a * .08, h * .34); x.fill(); tools.fit(x, String(w.v), c, h * .8, a - 90, h * .28, 900); }), w.s, d, 2.6);
      }
      STAGES.forEach((S, i) => {
        for (const [line, title, start] of [[S[0] + 50, `起點 START　${S[2]} → ${S[3]}`, true], [S[1], `終點 FINISH　${S[3]}`, false]]) {
          if (!inside(line)) continue; const w = W(line), y = T.roadY(line);
          strip(s => [[0, T.roadY(s) + .03], [w, T.roadY(s) + .03]], check, { a: line - (start ? .25 : 1.2), b: line + (start ? .25 : 1.2), uv: (s, d) => [d / 9, (s - line) / 2.4] });
          for (const d of [-1.5, w + 1.5]) inst(unit, M.steel, [[line, d, y - .6, .3, 7.6, .3]], true);
          inst(unit, M.steel, [[line, w / 2, y + 6.7, w + 3.3, .22, .22], [line, w / 2, y + 5.5, w + 3.3, .14, .14]], true);
          put(board('b' + title, Math.min(10, w + 1), 1.05, start ? '#00693e' : '#b8231c', (x, a, h) => tools.fit(x, title, a / 2, h * .54, a - 60, h * .6, 900)), line - .2, w / 2, 6.15);
          if (!start) continue;
          const bar = new THREE.Mesh(new THREE.BoxGeometry(5.4, .75, .2), new THREE.MeshStandardMaterial({ color: '#14161a', roughness: .5 })); put(bar, line - .25, w / 2, 4.95);
          lamps.set(q.i + ':' + i, [-2, -1, 0, 1, 2].map(k => { const m = new THREE.MeshBasicMaterial({ color: LAMP_OFF, toneMapped: false }); put(new THREE.Mesh(disc, m), line - .4, w / 2 + k * 1.05, 4.95); return m; }));
          for (let n = 0; n < 6; n++) { const s = S[0] + 8 * n + 2.6, d = T.axis(s) + (n % 2 ? 2.1 : -2.1); if (inside(s)) strip(v => [[d - 1.3, T.roadY(v) + .03], [d + 1.3, T.roadY(v) + .03]], M.white, { a: s, b: s + .25 }); }
        }
      });
    },
    drop(q) { for (const k of lamps.keys()) if (k.startsWith(q.i + ':')) lamps.delete(k); },
  });
}
export const layers = [roadside];
