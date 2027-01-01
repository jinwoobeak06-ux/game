// 툭 치면 굴러떨어지는 물건들. 모서리마다 바닥·벽·다른 물건을 재기 때문에 어디에도 파묻히지 않는다
// (각자 기기에서 따로 계산하고, 소리만 방장에게 알린다)
import * as T from './lib/three.js';
import { hyp, clamp, DEN } from './phys.js';
import { K } from './fx.js';

// 이름: [모델, 크기, 깨지나, 조각 색, 소리, 가벼움(1이면 툭 밀린다)]
export const KIND = {
  mug: ['mug', 1, 1, '#ffffff', 'cup', 1], plate: ['plate', 1, 1, '#ffffff', 'plate', 1], vase: ['vase', 1.6, 1, '#dfeaf6', 'vase', .8], trophy: ['trophy', 1.35, 0, '#f6cb52', 'metal', .75], globe: ['globe', 1, 0, '#4fa9e0', 'wood', .85], frame: ['frame', 1, 1, '#f6cb52', 'glass', 1], bottle: ['bottle', 1.12, 1, '#2fa36b', 'glass', 1],
  jar: ['jar', 1, 1, '#ffb347', 'glass', .95], jar2: ['jar2', 1, 1, '#a34a2a', 'glass', .95], milk: ['cereal', 1.45, 0, '#ffd23a', 'box', .9], bowl: ['bowl', 1, 1, '#3f9df0', 'plate', 1], cup: ['cup', 1, 1, '#ff9fb6', 'cup', 1], soap: ['soap', 1, 0, '#a6f0d2', 'soap', 1], duck2: ['duck', .5, 0, '#ffd92e', 'duck', 1], box: ['crate', 1.1, 0, '#d3a66c', 'box', .6], ball: ['bigball', 1, 0, '#8f5bd6', 'ball', .9], bucket: ['bucket', 1.2, 0, '#2fc79c', 'bucket', .85],
};
const GR = 25, TAU = Math.PI * 2, HS = [.34, .48, .62], SH = {}, OPT = { ball: { e: .62, mu: .5, roll: .35 }, duck2: { e: .42, mu: .5 }, soap: { e: .12, mu: .07 }, bucket: { e: .3, mu: .4 } };

// 모델에서 몸통 상자와, 바깥으로 가장 튀어나온 꼭짓점들을 뽑는다
function shape(geo, key, s, ball) {
  if (SH[key + s]) return SH[key + s]; const P = geo.attributes.position, b = geo.boundingBox, hx = (b.max.x - b.min.x) / 2 * s, hy = (b.max.y - b.min.y) / 2 * s, hz = (b.max.z - b.min.z) / 2 * s, mx = (b.max.x + b.min.x) / 2 * s, my = (b.max.y + b.min.y) / 2 * s, mz = (b.max.z + b.min.z) / 2 * s, cy = my - (ball ? 0 : hy * .1), H = []; let R = ball ? hx : 0;
  if (!ball) {                                       // 사방 220방향에서 1cm도 안 어긋날 때까지 꼭짓점을 고른다
    const D = [], N = 220; for (let i = 0; i < N; i++) { const y = 1 - (i + .5) * 2 / N, r = Math.sqrt(1 - y * y), a = i * 2.39996323; let v = -1e9, k = 0; const dx = Math.cos(a) * r, dz = Math.sin(a) * r; for (let j = 0; j < P.count; j++) { const q = P.getX(j) * dx + P.getY(j) * y + P.getZ(j) * dz; if (q > v) { v = q; k = j; } } D.push([dx, y, dz, v, -1e9, k]); }
    for (let n = 0; n < 72; n++) { let w = null, g = .009 / s; for (const d of D) if (d[3] - d[4] > g) { g = d[3] - d[4]; w = d; } if (!w) break; const x = P.getX(w[5]), y = P.getY(w[5]), z = P.getZ(w[5]); for (const d of D) d[4] = Math.max(d[4], x * d[0] + y * d[1] + z * d[2]); H.push(x * s - mx, y * s - cy, z * s - mz); R = Math.max(R, hyp(x * s - mx, y * s - cy, z * s - mz)); }
  }
  const I = ball ? Array(3).fill(1 / (.55 * hx * hx)) : [3 / (hy * hy + hz * hz + .01), 3 / (hx * hx + hz * hz + .01), 3 / (hx * hx + hy * hy + .01)]; return SH[key + s] = { H, R, hx, hy, hz, mx, cy, mz, oy: my - cy, I, ball: ball ? hx : 0, w: Math.max(hx, hz) };
}

