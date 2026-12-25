import * as THREE from 'three';

const CELL = 50;

export function clearer({ T, world, east, chains, windows, walls, skip }) {
  const grid = new Map(), key = (i, j) => i * 100003 + j;
  for (const c of chains) for (let i = 1; i < c.pts.length; i++) {
    const a = c.pts[i - 1], b = c.pts[i]; if (b.f & 2) continue;
    const k = key(Math.floor((a.x + b.x) / 2 / CELL), Math.floor((a.z + b.z) / 2 / CELL));
    (grid.get(k) ?? grid.set(k, []).get(k)).push([a.x, a.z, b.x - a.x, b.z - a.z, b.f & 4 ? 2.2 : 0]);
  }
  const P = {}, done = new WeakSet(), B = new THREE.Matrix4(), Z = new THREE.Matrix4().makeScale(0, 0, 0), V = new THREE.Vector3(), rel = new THREE.Matrix4();
  const onTrack = (x, z, pad) => {
    const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const [px, pz, dx, dz, w] of grid.get(key(a, b)) ?? []) {
      const t = Math.max(0, Math.min(1, ((x - px) * dx + (z - pz) * dz) / (dx * dx + dz * dz || 1)));
      if ((x - px - dx * t) ** 2 + (z - pz - dz * t) ** 2 < (8 + w + pad) ** 2) return true;
    }
    return false;
  };
  const inView = (x, z) => {
    if (!windows.length) return null;
    const n = T.near(x, z); if (n.dist > 200) return null;
    for (const w of windows) {
      if (n.s < w.s0 - 160 || n.s > w.s1 + 100) continue;
      T.pos(n.s, east ? T.axis(n.s) : 0, P); const d = (x - P.x) * Math.cos(P.h) + (z - P.z) * Math.sin(P.h);
      const q = w.pts.reduce((a, b) => Math.abs(b.s - n.s) < Math.abs(a.s - n.s) ? b : a);
      const edge = east ? d < 0 ? T.axis(n.s) + 1.5 : T.width(n.s) - T.axis(n.s) + 1.5 : d < 0 ? .4 : T.width(n.s) + 3;
      if (Math.sign(d) === Math.sign(q.lat) && Math.abs(d) > edge && Math.abs(d) < Math.abs(q.lat) + 6) return { s: n.s, y: P.y };
    }
    return null;
  };
  let marks = [];
  const spared = (x, z) => { const s = T.near(x, z).s; return marks.some(q => Math.abs(q - s) < 150); };
  const near = o => { const i = Math.floor(o.x / CELL), j = Math.floor(o.z / CELL); for (let a = i - 16; a <= i + 16; a += 1) for (let b = j - 16; b <= j + 16; b += 1) if (grid.has(key(a, b))) return true; return false; };
  const local = (m, g) => { rel.identity(); for (let q = m; q && q !== g; q = q.parent) { q.updateMatrix(); rel.premultiply(q.matrix); } return rel; };

  const instances = (m, g, o) => {
    if (skip.has(m.material)) return;
    const geo = m.geometry; if (!geo.boundingBox) geo.computeBoundingBox();
    const box = geo.boundingBox, wide = Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z), base = local(m, g).clone();
    let cut = false;
    for (let i = 0; i < m.count; i++) {
      m.getMatrixAt(i, B); B.premultiply(base); const e = B.elements;
      const h = box.max.y * Math.hypot(e[4], e[5], e[6]); if (h < .7) continue;
      const x = e[12] + o.x, z = e[14] + o.z, r = wide * Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[8], e[9], e[10]));
      if ((onTrack(x, z, Math.min(9, r * .8)) || h > 1.2 && inView(x, z)) && !(m.material.emissiveMap && spared(x, z))) { m.setMatrixAt(i, Z); cut = true; }
    }
    if (cut) m.instanceMatrix.needsUpdate = true;
  };
  const solid = function* (m, g, o) {
    let n = 0;
    const wall = walls.has(m.material), land = !east && !!m.geometry.attributes.lw; const plants = m.material.alphaToCoverage || m.material.alphaTest > 0; if (!wall && !land && !plants && !m.material.emissiveMap) return;
    const geo = m.geometry, p = geo.attributes.position, mat = local(m, g).clone(), ix = geo.index;
    if (land) {
      for (let i = 0; i < p.count; i++) { if (++n % 64 === 0) yield; V.fromBufferAttribute(p, i).applyMatrix4(mat); const hit = inView(V.x + o.x, V.z + o.z); if (!hit) continue; const over = V.y + o.y - hit.y; if (over > -.2 && over < 4.5) p.setY(i, p.getY(i) - over - .2); }
      p.needsUpdate = true; return;
    }
    if (wall) {
      const back = mat.clone().invert();
      for (let i = 0; i < p.count; i++) { if (++n % 64 === 0) yield; V.fromBufferAttribute(p, i).applyMatrix4(mat); const hit = inView(V.x + o.x, V.z + o.z); if (!hit || V.y + o.y < hit.y + .6) continue; V.y = hit.y + .6 - o.y; V.applyMatrix4(back); p.setXYZ(i, V.x, V.y, V.z); }
      p.needsUpdate = true; return;
    }
    const count = ix ? ix.count : p.count, at = i => ix ? ix.getX(i) : i;
    const parts = geo.userData.parts, uv = geo.attributes.uv, felled = new Set();
    const stem = v => { const x = uv.getX(v), y = uv.getY(v); return x > .5 && x < .75 && y > .25 && y < .5; };
    const partOf = v => { let lo = 0, hi = parts.length - 1; while (lo < hi) { const m = lo + hi + 1 >> 1; if (parts[m] <= v) lo = m; else hi = m - 1; } return lo; };
    const drop = i => {
      if (ix) { ix.setX(i + 1, at(i)); ix.setX(i + 2, at(i)); ix.needsUpdate = true; }
      else { for (const k of [1, 2]) p.setXYZ(i + k, p.getX(i), p.getY(i), p.getZ(i)); p.needsUpdate = true; }
    };
    for (let i = 0; i < count; i += 3) {
      if (++n % 32 === 0) yield;
      let x = 0, z = 0, top = -1e9; for (let k = 0; k < 3; k++) { V.fromBufferAttribute(p, at(i + k)).applyMatrix4(mat); x += V.x / 3; z += V.z / 3; top = Math.max(top, V.y + o.y); }
      const track = onTrack(x + o.x, z + o.z, 0), hit = track ? null : inView(x + o.x, z + o.z);
      if (!track && (!hit || plants && top < hit.y + .7) || !plants && spared(x + o.x, z + o.z)) continue;
      if (parts && stem(at(i))) felled.add(partOf(at(i)));
      drop(i);
    }
    if (felled.size) for (let i = 0; i < count; i += 3) { if (++n % 256 === 0) yield; if (felled.has(partOf(at(i)))) drop(i); }
  };

  let wait = 0, job = null;
  return (dt, G) => {
    marks = (G.sights ?? []).map(q => q.s);
    if ((wait -= dt) > 0 || !grid.size) return;
    const start = performance.now(); wait = .2;
    const over = () => performance.now() - start > 6;
    while (job) { if (job.next().done) job = null; else if (over()) { wait = 0; return; } }
    for (const c of world.chunks.values()) {
      const meshes = []; c.g.traverse(m => { if (m.isMesh && !done.has(m)) meshes.push(m); });
      for (const m of meshes) {
        done.add(m); if (!near(c.o)) continue;
        if (m.isInstancedMesh) instances(m, c.g, c.o); else { job = solid(m, c.g, c.o); while (job) { if (job.next().done) job = null; else if (over()) { wait = 0; return; } } }
        if (over()) { wait = 0; return; }
      }
    }
  };
}
