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
