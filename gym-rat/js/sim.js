// 규칙: 물건, 봉투, 고무 팔, 구멍, 함정, 철창, 5분. 화면 없이도 돈다 (방장이 계산하고 모두에게 알린다)
import { Phys, Mover, clamp, hyp, rng, DEN } from './phys.js';
import { Nav } from './nav.js';
import { Tun, FL } from './tun.js';
import { Brain, DIFF } from './brain.js';
import { LOOT, spread, extra } from './loot.js';
import { HW, HD, DOOR, OUT, GUARD, DAYROOM, ENTRY, PERCH, FX } from './plan.js';

export const TIME = 300, LAST = 20, REACH = 12.5, MUL = [.8, 1, 2], HALF = .5;
// 생선 아홉 자리: k 모델, ry 머리 방향, 나머지는 놓는 자리 다듬기
export const FISH = {
  '책장 꼭대기': { k: 'bream', ry: .1 }, '냉장고 꼭대기': { k: 'mackerel', ry: -1.45 }, '식탁 유리 돔': { k: 'puffer', ry: .75 }, '욕조 오리 등': { k: 'koi', ry: 1.07, y: 2.955, sag: .13, kz: -.40 }, '옷장 꼭대기': { k: 'angler', ry: -.85 },
  '바벨 한가운데': { k: 'tuna', ry: -1.571, y: 6.81 }, '러닝머신 계기판': { k: 'salmon', ry: 1.45 }, '세탁기 안': { k: 'flatfish', ry: -1.571, y: .895, kx: .40 }, '트로피 선반 위': { k: 'croaker', ry: 1.5, y: 8.725 }, '창고 선반 맨 위': { k: 'croaker', ry: 1.5, y: 9.205 },
};
export const ITEM = { banana: '바나나 껍질', trap: '쥐덫', shake: '단백질 셰이크', mirror: '손거울', decoy: '야옹 인형' };
// 오늘의 사건: 판마다 조금씩 다르게
export const EVENT = { none: { n: '', w: 3 }, cash: { n: '월급날! 현금 뭉치가 여기저기 있어요', w: 1.2 }, room: { n: '', w: 1.6 }, two: { n: '헬스 친구가 놀러 왔어요. 쥐가 두 마리! 대신 물건이 비싸요', w: .7 }, wet: { n: '물청소한 날! 고양이도 쥐도 미끄러져요', w: 1 }, sleepy: { n: '쥐가 밤새 운동했어요. 졸려서 잘 못 보지만 아주 빨라요', w: 1 }, dark: { n: '정전이에요! 쥐 손전등 불빛이 다가오면 숨어요', w: 1.1 }, gold: { n: '황금 생선이 있대요! 값이 두 배', w: 1.2 } };
export const DAYS = [['rand', '아무거나'], ['none', '평범한 날'], ['cash', '월급날'], ['gold', '황금 생선'], ['room', '비싼 방'], ['two', '쥐 두 마리'], ['dark', '정전'], ['wet', '물청소'], ['sleepy', '밤샌 쥐']];
export function dayOf(seed, first) { if (first) return 'none'; const r = rng(seed * 53 + 29); r(); const K = Object.keys(EVENT), T = K.reduce((a, k) => a + EVENT[k].w, 0); let v = r() * T; for (const k of K) if ((v -= EVENT[k].w) <= 0) return k; return 'none'; }

export function world(house) {
  const ph = new Phys(house.col, house.rug), w = house.mark.water[0]; ph.water = { x: w.x, y: w.y, z: w.z, w: w.w, d: w.d }; ph.beltv = 4.3; const legs = ph.all.filter(o => o.k === 'b' && o.x1 - o.x0 < .95 && o.z1 - o.z0 < .95 && o.y0 < .2 && o.y1 > .9 && o.y1 < 5 && !/wall|cage/.test(o.tag) && o.x0 > 0).map(o => ({ x: (o.x0 + o.x1) / 2, z: (o.z0 + o.z1) / 2 }));
  // 집에 원래 있던 컵·꽃병·우승컵·액자·지구본도 훔칠 수 있다
  const M = house.mark; if (!M.own) { M.own = M.dyn.filter(d => LOOT[d.n]); M.dyn = M.dyn.filter(d => !LOOT[d.n]); }
  ph.flap = ph.add({ k: 'b', x0: HW - .3, y0: 0, z0: DOOR - 1.3, x1: HW + .9, y1: 2.8, z1: DOOR + 1.3, tag: 'flap' }); return { ph, legs, nav: new Nav(ph, 1.45, 1.05, 7.5), navc: new Nav(ph, .5, .5, .95, true), mark: M, house };
}
const see = o => o.tag === 'mouseonly' || o.tag === 'climb';