export class Props {
  constructor(view, ph, marks, fixed = []) {
    this.v = view; this.ph = ph; this.g = new T.Group(); view.s.add(this.g); this.C = []; this.h = {};
    this.L = marks.map((m, i) => { const k = KIND[m.n], o = view.thing(k[0], k[1]), s = shape(view.geo[k[0]], k[0], k[1], m.n === 'ball'), p = { i, n: m.n, k, o, s, room: m.room, hr: m.room, home: [m.x, m.y, m.z, m.n === 'frame' ? (m.room === 'L' ? Math.PI / 2 : 0) : (i * 2.4) % TAU], q: [0, 0, 0, 1], m: new Array(9).fill(0), e: .22, mu: .45, roll: 1.4, ...OPT[m.n] }; p.box = { k: 'p', tag: 'prop', pr: p, y0: 0, y1: 0 }; this.g.add(o); this.reset1(p); return p; });
    // 아령·프라이팬처럼 꼼짝 않는 것들
    this.F = fixed.map(o => { const n = o.key, s = shape(o.geometry, n, o.scale.x), p = { n, o, s, fix: 1, q: [0, 0, 0, 1], m: new Array(9).fill(0), st: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, k: [n, 1, 0, '', 'metal', 0] }; p.box = { k: 'p', tag: 'prop', pr: p, y0: 0, y1: 0 }; this.place(p, o.position.x, o.position.y, o.position.z, o.rotation.y); return p; }); this.A = [...this.L, ...this.F]; ph.dyn = this;
  }
  dispose() { if (this.ph.dyn === this) this.ph.dyn = null; this.g.removeFromParent(); }
  reset() { for (const p of this.L) this.reset1(p); }
  reset1(p) { p.room = p.hr; p.in = 0; p.o.visible = true; p.quiet = 1; p.by = null; this.place(p, ...p.home); this.pose(p); }
  // 바닥 자리(x,y,z)에 세워 둔다
  place(p, x, y, z, ry = 0) { const s = p.s, c = Math.cos(ry), n = Math.sin(ry); p.X = x + s.mx * c + s.mz * n; p.Y = y + s.cy; p.Z = z - s.mx * n + s.mz * c; p.q[0] = p.q[2] = 0; p.q[1] = Math.sin(ry / 2); p.q[3] = Math.cos(ry / 2); p.vx = p.vy = p.vz = p.wx = p.wy = p.wz = 0; p.st = 0; p.still = 0; this.spin(p); }
  spin(p) { const [x, y, z, w] = p.q, m = p.m, s = p.s; m[0] = 1 - 2 * (y * y + z * z); m[1] = 2 * (x * y - w * z); m[2] = 2 * (x * z + w * y); m[3] = 2 * (x * y + w * z); m[4] = 1 - 2 * (x * x + z * z); m[5] = 2 * (y * z - w * x); m[6] = 2 * (x * z - w * y); m[7] = 2 * (y * z + w * x); m[8] = 1 - 2 * (x * x + y * y); let lo = 0, hi = 0; if (s.ball) { hi = s.ball; lo = -hi; } else for (let i = 0; i < s.H.length; i += 3) { const v = m[3] * s.H[i] + m[4] * s.H[i + 1] + m[5] * s.H[i + 2]; if (v < lo) lo = v; else if (v > hi) hi = v; } p.top = p.Y + hi; p.low = p.Y + lo; p.box.y1 = p.top; p.box.y0 = p.low; p.x = p.X; p.y = Math.max(p.low, DEN); p.z = p.Z; }
  pose(p) { const s = p.s, m = p.m; p.o.position.set(p.X - m[0] * s.mx - m[1] * s.cy - m[2] * s.mz, p.Y - m[3] * s.mx - m[4] * s.cy - m[5] * s.mz, p.Z - m[6] * s.mx - m[7] * s.cy - m[8] * s.mz); p.o.quaternion.set(...p.q); }

