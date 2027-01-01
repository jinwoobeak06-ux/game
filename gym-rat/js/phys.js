// 충돌과 고양이 몸놀림. 단위: 고양이 키 ≈ 1, 쥐 키 ≈ 9.4
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), hyp = Math.hypot;
export const turn = (a, b, t) => a + (((b - a + Math.PI) % 6.283185307 + 6.283185307) % 6.283185307 - Math.PI) * t, angd = (a, b) => ((b - a + Math.PI) % 6.283185307 + 6.283185307) % 6.283185307 - Math.PI;
export function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const DEN = -2, STEP = .46, CELL = 4;

export class Phys {
  constructor(cols, rugs = []) {
    this.rugs = rugs.map(q => q.length === 5 ? { x0: q[0], z0: q[1], x1: q[2], z1: q[3], y: q[4] } : { x: q[0], z: q[1], rx: q[2], rz: q[3], z0: q[4], z1: q[5], y: q[6] }); this.all = []; this.g = new Map(); this.q = 0; this.holes = []; this.water = null; this.dyn = null; this.mv = 0;
    for (const c of cols) {
      const [k, a, b, d, e, f, g, t] = c; let o;
      if (k === 'b') o = { k, x0: a, y0: b, z0: d, x1: e, y1: f, z1: g, tag: t || '' };
      else if (k === 'c') o = { k, x: a, z: d, r: e, y0: b, y1: f, x0: a - e, x1: a + e, z0: d - e, z1: d + e, tag: t || '' };
      else { const m = /^([xz])([\d.]+)(.*)$/.exec(t); o = { k, x0: a, ya: b, z0: d, x1: e, yb: f, z1: g, ax: m[1], th: +m[2], tag: m[3] || '', y0: Math.min(b, f) - +m[2], y1: Math.max(b, f) }; }
      this.add(o);
    }
  }
  add(o) { o.s = !/climb|mouseonly/.test(o.tag); o.n = 0; this.all.push(o); for (let i = Math.floor(o.x0 / CELL); i <= Math.floor(o.x1 / CELL); i++) for (let j = Math.floor(o.z0 / CELL); j <= Math.floor(o.z1 / CELL); j++) { const k = i * 1000 + j; let l = this.g.get(k); if (!l) this.g.set(k, l = []); l.push(o); } return o; }
  near(x0, z0, x1, z1) { const out = this.buf ||= []; out.length = 0; const q = ++this.q; for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) { const l = this.g.get(i * 1000 + j); if (l) for (const o of l) if (o.n !== q) { o.n = q; if (o.x1 >= x0 && o.x0 <= x1 && o.z1 >= z0 && o.z0 <= z1 && !o.off) out.push(o); } } return out; }
  top(o, x, z) { return o.k === 'r' ? lerp(o.ya, o.yb, clamp(o.ax === 'x' ? (x - o.x0) / (o.x1 - o.x0) : (z - o.z0) / (o.z1 - o.z0), 0, 1)) : o.y1; }
  bot(o, x, z) { return o.k === 'r' ? this.top(o, x, z) - o.th : o.y0; }
  // 바닥에 깔린 양탄자·매트·널빤지의 두께
  rug(x, z) { let y = 0; for (const o of this.rugs) if (o.y > y && z > o.z0 && z < o.z1 && (o.rx ? ((x - o.x) / o.rx) ** 2 + ((z - o.z) / o.rz) ** 2 < 1 : x > o.x0 && x < o.x1)) y = o.y; return y; }
  base(x, z) { if (x < -.7) return DEN + this.rug(x, z); for (const h of this.holes) if (!h.st && hyp(x - h.x, z - h.z) < .56) return DEN; return this.rug(x, z); }
  over(o, x, z, r) { if (o.k === 'c') return hyp(x - o.x, z - o.z) < o.r + r; const dx = x - clamp(x, o.x0, o.x1), dz = z - clamp(z, o.z0, o.z1); return dx * dx + dz * dz < r * r + 1e-6; }
  // 발밑 높이와 머리 위 높이
  floor(x, z, y, r, up = STEP) { let g = this.base(x, z), on = null; for (const o of this.near(x - r, z - r, x + r, z + r)) { if (!o.s || !this.over(o, x, z, r)) continue; const t = this.top(o, x, z); if (t <= y + up + .02 && t > g) { g = t; on = o; } } if (this.mv && this.dyn) { const t = this.dyn.floor(x, z, y, r, up, g); if (t > g) { g = t; on = this.dyn.on; } } this.on = on; return g; }
  ceil(x, z, y, r) { let c = 99; for (const o of this.near(x - r, z - r, x + r, z + r)) { if (!o.s || !this.over(o, x, z, r)) continue; const b = this.bot(o, x, z); if (b >= y && b < c) c = b; } return c; }
  // 벽 밀어내기. 고양이가 움직일 때(mv)는 굴러다니는 물건도 벽이 된다
  push(b, h, step = STEP) { let hit = this.wall(b, h, step); if (this.mv && this.dyn) { const q = this.dyn.push(b, h, step); if (q) hit = this.wall(b, h, step) || q; } return hit; }
  wall(b, h, step) {
    let hit = null; for (let it = 0; it < 3; it++) {
      let moved = false; for (const o of this.near(b.x - b.r, b.z - b.r, b.x + b.r, b.z + b.r)) {
        if (!o.s || o.tag === 'cage' && b.jail) continue; const t = this.top(o, b.x, b.z), u = this.bot(o, b.x, b.z); if (t <= b.y + step || u >= b.y + h) continue; let nx, nz, pen;
        if (o.k === 'c') { const dx = b.x - o.x, dz = b.z - o.z, d = hyp(dx, dz) || 1e-4; pen = o.r + b.r - d; if (pen <= 0) continue; nx = dx / d; nz = dz / d; }
        else { const cx = clamp(b.x, o.x0, o.x1), cz = clamp(b.z, o.z0, o.z1), dx = b.x - cx, dz = b.z - cz, d = hyp(dx, dz); if (d > 1e-5) { pen = b.r - d; if (pen <= 0) continue; nx = dx / d; nz = dz / d; } else { const a = [b.x - o.x0, o.x1 - b.x, b.z - o.z0, o.z1 - b.z], m = Math.min(...a), i = a.indexOf(m); nx = i === 0 ? -1 : i === 1 ? 1 : 0; nz = i === 2 ? -1 : i === 3 ? 1 : 0; pen = m + b.r; } }
        b.x += nx * pen; b.z += nz * pen; hit = { o, nx, nz }; moved = true;
      } if (!moved) break;
    } return hit;
  }
  free(x, z, y, r, h) { for (const o of this.near(x - r, z - r, x + r, z + r)) if (o.s && this.over(o, x, z, r) && this.top(o, x, z) > y + .06 && this.bot(o, x, z) < y + h) return false; return true; }
  climb(x, y, z, r) { for (const o of this.near(x - r, z - r, x + r, z + r)) if (o.tag === 'climb' && y + .75 > o.y0 && y + .35 < o.y1 && this.over(o, x, z, r)) return o; return null; }
  // 선분이 어디서 막히는지 (0..1), 카메라와 쥐의 눈에 쓴다
  ray(ax, ay, az, bx, by, bz, pad = 0, skip = null) {
    let best = 1; const dx = bx - ax, dy = by - ay, dz = bz - az;
    for (const o of this.near(Math.min(ax, bx) - pad, Math.min(az, bz) - pad, Math.max(ax, bx) + pad, Math.max(az, bz) + pad)) {
      if (!o.s || o.tag === 'cage' || skip?.(o)) continue; let t0 = 0, t1 = best, ok = true;
      const S = (p, d, lo, hi) => { if (Math.abs(d) < 1e-7) { if (p < lo || p > hi) ok = false; return; } let a = (lo - p) / d, c = (hi - p) / d; if (a > c) [a, c] = [c, a]; if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) ok = false; };
      S(ay, dy, o.y0 - pad, o.y1 + pad); if (!ok) continue; S(ax, dx, o.x0 - pad, o.x1 + pad); if (!ok) continue; S(az, dz, o.z0 - pad, o.z1 + pad); if (!ok) continue; if (t0 < best) best = t0;
    } return best;
  }
}