export class Sim {
  constructor(W, { diff = 1, seed = 1, solo = true, players = 1, live = true, day = null, empty = false } = {}) {
    Object.assign(this, W); this.W = W; this.rnd = rng(seed); this.seed = seed; this.diff = diff; this.solo = solo; this.n = players; this.t = 0; this.tun = new Tun(seed % 7 + 3); this.holes = this.ph.holes = []; this.hid = 1; this.cats = new Map(); this.out = []; this.shots = []; this.done = 0; this.phase = 'run'; this.open = false; this.bots = []; this.seq = 0; this.bust = 0; this.day = day || dayOf(seed); this.dayRoom = DAYROOM[Math.floor(rng(seed + 71)() * DAYROOM.length)];
    this.ph.flap.off = false; this.ph.wet = this.day === 'wet'; this.gcd = {}; this.loot = []; if (!empty) this.fill(seed, players); this.items = (this.mark.item || []).map((m, i) => ({ i, k: m.n, x: m.x, y: m.y, z: m.z, hx: m.x, hy: m.y, hz: m.z, st: 0, by: null })); this.D = DIFF[diff]; this.brains = [new Brain(this, diff, 0, players)]; if (this.day === 'two' || this.D.pal) this.brains.push(new Brain(this, diff, 1, players)); this.live = live; this.mul = MUL[diff];
  }
  // 물건 놓기
  fill(seed, players) {
    const r = rng(seed * 77 + 5), day = this.day, L = [], ev = { cash: day === 'cash', room: day === 'room' ? this.dayRoom : null }, put = o => L.push({ i: L.length, st: 0, by: null, hx: o.x, hy: o.y, hz: o.z, vx: 0, vy: 0, vz: 0, r: .3, w: LOOT[o.k].w, n: LOOT[o.k].n, ...o });
    // 생선: 어려운 자리 하나는 꼭
    const C = this.mark.cheese.map((c, i) => ({ ...c, i })), hard = C.filter(c => c.lv === 3), take = [hard[Math.floor(r() * hard.length)]]; let g = 0; const nf = 3; while (take.length < nf && g++ < 200) { const c = C[Math.floor(r() * C.length)]; if (take.some(o => o.look === c.look)) continue; take.push(c); }
    take.forEach((c, j) => { const F = { ...FISH[c.n], ...FX[c.n] }, K = LOOT[F.k], gold = day === 'gold' && j === 0; put({ k: F.k, fish: 1, gold, x: F.x ?? c.x, y: F.y ?? c.y, z: F.z ?? c.z, ry: F.ry, sag: F.sag || 0, kz: F.kz || 0, kx: F.kx || 0, look: c.look, room: c.room, at: c.n, dome: !!c.dome, duck: !!c.duck, c: c.lv, r: .42, v: Math.round(K.v * (gold ? 2 : 1) * (ev.room === c.room ? 1.5 : 1) / 10) * 10 }); });
    const own = this.mark.own.filter(() => r() < .55); for (const d of own) put({ k: d.n, x: d.x, y: d.y, z: d.z, room: d.room, ry: (r() - .5) * 2 + (d.n === 'frame' && d.room === 'L' ? Math.PI / 2 : 0), c: 1, v: Math.round(LOOT[d.n].v * (.9 + r() * .2) * (ev.room === d.room ? 1.5 : 1) / 10) * 10 });
    for (const o of spread(seed, players, ev)) if (!L.some(q => hyp(q.x - o.x, q.z - o.z) < 1.5 && Math.abs(q.y - o.y) < 2)) put(o); this.full0 = L.length; C.filter(c => !take.includes(c)).sort(() => r() - .5).slice(0, 2).forEach(c => { const F = { ...FISH[c.n], ...FX[c.n] }, K = LOOT[F.k]; put({ k: F.k, fish: 1, x: F.x ?? c.x, y: F.y ?? c.y, z: F.z ?? c.z, ry: F.ry, sag: F.sag || 0, kz: F.kz || 0, kx: F.kx || 0, look: c.look, room: c.room, at: c.n, dome: !!c.dome, duck: !!c.duck, c: c.lv, r: .42, v: Math.round(K.v * (ev.room === c.room ? 1.5 : 1) / 10) * 10, st: 6 }); }); for (const o of extra(seed, 110 + 40 * (players - 1), ev)) put({ ...o, st: 6 }); if (day === 'two') for (const h of L) h.v = Math.round(h.v * .13) * 10; this.loot = L;
  }
  ev(k, d = {}) { this.out.push([k, d]); this.on(k, d); }
  add(id, o = {}) { const E = ENTRY.to[this.cats.size % ENTRY.to.length], c = { id, x: E[0], y: 0, z: E[1], yaw: Math.PI / 2, vx: 0, vz: 0, sp: 0, item: null, under: false, jail: false, out: false, hits: 0, arm: null, ...o }; if (!c.bot) this.human = 1; this.cats.set(id, c); return c; }
  // 봉투: 무게와 값
  bag(id) { let w = 0, v = 0, n = 0; for (const h of this.loot) if (h.by === id && (h.st === 3 || h.st === 5)) { w += h.w; v += h.v; n++; } return { w, v, n }; }
  weigh() { for (const c of this.cats.values()) c.bw = c.bv = c.bn = 0; for (const h of this.loot) if (h.by && (h.st === 3 || h.st === 5)) { const c = this.cats.get(h.by); if (c) { c.bw += h.w; c.bv += h.v; c.bn++; } } }
  // 방장만 처리하는 일
  on(k, d) {
    if (!this.live) return; if (k === 'caught') { const c = this.cats.get(d.id); if (c) { this.letgo(d.id); c.jail = 'hand'; c.hold = d.m; c.hits++; c.under = false; c.wp = 0; this.spill(d.id); } }
    else if (k === 'jail') { const c = this.cats.get(d.id); if (c) c.jail = 'cage'; }
    else if (k === 'quake') { this.tun.collapse(d.x, d.z, d.r * .8); for (const h of this.holes) if (!h.st && hyp(h.x - d.x, h.z - d.z) < d.r) { h.st = 1; h.t = this.t; } }
    else if (k === 'plug') { const h = this.holes.find(h => h.id === d.id); if (h) { h.st = 1; h.t = this.t; } }
    else if (k === 'shot') this.shots.push({ ...d, t: 0 });
  }
  noise(x, z, l, k = '', id = null) { if (x > -.6 && this.live) for (const b of this.brains) b.noise(x, z, l, k, id); }
  mouse(x, z) { let r = this.brains[0]; for (const b of this.brains) if (hyp(b.x - x, b.z - z) < hyp(r.x - x, r.z - z)) r = b; return r; }

