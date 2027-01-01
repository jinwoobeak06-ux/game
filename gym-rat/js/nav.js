// 길찾기: 1칸 = 1단위. 쥐(큰 몸)와 컴퓨터 고양이(작은 몸)가 같이 쓴다
import { HW, HD } from './plan.js';
export class Nav {
  constructor(ph, r, lo, hi, cats = false) {
    this.W = HW; this.H = HD; const n = this.W * this.H; this.b = new Uint8Array(n); this.c = new Float32Array(n); this.cats = cats;
    for (let j = 0; j < this.H; j++) for (let i = 0; i < this.W; i++) { const x = i + .5, z = j + .5; let bad = false; for (const o of ph.near(x - r, z - r, x + r, z + r)) { if (o.tag === 'climb' || o.tag === 'cage' && cats) continue; if (cats && o.tag === 'mouseonly') continue; if (o.y1 > lo && o.y0 < hi && ph.over(o, x, z, r)) { bad = true; break; } } this.b[j * this.W + i] = bad ? 1 : 0; }
    for (let j = 0; j < this.H; j++) for (let i = 0; i < this.W; i++) { let k = 0; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) if (this.bad(i + u, j + v)) k += 1 / (1 + u * u + v * v); this.c[j * this.W + i] = 1 + k * (cats ? .05 : .28); }
    this.gs = new Float32Array(n); this.fr = new Int32Array(n); this.st = new Int32Array(n); this.q = 0;
  }
  bad(i, j) { return i < 0 || j < 0 || i >= this.W || j >= this.H || this.b[j * this.W + i] === 1; }
  ok(x, z) { return !this.bad(Math.floor(x), Math.floor(z)); }
  near(x, z, R = 9) { const i = Math.floor(x), j = Math.floor(z); if (!this.bad(i, j)) return [i, j]; let best = null, bd = 1e9; for (let r = 1; r <= R; r++) { for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) { if (Math.max(Math.abs(u), Math.abs(v)) !== r || this.bad(i + u, j + v)) continue; const d = (i + u + .5 - x) ** 2 + (j + v + .5 - z) ** 2; if (d < bd) { bd = d; best = [i + u, j + v]; } } if (best && r * r > bd) break; } return best; }
  clear(ax, az, bx, bz) { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / .4); for (let i = 0; i <= n; i++) { const t = n ? i / n : 0; if (!this.ok(ax + (bx - ax) * t, az + (bz - az) * t)) return false; } return true; }
  path(ax, az, bx, bz, danger = null) {
    const s = this.near(ax, az), e = this.near(bx, bz); if (!s || !e) return null; const W = this.W, S = s[1] * W + s[0], E = e[1] * W + e[0], q = ++this.q, H = [], g = this.gs, up = (k, f) => { let i = H.length; H.push([f, k]); while (i) { const p = (i - 1) >> 1; if (H[p][0] <= f) break; H[i] = H[p]; i = p; } H[i] = [f, k]; }, pop = () => { const r = H[0], x = H.pop(); if (H.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[c][0] >= x[0]) break; H[i] = H[c]; i = c; } H[i] = x; } return r[1]; };
    const h = k => { const dx = Math.abs(k % W - e[0]), dz = Math.abs((k / W | 0) - e[1]); return Math.max(dx, dz) + .414 * Math.min(dx, dz); }; g[S] = 0; this.st[S] = q; this.fr[S] = -1; up(S, h(S)); let ok = false, it = 0; const D = this.dn ||= new Int32Array(W * this.H);
    while (H.length && it++ < 9000) { const k = pop(); if (D[k] === q) continue; D[k] = q; if (k === E) { ok = true; break; } const i = k % W, j = k / W | 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { if (!u && !v || this.bad(i + u, j + v)) continue; if (u && v && (this.bad(i + u, j) || this.bad(i, j + v))) continue; const m = (j + v) * W + i + u; if (D[m] === q) continue; let c = this.c[m]; if (danger) c += danger(i + u + .5, j + v + .5); const f = g[k] + (u && v ? 1.414 : 1) * c; if (this.st[m] !== q || f < g[m]) { this.st[m] = q; g[m] = f; this.fr[m] = k; up(m, f + h(m)); } } }
    if (!ok) return null; const P = []; for (let k = E; k !== -1; k = this.fr[k]) P.push([k % W + .5, (k / W | 0) + .5]); P.reverse(); if (this.ok(bx, bz)) P.push([bx, bz]);
    const O = [P[0]]; let a = 0; while (a < P.length - 1) { let b = Math.min(P.length - 1, a + 26); while (b > a + 1 && !(this.clear(P[a][0], P[a][1], P[b][0], P[b][1]) && !danger)) b--; O.push(P[b]); a = b; } O.len = g[E]; return O;
  }
}
