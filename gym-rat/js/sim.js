// 규칙: 생선, 구멍, 함정, 감옥, 탈출. 화면 없이도 돈다 (방장이 계산하고 모두에게 알린다)
import { Phys, Mover, clamp, hyp, rng, DEN, turn, angd } from './phys.js';
import { Nav } from './nav.js';
import { Tun, crawl, FL } from './tun.js';
import { Brain, M, DIFF } from './brain.js';

// 컴퓨터 고양이가 타는 길: [x, z, 뛰기, 최소 높이]
export const ROUTE = {
  '책장 꼭대기': { up: [[3.4, 49.6], [1.4, 49.4, 0, 11.3], [1.4, 43.2]], off: [4.6, 42], from: [6, 49.6] }, '냉장고 꼭대기': { up: [[25, 5.6, 1], [25, 4.6, 1], [24.8, 3.2, 1, 4.8], [23.6, 3.0, 0, 4.8], [23.4, 1.5, 1, 6.4], [25.7, 1.3, 1, 8.2], [28.4, 2.2, 1, 10.1]], off: [29.5, 7.5], from: [25, 9] },
  '식탁 유리 돔': { up: [[14, 18.5], [14, 16.5, 0, 4.2], [14, 15.6]], off: [20.8, 14.5], from: [14, 19.8] }, '욕조 오리 등': { up: [[42.3, 6.3, 1, 1.5], [40.2, 6.3, 1, 3.1], [38.8, 6.3]], off: [43.6, 8.6], from: [44, 9.6] }, '옷장 꼭대기': { up: [[85.6, 18.2, 1, 2.5], [88.8, 17.8, 1, 4.2], [90.3, 15.2, 1, 6.7], [90.3, 12.7, 1], [90.2, 10, 0, 11.7], [90.2, 5.4]], off: [86.4, 4.4], from: [85.6, 22] },
  '바벨 한가운데': { up: [[50.5, 57.3], [50.5, 56.4, 0, 6.8], [47.4, 56.4]], off: [46.5, 53.6], from: [50.5, 59] }, '러닝머신 계기판': { up: [[44.4, 49.2, 1, 1.1], [44.4, 41.4, 1], [44.4, 40.0, 0, 5.9], [43.2, 39.8]], off: [46.6, 41.5], from: [44.4, 51] }, '세탁기 안': { up: [[88.0, 45.5, 1], [90.0, 45.5, 1, .9]], off: [85.6, 45.5], from: [86, 45.5] }, '창고 선반 맨 위': { up: [[86.4, 64.4], [84, 64.4, 0, 9.1], [80.2, 64.2, 1]], off: [78.6, 60.6], from: [87.6, 63.2] },
};
// 자리마다 사는 생선: k 모델, n 이름, ry 머리 방향, 나머지는 놓는 자리 다듬기
export const FISH = {
  '책장 꼭대기': { k: 'bream', n: '도미', ry: .1 }, '냉장고 꼭대기': { k: 'mackerel', n: '고등어', ry: -1.45, x: 30.15, z: 2.7 }, '식탁 유리 돔': { k: 'puffer', n: '복어', ry: .75 }, '욕조 오리 등': { k: 'koi', n: '잉어', ry: 1.07, y: 2.955, sag: .13, kz: -.40 }, '옷장 꼭대기': { k: 'angler', n: '아귀', ry: -.85 },
  '바벨 한가운데': { k: 'tuna', n: '참치', ry: -1.571, y: 6.81 }, '러닝머신 계기판': { k: 'salmon', n: '연어', ry: 1.45, x: 42.45, z: 39.85 }, '세탁기 안': { k: 'flatfish', n: '광어', ry: -1.571, x: 90.0, y: .895, kx: .40 }, '창고 선반 맨 위': { k: 'croaker', n: '굴비', ry: 1.5, y: 9.205 },
};
const ROOMN = { 거실: 'L', 주방: 'K', 욕실: 'T', 침실: 'B', 헬스장: 'G', 세탁실: 'U' };
export const ITEM = { banana: '바나나 껍질', trap: '쥐덫', shake: '단백질 셰이크', mirror: '손거울', decoy: '야옹 인형' };