  // ── 고양이가 부탁하는 일들 (참이면 됐다는 뜻)
  can(c) { return c && !c.jail && !c.out; }
  // 팔이 닿는지: 거리와 가로막는 것
  clear(c, x, y, z, max = REACH) { const d = Math.hypot(x - c.x, y - c.y - .55, z - c.z); if (d > max) return 0; if (d < 1.6) return d || .01; return this.ph.ray(c.x, c.y + .62, c.z, x, y, z, 0, see) > .97 - .5 / d ? d : 0; }
  take(id, i) {
    const c = this.cats.get(id), h = this.loot[i]; if (!this.can(c) || !h || !(h.st === 0 || h.st === 2) || Math.hypot(h.x - c.x, h.y - c.y, h.z - c.z) > REACH + 3.5 || !!h.under !== !!c.under) return false; if (h.dome) { h.dome = false; this.ev('dome', { x: h.x, y: h.y, z: h.z, id }); this.noise(h.x, h.z, 30, 'crash'); return false; }
    const first = h.st === 0; h.st = 1; h.by = id; h.pt = 0; this.ev('grab', { i, id, first }); this.noise(h.x, h.z, 4.5 + h.w * 1.7, 'step', id); for (const b of this.brains) b.saw(h, id); if (h.fish && first) for (const b of this.brains) if (hyp(b.x - h.x, b.z - h.z) < 30) b.bell(h.x, h.z); return true;
  }
  stash(id, i) { const h = this.loot[i]; if (!h || h.st !== 1 || h.by !== id) return false; h.st = 3; h.q = ++this.seq; this.ev('stash', { i, id }); return true; }
  // 손에 쥔 것을 놓친다
  letgo(id) { for (const h of this.loot) if (h.st === 1 && h.by === id) this.loose(h, 0, 1.5, 0); return true; }
  loose(h, vx, vy, vz) { const c = this.cats.get(h.by); h.st = 2; h.by = null; h.under = !!c?.under; h.vx = vx; h.vy = vy; h.vz = vz; h.ft = this.t; if (h.under) h.y = FL; }
  toss(id) { const c = this.cats.get(id); if (!this.can(c) || c.arm) return false; let b = null; for (const h of this.loot) if (h.st === 3 && h.by === id && (!b || h.q > b.q)) b = h; if (!b) return false; const s = Math.sin(c.yaw), q = Math.cos(c.yaw), k = 11 - Math.min(5, b.w); b.x = c.x + s * .5; b.y = c.y + 1; b.z = c.z + q * .5; this.loose(b, s * k + (c.vx || 0) * .5, 6.2, q * k + (c.vz || 0) * .5); b.bait = 1; this.ev('toss', { i: b.i, id }); return true; }
  // 잡힐 때 봉투에서 와르르
  spill(id) { const c = this.cats.get(id), L = this.loot.filter(h => h.st === 3 && h.by === id).sort((a, b) => a.v - b.v), n = Math.min(4, Math.ceil(L.length * .3)); if (!n) return; for (let i = 0; i < n; i++) { const h = L.splice(Math.floor(this.rnd() * L.length), 1)[0], a = this.rnd() * 6.28, v = 2.5 + this.rnd() * 3.5; h.x = c.x; h.y = Math.max(0, c.y) + 1; h.z = c.z; this.loose(h, Math.cos(a) * v, 5 + this.rnd() * 3, Math.sin(a) * v); h.under = false; } this.ev('spill', { id, n }); }
  hole(id, x, z) { const c = this.cats.get(id); if (!this.can(c) || !this.holeOk(x, z)) return false; const h = { id: this.hid++, x, z, st: 0, t: this.t }; if (this.holes.length > 22) this.holes.splice(this.holes.findIndex(q => q.st) >= 0 ? this.holes.findIndex(q => q.st) : 0, 1); this.holes.push(h); this.tun.carve(x, z, 1.05); this.ev('hole', { x, z, id }); return true; }
  holeOk(x, z, need = 1.0) { if (x < 1.2 || x > HW - 1.2 || z < 1 || z > HD - 1) return false; for (const d of this.mark.deco) if (d.y < .25 && hyp(d.x - x, d.z - z) < 1.35) return false; for (const o of this.ph.near(x - .66, z - .66, x + .66, z + .66)) if (o.s && this.ph.over(o, x, z, .60) && o.y0 < need && o.y1 > .14) return false; if (this.tun.rock(x, z, .4)) return false; return !this.holes.some(h => !h.st && hyp(h.x - x, h.z - z) < 1.7); }
  // 친구 구하기: 쥐 손에서 빼내거나 철창을 연다
  rescue(id, who) {
    const c = this.cats.get(id), d = this.cats.get(who); if (!this.can(c) || !d?.jail || id === who) return false; const hand = d.jail === 'hand', b = this.brains[d.hold || 0], g = hand ? b : this.mark.cage[0]; if (hyp(c.x - g.x, c.z - g.z) > REACH + 3) return false; d.jail = false; d.safe = 2.6; let x = g.x - 3.5, z = g.z; if (hand) { const p = this.navc.near(b.x + (c.x - b.x) * .35, b.z + (c.z - b.z) * .35) || [b.x, b.z]; x = p[0] + .5; z = p[1] + .5; b.free(who); }
    d.x = x; d.z = z; d.y = 0; d.rc = (d.rc || 0) + 1; d.rx = x; d.rz = z; this.ev('free', { id: who, by: id, hand }); this.noise(g.x, g.z, hand ? 8 : 15, 'crash'); return true;
  }
  grabItem(id, i) { const c = this.cats.get(id), o = this.items[i]; if (!this.can(c) || !o || o.st !== 0 && o.st !== 2 || hyp(o.x - c.x, o.z - c.z) > 2.2 || Math.abs(o.y - c.y) > 1.9) return false; if (c.item !== null) this.lay(id, 1); o.st = 1; o.by = id; o.used = 0; c.item = i; this.ev('pick', { i, id }); return true; }
  lay(id, quiet) { const c = this.cats.get(id); if (!c || c.item === null) return false; const o = this.items[c.item]; c.item = null; o.st = 2; o.by = null; o.x = c.x + Math.sin(c.yaw) * (quiet ? 0 : 1); o.z = c.z + Math.cos(c.yaw) * (quiet ? 0 : 1); this.ph.mv = 1; o.y = this.ph.floor(o.x, o.z, c.y + .3, .2); this.ph.mv = 0; o.at = this.t; this.ev('lay', { i: o.i, id }); if (o.k === 'decoy') { this.ev('squeal', { x: o.x, z: o.z }); this.noise(o.x, o.z, 40, 'meow'); } return true; }
  // 전축·전화기·자명종으로 쥐를 꾀어낸다
  gadget(id, k) { const c = this.cats.get(id); if (!this.can(c) || (this.gcd[k] || 0) > this.t) return false; this.gcd[k] = this.t + 45; this.ev('gadget', { k, id }); for (const b of this.brains) b.lure(k); return true; }
  // 친구 화면에서 쥐 손이 자기 고양이에게 닿았을 때
  grabbed(id, m) { const c = this.cats.get(id), b = this.brains[m]; if (!c || !b || c.jail || c.out || c.safe > 0 || b.hold && b.st === 'carry' || /sleep|carry|cageput|slip|ouch|stun|drink|mirror|wakeup|fury|tired|scold/.test(b.st)) return false; b.got(id); return true; }
  meow(id) { const c = this.cats.get(id); if (!c || c.out) return false; this.ev('meow', { id }); if (!c.jail && !c.under) this.noise(c.x, c.z, 24, 'meow'); return true; }
  show(id, k, a) { this.ev('fx', { k, id, a }); return true; }
  remove(id) { const c = this.cats.get(id); if (!c) return; this.letgo(id); if (!c.out) for (const h of this.loot) if (h.st === 3 && h.by === id) { h.x = c.x + this.rnd() - .5; h.y = c.y + .6; h.z = c.z + this.rnd() - .5; this.loose(h, this.rnd() * 4 - 2, 4, this.rnd() * 4 - 2); } if (c.item !== null) this.lay(id, 1); for (const b of this.brains) { if (b.hold === id) { b.hold = null; b.next(); } if (b.tgt === id) b.tgt = null; } this.cats.delete(id); this.ev('bye', { id }); }
  leave(id) { const c = this.cats.get(id); if (!this.can(c) || !this.open) return false; c.out = true; c.arm = null; for (const h of this.loot) if (h.by === id && (h.st === 3 || h.st === 1)) h.st = 5; this.ev('out', { id, n: ++this.done, left: Math.max(0, TIME - this.t) }); return true; }
  opens() { if (this.open) return; this.open = true; this.ph.flap.off = true; this.ev('open'); for (const b of this.brains) b.fury(); }
  // 한 마리가 받을 돈
  pay(id) { const c = this.cats.get(id), b = this.bag(id), k = !c ? 0 : c.out ? 1 : c.jail ? 0 : HALF; return { ...b, k, sum: Math.round(b.v * k * this.mul / 10) * 10 }; }
  finish(why) { if (this.phase !== 'run') return; this.phase = 'end'; this.why = why; this.endT = this.t; const pay = {}; for (const id of this.cats.keys()) pay[id] = { ...this.pay(id), i: this.loot.filter(h => h.by === id && (h.st === 3 || h.st === 5)).map(h => h.i) }; this.ev('end', { why, pay, top: this.loot.filter(h => h.st === 5).sort((a, b) => b.v - a.v).slice(0, 8).map(h => h.i) }); }
  // 끝났는지: 다 나갔거나, 다 잡혔거나, 시간이 다 됐거나
  check(dt) {
    if (this.t >= TIME) return this.finish('time'); const L = [...this.cats.values()], hu = L.filter(c => !c.bot), P = hu.length ? hu : L; if (!P.length) return; const free = P.filter(c => !c.jail && !c.out), help = L.some(c => c.bot && !c.jail && !c.out); if (free.length) { this.bust = 0; return; } if (P.every(c => c.out)) { if ((this.bust += dt) > 1.6) this.finish('out'); return; } if (help) { this.bust = 0; return; } if ((this.bust += dt) > 3.2) this.finish(P.some(c => c.out) ? 'out' : 'bust');
  }
  step(dt) {
    this.t += dt; this.weigh(); for (const c of this.cats.values()) { if (c.safe > 0) c.safe -= dt; else c.safe = 0; if (c.under && c.fell && !c.fell.id) c.fell = this.holes.find(h => hyp(h.x - c.fell.x, h.z - c.fell.z) < .7) || c.fell; c.roof = !c.under && this.ph.ceil(c.x, c.z, c.y + .85, .2) - c.y < 2.6; } for (const b of this.bots) b.step(dt); if (!this.live) return; if (this.phase === 'run') { for (const b of this.brains) b.step(dt); if (this.brains.length > 1) { const [a, b] = this.brains, d = hyp(a.x - b.x, a.z - b.z); if (d < 3.4 && d > .01 && a.st !== 'sleep' && b.st !== 'sleep') { const k = (3.4 - d) * .5; const nx = (a.x - b.x) / d, nz = (a.z - b.z) / d; a.x += nx * k; a.z += nz * k; b.x -= nx * k; b.z -= nz * k; } } }
    for (const c of this.cats.values()) { if (c.jail === 'hand') { const b = this.brains[c.hold || 0]; c.x = b.x + Math.sin(b.yaw) * 1.6; c.z = b.z + Math.cos(b.yaw) * 1.6; c.y = 5; } else if (c.jail === 'cage') { const g = this.mark.cage[0]; if (hyp(c.x - g.x, c.z - g.z) > 1.9) { c.x = g.x; c.z = g.z; } c.y = .33; } }
    for (const h of this.loot) this.stepLoot(h, dt);
    for (const s of this.shots) { s.t += dt; s.vy -= 20 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; if (s.t > .06) for (const c of this.cats.values()) if (!c.jail && !c.out && !c.under && !c.safe && hyp(c.x - s.x, c.y + .5 - s.y, c.z - s.z) < 1.0) { s.dead = 1; c.safe = 1.0; this.letgo(c.id); this.ev('hit', { id: c.id, vx: s.vx, vz: s.vz }); break; } if (s.y < .2 || s.t > 3) { s.dead = 1; this.ev('thud', { x: s.x, z: s.z }); } } if (this.shots.length) this.shots = this.shots.filter(s => !s.dead);
    for (const o of this.items) if (o.st === 3 && (o.w = (o.w || 0) + dt) > 34) { o.st = 0; o.w = 0; o.x = o.hx; o.y = o.hy; o.z = o.hz; o.used = 0; }
    if (this.phase === 'run') { if (!this.open && this.t >= TIME - LAST) this.opens(); this.restock(dt); this.check(dt); }
  }
  // 물건이 줄면 고양이들이 안 보는 곳에 새 물건이 놓인다
  restock(dt) {
    if ((this.rs = (this.rs ?? 6) - dt) > 0) return; this.rs = 1.1; let n = 0; const R = []; for (const h of this.loot) if (h.st === 0) n++; else if (h.st === 6) R.push(h); if (n >= this.full0 * .8 || !R.length) return; const P = [...this.cats.values()].filter(c => !c.out);
    for (let g = 0; g < 14; g++) { const h = R[Math.floor(this.rnd() * R.length)]; if (this.loot.some(q => q !== h && (q.st === 0 || q.st === 2) && hyp(q.x - h.hx, q.z - h.hz) < 1.6 && Math.abs(q.y - h.hy) < 2)) continue; if (P.some(c => { const d = hyp(c.x - h.hx, c.z - h.hz); return d < 9 || d < 34 && this.ph.ray(c.x, c.y + .8, c.z, h.hx, h.hy + .5, h.hz, 0, see) > .97; })) continue; h.st = 0; h.by = null; h.x = h.hx; h.y = h.hy; h.z = h.hz; h.known = 0; return; }
  }
  got() { let v = 0; for (const h of this.loot) if (h.st === 3 || h.st === 5) v += h.v; return v; }
  stepLoot(h, dt) {
    if (h.st === 6) return; if (h.st === 0) { h.x = h.hx; h.y = h.hy; h.z = h.hz; return; }
    if (h.st === 1) { const c = this.cats.get(h.by); if (!c || c.jail || c.out) return this.loose(h, 0, 1, 0); if (c.arm && c.arm.i === h.i && c.arm.k === 'loot') { h.lost = 0; h.x = c.arm.x; h.y = c.arm.y - .25; h.z = c.arm.z; } else if ((h.lost = (h.lost || 0) + dt) > 1.2) this.loose(h, 0, 1, 0); return; }
    if (h.st === 4) { const b = this.brains.find(q => q.ch === h && /pick|put/.test(q.st)); if (!b) { h.st = 2; h.vy = 2; h.vx = h.vz = 0; return; } h.x = b.x + Math.sin(b.yaw) * 1.7; h.z = b.z + Math.cos(b.yaw) * 1.7; h.y = 5.2; return; }
    if (h.st !== 2 || h.under) return; if (h.rest && this.t - h.rest > .6 && Math.abs(h.vx) + Math.abs(h.vz) < .02) return;
    const y0 = h.y; h.vy -= 25 * dt; h.x += h.vx * dt; h.z += h.vz * dt; const b = { x: h.x, y: h.y, z: h.z, r: h.r }; this.ph.mv = 1; const w = this.ph.push(b, .7, .25); h.x = b.x; h.z = b.z; if (w) { const v = h.vx * w.nx + h.vz * w.nz; if (v < 0) { h.vx -= 1.5 * v * w.nx; h.vz -= 1.5 * v * w.nz; } } h.y += h.vy * dt; const g = this.ph.floor(h.x, h.z, Math.max(y0, h.y), .16, .2); this.ph.mv = 0;
    if (h.y <= g) { if (h.vy < -5) { this.ev('thump', { x: h.x, y: g, z: h.z, v: -h.vy, i: h.i }); this.noise(h.x, h.z, 9 - h.vy * .6 + h.w * 1.5, 'thump'); } h.y = g; h.vy = h.vy < -4 ? -h.vy * .32 : 0; const k = Math.exp(-(this.ph.on?.tag === 'belt' ? 1 : 5) * dt); h.vx *= k; h.vz *= k; if (hyp(h.vx, h.vz) < .05) { h.vx = h.vz = 0; h.rest ||= this.t; } else h.rest = 0; const q = this.ph.on?.pr; if (q && g > .2) { const dx = h.x - q.X || .02, dz = h.z - q.Z, d = hyp(dx, dz); h.vx += dx / d * 24 * dt; h.vz += dz / d * 24 * dt; } if (g < -1.9 && h.x > -.6) h.under = true; } else h.rest = 0;
  }
}

