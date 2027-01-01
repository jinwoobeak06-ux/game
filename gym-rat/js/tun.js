// 땅굴 칸 지도와 땅속 움직임 (그림 없이 계산만)
import { rng, clamp } from './phys.js';
import { HW, HD, GATE } from './plan.js';
export const S = .5, X0 = -3, Z0 = -3, NX = (HW + 5) * 2, NZ = (HD + 6) * 2, CH = 26, TOP = -.42, FL = -2;
export class Tun {
  constructor(seed = 5) { this.d = new Uint8Array(NX * NZ); this.ver = 0; this.dirty = new Set(); this.rocks = []; const r = rng(seed); for (let i = 0; i < 34; i++) { const x = 6 + r() * (HW - 10), z = 3 + r() * (HD - 6); if (Math.abs(x - 2) < 5 && Math.abs(z - GATE) < 8) continue; this.rocks.push({ x, z, r: .9 + r() * 1.5, a: r() * 6 }); } this.reset(); }
  reset() { this.d.fill(0); this.carve(-1.6, GATE, 1.25); this.carve(-.3, GATE, 1.1); this.carve(.8, GATE, 1.0); for (let i = 0; i < Math.ceil(NX / CH); i++) for (let j = 0; j < Math.ceil(NZ / CH); j++) this.dirty.add(i * 100 + j); this.ver++; }
  at(x, z) { const u = clamp((x - X0) / S, 0, NX - 1.001), v = clamp((z - Z0) / S, 0, NZ - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, d = this.d, k = j * NX + i; return (d[k] * (1 - a) + d[k + 1] * a) * (1 - b) + (d[k + NX] * (1 - a) + d[k + NX + 1] * a) * b; }
  rock(x, z, r) { for (const o of this.rocks) { const d = Math.hypot(x - o.x, z - o.z); if (d < o.r + r) return { o, d, nx: (x - o.x) / (d || 1), nz: (z - o.z) / (d || 1), pen: o.r + r - d }; } return null; }
  mark(i0, j0, i1, j1) { for (let i = Math.floor((i0 - 1) / CH); i <= Math.floor((i1 + 1) / CH); i++) for (let j = Math.floor((j0 - 1) / CH); j <= Math.floor((j1 + 1) / CH); j++) if (i >= 0 && j >= 0) this.dirty.add(i * 100 + j); }
  // 둥글게 파낸다. 새로 판 칸 수를 돌려준다
  carve(x, z, r) { const ci = (x - X0) / S, cj = (z - Z0) / S, q = r / S + 1.6, i0 = Math.max(1, Math.floor(ci - q)), i1 = Math.min(NX - 2, Math.ceil(ci + q)), j0 = Math.max(1, Math.floor(cj - q)), j1 = Math.min(NZ - 2, Math.ceil(cj + q)); let n = 0; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const v = clamp((r / S + .5 - Math.hypot(i - ci, j - cj)) * 150 + 128 - 75, 0, 255) | 0, k = j * NX + i; if (v > this.d[k]) { if (this.d[k] < 128 && v >= 128) n++; this.d[k] = v; } } if (n) { this.mark(i0, j0, i1, j1); this.ver++; } return n; }
  collapse(x, z, r) { const ci = (x - X0) / S, cj = (z - Z0) / S, q = r / S + 1, i0 = Math.max(6, Math.floor(ci - q)), i1 = Math.min(NX - 2, Math.ceil(ci + q)), j0 = Math.max(1, Math.floor(cj - q)), j1 = Math.min(NZ - 2, Math.ceil(cj + q)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const v = clamp((Math.hypot(i - ci, j - cj) - r / S) * 150 + 128, 0, 255) | 0, k = j * NX + i; if (v < this.d[k]) this.d[k] = v; } this.mark(i0, j0, i1, j1); this.ver++; }
  // 주고받기: 칸마다 1비트를 이어 센 길이로
  pack() { const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'; let s = '', run = 0, cur = 0; const put = n => { while (n >= 63) { let k = Math.min(62, Math.floor(n / 63)); s += '~' + A[k]; n -= k * 63; } s += A[n]; }; for (let k = 0; k < this.d.length; k++) { const v = this.d[k] >= 128 ? 1 : 0; if (v === cur) run++; else { put(run); cur = v; run = 1; } } put(run); return s; }
  unpack(s) {
    const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', B = this.bits ||= new Uint8Array(NX * NZ); let k = 0, cur = 0, n = 0; for (let i = 0; i < s.length; i++) { if (s[i] === '~') { n += 63 * A.indexOf(s[++i]); continue; } n += A.indexOf(s[i]); for (; n > 0 && k < B.length; n--) B[k++] = cur; n = 0; cur ^= 1; } while (k < B.length) B[k++] = 0;
    for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) { const q = j * NX + i, on = B[q] === 1; if (on === this.d[q] >= 128) continue; let c = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) c += B[q + v * NX + u]; this.d[q] = on ? 130 + c * 12 : Math.min(120, c * 16); this.mark(i, j, i, j); } this.ver++;
  }
}
// 땅속 움직임: 이미 판 길은 빠르게, 새 흙은 천천히
export function crawl(tn, m, dt, I) {
  let k = Math.min(1, Math.hypot(I.x, I.z)); if (m.stk > 0) { m.stk -= dt * (I.jump ? 5 : 1); k = 0; } const l = Math.hypot(I.x, I.z) || 1, dx = I.x / l, dz = I.z / l; let dig = false; m.cd = Math.max(0, m.cd - dt);
  if (k > .08) { m.face = Math.atan2(dx, dz); const f = tn.at(m.x + dx * .85, m.z + dz * .85), f2 = Math.min(tn.at(m.x + dx * .7 - dz * .4, m.z + dz * .7 + dx * .4), tn.at(m.x + dx * .7 + dz * .4, m.z + dz * .7 - dx * .4)); dig = Math.min(f, f2 + 60) < 150; }
  if (I.dash && m.cd <= 0 && !dig) { m.dsh = .30; m.cd = 1.3; m.say('dash'); } m.dsh -= dt;
  const q = 1 / (1 + .018 * (m.wt || 0)), v = (dig ? 3.3 : m.dsh > 0 ? 13 : 7.4) * q; m.vx += (dx * k * v - m.vx) * (1 - Math.exp(-14 * dt)); m.vz += (dz * k * v - m.vz) * (1 - Math.exp(-14 * dt));
  let x = m.x + m.vx * dt, z = m.z + m.vz * dt; const rk = tn.rock(x, z, .5); if (rk) { x += rk.nx * rk.pen; z += rk.nz * rk.pen; if (dig) dig = 2; } x = clamp(x, -2.4, HW - .8); z = clamp(z, .8, HD - .8); let nw = 0;
  if (dig === true && k > .08) nw = tn.carve(x + dx * .25, z + dz * .25, .92); else if (tn.at(x, z) < 128) { if (tn.at(x, m.z) >= 128) z = m.z; else if (tn.at(m.x, z) >= 128) x = m.x; else { x = m.x; z = m.z; } }
  m.x = x; m.z = z; m.y = FL; m.st = 'under'; m.sp = Math.hypot(m.vx, m.vz); m.dig = !!dig && k > .08; if (k > .1) { const d = ((m.face - m.yaw + Math.PI) % 6.283185307 + 6.283185307) % 6.283185307 - Math.PI; m.yaw += d * (1 - Math.exp(-12 * dt)); } return nw;
}
