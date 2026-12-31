// 내 고양이: 조작, 땅굴 들어가고 나가기, 할 수 있는 일 찾기
import { Mover, clamp, hyp, DEN } from './phys.js';
import { crawl, FL } from './tun.js';
import { ITEM } from './sim.js';

const HOLD = { dome: 1.9, save: 1.5, dig: 1.0, up: .75, gadget: .5 };
export class Player {
  constructor(sim, id, req, say) { this.s = sim; this.id = id; this.c = sim.cats.get(id); this.m = new Mover(sim.ph); this.req = req; this.say = say; this.ctx = null; this.dctx = null; this.hold = 0; this.nz = 0; this.dn = 0; this.stat = { dug: 0, caught: 0, cheese: 0, save: 0 }; this.ev = []; this.tj = 0; }
  put(x, y, z, yaw = 0) { this.m.put(x, y, z, yaw); this.c.under = false; Object.assign(this.c, { x, y, z, yaw }); this.ev.push(['cut']); }
  out(k, d) { this.ev.push([k, d]); }
  // 지금 E로 할 수 있는 일
  find() {
    const s = this.s, c = this.c, m = this.m, M = s.mark; if (c.jail === 'hand') return { k: 'wriggle', n: '버둥대기', tap: 1 }; if (c.jail === 'cage') return { k: 'rattle', n: '철창 흔들기', tap: 1 }; if (c.out || this.tumble > 0) return null; const near = (x, z, r, y = m.y, h = 2) => hyp(x - m.x, z - m.z) < r && Math.abs(y - m.y) < h;
    if (!c.under) { const g = M.cage[0]; if (hyp(g.x - m.x, g.z - m.z) < 4.1) for (const [id, o] of s.cats) if (o.jail === 'cage' && id !== this.id) return { k: 'save', n: '구해 주기', id, t: HOLD.save }; }
    for (const h of s.cheese) if ((h.st === 0 || h.st === 2) && !c.load && !!h.under === !!c.under && near(h.x, h.z, 2.1, h.y, 2.1)) return h.dome ? { k: 'dome', n: '유리 돔 들기', i: h.i, t: HOLD.dome } : { k: 'take', n: h.fn + ' 들기', i: h.i };
    if (c.load) return { k: 'drop', n: '내려놓기' }; if (c.under) return null;
    if (c.item === null) for (const o of s.items) if ((o.st === 0 || o.st === 2 && o.at + 1.5 < s.t) && near(o.x, o.z, 1.8, o.y, 1.7)) return { k: 'grabItem', n: ITEM[o.k] + ' 줍기', i: o.i };
    const G = [['alarm', M.alarm[0], '자명종 울리기'], ['phone', M.phone[0], '전화벨 울리기'], ['dance', M.record[0], '전축 틀기']]; for (const [k, p, n] of G) if (near(p.x, p.z, 2, p.y, 1.8)) { const w = Math.ceil((s.gcd[k] || 0) - s.t); return w > 0 ? { k: '', n: `${w}초 뒤에`, off: 1 } : { k: 'gadget', n, g: k, t: HOLD.gadget }; }
    if (c.item !== null) return { k: 'lay', n: ITEM[s.items[c.item].k] + (s.items[c.item].k === 'decoy' ? ' 놓기' : ' 설치') }; return null;
  }
  // 땅파기 단추로 할 수 있는 일
  findDig() {
    const s = this.s, c = this.c, m = this.m; if (c.jail || c.out || this.tumble > 0) return null; if (c.under) { const h = s.holes.find(h => !h.st && hyp(h.x - m.x, h.z - m.z) < 1.15); if (h) return { k: 'exit', n: '올라가기', h }; if (m.x < 1 || c.load) return c.load ? { off: 1, n: '생선 들고는 못 파요' } : null; return s.holeOk(m.x, m.z) ? { k: 'up', n: '위로 뚫기', t: HOLD.up } : { off: 1, n: '위가 막혔어요' }; }
    if (m.y > s.ph.rug(m.x, m.z) + .06 || m.st !== 'ground' || m.x < 1) return null; if (c.load) return { off: 1, n: '생선 들고는 못 파요' }; return s.holeOk(m.x, m.z) ? { k: 'dig', n: '굴 파기', t: HOLD.dig } : { off: 1, n: '여긴 못 파요' };
  }
  step(dt, I) {
    const s = this.s, c = this.c, m = this.m; if (!c) return; const J = c.jail || ''; this.ctx = this.find(); this.dctx = this.findDig(); c.work = null; if (c.emoT > 0) { c.emoT -= dt; if (c.emoT <= 0) c.emo = null; } this.toastCd = Math.max(0, (this.toastCd || 0) - dt); c.rattle = Math.max(0, (c.rattle || 0) - dt); if (this.lastTap > 0) this.lastTap -= dt;
    if (J !== this.pj) { if (J === 'hand') { this.stat.caught++; this.wasUnder = false; c.under = false; } if (!J && this.pj) { this.put(c.x, Math.max(0, c.y > 3 ? 0 : c.y), c.z, m.yaw); m.vy = 4; } this.pj = J; }
    if (J) { c.tumble = 0; this.tumble = 0; if (I.jump || I.act) { this.req(J === 'hand' ? 'wriggle' : 'rattle'); c.rattle = .5; this.out('tap', J); } if (J === 'cage') { const g = s.mark.cage[0], n = [...s.cats.keys()].indexOf(this.id); c.x = g.x + Math.cos(n * 2.1 + 2.6) * 1.2; c.z = g.z + Math.sin(n * 2.1 + 2.6) * 1.2; c.y = .33; if (hyp(I.x, I.z) > .3) c.yaw = Math.atan2(I.x, I.z); } c.sp = c.vx = c.vz = 0; c.st = 'ground'; c.dash = c.dig = false; c.stk = 0; return; }
    if (c.out) { c.sp = 0; return; }
    if (this.tumble > 0) { this.tumble -= dt; c.tumble = 1; const d = s.mark.drum[0]; c.x = d.x; c.z = d.z; c.y = .95; if (this.tumble <= 0) { c.tumble = 0; m.put(d.x - 2.6, 1.2, d.z, -Math.PI / 2); m.vx = -9; m.vy = 6.5; m.stk = .5; this.out('spit'); } return; }
    // 버튼
    const X = this.ctx, D = this.dctx; let work = null, t = 0;
    if (I.actHeld && X?.t && !(this.lock === 'a')) { work = X.k === 'gadget' ? 'gadget' : X.k; t = X.t; } else if (I.digHeld && D?.t && this.lock !== 'd') { work = D.k; t = D.t; } if (!I.actHeld && this.lock === 'a' || !I.digHeld && this.lock === 'd') this.lock = null;
    if (work) { if (this.wk !== work) { this.wk = work; this.hold = 0; } this.hold += dt; c.work = work === 'up' ? 'dig' : work === 'save' ? 'save' : work; c.wi = X?.i; I = { ...I, x: 0, z: 0, jump: false, dash: false }; if (this.hold >= t) { this.hold = 0; this.wk = null; this.lock = work === 'dig' || work === 'up' ? 'd' : 'a'; this.finish(work, X, D); } } else { this.wk = null; this.hold = 0; } c.wp = work ? this.hold / t : 0;
    if (I.act && X && !X.t && !X.off) { if (X.k === 'take') { this.req('take', X.i); } else if (X.k === 'drop') { this.req('drop'); } else if (X.k === 'grabItem') { this.req('grabItem', X.i); } else if (X.k === 'lay') { this.req('lay'); } } else if ((I.act && !X || I.act && X?.off)) this.out('no', X?.n);
    if (I.dig && D && !D.t) { if (D.k === 'exit') this.emerge(D.h); else this.out('no', D.n); } else if (I.dig && !D && !c.under && m.x > 1) this.out('no', '바닥에서만 팔 수 있어요'); if (I.meow && !(c.emoT > .2)) { c.emo = 'meow'; c.emoT = .8; this.req('meow'); }
    // 짐
    m.load = c.load; m.help = 0; if (c.load) for (const [id, o] of s.cats) if (id !== this.id && !o.jail && !o.out && !o.load && hyp(o.x - m.x, o.z - m.z) < 2.6) m.help = 1; c.help = m.help;
    if (c.under) this.below(dt, I); else this.above(dt, I);
    // 화면과 다른 사람에게 알릴 상태
    Object.assign(c, { x: m.x, y: m.y, z: m.z, yaw: m.yaw, vx: m.vx, vz: m.vz, vy: m.vy, sp: m.sp, st: c.under ? 'under' : m.st, air: m.air, dash: m.dsh > 0, dig: c.under && m.dig, stk: Math.max(0, m.stk) });
    c.flip = m.flip > 0; for (const e of m.ev) this.ev.push(e); m.ev.length = 0;
    // 손님일 때: 내 화면에서 쥐 손이 닿았는지는 내가 판단한다 (늦게 도착한 소식 때문에 억울하게 잡히지 않게)
    if (!s.live) { this.gc = (this.gc || 0) - dt; if (this.gc <= 0) s.brains.forEach((b, i) => { if (b.grabs(c)) { this.gc = .4; this.req('grabbed', i); } }); }
    if (s.open && m.x > 93.4 && !c.out) { this.req('leave'); }
  }
  above(dt, I) {
    const s = this.s, m = this.m, c = this.c, M = s.mark; if (m.stk > 0 && I.jump) this.out('tap', 'trap'); m.step(dt, I);
    if (m.y < -1.05 && m.x > -.6) { const h = s.holes.find(h => !h.st && hyp(h.x - m.x, h.z - m.z) < 1.3); this.enter(h, m.x, m.z); return; }
    if (m.x > -1.62 && m.x < -.4 && m.y < -1.4 && Math.abs(m.z - 56.7) < 1.35) { this.enter(null, Math.max(m.x, -1.4), m.z); return; }
    if (m.st === 'ground' && m.sp > 3 && (this.nz -= dt) <= 0) { this.nz = .32; this.req('noise', m.x, m.z, m.sp > 8 ? 9 : m.load ? 7.5 : 6.5, 'step'); }
    // 쥐가 깔아 둔 덫
    if (m.stk <= 0 && !(c.safe > 0)) for (const q of this.traps || []) if (q.off <= 0 && hyp(q.x - m.x, q.z - m.z) < .95 && m.y < .5) { q.off = 9; m.stk = 1.7; m.vx = m.vz = 0; m.dsh = 0; this.out('snap', q.i); this.req('show', 'snap', q.i); this.req('noise', m.x, m.z, 20, 'crash'); }
    const t = M.toaster[0]; if (this.toastCd <= 0 && hyp(t.x - m.x, (t.z - m.z) * 1.4) < 1.55 && m.y > 4.7 && m.y < 7.2 && m.vy <= .5) { this.toastCd = 1.6; m.vy = m.load ? 14 : 18.4; m.st = 'air'; m.man = m.cl = null; m.air = 0; this.out('toast'); this.req('show', 'toast'); this.req('noise', m.x, m.z, 13, 'boing'); }
    const h = M.hot[0]; if (this.toastCd <= 0 && hyp(h.x - m.x, h.z - m.z) < 1.25 && m.y > 4.6 && m.y < 5.4 && m.st !== 'climb') { this.toastCd = .5; m.vy = 9.5; m.st = 'air'; this.out('hot'); this.req('noise', m.x, m.z, 14, 'meow'); }
    const q = M.scale[0]; if (hyp(q.x - m.x, q.z - m.z) < 1 && m.y > .3 && m.y < .7 && m.st === 'ground') { if (!this.onScale) { this.onScale = 1; this.out('scale'); } } else this.onScale = 0; for (const e of m.ev) if (e[0] === 'splash') this.req('noise', m.x, m.z, 13, 'splash'); else if (e[0] === 'land' && e[1] > 13) this.req('noise', m.x, m.z, 9, 'step');
  }
  below(dt, I) {
    const s = this.s, m = this.m, c = this.c; if (I.jump) { const D = this.dctx; if (D?.k === 'exit') return this.emerge(D.h); } const n = crawl(s.tun, m, dt, I); if (n) this.stat.dug += n * .25; if (m.dig) { if ((this.dn -= dt) <= 0) { this.dn = .5; this.req('noise', m.x, m.z, 9.5, 'dig'); this.out('scoop', n); } } if (m.x < -1.8 && Math.abs(m.z - 56.7) < 2.4) { this.put(-2.75, DEN, clamp(m.z, 56, 57.4), -Math.PI / 2); m.vx = -3; }
  }
  enter(h, x, z) { const m = this.m, c = this.c; m.man = m.cl = null; m.dsh = 0; m.vy = 0; m.y = FL; m.x = h ? h.x : x; m.z = h ? h.z : z; m.st = 'under'; c.under = true; c.fell = h ? { id: h.id, x: h.x, z: h.z, st: 0 } : null; if (this.s.tun.at(m.x, m.z) < 128) this.s.tun.carve(m.x, m.z, 1.05); this.out('under', !!h); }
  emerge(h) { const c = this.c, m = this.m; c.fell = null; this.put(h.x, this.s.ph.rug(h.x, h.z) + .02, h.z, m.yaw); m.vy = 7.2; m.vx = Math.sin(m.yaw) * 4.4; m.vz = Math.cos(m.yaw) * 4.4; m.st = 'air'; m.nohole = .6; this.out('emerge'); }
  finish(k, X, D) {
    const m = this.m; if (k === 'dome') this.req('undome', X.i); else if (k === 'save') { this.req('rescue', X.id); this.stat.save++; } else if (k === 'gadget') this.req('gadget', X.g); else if (k === 'dig') { this.stat.dug++; this.req('hole', m.x, m.z); this.enter(null, m.x, m.z); this.c.fell = { x: m.x, z: m.z, st: 0 }; } else if (k === 'up') { const x = m.x, z = m.z; this.req('hole', x, z); this.emerge({ x, z }); }
  }
}