// ── 고무 팔 한 번 뻗기: 나가는 중(0) → 움켜쥠(1) → 돌아옴(2). 다 끝나면 false
export class Reach {
  constructor(c, k, ref, at) { this.c = c; this.k = k; this.r = ref; this.at = [...at]; this.ph = 0; this.t = 0; this.w = 0; this.d = Math.max(.6, Math.hypot(at[0] - c.x, at[1] - c.y - .5, at[2] - c.z)); this.tip = this.hand(); this.from = [...this.tip]; this.out(0); }
  hand() { const c = this.c, s = Math.sin(c.yaw || 0), q = Math.cos(c.yaw || 0); return [c.x - q * .16 + s * .25, c.y + .52, c.z + s * .16 + q * .25]; }
  back() { const c = this.c, s = Math.sin(c.yaw || 0), q = Math.cos(c.yaw || 0); return [c.x - q * .12 - s * .10, c.y + .72, c.z + s * .12 - q * .10]; }
  out(g) { const h = this.hand(), t = this.tip, a = this.c.arm ||= {}; let dx = t[0] - h[0], dy = t[1] - h[1], dz = t[2] - h[2]; const l = Math.hypot(dx, dy, dz) || 1; Object.assign(a, { x: t[0], y: t[1], z: t[2], dx: dx / l, dy: dy / l, dz: dz / l, len: l, g, k: this.k, i: this.r, ph: this.ph, s: this.k === 'loot' ? 2.3 : 2.5, w: this.ph === 0 ? .1 : this.ph === 1 ? .8 : .45 }); }
  // got: 0 아직, 1 잡았다, -1 놓쳤다
  step(dt, at, got) {
    if (at) this.at = [...at]; this.t += dt; const A = this.at, H = this.hand(); if (this.ph === 0) { const T = this.d / 34 + .05, u = Math.min(1, this.t / T), k = 1 - (1 - u) ** 1.7; for (let i = 0; i < 3; i++) this.tip[i] = H[i] + (A[i] - H[i]) * k; this.tip[1] += Math.sin(u * Math.PI) * this.d * .05; this.out(.1 * u); if (u >= 1) { this.ph = 1; this.t = 0; } return true; }
    if (this.ph === 1) { this.tip = [...A]; this.out(Math.min(1, this.t / .07)); if (got > 0) { this.ph = 2; this.t = 0; this.from = [...A]; this.d = Math.max(.6, Math.hypot(A[0] - H[0], A[1] - H[1], A[2] - H[2])); this.full = 1; } else if (got < 0) { this.ph = 2; this.t = 0; this.from = [...A]; this.full = 0; } return true; }
    const B = this.full ? this.back() : H, T = this.d / (this.full ? 24 / (1 + this.w * .26) : 40) + .06, u = Math.min(1, this.t / T), k = u * u * (3 - 2 * u); for (let i = 0; i < 3; i++) this.tip[i] = this.from[i] + (B[i] - this.from[i]) * k; this.tip[1] += Math.sin(u * Math.PI) * this.d * .07; this.out(this.full ? 1 : .3); return u < 1;
  }
}

