import * as THREE from 'three';
export const REVERSE = { hold: .35, top: 20 / 3.6, acc: 3 };
export class Smoke {
  constructor(scene, n = 48) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, '#fff'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    this.list = Array.from({ length: n }, () => ({ l: 0, x: 0, y: 0, z: 0 })); this.at = new Float32Array(n * 3); const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(this.at, 3));
    this.points = new THREE.Points(geo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), color: '#d8d8d4', size: 1.3, transparent: true, opacity: .28, depthWrite: false })); this.points.frustumCulled = false; this.points.visible = false; scene.add(this.points); this.i = 0;
  }
  puff(p) { const q = this.list[this.i = (this.i + 1) % this.list.length]; Object.assign(q, { l: .55, x: p.x + (Math.random() - .5) * .4, y: p.y + .25, z: p.z + (Math.random() - .5) * .4 }); }
  update(dt, O) {
    let live = false;
    this.list.forEach((q, i) => { q.l -= dt; if (q.l > 0) { live = true; q.y += dt * 1.1; this.at.set([q.x - O.x, q.y - O.y, q.z - O.z], i * 3); } else this.at.set([0, -1e5, 0], i * 3); });
    this.points.visible = live; if (live) this.points.geometry.attributes.position.needsUpdate = true;
  }
}
export const demand = (ay, grip, braking) => Math.hypot(ay / grip, braking ? .88 : 0);
const ROUGH = { central: 1, wuling: 1, ali: 1, south: .8, suhua: .6, nine: .5, east: .5 };
export function makeFeel(G, T, route, calm, phone) {
  const k = () => calm ? 0 : phone() ? .6 : 1, spring = () => ({ p: 0, v: 0 }), side = spring(), fore = spring(), lift = spring(), W = 26;
  const kick = (q, a) => { q.v += a * W * 2.718; }, move = (q, dt) => { for (let left = Math.min(dt, .1); left > 0; left -= 1 / 240) { const h = Math.min(left, 1 / 240); q.v += (-W * W * q.p - 2 * W * q.v) * h; q.p += q.v * h; } return q.p; };
  let was = null, rest = 0, joint = 0;
  const api = {
    last: 0,
    update(dt, time, cam) {
      const s = G.s, bridge = !G.br && !!(T.onBridge?.(s) || G.via), shoulder = !G.br && !!T.width && (G.d > T.width(s) - .6 || G.d < .6);
      G.surface = shoulder ? 'shoulder' : bridge ? 'bridge' : ROUGH[route] ? 'rough' : 'smooth';
      const live = G.mode === 'race' || G.mode === 'crash', log = G.accident?.log.length ?? 0;
      let thump = 0;
      if (dt > 0 && live && was && Math.abs(s - was.s) < 8) {
        const dv = G.v - was.v, dl = (G.vd || 0) - was.vd, jump = Math.hypot(dv, dl), rise = (G.shake || 0) - was.shake, hit = log > was.log ? G.accident.log[log - 1].dv / 3.6 : 0;
        const size = Math.max((Math.max(jump, hit) - 1.5) / 12, rise > .25 ? rise / 2.4 : 0);
        if (size > .04 && (rest -= dt) <= 0) {
          const a = Math.min(1, size), back = hit || dv < -1 ? -1 : dv > 1 ? 1 : -1, across = jump > 1 ? dl / jump : 0;
          api.last = a; rest = .25; kick(side, -across * a * .11); kick(fore, back * a * .12 * (1 - .5 * Math.abs(across))); kick(lift, -a * .035);
        } else rest -= dt;
        if (bridge && !shoulder && Math.floor(s / 32) !== Math.floor(was.s / 32) && G.v > 8) { joint = Math.min(1, G.v / 45); thump = joint; }
      }
      was = dt > 0 || !was ? { s, v: G.v, vd: G.vd || 0, shake: G.shake || 0, log } : was;
      const x = move(side, dt), z = move(fore, dt), y = move(lift, dt), v = Math.min(1.1, G.v / 80), m = k();
      joint *= Math.exp(-dt * 18);
      const rough = G.mode !== 'race' ? 0 : shoulder ? .007 * Math.min(1, G.v / 25) : (ROUGH[route] ?? 0) * .0032 * v;
      const n = bumpy(time * (shoulder ? 61 : 43));
      if (cam && m) {
        cam.translateX(x * m); cam.translateY((y + n * rough - joint * .006) * m); cam.translateZ(-z * m);
        cam.rotateX((z * .28 + joint * .0035 + n * rough * .18) * m); cam.rotateZ((x * .3 + bumpy(time * 29 + 7) * rough * .12) * m);
      }
      return thump;
    },
  };
  return api;
}
const bumpy = s => .5 * Math.sin(s * 1.9) + .3 * Math.sin(s * .73 + 1.7) + .2 * Math.sin(s * 4.3 + .6);