export function world(house) {
  const ph = new Phys(house.col, house.rug), w = house.mark.water[0]; ph.water = { x: w.x, y: w.y, z: w.z, w: w.w, d: w.d }; ph.beltv = 4.3; const legs = ph.all.filter(o => o.k === 'b' && o.x1 - o.x0 < .95 && o.z1 - o.z0 < .95 && o.y0 < .2 && o.y1 > .9 && o.y1 < 5 && !/wall|cage/.test(o.tag) && o.x0 > 0).map(o => ({ x: (o.x0 + o.x1) / 2, z: (o.z0 + o.z1) / 2 }));
  ph.flap = ph.add({ k: 'b', x0: 91.7, y0: 0, z0: 30.2, x1: 92.9, y1: 2.8, z1: 32.8, tag: 'flap' }); return { ph, legs, nav: new Nav(ph, 1.45, 1.05, 7.5), navc: new Nav(ph, .5, .5, .95, true), mark: house.mark, house };
}

export class Sim {
  constructor(W, { diff = 1, seed = 1, solo = true, players = 1, live = true } = {}) {
    Object.assign(this, W); this.W = W; this.rnd = rng(seed); this.seed = seed; this.diff = diff; this.solo = solo; this.t = 0; this.tun = new Tun(seed % 7 + 3); this.holes = this.ph.holes = []; this.hid = 1; this.cats = new Map(); this.out = []; this.shots = []; this.caps = 0; this.done = 0; this.phase = 'run'; this.log = []; this.open = false; this.bots = [];
    this.ph.flap.off = false; this.gcd = {}; this.pick(seed); this.items = house_items(this.mark); this.brains = [new Brain(this, diff, 0, players)]; if (players > 2) this.brains.push(new Brain(this, diff, 1, players)); this.brain = this.brains[0]; this.live = live; this.lives = DIFF[diff].lives;
  }
  pick(seed) { const r = rng(seed * 77 + 5), L = this.mark.cheese.map((c, i) => ({ ...c, i })), hard = L.filter(c => c.lv === 3), take = [hard[Math.floor(r() * hard.length)]]; let g = 0; while (take.length < 3 && g++ < 200) { const c = L[Math.floor(r() * L.length)]; if (take.some(o => o.look === c.look) || take.length === 2 && c.lv + take[0].lv + take[1].lv < 6) continue; take.push(c); } this.cheese = take.map((c, i) => { const F = FISH[c.n], x = F.x ?? c.x, y = F.y ?? c.y, z = F.z ?? c.z; return { i, n: c.n, f: F.k, fn: F.n, ry: F.ry, sag: F.sag || 0, kz: F.kz || 0, kx: F.kx || 0, look: c.look, room: ROOMN[c.look], lv: c.lv, st: 0, x, y, z, hx: x, hy: y, hz: z, by: null, slot: -1, dome: !!c.dome, duck: !!c.duck, drum: !!c.drum, vx: 0, vy: 0, vz: 0, r: .42 }; }); }
  ev(k, d = {}) { this.out.push([k, d]); this.log.push(k); this.on(k, d); }
  add(id, o = {}) { const c = { id, x: -8, y: DEN, z: 48, yaw: 0, vx: 0, vz: 0, sp: 0, load: 0, item: null, under: false, jail: false, out: false, hits: 0, ...o }; if (!c.bot) this.human = 1; this.cats.set(id, c); return c; }
  // 방장만 처리하는 일
  on(k, d) {
    if (!this.live) return; if (k === 'caught') { const c = this.cats.get(d.id); if (c) { this.drop(d.id); c.jail = 'hand'; c.wr = c.wp = 0; c.hold = d.m; c.hits++; c.under = false; if (!c.bot || !this.human) this.caps++; } }
    else if (k === 'jail') { const c = this.cats.get(d.id); if (c) c.jail = 'cage'; this.check(); }
    else if (k === 'quake') { this.tun.collapse(d.x, d.z, d.r * .8); for (const h of this.holes) if (!h.st && hyp(h.x - d.x, h.z - d.z) < d.r) { h.st = 1; h.t = this.t; } }
    else if (k === 'plug') { const h = this.holes.find(h => h.id === d.id); if (h) { h.st = 1; h.t = this.t; } }
    else if (k === 'shot') this.shots.push({ ...d, t: 0 });
  }
  noise(x, z, l, k = '', id = null) { if (x > -.6 && this.live) for (const b of this.brains) b.noise(x, z, l, k, id); }
  mouse(x, z) { let r = this.brains[0]; for (const b of this.brains) if (hyp(b.x - x, b.z - z) < hyp(r.x - x, r.z - z)) r = b; return r; }
  // ── 고양이가 부탁하는 일들 (참이면 됐다는 뜻)
  can(c) { return c && !c.jail && !c.out; }
  take(id, i) { const c = this.cats.get(id), h = this.cheese[i]; if (!this.can(c) || !h || c.load || !(h.st === 0 || h.st === 2) || h.dome || hyp(h.x - c.x, h.z - c.z) > 2.3 || Math.abs(h.y - c.y) > 2.2) return false; const first = h.st === 0; h.st = 1; h.by = id; c.load = i + 1; if (c.item !== null) this.lay(id, 1); this.ev('take', { i, id, first }); if (first && h.drum) this.ev('drum', { id }); if (first) this.brains.forEach((b, k) => { if (!k || hyp(b.x - h.x, b.z - h.z) < 34) b.bell(h.x, h.z); }); return true; }
  drop(id, v = null) { const c = this.cats.get(id); if (!c || !c.load) return false; const h = this.cheese[c.load - 1]; c.load = 0; if (h.by !== id) return false; h.st = 2; h.by = null; h.x = c.x; h.z = c.z; h.y = c.y + .95; h.vx = v ? v[0] : 0; h.vy = v ? v[1] : 1; h.vz = v ? v[2] : 0; h.under = c.under; if (c.under) h.y = FL; this.ev('drop', { i: h.i, id }); return true; }
  undome(id, i) { const h = this.cheese[i], c = this.cats.get(id); if (!this.can(c) || !h?.dome) return false; h.dome = false; this.ev('dome', { x: h.x, y: h.y, z: h.z }); this.noise(h.x, h.z, 34, 'crash'); return true; }
  hole(id, x, z) { const c = this.cats.get(id); if (!this.can(c) || !this.holeOk(x, z)) return false; const h = { id: this.hid++, x, z, st: 0, t: this.t }; if (this.holes.length > 22) this.holes.splice(this.holes.findIndex(q => q.st) >= 0 ? this.holes.findIndex(q => q.st) : 0, 1); this.holes.push(h); this.tun.carve(x, z, 1.05); this.ev('hole', { x, z, id }); return true; }
  holeOk(x, z, need = 1.0) { if (x < 1.2 || x > 90.8 || z < 1 || z > 65) return false; for (const d of this.mark.deco) if (d.y < .25 && hyp(d.x - x, d.z - z) < 1.35) return false; for (const o of this.ph.near(x - .66, z - .66, x + .66, z + .66)) if (o.s && this.ph.over(o, x, z, .60) && o.y0 < need && o.y1 > .14) return false; if (this.tun.rock(x, z, .4)) return false; return !this.holes.some(h => !h.st && hyp(h.x - x, h.z - z) < 1.7); }
  rescue(id, who) { const c = this.cats.get(id), d = this.cats.get(who); if (!c || !d || d.jail !== 'cage' || c.jail && id !== who) return false; d.jail = false; d.wr = d.wp = 0; d.safe = 2.2; const g = this.mark.cage[0]; d.x = g.x - 3.5; d.z = g.z; d.y = 0; d.rc = (d.rc || 0) + 1; d.rx = d.x; d.rz = d.z; this.ev('free', { id: who, by: id }); this.noise(g.x, g.z, 16, 'crash'); return true; }
  grabItem(id, i) { const c = this.cats.get(id), o = this.items[i]; if (!this.can(c) || !o || o.st !== 0 && o.st !== 2 || c.load || hyp(o.x - c.x, o.z - c.z) > 1.9 || Math.abs(o.y - c.y) > 1.8) return false; if (c.item !== null) this.lay(id, 1); o.st = 1; o.by = id; o.used = 0; c.item = i; this.ev('pick', { i, id }); return true; }
  lay(id, quiet) { const c = this.cats.get(id); if (!c || c.item === null) return false; const o = this.items[c.item]; c.item = null; o.st = 2; o.by = null; o.x = c.x + Math.sin(c.yaw) * (quiet ? 0 : 1); o.z = c.z + Math.cos(c.yaw) * (quiet ? 0 : 1); this.ph.mv = 1; o.y = this.ph.floor(o.x, o.z, c.y + .3, .2); this.ph.mv = 0; o.at = this.t; this.ev('lay', { i: o.i, id }); if (o.k === 'decoy') { this.ev('squeal', { x: o.x, z: o.z }); this.noise(o.x, o.z, 40, 'meow'); } return true; }
  // 쥐 손아귀에서 버둥대기, 철창 흔들기
  wriggle(id) { const c = this.cats.get(id); if (!c || c.jail !== 'hand') return false; const need = 11 + c.hits * 3 + this.diff * 3; c.wr = (c.wr || 0) + 1; c.wp = c.wr / need; if (c.wr < need) return false; const b = this.brains[c.hold || 0]; c.wr = c.wp = 0; c.jail = false; c.safe = 2.6; const p = this.navc.near(b.x + Math.sin(b.yaw) * 2.4, b.z + Math.cos(b.yaw) * 2.4) || [b.x, b.z]; c.x = p[0] + .5; c.z = p[1] + .5; c.y = 0; c.rc = (c.rc || 0) + 1; c.rx = c.x; c.rz = c.z; b.free(id); this.ev('slipaway', { id }); return true; }
  rattle(id) { const c = this.cats.get(id); if (!c || c.jail !== 'cage') return false; const need = (this.solo ? 13 : 30) + c.hits * 4; c.wr = (c.wr || 0) + 1; c.wp = c.wr / need; if (c.wr % 4 === 0) this.noise(c.x, c.z, 9, 'cage'); if (c.wr < need) return false; c.wr = c.wp = 0; return this.rescue(id, id); }
  // 전축·전화기·자명종으로 쥐를 꾀어낸다
  gadget(id, k) { const c = this.cats.get(id); if (!this.can(c) || (this.gcd[k] || 0) > this.t) return false; this.gcd[k] = this.t + 50; this.ev('gadget', { k, id }); for (const b of this.brains) b.lure(k); return true; }
  // 친구 화면에서 쥐 손이 자기 고양이에게 닿았을 때
  grabbed(id, m) { const c = this.cats.get(id), b = this.brains[m]; if (!c || !b || c.jail || c.out || c.safe > 0 || b.hold && b.st === 'carry' || /sleep|carry|cageput|slip|ouch|stun|drink|mirror|wakeup|fury/.test(b.st)) return false; b.got(id); return true; }
  meow(id) { const c = this.cats.get(id); if (!c || c.out) return false; this.ev('meow', { id }); if (!c.jail && !c.under) this.noise(c.x, c.z, 24, 'meow'); return true; }
  show(id, k, a) { this.ev('fx', { k, id, a }); return true; }
  remove(id) { const c = this.cats.get(id); if (!c) return; if (c.load) this.drop(id); if (c.item !== null) this.lay(id, 1); for (const b of this.brains) { if (b.hold === id) { b.hold = null; b.next(); } if (b.tgt === id) b.tgt = null; } this.cats.delete(id); this.ev('bye', { id }); this.check(); }
  leave(id) { const c = this.cats.get(id); if (!this.can(c) || !this.open) return false; c.out = true; this.ev('out', { id, n: ++this.done }); this.check(); return true; }
  check() {
    if (this.phase !== 'run') return; const L = [...this.cats.values()], hu = L.filter(c => !c.bot), P = hu.length ? hu : L, free = P.filter(c => !c.jail && !c.out); if (free.length || !P.length) return; if (this.open && this.done && P.some(c => c.out)) return this.finish(true);
    if (this.solo) { if (this.caps < this.lives) return; } else if (L.some(c => c.bot && !c.jail && !c.out)) return; this.finish(this.done > 0);
  }
  finish(win) { this.phase = 'end'; this.win = win; this.endT = this.t; this.ev('end', { win }); }
  step(dt) {
    this.t += dt; for (const c of this.cats.values()) { if (c.safe > 0) c.safe -= dt; else c.safe = 0; if (c.under && c.fell && !c.fell.id) c.fell = this.holes.find(h => hyp(h.x - c.fell.x, h.z - c.fell.z) < .7) || c.fell; c.roof = !c.under && this.ph.ceil(c.x, c.z, c.y + .85, .2) - c.y < 2.6; } for (const b of this.bots) b.step(dt); if (!this.live) return; if (this.phase === 'run') { for (const b of this.brains) b.step(dt); if (this.brains.length > 1) { const [a, b] = this.brains, d = hyp(a.x - b.x, a.z - b.z); if (d < 3.4 && d > .01 && a.st !== 'sleep' && b.st !== 'sleep') { const k = (3.4 - d) * .5; const nx = (a.x - b.x) / d, nz = (a.z - b.z) / d; a.x += nx * k; a.z += nz * k; b.x -= nx * k; b.z -= nz * k; } } }
    for (const c of this.cats.values()) { if (c.jail === 'hand') { const b = this.brains[c.hold || 0]; c.x = b.x + Math.sin(b.yaw) * 1.6; c.z = b.z + Math.cos(b.yaw) * 1.6; c.y = 5; } else if (c.jail === 'cage') { const g = this.mark.cage[0]; if (hyp(c.x - g.x, c.z - g.z) > 1.9) { c.x = g.x; c.z = g.z; } c.y = .33; } }
    for (const h of this.cheese) this.stepCheese(h, dt);
    for (const s of this.shots) { s.t += dt; s.vy -= 20 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; if (s.t > .06) for (const c of this.cats.values()) if (!c.jail && !c.out && !c.under && !c.safe && hyp(c.x - s.x, c.y + .5 - s.y, c.z - s.z) < 1.0) { s.dead = 1; c.safe = 1.0; this.ev('hit', { id: c.id, vx: s.vx, vz: s.vz }); break; } if (s.y < .2 || s.t > 3) { s.dead = 1; this.ev('thud', { x: s.x, z: s.z }); } } if (this.shots.length) this.shots = this.shots.filter(s => !s.dead);
    for (const o of this.items) if (o.st === 3 && (o.w = (o.w || 0) + dt) > 34) { o.st = 0; o.w = 0; o.x = o.hx; o.y = o.hy; o.z = o.hz; o.used = 0; }
    const n = this.cheese.filter(h => h.st === 4).length; if (n === 3 && !this.open) { this.open = true; this.ph.flap.off = true; this.ev('open'); for (const b of this.brains) b.fury(); }
    if (this.phase === 'run' && this.open && this.done && this.t - (this.lastOut ||= this.t) > 40) this.finish(true);
  }
  stepCheese(h, dt) {
    if (h.st === 1) { const c = this.cats.get(h.by); if (!c || c.load !== h.i + 1) { h.st = 2; h.by = null; return; } h.x = c.x; h.y = c.y + 1.15; h.z = c.z; if (c.x < -5.4 && c.y < -1.5 && hyp(c.x + 10.6, c.z - 52) < 4.6) { const used = this.cheese.filter(q => q.st === 4).map(q => q.slot); h.slot = [1, 0, 2].find(s => !used.includes(s)); const m = this.mark.slot[h.slot]; h.st = 4; h.by = null; h.x = m.x; h.y = m.y; h.z = m.z; c.load = 0; for (const b of this.brains) b.rage = Math.min(3, b.rage + 1); this.ev('score', { i: h.i, id: c.id, n: used.length + 1 }); } return; }
    if (h.st === 3) { const b = this.brains.find(q => q.ch === h && /pick|put/.test(q.st)); if (!b) { h.st = 2; h.vy = 2; h.vx = h.vz = 0; return; } h.x = b.x + Math.sin(b.yaw) * 1.7; h.z = b.z + Math.cos(b.yaw) * 1.7; h.y = 5.2; return; }
    if (h.st === 0) { h.x = h.hx; h.y = h.hy; h.z = h.hz; return; } if (h.st !== 2 || h.under) return;
    const y0 = h.y; h.vy -= 25 * dt; h.x += h.vx * dt; h.z += h.vz * dt; const b = { x: h.x, y: h.y, z: h.z, r: .4 }; this.ph.mv = 1; const w = this.ph.push(b, .7, .25); h.x = b.x; h.z = b.z; if (w) { const v = h.vx * w.nx + h.vz * w.nz; if (v < 0) { h.vx -= 1.5 * v * w.nx; h.vz -= 1.5 * v * w.nz; } } h.y += h.vy * dt; const g = this.ph.floor(h.x, h.z, Math.max(y0, h.y), .22, .2); this.ph.mv = 0;
    if (h.y <= g) { if (h.vy < -5) { this.ev('thump', { x: h.x, y: g, z: h.z, v: -h.vy }); this.noise(h.x, h.z, 10 - h.vy * .7, 'thump'); } h.y = g; h.vy = h.vy < -4 ? -h.vy * .32 : 0; const k = Math.exp(-(this.ph.on?.tag === 'belt' ? 1 : 5) * dt); h.vx *= k; h.vz *= k; const q = this.ph.on?.pr; if (q && g > .2) { const dx = h.x - q.X || .02, dz = h.z - q.Z, d = hyp(dx, dz); h.vx += dx / d * 24 * dt; h.vz += dz / d * 24 * dt; } if (g < -1.9 && h.x > -.6) h.under = true; }
  }
}
function house_items(mk) { return (mk.item || []).map((m, i) => ({ i, k: m.n, x: m.x, y: m.y, z: m.z, hx: m.x, hy: m.y, hz: m.z, st: 0, by: null })); }

