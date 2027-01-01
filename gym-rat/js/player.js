// 내 고양이: 조작, 고무 팔로 겨누기, 땅굴 들어가고 나가기
import { Mover, clamp, hyp, DEN } from './phys.js';
import { crawl, FL } from './tun.js';
import { GATE, OUT } from './plan.js';
import { ITEM, REACH, Reach } from './sim.js';

const HOLD = { hand: 1.25, cage: 1.7, dig: .85, up: .65, gadget: .4 }, see = o => o.tag === 'mouseonly' || o.tag === 'climb' || o.tag === 'cage';
export class Player {
  constructor(sim, id, req, say) { this.s = sim; this.id = id; this.c = sim.cats.get(id); this.m = new Mover(sim.ph); this.req = req; this.say = say; this.ctx = null; this.dctx = null; this.hold = 0; this.nz = 0; this.dn = 0; this.stat = { dug: 0, holes: 0, caught: 0, save: 0, toss: 0, lure: 0 }; this.ev = []; this.eye = null; this.aimT = 0; this.arm = null; }
  put(x, y, z, yaw = 0) { this.m.put(x, y, z, yaw); this.c.under = false; Object.assign(this.c, { x, y, z, yaw }); this.ev.push(['cut']); }
  out(k, d) { this.ev.push([k, d]); }
  // 지금 단추로 할 수 있는 일: 친구 구하기 > 겨눈 물건 > 함정 물건 > 놓기
  find() {
    const s = this.s, c = this.c, m = this.m, M = s.mark; if (c.jail) return { k: 'help', n: '도와줘!' }; if (c.out || this.tumble > 0) return null; const near = (x, z, r, y = m.y, h = 2) => hyp(x - m.x, z - m.z) < r && Math.abs(y - m.y) < h;
    if (!c.under) for (const [id, o] of s.cats) if (o.jail && id !== this.id) { const hand = o.jail === 'hand', b = s.brains[o.hold || 0], g = hand ? { x: b.x + Math.sin(b.yaw) * 1.3, y: 5.2, z: b.z + Math.cos(b.yaw) * 1.3 } : { x: M.cage[0].x, y: 1.5, z: M.cage[0].z }; const d = Math.hypot(g.x - m.x, g.y - m.y - .5, g.z - m.z); if (d < REACH && (d < 4 || s.ph.ray(m.x, m.y + .62, m.z, g.x, g.y, g.z, 0, see) > .8)) return { k: 'save', n: `${o.name || '친구'} 구하기`, id, hand, at: [g.x, g.y, g.z], t: hand ? HOLD.hand : HOLD.cage }; }
    const h = this.tg; if (h && (h.st === 0 || h.st === 2)) return h.dome ? { k: 'loot', n: '유리 돔 치우기', i: h.i, h } : { k: 'loot', n: h.n, v: h.v, w: h.w, i: h.i, h }; if (c.under) return null;
    if (c.item === null) for (const o of s.items) if ((o.st === 0 || o.st === 2 && o.at + 1.5 < s.t) && near(o.x, o.z, 2, o.y, 1.7)) return { k: 'grabItem', n: ITEM[o.k] + ' 줍기', i: o.i };
    const G = [['alarm', M.alarm[0], '자명종 울리기'], ['phone', M.phone[0], '전화벨 울리기'], ['dance', M.record[0], '전축 틀기']]; for (const [k, p, n] of G) { const d = Math.hypot(p.x - m.x, p.y - m.y, p.z - m.z); if (d < 9 && (d < 2.4 || s.ph.ray(m.x, m.y + .62, m.z, p.x, p.y + .5, p.z, 0, see) > .9)) { const w = Math.ceil((s.gcd[k] || 0) - s.t); if (w > 0) { if (d < 3) return { k: '', n: `${w}초 뒤에`, off: 1 }; continue; } return { k: 'gadget', n, g: k, at: [p.x, p.y + .35, p.z] }; } }
    if (c.item !== null) return { k: 'lay', n: ITEM[s.items[c.item].k] + (s.items[c.item].k === 'decoy' ? ' 놓기' : ' 설치') }; return null;
  }
  // 화면 가운데에서 가장 가까운 물건을 겨눈다. eye = {x,y,z, dx,dy,dz}
  aim() {
    const s = this.s, c = this.c, m = this.m, E = this.eye; if (c.jail || c.out || this.arm) return; let L = []; for (const h of s.loot) {
      if (h.st !== 0 && h.st !== 2 || !!h.under !== !!c.under) continue; const dx = h.x - m.x, dy = h.y + .35 - m.y - .5, dz = h.z - m.z, d = Math.hypot(dx, dy, dz); if (d > REACH) continue; let a = 0; if (E && !c.under) { const x = h.x - E.x, y = h.y + .4 - E.y, z = h.z - E.z, l = Math.hypot(x, y, z) || 1; a = Math.acos(clamp((x * E.dx + y * E.dy + z * E.dz) / l, -1, 1)); if (a > .78 && d > 2.2) continue; } else { a = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - m.yaw), Math.cos(Math.atan2(dx, dz) - m.yaw))) * .4; }
      L.push([h, a * 1.0 + d * .022 - (h === this.tg ? .06 : 0) - (d < 2 ? .25 : 0), d]);
    } L.sort((a, b) => a[1] - b[1]); let t = null; for (const [h, , d] of L.slice(0, 7)) if (d < 1.7 || c.under || s.ph.ray(m.x, m.y + .62, m.z, h.x, h.y + .42, h.z, 0, see) > .97 - .4 / d) { t = h; break; } this.tg = t;
  }
  // 땅파기 단추로 할 수 있는 일
  findDig() {
    const s = this.s, c = this.c, m = this.m; if (c.jail || c.out || this.tumble > 0 || this.arm) return null; if (c.under) { const h = s.holes.find(h => !h.st && hyp(h.x - m.x, h.z - m.z) < 1.15); if (h) return { k: 'exit', n: '올라가기', h }; if (m.x < 1) return null; return s.holeOk(m.x, m.z) ? { k: 'up', n: '위로 뚫기', t: HOLD.up } : { off: 1, n: '위가 막혔어요' }; }
    if (m.y > s.ph.rug(m.x, m.z) + .06 || m.st !== 'ground' || m.x < 1) return null; return s.holeOk(m.x, m.z) ? { k: 'dig', n: '굴 파기', t: HOLD.dig } : { off: 1, n: '여긴 못 파요' };
  }
  shoot(X) { const c = this.c, h = X.h; this.arm = new Reach(c, X.k, X.k === 'loot' ? X.i : X.k === 'save' ? X.id : X.g, X.at || [h.x, h.y + .35, h.z]); this.arm.X = X; if (h) this.arm.w = h.w; this.out('arm'); }
  stopArm() { if (!this.arm) return; const a = this.arm; this.arm = null; this.c.arm = null; if (a.k === 'loot' && a.full) this.req('letgo'); }
  // 팔 움직이기
  stepArm(dt, I) {
    const a = this.arm, s = this.s, c = this.c; if (!a) return; const X = a.X; let at = null, got = 0; if (X.k === 'loot') {
      const h = s.loot[X.i]; if (a.ph < 2) { at = [h.x, h.y + .35, h.z]; if (h.st === 1 && h.by !== this.id || h.st > 2) got = -1; } if (a.ph === 1) { if (!a.asked) { a.asked = 1; const r = this.req('take', X.i); if (r === false) got = -1; this.out('snatch', X.i); } if (h.st === 1 && h.by === this.id) got = 1; else if (a.t > .7) got = -1; if (got > 0) this.out('got', X.i); }
      if (a.ph === 2 && a.full && (h.st !== 1 || h.by !== this.id)) { a.full = 0; }
    } else if (X.k === 'save') {
      const o = s.cats.get(X.id), b = o && s.brains[o.hold || 0]; if (!o?.jail || !!(o.jail === 'hand') !== !!X.hand) got = a.done ? 1 : -1; else if (a.ph < 2 && X.hand) at = [b.x + Math.sin(b.yaw) * 1.3, 5.2, b.z + Math.cos(b.yaw) * 1.3]; if (a.ph === 1 && !got) { if (I.actHeld) { a.p = (a.p || 0) + dt; c.wp = clamp(a.p / X.t, 0, 1); if (a.p >= X.t && !a.asked) { a.asked = 1; a.done = 1; this.stat.save++; this.req('rescue', X.id); } if ((a.tk = (a.tk || 0) - dt) < 0) { a.tk = .34; this.out('tug', X.hand); } } else if (a.p > .02 || a.t > .5) got = -1; } if (a.ph < 2) { const g = at || a.at; if (hyp(g[0] - c.x, g[2] - c.z) > REACH + 2) got = -1; }
    } else if (X.k === 'miss') { if (a.ph === 1) got = -1; } else if (X.k === 'gadget') { if (a.ph === 1) { got = -1; this.stat.lure++; this.req('gadget', X.g); } }
    if (a.ph === 0 && got < 0) { a.ph = 2; a.t = 0; a.from = [...a.tip]; a.full = 0; } if (a.step(dt, at, got)) return; const full = a.full && X.k === 'loot'; this.arm = null; c.arm = null; c.wp = 0; if (full) { this.req('stash', X.i); c.emo = 'stow'; c.emoT = .34; this.out('stash', X.i); }
  }
  step(dt, I) {
    const s = this.s, c = this.c, m = this.m; if (!c) return; const J = c.jail || ''; if ((this.aimT -= dt) <= 0) { this.aimT = .09; this.aim(); } this.ctx = this.find(); this.dctx = this.findDig(); c.work = null; c.wp = 0; if (c.emoT > 0) { c.emoT -= dt; if (c.emoT <= 0) c.emo = null; } this.toastCd = Math.max(0, (this.toastCd || 0) - dt); c.rattle = Math.max(0, (c.rattle || 0) - dt); if (J || c.out) this.stopArm();
    if (J !== this.pj) { if (J === 'hand') { this.stat.caught++; c.under = false; } if (!J && this.pj) { this.put(c.x, Math.max(0, c.y > 3 ? 0 : c.y), c.z, m.yaw); m.vy = 4; } this.pj = J; }
    if (J) { c.tumble = 0; this.tumble = 0; if ((I.act || I.meow) && !(c.emoT > .1)) { c.rattle = 1.1; c.emo = 'meow'; c.emoT = 1; this.req('meow'); this.out('tap', J); } if (J === 'cage') { const g = s.mark.cage[0], n = [...s.cats.keys()].indexOf(this.id); c.x = g.x + Math.cos(n * 2.1 + 2.6) * 1.2; c.z = g.z + Math.sin(n * 2.1 + 2.6) * 1.2; c.y = .33; c.yaw = Math.atan2(c.x - g.x, c.z - g.z); } c.sp = c.vx = c.vz = 0; c.st = 'ground'; c.dash = c.dig = false; c.stk = 0; return; }
    if (c.out) { c.sp = 0; return; }
    if (this.tumble > 0) { this.tumble -= dt; c.tumble = 1; const d = s.mark.drum[0]; c.x = d.x; c.z = d.z; c.y = .95; if (this.tumble <= 0) { c.tumble = 0; m.put(d.x - 2.6, 1.2, d.z, -Math.PI / 2); m.vx = -9; m.vy = 6.5; m.stk = .5; this.out('spit'); } return; }
    // 버튼
    const X = this.ctx, D = this.dctx; let work = null, t = 0; if (I.digHeld && D?.t && this.lock !== 'd') { work = D.k; t = D.t; } if (!I.digHeld && this.lock === 'd') this.lock = null;
    if (work) { if (this.wk !== work) { this.wk = work; this.hold = 0; } this.hold += dt; c.work = 'dig'; I = { ...I, x: 0, z: 0, jump: false, dash: false }; if (this.hold >= t) { this.hold = 0; this.wk = null; this.lock = 'd'; this.finish(work); } } else { this.wk = null; this.hold = 0; } if (work) c.wp = this.hold / t;
    if (I.act && !this.arm && !work) { if (X && !X.off) { if (X.k === 'loot' || X.k === 'save' || X.k === 'gadget') this.shoot(X); else if (X.k === 'grabItem') this.req('grabItem', X.i); else if (X.k === 'lay') this.req('lay'); } else if (X?.off) this.out('no', X.n); else if (!c.under) this.miss(); }
    if (I.toss && !this.arm) { if (c.bn > 0) { this.stat.toss++; this.req('toss'); c.emo = 'toss'; c.emoT = .38; } else this.out('no', '봉투가 비었어요'); }
    if (I.dig && D && !D.t) { if (D.k === 'exit') this.emerge(D.h); else this.out('no', D.n); } else if (I.dig && !D && !c.under && m.x > 1 && !this.arm) this.out('no', '바닥에서만 팔 수 있어요'); if (I.meow && !(c.emoT > .2)) { c.emo = 'meow'; c.emoT = .8; this.req('meow'); }
    m.wt = c.bw || 0; m.armed = this.arm ? 1 : 0; if (this.arm?.X.k === 'save' && this.arm.ph === 1) I = { ...I, x: I.x * .35, z: I.z * .35, jump: false }; if (c.under) this.below(dt, I); else this.above(dt, I);
    if (this.arm && !c.under) { const A = this.arm.at; if (this.arm.ph < 2) m.yaw = Math.atan2(A[0] - m.x, A[2] - m.z); }
    Object.assign(c, { x: m.x, y: m.y, z: m.z, yaw: m.yaw, vx: m.vx, vz: m.vz, vy: m.vy, sp: m.sp, st: c.under ? 'under' : m.st, air: m.air, dash: m.dsh > 0, dig: c.under && m.dig, stk: Math.max(0, m.stk) }); this.stepArm(dt, I);
    c.flip = m.flip > 0; for (const e of m.ev) this.ev.push(e); m.ev.length = 0;
    // 손님일 때: 내 화면에서 쥐 손이 닿았는지는 내가 판단한다 (늦게 도착한 소식 때문에 억울하게 잡히지 않게)
    if (!s.live) { this.gc = (this.gc || 0) - dt; if (this.gc <= 0) s.brains.forEach((b, i) => { if (b.grabs(c)) { this.gc = .4; this.req('grabbed', i); } }); }
    if (s.open && m.x > OUT + .9 && !c.out) this.req('leave');
  }
  // 아무것도 없는 곳으로 팔을 휙 뻗어 본다
  miss() { const m = this.m, E = this.eye, d = 5.5, dx = E ? E.dx : Math.sin(m.yaw), dy = E ? clamp(E.dy + .25, -.2, .8) : 0, dz = E ? E.dz : Math.cos(m.yaw), l = Math.hypot(dx, dy, dz) || 1, k = this.s.ph.ray(m.x, m.y + .6, m.z, m.x + dx / l * d, m.y + .6 + dy / l * d, m.z + dz / l * d, 0, see) * .95; this.arm = new Reach(this.c, 'miss', -1, [m.x + dx / l * d * k, m.y + .6 + dy / l * d * k, m.z + dz / l * d * k]); this.arm.X = { k: 'miss' }; this.out('arm'); }
  above(dt, I) {
    const s = this.s, m = this.m, c = this.c, M = s.mark; if (m.stk > 0 && I.jump) this.out('tap', 'trap'); m.step(dt, I);
    if (m.y < -1.05 && m.x > -.6) { const h = s.holes.find(h => !h.st && hyp(h.x - m.x, h.z - m.z) < 1.3); this.enter(h, m.x, m.z); return; }
    if (m.x > -1.62 && m.x < -.4 && m.y < -1.4 && Math.abs(m.z - GATE) < 1.35) { this.enter(null, Math.max(m.x, -1.4), m.z); return; }
    if (m.st === 'ground' && m.sp > 3 && (this.nz -= dt) <= 0) { this.nz = .32; this.req('noise', m.x, m.z, (m.sp > 8 ? 9 : 6.3) + Math.min(5, m.wt * .28), 'step'); }
    // 쥐가 깔아 둔 덫
    if (m.stk <= 0 && !(c.safe > 0)) for (const q of this.traps || []) if (q.off <= 0 && hyp(q.x - m.x, q.z - m.z) < .95 && m.y < .5) { q.off = 9; m.stk = 1.7; m.vx = m.vz = 0; m.dsh = 0; this.stopArm(); this.out('snap', q.i); this.req('show', 'snap', q.i); this.req('noise', m.x, m.z, 20, 'crash'); }
    const t = M.toaster[0]; if (this.toastCd <= 0 && hyp(t.x - m.x, (t.z - m.z) * 1.4) < 1.55 && m.y > 4.7 && m.y < 7.2 && m.vy <= .5) { this.toastCd = 1.6; m.vy = 18.4; m.st = 'air'; m.man = m.cl = null; m.air = 0; this.out('toast'); this.req('show', 'toast'); this.req('noise', m.x, m.z, 13, 'boing'); }
    const h = M.hot[0]; if (this.toastCd <= 0 && hyp(h.x - m.x, h.z - m.z) < 1.25 && m.y > 4.6 && m.y < 5.4 && m.st !== 'climb') { this.toastCd = .5; m.vy = 9.5; m.st = 'air'; this.out('hot'); this.req('noise', m.x, m.z, 14, 'meow'); }
    const d = M.drum[0]; if (this.toastCd <= 0 && hyp(d.x - m.x, d.z - m.z) < .7 && m.y > .6 && m.y < 1.4) { this.toastCd = 6; this.tumble = 1.5; this.stopArm(); this.out('drum'); }
    const q = M.scale[0]; if (hyp(q.x - m.x, q.z - m.z) < 1 && m.y > .3 && m.y < .7 && m.st === 'ground') { if (!this.onScale) { this.onScale = 1; this.out('scale'); } } else this.onScale = 0; for (const e of m.ev) if (e[0] === 'splash') this.req('noise', m.x, m.z, 13, 'splash'); else if (e[0] === 'land' && e[1] > 13) this.req('noise', m.x, m.z, 9 + m.wt * .3, 'step');
  }
  below(dt, I) {
    const s = this.s, m = this.m, c = this.c; if (I.jump) { const D = this.dctx; if (D?.k === 'exit') return this.emerge(D.h); } const n = crawl(s.tun, m, dt, I); if (n) this.stat.dug += n * .25; if (m.dig) { if ((this.dn -= dt) <= 0) { this.dn = .5; this.req('noise', m.x, m.z, 9.5, 'dig'); this.out('scoop', n); } } if (m.x < -1.8 && Math.abs(m.z - GATE) < 2.4) { this.put(-2.75, DEN, clamp(m.z, GATE - .7, GATE + .7), -Math.PI / 2); m.vx = -3; }
  }
  enter(h, x, z) { const m = this.m, c = this.c; this.stopArm(); m.man = m.cl = null; m.dsh = 0; m.vy = 0; m.y = FL; m.x = h ? h.x : x; m.z = h ? h.z : z; m.st = 'under'; c.under = true; c.fell = h ? { id: h.id, x: h.x, z: h.z, st: 0 } : null; if (this.s.tun.at(m.x, m.z) < 128) this.s.tun.carve(m.x, m.z, 1.05); this.out('under', !!h); }
  emerge(h) { const c = this.c, m = this.m; c.fell = null; this.put(h.x, this.s.ph.rug(h.x, h.z) + .02, h.z, m.yaw); m.vy = 7.2; m.vx = Math.sin(m.yaw) * 4.4; m.vz = Math.cos(m.yaw) * 4.4; m.st = 'air'; m.nohole = .6; this.out('emerge'); }
  finish(k) { const m = this.m; if (k === 'dig') { this.stat.holes++; this.req('hole', m.x, m.z); this.enter(null, m.x, m.z); this.c.fell = { x: m.x, z: m.z, st: 0 }; } else if (k === 'up') { const x = m.x, z = m.z; this.stat.holes++; this.req('hole', x, z); this.emerge({ x, z }); } }
}