  // ── 고양이 쪽에서 쓰는 것: 부딪히기, 딛고 서기
  // 세로로 선 고양이와 가장 가까운 점까지의 거리와 방향
  touch(p, x, y, z) {
    const s = p.s, m = p.m; let B = null; for (const h of HS) {
      const dx = x - p.X, dy = y + h - p.Y, dz = z - p.Z; if (s.ball) { const l = hyp(dx, dy, dz) || .001, d = l - s.ball; if (!B || d < B.d) B = { d, nx: dx / l, ny: dy / l, nz: dz / l }; continue; }
      const a = m[0] * dx + m[3] * dy + m[6] * dz, b = m[1] * dx + m[4] * dy + m[7] * dz - s.oy, c = m[2] * dx + m[5] * dy + m[8] * dz; let ea = a - clamp(a, -s.hx, s.hx), eb = b - clamp(b, -s.hy, s.hy), ec = c - clamp(c, -s.hz, s.hz), d = hyp(ea, eb, ec);
      if (d < 1e-4) { const f = [s.hx - Math.abs(a), s.hy - Math.abs(b), s.hz - Math.abs(c)], i = f.indexOf(Math.min(...f)); ea = i === 0 ? Math.sign(a) || 1 : 0; eb = i === 1 ? Math.sign(b) || 1 : 0; ec = i === 2 ? Math.sign(c) || 1 : 0; d = -f[i]; } else { ea /= d; eb /= d; ec /= d; }
      if (!B || d < B.d) B = { d, nx: m[0] * ea + m[1] * eb + m[2] * ec, ny: m[3] * ea + m[4] * eb + m[5] * ec, nz: m[6] * ea + m[7] * eb + m[8] * ec, y: y + h };
    } B.px = x - B.nx * B.d; B.pz = z - B.nz * B.d; B.py = (B.y ?? y + .45) - B.ny * B.d; return B;
  }
  push(b, h, step) {
    let hit = null; for (const p of this.A) { const R = p.s.R + b.r; if (p.st === 2 || p.in || Math.abs(b.x - p.X) > R || Math.abs(b.z - p.Z) > R || p.top <= b.y + step * .55 || p.low >= b.y + h) continue; const t = this.touch(p, b.x, b.y, b.z); if (t.d >= b.r || Math.abs(t.ny) > .74) continue; const l = hyp(t.nx, t.nz) || 1, nx = t.nx / l, nz = t.nz / l; b.x += nx * (b.r - t.d); b.z += nz * (b.r - t.d); hit = { o: p.box, nx, nz }; } return hit;
  }
  // (x,z) 자리에서 이 물건의 윗면 높이
  topAt(p, x, z) {
    const s = p.s, m = p.m, dx = x - p.X, dz = z - p.Z; if (s.ball) { const q = s.ball ** 2 - dx * dx - dz * dz; return q > s.ball ** 2 * .3 ? p.Y + Math.sqrt(q) : -99; } let t0 = -1e9, t1 = 1e9; const O = [m[0] * dx + m[6] * dz, m[1] * dx + m[7] * dz - s.oy, m[2] * dx + m[8] * dz], D = [m[3], m[4], m[5]], E = [s.hx, s.hy, s.hz];
    for (let i = 0; i < 3; i++) { if (Math.abs(D[i]) < 1e-6) { if (Math.abs(O[i]) > E[i]) return -99; continue; } let a = (-E[i] - O[i]) / D[i], b = (E[i] - O[i]) / D[i]; if (a > b) [a, b] = [b, a]; if (a > t0) t0 = a; if (b < t1) t1 = b; } return t0 > t1 ? -99 : p.Y + t1;
  }
  floor(x, z, y, r, up, g) { this.on = null; for (const p of this.A) { const R = p.s.R + r; if (p.st === 2 || p.in || Math.abs(x - p.X) > R || Math.abs(z - p.Z) > R || p.low > y + up) continue; for (let i = 0; i < 5; i++) { const t = this.topAt(p, x + (i === 1 ? r : i === 2 ? -r : 0) * .8, z + (i === 3 ? r : i === 4 ? -r : 0) * .8); if (t <= y + up + .02 && t > g) { g = t; this.on = p.box; } } } return g; }