// ── 컴퓨터 고양이
export class Bot {
  constructor(sim, id, o = {}) { this.s = sim; this.id = id; this.m = new Mover(sim.ph); this.c = sim.add(id, { bot: true, ...o }); this.m.put(-8.5 + (sim.bots.length % 3) * 1.6, DEN, 49 + (sim.bots.length % 2) * 5); this.st = 'wait'; this.t = 0; this.think = 0; this.I = { x: 0, z: 0, jump: false, held: false, dash: false }; this.rnd = rng(sim.seed * 31 + sim.bots.length * 7 + 1); this.skill = o.skill ?? .8; sim.bots.push(this); }
  set(st) { this.st = st; this.t = 0; this.path = null; this.rp = -1; this.k = 0; }
  goal() { const s = this.s; if (this.quota !== undefined && this.got >= this.quota) return null; const L = s.cheese.filter(h => (h.st === 0 || h.st === 2) && !s.bots.some(b => b !== this && b.ch === h && !b.c.jail)); if (!L.length) return null; return L.map(h => [h, hyp(h.x - this.m.x, h.z - this.m.z) + h.lv * 6 + (h.st === 2 ? -30 : 0) + hyp(h.x - this.b.x, h.z - this.b.z) * -.35]).sort((a, b) => a[1] - b[1])[0][0]; }
  // 바닥 길로 걷기
  walk(x, z, run = 1, near = .6) {
    const m = this.m, I = this.I; if (m.x < -.4 || x < -.4) { const P = m.x < -.4 && x > -.4 ? [[-4.6, 52], [-1, 52], [1.2, 52]] : m.x > -.4 ? null : [[x, z]]; if (P) { if (P.length > 1 && Math.abs(m.z - 52) > .8 && m.x < -4.2) { const [a, b] = [-4.9, 52]; if (hyp(m.x + 10.6, m.z - 52) < 3.6 || Math.sign(m.x + 10.6) !== Math.sign(a + 10.6) && Math.abs(m.z - 52) < 4) { const u = m.z < 52 ? 47.2 : 56.8; return this.to(m.x < -9 ? -7.6 : a, m.x < -9 ? u : b, 1); } return this.to(a, b, 1); } const p = P.length > 1 ? (m.x < -4.2 && !(m.x > -5.4 && Math.abs(m.z - 52) < .9) ? P[0] : m.x < -1.4 ? P[1] : P[2]) : P[0]; if (P.length === 1 && hyp(m.x - x, m.z - z) < near) return true; this.to(p[0], p[1], 1); return false; } if (Math.abs(m.z - 52) < 1.2 && m.x < 3.4) { this.to(-1.6, 52, 1); return false; } x = 2.4; z = 52; near = -1; }
    this.rp -= this.dt; if (this.rp < 0 || (this.gx !== x || this.gz !== z) && this.rp < 1.1) { this.gx = x; this.gz = z; this.rp = 1.2 + this.rnd(); const b = this.b, awake = b.st !== 'sleep'; this.path = this.s.navc.path(m.x, m.z, x, z, awake ? (i, j) => { const d = hyp(i - b.x, j - b.z); return d < 13 ? (13 - d) * .55 : 0; } : null); this.pi = 1; }
    if (!this.path) { this.to(x, z, 1); return false; } const p = this.path; let q = p[Math.min(this.pi, p.length - 1)]; while (this.pi < p.length - 1 && hyp(q[0] - m.x, q[1] - m.z) < .55) q = p[++this.pi]; if (this.pi >= p.length - 1 && hyp(x - m.x, z - m.z) < near) return true; if (near < 0 && hyp(x - m.x, z - m.z) < 1) { this.to(-1, 52, 1); return false; } this.to(q[0], q[1], run); return false;
  }
  to(x, z, k) { const m = this.m, d = hyp(x - m.x, z - m.z) || 1; this.I.x = (x - m.x) / d * k; this.I.z = (z - m.z) / d * k; return d < .5; }
  step(dt) {
    const s = this.s, m = this.m, c = this.c, I = this.I, b = this.b = s.mouse(m.x, m.z); this.dt = dt; this.t += dt; I.x = I.z = 0; I.jump = I.dash = false; if (c.out) return; if (c.jail) { this.ch = null; if (c.jail === 'cage') { this.jt = (this.jt || 0) + dt; if (this.jt > 11 + c.hits * 5) { this.jt = 0; s.rescue(this.id, this.id); m.put(c.x, 0, c.z); this.set('flee'); } } m.put(c.x, c.y, c.z); return; } this.jt = 0; m.load = c.load;
    const d = hyp(b.x - m.x, b.z - m.z), hot = (b.tgt === this.id && /chase|grab|dive|spot|hunt|reach|peek/.test(b.st) || d < 6.5 && b.st !== 'sleep' && b.st !== 'stun' && !/slip|ouch|drink|mirror/.test(b.st) && m.y < 3) && m.x > .5;
    if (hot && this.st !== 'flee' && !(this.st === 'climb' && m.y > 3)) { this.back = this.st; this.set('flee'); } const f = this['b_' + this.st]; if (f) f.call(this, dt, d, hot);
    if (m.st === 'climb') { if (this.up) { I.x = -m.cn.x; I.z = -m.cn.z; } else I.jump = true; } if (this.stuckT === undefined) this.stuckT = 0; if (hyp(I.x, I.z) > .3 && hyp(m.vx, m.vz) < .5 && m.st === 'ground') { this.stuckT += dt; if (this.stuckT > .35) { I.jump = I.held = true; if (this.stuckT > 2.2) { this.stuckT = 0; this.set(c.load ? 'home' : 'wait'); } } } else this.stuckT = Math.max(0, this.stuckT - dt);
    const y = m.y; m.step(dt, I); m.ev.length = 0; if (m.y < -1.2 && m.x > .8) { m.y = 0; m.x += 1.2; } Object.assign(c, { x: m.x, y: m.y, z: m.z, yaw: m.yaw, vx: m.vx, vz: m.vz, sp: m.sp, st: m.st, under: false }); if (m.sp > 3 && (this.nz = (this.nz || 0) - dt) < 0) { this.nz = .32; s.noise(m.x, m.z, m.sp > 8 ? 9 : 6.5, 'step', this.id); }
    if (s.open && m.x > 91.5) s.leave(this.id);
  }
  b_wait(dt) { if (this.t < .6 + this.rnd() * .5) return; const s = this.s, j = [...s.cats.values()].find(c => c.jail === 'cage' && c.id !== this.id); if (s.open) return this.set('exit'); const g = s.mark.cage[0]; if (j && s.brains.every(q => hyp(q.x - g.x, q.z - g.z) > 13) && !s.bots.some(b => b !== this && b.st === 'save')) { this.who = j.id; return this.set('save'); } this.ch = this.goal(); if (this.ch) this.set(this.ch.st === 2 ? 'fetch' : 'go'); else if (this.c.load) this.set('home'); }
  b_go(dt) { const h = this.ch; if (!h || h.st !== 0) return this.set('wait'); const R = ROUTE[h.n]; if (this.m.y > 1.2 && this.m.st === 'ground' && this.t < 1) { this.to(R.from[0], R.from[1], 1); } if (this.walk(R.from[0], R.from[1], this.b.st === 'sleep' ? .5 : 1)) { this.set('climb'); } if (this.t > 70) this.set('wait'); }
  b_climb(dt) {
    const h = this.ch, R = ROUTE[h?.n], m = this.m, I = this.I; if (!h || h.st !== 0) { this.up = false; return this.set('wait'); } this.up = true; if (h.dome && hyp(h.x - m.x, h.z - m.z) < 1.8 && m.y > 3.5) { this.work = (this.work || 0) + dt; if (this.work > 2.6) { this.work = 0; this.s.undome(this.id, h.i); } return; }
    if (hyp(h.x - m.x, h.z - m.z) < 1.7 && Math.abs(h.y - m.y) < 1.4 && this.s.take(this.id, h.i)) { this.up = false; this.got = (this.got || 0) + 1; return this.set('down'); } const w = R.up[Math.min(this.k, R.up.length - 1)], d = hyp(w[0] - m.x, w[1] - m.z); if (d < .5 && (w[3] === undefined || m.y >= w[3] - .1)) { if (this.k < R.up.length - 1) this.k++; else this.to(h.x, h.z, 1); } else { I.x = (w[0] - m.x) / d; I.z = (w[1] - m.z) / d; if (w[2]) { I.jump = m.st === 'ground' && (this.t * 60 | 0) % 8 === 0; I.held = true; } else I.held = false; } if (this.t > 26 || this.k > 0 && m.y < .2 && this.t - (this.gt || 0) > 9 && w[3]) { this.up = false; this.set('go'); }
  }
  b_down(dt) { const R = ROUTE[this.ch?.n], m = this.m; if (!this.c.load) return this.set('wait'); if (!R || m.y < .5 && m.st === 'ground' || this.t > 9) return this.set('home'); this.to(R.off[0], R.off[1], 1); if (this.t > 1.5 && m.sp < 1) this.I.jump = true; }
  b_home(dt) { if (!this.c.load) { this.ch = null; return this.set('wait'); } this.walk(-7.4, 52, 1); if (this.t > 90) { this.s.drop(this.id); this.set('wait'); } }
  b_fetch(dt) { const h = this.ch; if (!h || h.st !== 2 || h.under) return this.set('wait'); if (this.walk(h.x, h.z, 1, 1.4) || hyp(h.x - this.m.x, h.z - this.m.z) < 1.8) { if (this.s.take(this.id, h.i)) return this.set('home'); this.I.jump = true; } if (this.t > 30) this.set('wait'); }
  b_save(dt) { const g = this.s.mark.cage[0], j = this.s.cats.get(this.who); if (!j || j.jail !== 'cage') return this.set('wait'); if (this.walk(g.x - 3.4, g.z, 1, .8)) { this.work = (this.work || 0) + dt; if (this.work > 2) { this.work = 0; this.s.rescue(this.id, this.who); this.set('wait'); } } else this.work = 0; if (this.t > 40) this.set('wait'); }
  b_exit(dt) { if (this.m.x > 87 && Math.abs(this.m.z - 31.5) < 2.4) this.to(92.6, 31.5, 1); else this.walk(89, 31.5, 1, .8); }
  b_flee(dt, d, hot) {
    const s = this.s, m = this.m, b = this.b; if (this.t > 1.2 && !hot && d > 9 || m.x < -1) { this.spot = null; return this.set(this.c.load ? 'home' : 'wait'); }
    if (!this.spot || this.t - this.spT > 2.4) { this.spT = this.t; let best = null, bv = -1e9; const N = s.navc; for (let i = 0; i < 46; i++) { const a = this.rnd() * 6.28, r = 3 + this.rnd() * 17, x = m.x + Math.cos(a) * r, z = m.z + Math.sin(a) * r; if (!N.ok(x, z)) continue; const dm = hyp(x - b.x, z - b.z), roof = s.ph.ceil(x, z, .9, .2) < 2.2 ? 1 : 0, away = ((x - m.x) * (m.x - b.x) + (z - m.z) * (m.z - b.z)) / (r * Math.max(1, d)); const v = dm * .5 + away * 5 + roof * 7 - r * .28; if (v > bv) { bv = v; best = [x, z]; } } if (hyp(m.x - 1, m.z - 52) < 15 && hyp(b.x - 1, b.z - 52) > hyp(m.x - 1, m.z - 52)) best = [-7, 50]; this.spot = best || [m.x, m.z]; this.rp = Math.min(this.rp, 1); }
    if (this.walk(this.spot[0], this.spot[1], 1)) { const roof = s.ph.ceil(m.x, m.z, m.y + .9, .2) < 2.4; if (!roof || b.st === 'reach' || b.st === 'peek' && this.rnd() < .03) this.spot = null; } if (d < 5.2 && m.cd <= 0 && !m.load && this.rnd() < this.skill * .2) this.I.dash = true; if (m.load && d < 5 && this.rnd() < .02) { s.drop(this.id); }
  }
}