const RUN = 7.0, WALK = 2.5, G = 27;
// 봉투가 무거울수록 느려진다
export const slow = w => Math.max(.55, 1 / (1 + .020 * w));
// 고양이 한 마리의 움직임. in: {x,z(바라는 방향, 길이 0..1), jump, held, dash}
export class Mover {
  constructor(ph) { this.p = ph; this.x = -9; this.y = DEN; this.z = 48; this.vx = this.vy = this.vz = 0; this.r = .34; this.h = .92; this.yaw = 0; this.st = 'air'; this.cd = 0; this.coy = 0; this.buf = 0; this.ev = []; this.sp = 0; this.wt = 0; this.armed = 0; this.air = 0; this.stk = 0; }
  put(x, y, z, yaw = 0) { this.x = x; this.y = y; this.z = z; this.yaw = yaw; this.vx = this.vy = this.vz = 0; this.st = 'air'; this.man = null; this.cl = null; }
  say(k, a, b) { this.ev.push([k, a, b]); }
  step(dt, I) { this.p.mv = 1; try { this.go(dt, I); } finally { this.p.mv = 0; } }
  go(dt, I) {
    const p = this.p; this.cd = Math.max(0, this.cd - dt); this.buf = I.jump ? .13 : Math.max(0, this.buf - dt); let m = Math.min(1, hyp(I.x, I.z)); const dirx = m > .05 ? I.x / hyp(I.x, I.z) : 0, dirz = m > .05 ? I.z / hyp(I.x, I.z) : 0; if (m > .05) this.face = Math.atan2(dirx, dirz);
    if (this.stk > 0) { this.stk -= dt * (I.jump ? 5 : 1); m = 0; this.buf = 0; if (this.stk <= 0) this.say('free'); }
    if (this.man) return this.mantle(dt); if (this.cl) return this.climbing(dt, I, m, dirx, dirz);
    const wat = p.water, wet = wat && this.y < wat.y - .15 && this.y > .2 && ((this.x - wat.x) / (wat.w + .2)) ** 2 + ((this.z - wat.z) / (wat.d + .2)) ** 2 < 1;
    if (wet) { if (this.st !== 'swim') { this.say('splash', Math.abs(this.vy)); this.st = 'swim'; } this.y = damp(this.y, wat.y - .62, 9, dt); this.vy = 0; this.vx = damp(this.vx, dirx * m * 2.6, 5, dt); this.vz = damp(this.vz, dirz * m * 2.6, 5, dt); this.dj = 1; if (this.buf) { this.buf = 0; this.vy = 9.2; this.y = wat.y - .14; this.st = 'air'; this.say('jump'); } }
    else {
      if (this.st === 'swim') { this.st = 'air'; if (this.vy < 1) this.vy = 1; }
      const gr = this.st === 'ground', sl = slow(this.wt), top = RUN * sl * (this.armed ? .62 : 1), want = m < .55 ? Math.min(WALK, m * 5) : lerp(WALK + 1, top, (m - .55) / .45);
      if (I.dash && this.cd <= 0 && !this.armed && this.dsh <= 0 && this.stk <= 0) { const a = m > .05 ? this.face : this.yaw; this.dsh = .27; this.cd = 1.45; this.dx = Math.sin(a); this.dz = Math.cos(a); this.yaw = a; this.say('dash'); }
      if (this.dsh > 0) { this.dsh -= dt; const v = 12.8 * (.35 + .65 * sl); this.vx = this.dx * v; this.vz = this.dz * v; if (this.vy < 0) this.vy *= .4; }
      else { const k = gr ? (p.wet && this.y < .3 && this.x > 0 ? 2.6 : 13) : 4.2; this.vx = damp(this.vx, dirx * want * (m > 0 ? 1 : 0), k, dt); this.vz = damp(this.vz, dirz * want * (m > 0 ? 1 : 0), k, dt); }
      if (this.buf && (gr || this.coy > 0)) { this.buf = 0; this.coy = 0; this.vy = 9.7 * (.80 + .20 * sl); this.st = 'air'; this.air = 0; this.say('jump'); }
      else if (I.jump && !gr && this.dj && !this.nodj) { this.dj = 0; this.buf = 0; this.vy = 9.3 * (.78 + .22 * sl); this.air = 0; this.flip = .46; if (m > .3) { this.vx += (dirx * want - this.vx) * .7; this.vz += (dirz * want - this.vz) * .7; this.yaw = turn(this.yaw, this.face, .7); } this.say('djump'); }
      if (gr) this.dj = 1; if (this.flip > 0) this.flip -= dt;
      if (!gr) { this.vy -= (this.vy > 0 && !I.held ? 44 : this.vy < 0 ? 33 : G) * dt; this.vy = Math.max(this.vy, -26); }
    }
    // 가로 이동
    const bx = this.belt || 0, d = hyp(this.vx, this.vz + bx) * dt, n = Math.max(1, Math.ceil(d / .16)); let hit = null; for (let i = 0; i < n; i++) { this.x += this.vx * dt / n; this.z += (this.vz + bx) * dt / n; hit = p.push(this, this.h) || hit; }
    if (hit) { const v = this.vx * hit.nx + this.vz * hit.nz, q = hit.o.pr, k = q && !q.fix ? 1 - .9 * q.k[5] : 1; if (v < 0) { this.vx -= v * hit.nx * k; this.vz -= v * hit.nz * k; } }
    if (m > .2) this.yaw = turn(this.yaw, this.face, 1 - Math.exp(-14 * dt));
    // 매달려 오르기
    if (!this.armed && m > .25 && this.st !== 'swim' && this.stk <= 0) { const c = p.climb(this.x + dirx * .12, this.y, this.z + dirz * .12, this.r + .06); if (c && (this.st === 'air' && this.nocl <= 0 || this.st === 'ground' && this.nocl <= 0 && this.into(c, dirx, dirz))) { this.grab(c, dirx, dirz); return; } }
    this.nocl = Math.max(0, (this.nocl || 0) - dt);
    if (hit && m > .25 && !this.armed && (this.st === 'air' || this.buf) && this.dsh <= 0) { const o = hit.o, t = p.top(o, this.x, this.z), ix = this.x - hit.nx * .55, iz = this.z - hit.nz * .55; if (dirx * hit.nx + dirz * hit.nz < -.25 && t > this.y + .25 && t < this.y + 1.18) { const g = p.floor(ix, iz, t, .16, .3); if (g < t + .35 && p.free(ix, iz, g, .2, .85)) { this.man = { t: 0, x0: this.x, y0: this.y, z0: this.z, x1: ix, y1: g, z1: iz }; this.vx = this.vy = this.vz = 0; this.say('mantle'); return; } } }
    // 세로 이동
    if (this.st === 'swim') { this.sp = hyp(this.vx, this.vz); return; }
    const y0 = this.y, was = this.st === 'ground'; this.y += this.vy * dt; const g = p.floor(this.x, this.z, Math.max(y0, this.y), this.r * .62), on = p.on; this.onTag = on?.tag || ''; if (on?.pr?.s.ball) { this.vx += (this.x - on.pr.X) * 14 * dt; this.vz += (this.z - on.pr.Z) * 14 * dt; } this.belt = this.onTag === 'belt' && was ? p.beltv || 0 : 0;
    if (this.vy > 0) { const c = p.ceil(this.x, this.z, y0 + this.h - .15, this.r * .5); if (this.y + this.h > c) { this.y = c - this.h; this.vy = 0; } }
    if (this.y <= g || was && this.vy <= 0 && g > this.y - .34) {
      if (!was) { const v = -this.vy; if (this.onTag === 'bounce' && v > 5.5) { this.vy = I.held ? Math.min(15.5, v * 1.04 + 1.5) : Math.min(9, v * .6); this.y = g; this.say('boing', v); this.air = 0; this.dj = 1; this.flip = 0; return; } this.say('land', v, this.onTag); }
      this.y = was ? damp(this.y, g, 26, dt) : g; if (Math.abs(this.y - g) < .01) this.y = g; this.vy = 0; this.st = 'ground'; this.coy = .1; this.air = 0; this.flip = 0;
    } else { if (was) this.vy = Math.min(this.vy, 0); this.st = 'air'; this.coy = Math.max(0, this.coy - dt); this.air += dt; }
    this.sp = hyp(this.vx, this.vz);
  }
  into(c, dx, dz) { const cx = clamp(this.x, c.x0, c.x1), cz = clamp(this.z, c.z0, c.z1), ax = cx - this.x, az = cz - this.z, l = hyp(ax, az); return l < .02 || (ax * dx + az * dz) / l > .55; }
  grab(c, dx, dz) { this.cl = c; this.vx = this.vy = this.vz = 0; const w = c.x1 - c.x0, d = c.z1 - c.z0; let nx = 0, nz = 0; const lx = (this.x - (c.x0 + c.x1) / 2) / (w / 2 + .3), lz = (this.z - (c.z0 + c.z1) / 2) / (d / 2 + .3); if (Math.abs(lx) > Math.abs(lz)) nx = Math.sign(lx) || -Math.sign(dx) || 1; else nz = Math.sign(lz) || -Math.sign(dz) || 1; this.cn = { x: nx, z: nz }; this.st = 'climb'; this.y = Math.max(this.y, c.y0 - .55); this.say('grip'); this.air = 0; this.dj = 1; this.flip = 0; }
  climbing(dt, I, m, dx, dz) {
    const c = this.cl, n = this.cn, p = this.p, tx = n.x ? (n.x > 0 ? c.x1 : c.x0) + n.x * .10 : clamp(this.x, c.x0 + .2, Math.max(c.x0 + .2, c.x1 - .2)), tz = n.z ? (n.z > 0 ? c.z1 : c.z0) + n.z * .10 : clamp(this.z, c.z0 + .2, Math.max(c.z0 + .2, c.z1 - .2)); this.x = damp(this.x, tx, 16, dt); this.z = damp(this.z, tz, 16, dt); this.yaw = turn(this.yaw, Math.atan2(-n.x, -n.z), 1 - Math.exp(-16 * dt));
    const up = -(dx * n.x + dz * n.z) * m, side = m * (n.x ? dz : dx); this.y += (Math.abs(up) > .2 ? up : 0) * 3.7 * (.45 + .55 * slow(this.wt)) * dt; if (n.x) this.z += side * 2 * dt; else this.x += side * 2 * dt; this.sp = m * 3; this.vy = 0;
    if (this.buf) { this.buf = 0; this.cl = null; this.st = 'air'; this.nocl = .28; const s = up > -.3 ? 1 : 1; this.vy = 8.6; this.vx = (m > .2 ? dx : n.x) * 5 * s; this.vz = (m > .2 ? dz : n.z) * 5 * s; if (up > .3) { this.vx = n.x * 1.2; this.vz = n.z * 1.2; } this.say('jump'); return; }
    if (this.y > c.y1 - .30 && up > .1) {       // 꼭대기: 그 자리나 앞쪽 위로 올라선다
      for (const f of [.75, 1.15, 0]) { const x = this.x - n.x * f, z = this.z - n.z * f, g = p.floor(x, z, c.y1 + .6, .16, .1); if (g > c.y1 - 1.1 && p.free(x, z, g, .2, .85)) { this.man = { t: 0, x0: this.x, y0: this.y, z0: this.z, x1: x, y1: g, z1: z }; this.cl = null; this.say('mantle'); return; } } this.y = c.y1 - .30;
    }
    if (this.y + .72 < c.y0 || up < -.2 && p.floor(this.x, this.z, this.y, .2) >= this.y - .05) { this.cl = null; this.st = 'air'; this.nocl = .3; this.x += n.x * .25; this.z += n.z * .25; }
  }
  mantle(dt) { const q = this.man; q.t += dt / .30; const t = Math.min(1, q.t), u = Math.min(1, t * 1.6), f = Math.max(0, (t - .35) / .65); this.y = lerp(q.y0, q.y1, 1 - (1 - u) ** 2) + Math.sin(t * Math.PI) * .12; this.x = lerp(q.x0, q.x1, f); this.z = lerp(q.z0, q.z1, f); this.st = 'mantle'; this.sp = 2; if (t >= 1) { this.man = null; this.y = q.y1; this.st = 'ground'; this.vy = 0; } }
}
Mover.prototype.dsh = 0; Mover.prototype.nocl = 0; Mover.prototype.dj = 1; Mover.prototype.flip = 0;