  // ── 움직임
  wake(p) { if (p.fix || p.st === 2) return; if (p.st === 0) { p.st = 1; p.still = 0; for (const q of this.L) if (q !== p && q.st === 0 && hyp(q.X - p.X, q.Z - p.Z) < q.s.R + p.s.R && q.low > p.low + .1) { q.st = 1; q.still = 0; } } }
  // 한 점에 충격 주기
  hit(p, x, y, z, jx, jy, jz) { p.vx += jx; p.vy += jy; p.vz += jz; const m = p.m, I = p.s.I, tx = y * jz - z * jy, ty = z * jx - x * jz, tz = x * jy - y * jx, a = (m[0] * tx + m[3] * ty + m[6] * tz) * I[0], b = (m[1] * tx + m[4] * ty + m[7] * tz) * I[1], c = (m[2] * tx + m[5] * ty + m[8] * tz) * I[2]; p.wx += m[0] * a + m[1] * b + m[2] * c; p.wy += m[3] * a + m[4] * b + m[5] * c; p.wz += m[6] * a + m[7] * b + m[8] * c; }
  eff(p, x, y, z, nx, ny, nz) { const m = p.m, I = p.s.I, tx = y * nz - z * ny, ty = z * nx - x * nz, tz = x * ny - y * nx, a = (m[0] * tx + m[3] * ty + m[6] * tz) * I[0], b = (m[1] * tx + m[4] * ty + m[7] * tz) * I[1], c = (m[2] * tx + m[5] * ty + m[8] * tz) * I[2], u = m[0] * a + m[1] * b + m[2] * c, v = m[3] * a + m[4] * b + m[5] * c, w = m[6] * a + m[7] * b + m[8] * c; return 1 + (v * z - w * y) * nx + (w * x - u * z) * ny + (u * y - v * x) * nz; }
  con(x, y, z, nx, ny, nz, d, q = null) { this.C.push({ x, y, z, nx, ny, nz, d, q, j: 0 }); }
  move(p, h) {
    const s = p.s, ph = this.ph, C = this.C; C.length = 0; p.vy -= GR * h; p.X += p.vx * h; p.Y += p.vy * h; p.Z += p.vz * h; const w = hyp(p.wx, p.wy, p.wz); if (w > 24) { const k = 24 / w; p.wx *= k; p.wy *= k; p.wz *= k; }
    const q = p.q, [a, b, c, d] = q, u = p.wx * h / 2, v = p.wy * h / 2, t = p.wz * h / 2; q[0] = a + u * d + v * c - t * b; q[1] = b + v * d + t * a - u * c; q[2] = c + t * d + u * b - v * a; q[3] = d - u * a - v * b - t * c; const n = 1 / Math.hypot(...q); for (let i = 0; i < 4; i++) q[i] *= n; this.spin(p); if (p.Y < -.28 && p.X > -.6) p.in = 1;
    const R = s.R + .05, N = ph.near(p.X - R, p.Z - R, p.X + R, p.Z + R).filter(o => o.s && o.y0 < p.Y + R && o.y1 > p.Y - R), G = this.A.filter(o => o !== p && o.st !== 2 && !o.in && Math.abs(o.X - p.X) < R + o.s.R && Math.abs(o.Z - p.Z) < R + o.s.R && Math.abs(o.Y - p.Y) < R + o.s.R), base = (x, z) => p.in ? DEN : x < -.7 || s.w < .5 ? ph.base(x, z) : ph.rug(x, z);
    if (s.ball) this.round(p, N, G, base); else for (let i = 0; i < s.H.length; i += 3) {
      const m = p.m, A = s.H[i], B = s.H[i + 1], D = s.H[i + 2], x = m[0] * A + m[1] * B + m[2] * D, y = m[3] * A + m[4] * B + m[5] * D, z = m[6] * A + m[7] * B + m[8] * D, X = p.X + x, Y = p.Y + y, Z = p.Z + z, g = base(X, Z); if (Y < g) this.con(x, y, z, 0, 1, 0, g - Y);
      for (const o of N) { const top = ph.top(o, X, Z), bot = ph.bot(o, X, Z); if (Y >= top || Y <= bot) continue; let e, nx, nz; if (o.k === 'c') { const l = hyp(X - o.x, Z - o.z) || .001; if (l >= o.r) continue; e = o.r - l; nx = (X - o.x) / l; nz = (Z - o.z) / l; } else { if (X <= o.x0 || X >= o.x1 || Z <= o.z0 || Z >= o.z1) continue; const f = [X - o.x0, o.x1 - X, Z - o.z0, o.z1 - Z]; e = Math.min(...f); const k = f.indexOf(e); nx = k === 0 ? -1 : k === 1 ? 1 : 0; nz = k === 2 ? -1 : k === 3 ? 1 : 0; } if (top - Y <= e || top - Y < .15) this.con(x, y, z, 0, 1, 0, top - Y); else if (Y - bot < e && bot > .3) this.con(x, y, z, 0, -1, 0, Y - bot); else this.con(x, y, z, nx, 0, nz, e); }
      for (const o of G) this.inside(p, o, x, y, z, X, Y, Z);
    }
    if (!C.length) { p.still = 0; return; }
    // 파고든 만큼 바로 밀어낸다: 화면에서 절대 겹쳐 보이지 않게
    let up = 0, dn = 0, W = null; for (const k of C) { if (k.ny > .7) up = Math.max(up, k.d / k.ny); else if (k.ny < -.7) dn = Math.max(dn, k.d); else if (!W || k.d > W.d) W = k; } if (W) { p.X += W.nx * W.d; p.Z += W.nz * W.d; if (W.ny) p.Y += W.ny * W.d; } p.Y += up > 0 ? up : -dn;
    let hv = 0; for (const k of C) { k.K = this.eff(p, k.x, k.y, k.z, k.nx, k.ny, k.nz); const vn = this.vn(p, k); if (-vn > hv) hv = -vn; k.b = vn < -1.4 ? -vn * p.e : 0; if (k.q && !k.q.fix && vn < -1) { this.wake(k.q); const J = -vn / k.K * .45; k.q.vx -= k.nx * J; k.q.vy -= Math.min(0, k.ny * J); k.q.vz -= k.nz * J; k.q.by = p.by; } } p.hv = Math.max(p.hv || 0, hv);
    for (let it = 0; it < 4; it++) for (const k of C) {
      const vn = this.vn(p, k), j0 = k.j; k.j = Math.max(0, j0 + (k.b - vn) / k.K); const J = k.j - j0; if (J) this.hit(p, k.x, k.y, k.z, k.nx * J, k.ny * J, k.nz * J); if (k.j <= 0 || it < 2) continue; const x = p.vx + p.wy * k.z - p.wz * k.y, y = p.vy + p.wz * k.x - p.wx * k.z, z = p.vz + p.wx * k.y - p.wy * k.x, n2 = x * k.nx + y * k.ny + z * k.nz, tx = x - n2 * k.nx, ty = y - n2 * k.ny, tz = z - n2 * k.nz, l = hyp(tx, ty, tz); if (l < 1e-4) continue; const f = Math.min(p.mu * k.j * .5, l / this.eff(p, k.x, k.y, k.z, tx / l, ty / l, tz / l)) / l; this.hit(p, k.x, k.y, k.z, -tx * f, -ty * f, -tz * f);
    }
    if (up > 0) { const f = Math.exp(-p.roll * h), g = Math.exp(-.5 * h); p.wx *= f; p.wy *= Math.exp(-3 * h); p.wz *= f; p.vx *= g; p.vz *= g; } this.spin(p);
    if (hyp(p.vx, p.vy, p.vz) < .22 && hyp(p.wx, p.wy, p.wz) < .55 && up > 0) p.still += h; else p.still = 0;
  }
  vn(p, k) { return (p.vx + p.wy * k.z - p.wz * k.y) * k.nx + (p.vy + p.wz * k.x - p.wx * k.z) * k.ny + (p.vz + p.wx * k.y - p.wy * k.x) * k.nz; }
  // 다른 물건 속에 들어간 꼭짓점
  inside(p, o, x, y, z, X, Y, Z) {
    const s = o.s, m = o.m, dx = X - o.X, dy = Y - o.Y, dz = Z - o.Z; if (s.ball) { const l = hyp(dx, dy, dz) || .001; if (l < s.ball) this.con(x, y, z, dx / l, dy / l, dz / l, s.ball - l, o); return; } const a = m[0] * dx + m[3] * dy + m[6] * dz, b = m[1] * dx + m[4] * dy + m[7] * dz - s.oy, c = m[2] * dx + m[5] * dy + m[8] * dz, fa = s.hx - Math.abs(a), fb = s.hy - Math.abs(b), fc = s.hz - Math.abs(c); if (fa <= 0 || fb <= 0 || fc <= 0) return;
    const i = fa <= fb && fa <= fc ? 0 : fb <= fc ? 1 : 2, g = Math.sign(i === 0 ? a : i === 1 ? b : c) || 1; this.con(x, y, z, m[i] * g, m[3 + i] * g, m[6 + i] * g, i === 0 ? fa : i === 1 ? fb : fc, o);
  }
  // 공은 둥글게
  round(p, N, G, base) {
    const r = p.s.ball, ph = this.ph, g = base(p.X, p.Z), add = (nx, ny, nz, d, q) => this.con(-nx * r, -ny * r, -nz * r, nx, ny, nz, d, q); if (p.Y - r < g) add(0, 1, 0, g - p.Y + r);
    for (const o of N) { const top = ph.top(o, p.X, p.Z), bot = ph.bot(o, p.X, p.Z); let cx, cz; if (o.k === 'c') { const l = hyp(p.X - o.x, p.Z - o.z) || .001, k = Math.min(1, o.r / l); cx = o.x + (p.X - o.x) * k; cz = o.z + (p.Z - o.z) * k; } else { cx = clamp(p.X, o.x0, o.x1); cz = clamp(p.Z, o.z0, o.z1); } const cy = clamp(p.Y, bot, top), x = p.X - cx, y = p.Y - cy, z = p.Z - cz, l = hyp(x, y, z); if (l >= r) continue; if (l > .001) add(x / l, y / l, z / l, r - l); else add(0, 1, 0, top - p.Y + r); }
    for (const o of G) { const s = o.s, m = o.m, dx = p.X - o.X, dy = p.Y - o.Y, dz = p.Z - o.Z; if (s.ball) { const l = hyp(dx, dy, dz) || .001; if (l < r + s.ball) add(dx / l, dy / l, dz / l, r + s.ball - l, o); continue; } const a = m[0] * dx + m[3] * dy + m[6] * dz, b = m[1] * dx + m[4] * dy + m[7] * dz - s.oy, c = m[2] * dx + m[5] * dy + m[8] * dz, ea = a - clamp(a, -s.hx, s.hx), eb = b - clamp(b, -s.hy, s.hy), ec = c - clamp(c, -s.hz, s.hz), l = hyp(ea, eb, ec); if (l >= r || l < .001) continue; add((m[0] * ea + m[1] * eb + m[2] * ec) / l, (m[3] * ea + m[4] * eb + m[5] * ec) / l, (m[6] * ea + m[7] * eb + m[8] * ec) / l, r - l, o); }
  }
  // 구멍이 나면 작은 건 빠지고 큰 건 튕겨 나간다. 쥐가 쿵 찍으면 들썩인다
  open(x, z) { for (const p of this.L) { const d = hyp(p.X - x, p.Z - z); if (p.st === 2 || p.in || p.low > .3 || d > 1 + p.s.w) continue; this.wake(p); if (p.s.w < .5 && d < .6) continue; const k = 3.2; p.vx += (p.X - x) / (d || 1) * k; p.vz += (p.Z - z) / (d || 1) * k; p.vy += 4.5; p.wx += (Math.random() - .5) * 6; p.wz += (Math.random() - .5) * 6; } }
  jolt(x, z, r, k = 1) { for (const p of this.L) { const d = hyp(p.X - x, p.Z - z); if (p.st === 2 || p.in || d > r) continue; const f = (1 - d / r) * k; this.wake(p); p.vy += 2 + 6 * f; p.wx += (Math.random() - .5) * 7 * f; p.wz += (Math.random() - .5) * 7 * f; p.vx += (p.X - x) / (d || 1) * 2.4 * f; p.vz += (p.Z - z) / (d || 1) * 2.4 * f; } }

