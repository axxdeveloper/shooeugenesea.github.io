import * as THREE from 'three';

export const WARN = { brake: 1.5, slow: 16.7, range: 320, ttc: 4 };

export function makeWarn({ G, cars, same, sky }) {
  const geo = new THREE.BoxGeometry(.13, .08, .02), red = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, .08, .05) }), amber = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, .6, .03) }), amberNight = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, .9, .05) });
  const soft = document.createElement('canvas'); soft.width = soft.height = 64;
  { const x = soft.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgba(255,255,255,${(1 - i / 8) ** 2})`); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
  const map = new THREE.CanvasTexture(soft), glowMat = color => new THREE.SpriteMaterial({ map, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: .8 });
  const redGlow = glowMat(new THREE.Color(2, .05, .02)), amberGlow = glowMat(new THREE.Color(2, .8, .02)), whiteGlow = glowMat(new THREE.Color(2.6, 2.5, 2.1));
  const beams = c => [-1, 1].map(x => { const s = new THREE.Sprite(whiteGlow), b = c.g.userData.blink; s.position.set(x * (b ? b.x - .08 : .65), b ? b.y : .8, b ? b.zf - .1 : -(c.L || 5) / 2 - .1); c.g.add(s); return s; });
  const make = c => {
    const g = new THREE.Group(), pair = (mat, glow, y) => [-1, 1].map(x => { const m = new THREE.Mesh(geo, mat), s = new THREE.Sprite(glow), one = new THREE.Group(); if (mat !== red) one.add(m); one.add(s); const b = c.g.userData.blink; one.position.set(x * (b ? b.x : (c.W || 2) / 2 - .22), b ? b.y : y, b ? b.zr + .005 : (c.L || 5) / 2 + .09); g.add(one); return { one, s }; });
    const y = c.heavy ? 1.1 : .8; c.g.add(g); return { red: pair(red, redGlow, y), amber: pair(amber, amberGlow, y) };
  };
  return {
    step(dt) {
      for (const c of cars) {
        const was = c.pv ?? c.v; c.pv = c.v; if (c.haz > 0) c.haz -= dt, c.v = Math.max(0, c.v - 9 * dt);
        if (dt > 0 && (was - c.v) / dt > WARN.brake) c.lit = .5; else c.lit = (c.lit || 0) - dt;
        const f = c.g.userData.flash; if (f > 0 || c.beam) { const lit = f > 0 && f * 7 % 1 < .5, big = Math.max(1.3, Math.min(6, Math.abs(c.s - G.s) * .03)); for (const s of c.beam ??= beams(c)) s.visible = lit, s.scale.setScalar(big); }
        const e = c.s - G.s, ahead = c.dir > 0 && c.g.visible && e > 0 && e < WARN.range && same(c, G);
        const threat = ahead && G.mode === 'race' && Math.abs(c.d - G.d) < 2.4 && e < (G.v - c.v) * WARN.ttc;
        const brake = ahead && (c.lit > 0 || threat), hazard = ahead && (c.v < WARN.slow || c.haz > 0 || !!c.wreck);
        if (!c.warn && !brake && !hazard) continue;
        if (brake && c.last) c.last.brake = Math.max(c.last.brake, .1); const w = c.warn ??= make(c), on = G.t * 1.5 % 1 < .55, dark = sky.night > .25, far = Math.max(0, Math.min(1, (e - 40) / 20)), near = dark ? Math.max(.3, Math.min(2.4, e * .012)) : 0, size = near + (Math.max(.8, Math.min(5.5, e * .022)) - near) * far, grow = Math.max(1, Math.min(2.5, e / 40));
        for (const q of w.red) q.one.visible = brake, q.s.visible = dark, q.s.scale.setScalar(size);
        for (const q of w.amber) q.one.visible = hazard && on, q.s.visible = size > 0, q.s.scale.setScalar(size), q.one.children[0].material = dark ? amberNight : amber, q.one.children[0].scale.set(grow, grow, 1);
      }
    },
    reset() { for (const c of cars) if (c.warn) for (const q of [...c.warn.red, ...c.warn.amber]) q.one.visible = false; },
  };
}