// 혼자 갈 때 따라오는 조수: 쉬우면 부지런하고 용감하다
export const HELP = [{ lazy: .25, brave: 6, sly: .25, skill: 1 }, { lazy: 1, brave: 12, sly: .4 }, { lazy: 1.3, brave: 13, sly: .5 }];

// ── 컴퓨터 고양이: 물건을 훔치고, 숨고, 친구를 구하고, 문이 열리면 달아난다
export class Bot {
  constructor(sim, id, o = {}) { this.s = sim; this.id = id; this.m = new Mover(sim.ph); this.c = sim.add(id, { bot: true, ...o }); this.m.put(this.c.x, 0, this.c.z, Math.PI / 2); this.st = 'wait'; this.t = 0; this.I = { x: 0, z: 0, jump: false, held: false, dash: false }; this.rnd = rng(sim.seed * 31 + sim.bots.length * 7 + 1); this.skill = o.skill ?? .8; this.max = o.max ?? 15; this.lazy = o.lazy ?? 0; this.slow = o.slow ?? 0; this.brave = o.brave ?? 12; this.idle = .6; this.bad = new Map(); sim.bots.push(this); }
  set(st) { this.st = st; this.t = 0; this.path = null; this.rp = -1; this.k = 0; }
  // 훔칠 것 고르기: 값, 거리, 쥐와의 거리
  goal() {
    const s = this.s, m = this.m, b = this.b; if ((this.c.bw || 0) >= this.max) return null; let best = null, bv = -1e9; for (const h of s.loot) { if (h.st !== 0 && h.st !== 2 || h.under || h.c === 3 || h.fish && h.c > 1 || (this.bad.get(h.i) || 0) > s.t) continue; if (s.bots.some(q => q !== this && q.ch === h)) continue; const d = hyp(h.x - m.x, h.z - m.z), q = hyp(h.x - b.x, h.z - b.z); const v = Math.sqrt(Math.min(h.v, this.lazy ? 260 : 900)) * .62 - h.w * .9 - d * .55 + Math.min(24, q) * .36 + this.rnd() * 6 + (h.st === 2 ? 5 : 0); if (v > bv) { bv = v; best = h; } } return best;
  }
  // 그 물건에 팔이 닿는 바닥 자리
  stand(h) { const s = this.s, N = s.navc, m = this.m; let best = null, bv = 1e9; for (let i = 0; i < 70; i++) { const a = this.rnd() * 6.283, r = 1.2 + this.rnd() * 9.3, x = h.x + Math.cos(a) * r, z = h.z + Math.sin(a) * r; if (!N.ok(x, z) || Math.hypot(r, h.y - .5) > REACH - .8) continue; const v = hyp(x - m.x, z - m.z) + r * .4; if (v < bv && s.ph.ray(x, s.ph.rug(x, z) + .62, z, h.x, h.y + .42, h.z, 0, see) > .975) { bv = v; best = [x, z]; } } return best; }
  // 바닥 길로 걷기
  walk(x, z, run = 1, near = .6) {
    const m = this.m;
    this.rp -= this.dt; if (this.rp < 0 || (this.gx !== x || this.gz !== z) && this.rp < 1.1) { this.gx = x; this.gz = z; this.rp = 1.2 + this.rnd(); const b = this.b, awake = b.st !== 'sleep'; this.path = this.s.navc.path(m.x, m.z, x, z, awake ? (i, j) => { const d = hyp(i - b.x, j - b.z); return d < 13 ? (13 - d) * .55 : 0; } : null); this.pi = 1; }
    if (!this.path) { this.to(x, z, 1); return false; } const p = this.path; let q = p[Math.min(this.pi, p.length - 1)]; while (this.pi < p.length - 1 && hyp(q[0] - m.x, q[1] - m.z) < .55) q = p[++this.pi]; if (this.pi >= p.length - 1 && hyp(x - m.x, z - m.z) < near) return true; this.to(q[0], q[1], run); return false;
  }
  to(x, z, k) { const m = this.m, d = hyp(x - m.x, z - m.z) || 1; this.I.x = (x - m.x) / d * k; this.I.z = (z - m.z) / d * k; return d < .5; }
  drop() { const a = this.arm; this.arm = null; this.c.arm = null; if (a?.full && a.k === 'loot') this.s.letgo(this.id); }
  stepArm(dt) {
    const a = this.arm, s = this.s; if (!a) return; let got = 0, at = null; if (a.k === 'loot') { const h = s.loot[a.r]; if (a.ph < 2) at = [h.x, h.y + .35, h.z]; if (a.ph === 1 && !a.asked) { a.asked = 1; if (s.take(this.id, a.r)) { got = 1; a.w = h.w; } else { got = -1; this.bad.set(h.i, s.t + (h.dome === false && h.fish ? .5 : 20)); } } } else { const o = s.cats.get(a.r); if (!o?.jail || (o.jail === 'hand') !== !!a.handy) got = -1; else { if (a.ph < 2 && a.handy) { const b = s.brains[o.hold || 0]; at = [b.x + Math.sin(b.yaw) * 1.3, 5.2, b.z + Math.cos(b.yaw) * 1.3]; } if (a.ph === 1 && (a.p = (a.p || 0) + dt) > (a.handy ? 1.6 : 2.2) * s.D.save) { s.rescue(this.id, a.r); got = -1; } } }
    if (a.ph === 0 && got < 0) { a.ph = 2; a.t = 0; a.from = [...a.tip]; a.full = 0; } if (a.step(dt, at, got)) return; const full = a.full; this.arm = null; this.c.arm = null; if (a.k === 'loot' && full) { s.stash(this.id, a.r); this.c.emo = 'stow'; this.c.emoT = .34; }
  }
  step(dt) {
    const s = this.s, m = this.m, c = this.c, I = this.I, b = this.b = s.mouse(m.x, m.z); this.dt = dt; this.t += dt; I.x = I.z = 0; I.jump = I.dash = false; if (c.emoT > 0) { c.emoT -= dt; if (c.emoT <= 0) c.emo = null; } if (c.out) return; if (c.jail) { this.ch = null; this.drop(); m.put(c.x, c.y, c.z); c.st = 'ground'; c.sp = 0; if (c.jail === 'cage' && (this.cry = (this.cry || 0) - dt) < 0) { this.cry = 5 + this.rnd() * 4; c.rattle = 1.2; } this.st = 'wait'; this.idle = .4; return; } c.rattle = 0; m.wt = c.bw || 0; m.armed = this.arm ? 1 : 0;
    const d = hyp(b.x - m.x, b.z - m.z), hot = (b.tgt === this.id && /chase|grab|dive|spot|hunt|reach|peek/.test(b.st) || d < 7 && b.st !== 'sleep' && b.st !== 'stun' && !/slip|ouch|drink|mirror|tired/.test(b.st));
    this.ht = hot ? (this.ht || 0) + dt : 0; if (hot && this.ht >= (this.slow || 0) && this.st !== 'flee' && !(this.st === 'exit' && m.x > HW - 10 && d > 5)) { this.drop(); this.ch = null; this.set('flee'); } const f = this['b_' + this.st]; if (f) f.call(this, dt, d, hot);
    // 덮치려는 순간 옆으로 몸을 던진다 (가끔은 늦는다)
    if (b.tgt === this.id && /dive|grab/.test(b.st)) { if (b.t > .16 && b.t < .5 && !this.dg) { this.dg = 1; if (this.rnd() < this.skill * (b.st === 'dive' ? .8 : .42)) { this.sd = this.rnd() < .5 ? 1 : -1; this.sT = .42; } } } else this.dg = 0; if (this.sT > 0) { this.sT -= dt; I.x = Math.cos(b.yaw) * this.sd; I.z = -Math.sin(b.yaw) * this.sd; if (m.cd <= 0) I.dash = true; else if (m.st === 'ground') I.jump = I.held = true; }
    if (m.st === 'climb') I.jump = true; if (this.stuckT === undefined) this.stuckT = 0; if (hyp(I.x, I.z) > .3 && hyp(m.vx, m.vz) < .5 && m.st === 'ground') { this.stuckT += dt; if (this.stuckT > .35) { I.jump = I.held = true; if (this.stuckT > 2.2) { this.stuckT = 0; if (this.ch) this.bad.set(this.ch.i, s.t + 25); this.set('wait'); } } } else this.stuckT = Math.max(0, this.stuckT - dt);
    m.step(dt, I); m.ev.length = 0; if (m.y < -1.2 && m.x > .8) { m.y = 0; m.x += 1.2; } if (this.arm && this.arm.ph < 2) m.yaw = Math.atan2(this.arm.at[0] - m.x, this.arm.at[2] - m.z); Object.assign(c, { x: m.x, y: m.y, z: m.z, yaw: m.yaw, vx: m.vx, vy: m.vy, vz: m.vz, sp: m.sp, st: m.st, air: m.air, dash: m.dsh > 0, under: false }); this.stepArm(dt); if (m.sp > 3 && (this.nz = (this.nz || 0) - dt) < 0) { this.nz = .32; s.noise(m.x, m.z, (m.sp > 8 ? 9 : 6.3) + Math.min(5, m.wt * .28), 'step', this.id); }
    if (s.open && m.x > OUT - .6) s.leave(this.id);
  }
  b_wait(dt) {
    const s = this.s, m = this.m; if (this.t < this.idle) return; this.idle = .4 + this.rnd() * .6 + this.lazy * (1.5 + this.rnd() * 3); const j = [...s.cats.values()].find(c => c.jail === 'cage' && c.id !== this.id), g = s.mark.cage[0]; if (j && s.brains.every(q => hyp(q.x - g.x, q.z - g.z) > (this.brave || 12) || /sleep|stun|ouch|slip|tired/.test(q.st)) && !s.bots.some(b => b !== this && b.st === 'save')) { this.who = j.id; return this.set('save'); }
    const left = TIME - s.t; if (!j && left < LAST + 34) { this.spot = null; return this.set('exit'); } this.ch = this.goal(); if (!this.ch) return this.set('hide'); this.at = this.stand(this.ch); if (!this.at) { this.bad.set(this.ch.i, s.t + 40); this.ch = null; this.idle = .05; return this.set('wait'); } this.set('go');
  }
  b_go() { const h = this.ch, s = this.s, m = this.m; if (this.arm) return; if (!h || h.st !== 0 && h.st !== 2) { this.ch = null; return this.set('wait'); } if (this.walk(this.at[0], this.at[1], this.b.st === 'sleep' ? .5 : 1, .7) || this.t > .4 && m.st === 'ground' && (this.k = (this.k + 1) % 12) === 0 && s.clear(m, h.x, h.y + .42, h.z, REACH - 1)) { if (s.clear(m, h.x, h.y + .42, h.z, REACH)) { this.arm = new Reach(this.c, 'loot', h.i, [h.x, h.y + .35, h.z]); this.arm.w = h.w; this.set('pull'); } else { this.bad.set(h.i, s.t + 30); this.set('wait'); } } if (this.t > 45) { this.bad.set(h.i, s.t + 40); this.set('wait'); } }
  b_pull() { if (!this.arm || this.t > 6) { this.ch = null; this.set('wait'); } }
  b_hide(dt, d) { if (!this.spot || this.t < .1) { this.spot = this.nook(); } if (this.spot) this.walk(this.spot[0], this.spot[1], .6); if (this.t > 4) { this.spot = null; this.set('wait'); } }
  // 지붕이 있는 숨을 곳
  nook() { const s = this.s, m = this.m, b = this.b; let best = null, bv = -1e9; for (let i = 0; i < 40; i++) { const a = this.rnd() * 6.28, r = 2 + this.rnd() * 15, x = m.x + Math.cos(a) * r, z = m.z + Math.sin(a) * r; if (!s.navc.ok(x, z)) continue; const v = (s.ph.ceil(x, z, .9, .2) < 2.2 ? 8 : 0) + Math.min(20, hyp(x - b.x, z - b.z)) * .4 - r * .3; if (v > bv) { bv = v; best = [x, z]; } } return best; }
  b_save(dt) { const s = this.s, g = s.mark.cage[0], j = s.cats.get(this.who), m = this.m; if (this.arm) return; if (!j || j.jail !== 'cage') return this.set('wait'); if (this.done === this.t) return; if (hyp(m.x - g.x, m.z - g.z) < 9 && m.st === 'ground' && s.ph.ray(m.x, m.y + .62, m.z, g.x, 1.5, g.z, 0, o => see(o) || o.tag === 'cage') > .75) { this.arm = new Reach(this.c, 'save', this.who, [g.x, 1.5, g.z]); return; } this.walk(g.x - 3.4, g.z, 1, .8); if (this.t > 40) this.set('wait'); }
  // 현관 가까이 숨어서 기다릴 곳
  perch() { const s = this.s, b = this.b; const P = PERCH; let best = [P[0] + 1, DOOR], bv = -1e9; for (let i = 0; i < 60; i++) { const x = P[0] + this.rnd() * P[2], z = P[1] + this.rnd() * P[3]; if (!s.navc.ok(x, z)) continue; const v = (s.ph.ceil(x, z, .9, .2) < 2.2 ? 9 : 0) + Math.min(20, hyp(x - b.x, z - b.z)) * .5 - hyp(x - HW, z - DOOR) * .35; if (v > bv) { bv = v; best = [x, z]; } } return best; }
  b_exit(dt) {
    const s = this.s, m = this.m, left = TIME - s.t, clear = s.brains.every(b => hyp(b.x - HW + 2, b.z - DOOR) > 11 || /stun|slip|ouch|drink|mirror|carry|tired/.test(b.st) || b.tgt && b.tgt !== this.id && /chase|grab|dive/.test(b.st)); if (s.open && m.x > HW - 5 && Math.abs(m.z - DOOR) < 2.4) { this.to(HW + .8, DOOR, 1); if (m.cd <= 0 && this.rnd() < .1) this.I.dash = true; return; }
    if (s.open && (clear || left < 14 || m.x > HW - 13 && hyp(this.b.x - m.x, this.b.z - m.z) > 9)) this.walk(HW - 3, DOOR, 1, .8); else { if (!this.spot) this.spot = this.perch(); if (hyp(m.x - this.spot[0], m.z - this.spot[1]) > 1.4) this.walk(this.spot[0], this.spot[1], .8, 1); } const j = [...s.cats.values()].find(c => c.jail === 'cage' && c.id !== this.id); if (j && left > 28 && this.t > 2) { this.spot = null; this.set('wait'); this.idle = .1; }
  }
  b_flee(dt, d, hot) {
    const s = this.s, m = this.m, b = this.b; if (this.t > 1.2 && !hot && d > 9 || /tired|stun|slip|ouch|drink|mirror/.test(b.st) && d > 2.4) { this.spot = null; this.idle = .3; return this.set('wait'); }
    if (!this.spot || this.t - this.spT > 2.4) { this.spT = this.t; let best = null, bv = -1e9; const N = s.navc; for (let i = 0; i < 46; i++) { const a = this.rnd() * 6.28, r = 3 + this.rnd() * 17, x = m.x + Math.cos(a) * r, z = m.z + Math.sin(a) * r; if (!N.ok(x, z)) continue; const dm = hyp(x - b.x, z - b.z), roof = s.ph.ceil(x, z, .9, .2) < 2.2 ? 1 : 0, away = ((x - m.x) * (m.x - b.x) + (z - m.z) * (m.z - b.z)) / (r * Math.max(1, d)); const v = dm * .5 + away * 5 + roof * 7 - r * .28; if (v > bv) { bv = v; best = [x, z]; } } this.spot = best || [m.x, m.z]; this.rp = Math.min(this.rp, 1); }
    if (this.walk(this.spot[0], this.spot[1], 1)) { const roof = s.ph.ceil(m.x, m.z, m.y + .9, .2) < 2.4; if (!roof || b.st === 'reach' || b.st === 'peek' && this.rnd() < .03) this.spot = null; } if (d < 5.2 && m.cd <= 0 && this.rnd() < this.skill * .2) this.I.dash = true; if (this.c.bn > 2 && d < 5 && this.rnd() < .012 * this.skill) s.toss(this.id);
  }
}