  step(dt, cats, meId, mice, snd, noise) {
    const seen = this.v.world.seen, U = this.v.under; for (const p of this.L) {
      if (p.st === 2) continue; p.o.visible = U ? !!p.in : !p.in && (!seen || seen.has(p.room) || p.st === 1); if (p.in && p.st === 0) continue; p.quiet += dt;
      // 고양이가 민다
      if (!p.in) for (const c of cats) {
        if (c.under || c.out || c.jail || Math.abs(c.x - p.X) > p.s.R + .5 || Math.abs(c.z - p.Z) > p.s.R + .5 || c.y > p.top || c.y + .95 < p.low) continue; const t = this.touch(p, c.x, c.y, c.z); if (t.d > .41) continue; if (t.ny > .74) { if (p.s.ball && (c.sp || 0) > .5) { this.wake(p); p.vx += (p.X - c.x) * 5 * dt; p.vz += (p.Z - c.z) * 5 * dt; } continue; }
        if (t.ny < -.74) { if (p.vy < -1) { this.wake(p); p.vy = -p.vy * .45; p.vx -= t.nx * 2 + (Math.random() - .5); p.vz -= t.nz * 2 + (Math.random() - .5); if (p.quiet > .3) { snd('tap', p, .9); p.quiet = 0; } } continue; }
        const l = hyp(t.nx, t.nz) || 1, dx = -t.nx / l, dz = -t.nz / l, x = t.px - p.X, y = t.py - p.Y, z = t.pz - p.Z, V = (c.vx || 0) * dx + (c.vz || 0) * dz, vr = V * (.75 + .4 * p.k[5]) - ((p.vx + p.wy * z - p.wz * y) * dx + (p.vz + p.wx * y - p.wy * x) * dz); if (t.d < .34 && p.st === 1) { p.X += dx * (.34 - t.d); p.Z += dz * (.34 - t.d); } if (vr < .5 || V < .4) continue;
        const was = p.st; this.wake(p); p.by = c.id; const J = vr / this.eff(p, x, y * .6, z, dx, 0, dz); this.hit(p, x, y * .6, z, dx * J, c.dash ? 2.4 : 0, dz * J); if ((was === 0 || vr > 3) && p.quiet > .35) { snd(p.n === 'ball' || p.n === 'duck2' ? p.k[4] : 'tap', p, clamp(vr / 7, .2, 1)); p.quiet = 0; }
      }
      // 쥐 발에 채이거나 밟힌다
      for (const m of mice) { if (m.y > 1.5 || m.st === 'sleep' || p.in || p.low > 1.2) continue; const dx = p.X - m.x, dz = p.Z - m.z, d = hyp(dx, dz) || .01, R = 1.15 + Math.min(p.s.R, 1.4) * .8; if (d > R) continue; const v = Math.abs(m.v || 0); if (v > .8) { if (p.k[2] && v > 4.5 && p.quiet > .05) { this.smash(p, snd); break; } if (p.st === 0 || p.quiet > .35) { snd(p.k[4], p, clamp(v / 7, .4, 1)); p.quiet = 0; this.wake(p); const f = (3.5 + v * 1.25) * (.6 + .5 * p.k[5]); p.vx = dx / d * f + Math.sin(m.yaw || 0) * v * .5; p.vz = dz / d * f + Math.cos(m.yaw || 0) * v * .5; p.vy = 2.5 + v * .55; p.wx = dz / d * v * 1.3; p.wz = -dx / d * v * 1.3; p.wy = (Math.random() - .5) * 8; p.by = null; } } else { this.wake(p); p.X = m.x + dx / d * (R + .02); p.Z = m.z + dz / d * (R + .02); } }
      if (p.st !== 1) continue; p.hv = 0; const n = Math.max(1, Math.ceil(dt / .0115)), mine = p.by === meId; for (let i = 0; i < n && p.st === 1; i++) this.move(p, dt / n);
      if (!(Math.abs(p.X) < 400 && p.Y > -9 && p.Y < 60)) { this.reset1(p); continue; }
      if (p.hv > 2.1) { if (p.k[2] && p.hv > 8.5) { this.smash(p, snd); if (mine) noise(p.X, p.Z, 26, 'crash'); continue; } if (p.quiet > .09) { snd(p.k[4], p, clamp(p.hv / 12, .16, 1)); if (mine && p.hv > 3.2) noise(p.X, p.Z, p.n === 'ball' ? 9 : clamp(p.hv * 1.7, 7, 22), 'crash'); if (p.hv > 4.5) this.v.puff(p.X, p.low, p.Z, 5, .7); } p.quiet = 0; }
      if (p.still > .3) { p.st = 0; p.vx = p.vy = p.vz = p.wx = p.wy = p.wz = 0; p.room = this.v.world.roomAt(p.X, p.Z) || p.room; } this.pose(p);
    }
  }
  smash(p, snd) {
    p.st = 2; p.o.visible = false; snd('smash', p, 1); const f = this.v.fx, c = p.k[3], ph = this.ph, y0 = Math.max(p.low, .02);
    f.burst(18, p.X, p.Y, p.Z, (u, R) => { const a = R() * TAU, v = 1.5 + R() * 4.5, vy = 2.5 + R() * 5, t = (vy + Math.sqrt(vy * vy + 44 * Math.max(.1, p.Y - y0))) / 22, fx = p.X + Math.cos(a) * v * t * .75, fz = p.Z + Math.sin(a) * v * t * .75; return { vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy, g: 22, fy: ph.floor(fx, fz, p.Y, .02, .05), c: u < .7 ? c : '#ffe9c4', s0: .16 + R() * .24, s1: .12, k: K.chip, L: 1.6 + R() * .8, r: R() * 6, vr: R() * 20 - 10, dr: .985 }; });
    this.v.puff(p.X, y0, p.Z, 8, 1.2); this.v.pop('와장창!', p.X, p.Y + 1, p.Z, 1.1);
  }
}
