import { C } from './cfg.js';

const raw = await (await fetch(C?.DATA.relief ?? 'east/relief_east.bin')).blob(), buf = await new Response(raw.stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
const len = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len)));
export const [CX, CZ, CC, CNX, CNZ] = head.c;
export const [FC, N] = head.f;
const undelta = (off, count, row) => { const a = new Int16Array(buf.slice(off, off + count * 2)); for (let i = 0; i < count; i += row) for (let j = 1; j < row; j++) a[i + j] += a[i + j - 1]; return a; };
const coarse = undelta(4 + len, CNX * CNZ, CNX), fine = undelta(4 + len + CNX * CNZ * 2, head.t.length * N * N, N);
export const tiles = new Map(head.t.map(([i, j], k) => [(i + 4096) * 8192 + j + 4096, k * N * N]));
export const cAt = (i, j) => coarse[Math.max(0, Math.min(CNZ - 1, j)) * CNX + Math.max(0, Math.min(CNX - 1, i))];
export const coarseH = (x, z) => { const u = (x - CX) / CC, v = (z - CZ) / CC, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return (cAt(i, j) * (1 - a) + cAt(i + 1, j) * a) * (1 - b) + (cAt(i, j + 1) * (1 - a) + cAt(i + 1, j + 1) * a) * b; };
const fAt = (i, j) => { const ti = Math.floor(i / N), tj = Math.floor(j / N), k = tiles.get((ti + 4096) * 8192 + tj + 4096); return k === undefined ? coarseH(i * FC, j * FC) : fine[k + (j - tj * N) * N + i - ti * N]; };
if (!C) for (const [key, k] of tiles) { const ti = Math.floor(key / 8192) - 4096, tj = key % 8192 - 4096; for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) { const c = coarseH((ti * N + a) * FC, (tj * N + b) * FC); const x = (ti * N + a) * FC, z = (tj * N + b) * FC; if (c < 100 && (fine[k + b * N + a] - c > 200 || x > 26800 && x < 27700 && z > 39600 && z < 40400)) fine[k + b * N + a] = c; } }
if (!C) for (const [x, z, r, top] of [[27160, 86140, 260, 25]]) for (let i = Math.floor((x - r) / FC); i <= (x + r) / FC; i++) for (let j = Math.floor((z - r) / FC); j <= (z + r) / FC; j++) { const ti = Math.floor(i / N), tj = Math.floor(j / N), k = tiles.get((ti + 4096) * 8192 + tj + 4096); if (k !== undefined && Math.hypot(i * FC - x, j * FC - z) < r) { const o = k + (j - tj * N) * N + i - ti * N; fine[o] = Math.min(fine[o], top); } }
if (!C) for (const [x, z, r] of [[46048, 25957, 2500], [-805, 267305, 3500], [5306, 335053, 7500]]) for (let i = Math.floor((x - r - CX) / CC); i <= (x + r - CX) / CC; i++) for (let j = Math.floor((z - r - CZ) / CC); j <= (z + r - CZ) / CC; j++) if (i >= 0 && j >= 0 && i < CNX && j < CNZ && Math.hypot(CX + i * CC - x, CZ + j * CC - z) < r) coarse[j * CNX + i] = Math.min(coarse[j * CNX + i], -2);
export const height = (x, z) => { const u = x / FC, v = z / FC, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return (fAt(i, j) * (1 - a) + fAt(i + 1, j) * a) * (1 - b) + (fAt(i, j + 1) * (1 - a) + fAt(i + 1, j + 1) * a) * b; };
