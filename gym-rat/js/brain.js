// 헬창쥐의 머릿속: 보고, 듣고, 쫓고, 딴짓한다
import { clamp, hyp, turn, angd } from './phys.js';
import { HW, HD, DENZ, GUARD as EXIT, PTS, CALL, BED } from './plan.js';
export const M = { h: 9.4, r: 1.3, eye: 7.3 };
// grip: 손바닥에서 이만큼 안에 있어야 잡힌다, lead: 고양이가 갈 곳을 얼마나 미리 내다보는지
export const DIFF = [{ n: '쉬움', run: 5.45, see: .5, hear: .65, dive: 8.5, grip: .78, lead: .15, leap: .2, sleep: 40, lose: 1.1 }, { n: '보통', run: 6.25, see: .8, hear: .9, dive: 5.5, grip: .92, lead: .55, leap: 1.1, sleep: 30, lose: 1.5 }, { n: '헬창', run: 7.0, see: 1.05, hear: 1.05, dive: 3.4, grip: 1.03, lead: .8, leap: 1.9, sleep: 20, lose: 2.0 }];
// 공격마다 손바닥이 실제로 닿는 자리(쥐 앞 기준 [옆, 높이, 앞])와 때.
// c: 겨눈 곳이 굳는 때(그 뒤로 피하면 빗나간다), a~b: 손이 닿아 있는 동안, r: 팔이 더 움직일 수 있는 범위 [옆, 아래, 위, 뒤, 앞], T: 되풀이
export const ATK = {
  grab: { at: [0, .95, 3.0], c: .30, a: .40, b: .56, r: [1.0, .6, 1.2, 1.2, .6] }, dive: { at: [0, .80, 5.7], c: .50, a: .64, b: .84, r: [1.3, .4, 1.3, 1.6, .3] },
  swipe: { at: [0, 3.4, 5.1], c: .42, a: .49, b: .57, r: [1.7, 2.2, 3.4, 2.8, .7], one: 1 }, reach: { at: [-.5, .5, 4.65], c: .82, a: .95, b: 1.22, r: [2.3, .4, 1.3, 2.2, .5], one: 1, T: 1.5 },
};
const LOVE = /teddy|protein|cupg|medal|belt|gdumb|trophy|frame/;
const LINE = {
  sleep: ['쿨… 닭가슴살…', '음냐… 3대 500…', '드르렁… 하체는 내일…', '내 금메달… 음냐…'], wake: ['내 근육이 뭔가 느꼈다!', '누가 내 근회복을 방해해?!'], spot: ['고양이다!!', '비린내 난다 했어!!', '거기 서!!', '너 몇 키로 쳐?!', '걸렸다 요놈!'], lost: ['어디 갔지…?', '눈 깜빡했는데…', '숨 참고 있는 거 다 안다'],
  hear: ['무슨 소리지?', '킁킁… 비린내?', '방금 들렸는데…', '누구냐!'], miss: ['으악! 미끄…!', '바닥이 날 배신했어!', '아이고 내 삼두!'], grab: ['잡았다! 1kg짜리 덤벨!', '딱 한 손 무게네!', '오늘 이두는 너로 한다!'], peek: ['소파 밑에 있는 거 다 알아~', '까꿍?', '먼지밖에 없… 어?'],
  dig: ['바닥이 간지러워!', '땅 파지 마! 전세야!', '두더지냐?!'], plug: ['구멍 막기도 운동이지', '이 구멍 누가 뚫었어!'], toe: ['새끼발가락!!!', '으아아악 식탁 다리!!'], slip: ['바나나?!', '코어가 흔들린다아!'], slip2: ['누가 물걸레질을…!', '바닥이 스케이트장이야!'], drink: ['단백질은 못 참지', '꿀꺽… 크으'], flex: ['흠, 완벽해', '이 각도 미쳤다', '거울아 거울아'], cheese: ['비린내…? 내 생선!!', '생선 도둑이야!!', '고양이한테 생선을 맡겼네!!'], gone: ['내 % 어디 갔어?!', '%# 없어졌다!!', '누가 내 % 가져갔어!!', '분명 여기 있었는데… 내 %!!'], theft: ['팔이 왜 거기서 나와?!', '저 팔 뭐야?!', '손버릇이 나쁘네!!'], pull: ['뭐야? 누가 당겨?!', '으억, 내 덤벨이 도망간다!'], rage: ['으아아아!! 못 나간다!!!', '진심 모드다!!!', '유산소까지 하게 만드네!!'], back: ['제자리에 놔야지', '휴, 내 보물', '떨어진 거 다 봤다!'], cage: ['여기서 반성해!', '다음 손님~'], phone: ['여보세요? 어, 운동 중', '아니 하체는 내일 한다니까'], dance: ['오 이 노래!', '원 투! 원 투!'], throw: ['슬리퍼 받아라!', '내려와!!'], trap: ['아야!! 내 덫인데?!', '누가 여기 놨어!'],
};
export class Brain {
  // w: {ph, nav, cats:Map(id→{x,y,z,sp,st,out}), rnd, ev(kind,data), loot, holes, tun, mark}
  constructor(w, diff = 1, idx = 0, n = 1) { this.w = w; this.idx = idx; const D = { ...DIFF[diff] }; if (w.day === 'sleepy') { D.sleep *= 2.2; D.run += .5; } if (w.day === 'dark') D.see *= .55; this.d = { ...D, run: D.run + .08 * (n - 1), see: D.see * (1 + .06 * (n - 1)), dive: D.dive * (1 - .05 * (n - 1)) }; if (idx) { this.d.run -= .9; this.d.see *= .7; this.d.dive *= 1.8; this.d.lead *= .6; this.d.sleep += 45; } this.bed = BED[idx ? 1 : 0]; this.x = this.bed.x; this.z = this.bed.z; this.y = this.bed.y; this.yaw = 0; this.v = 0; this.st = 'sleep'; this.t = 0; this.an = 'sleep'; this.aw = {}; this.rage = 0; this.cdDive = 3; this.cdToe = 8; this.cdEv = 22; this.cdThrow = 2; this.see = null; this.last = null; this.path = null; this.tick = 0; this.wake = 0; this.age = 0; this.say_ = 0; this.r = M.r; this.cdGone = 0; this.gt = 0; }
  emit(k, d = {}) { d.m = this.idx; this.w.ev(k, d); }
  say(k, force, x) { if (this.say_ > 0 && !force) return; const l = LINE[k]; this.say_ = 2.2; this.emit('say', { k, i: Math.floor(this.w.rnd() * l.length), ...x }); }
  static line(k, i, n) { let s = LINE[k][i % LINE[k].length]; if (n) { const c = n.charCodeAt(n.length - 1) - 44032, f = c >= 0 && c < 11172 && c % 28; s = s.replace('%#', n + (f ? '이' : '가')).replace('%', n); } return s; }
  to(st, an, x) { this.st = st; this.t = 0; if (an) { this.an = an; this.ak = (this.ak || 0) + 1; } this.done = false; if (x) Object.assign(this, x); }
  get up() { return this.st === 'sleep'; }
  // 공격 중인 손이 향하는 곳. 굳기 전까지만 고양이를 따라간다
  strike(c, k = this.an) {
    const A = ATK[k], s = Math.sin(this.yaw), q = Math.cos(this.yaw), [ax, ay, az] = A.at, R = A.r, t = A.T ? this.t % A.T : this.t; if (t < A.c) { if (c && !c.jail && !c.out) { const L = (A.a - t) * this.d.lead; this.aim = [c.x + (c.vx || 0) * L, c.y + .45, c.z + (c.vz || 0) * L]; } else if (!this.aim) this.aim = [this.x + ax * q + az * s, ay, this.z - ax * s + az * q]; }
    if (!this.aim) return null; const dx = this.aim[0] - this.x, dz = this.aim[2] - this.z, u = clamp(dx * q - dz * s, ax - R[0], ax + R[0]), v = clamp(this.aim[1], ay - R[1], ay + R[2]), w = clamp(dx * s + dz * q, az - R[3], az + R[4]); this.hp = [this.x + u * q + w * s, v, this.z - u * s + w * q];
    if (t < A.a || t > A.b) return null; for (const [id, o] of this.w.cats) if (!o.net && this.grabs(o)) return id; return null;
  }
  // 지금 이 고양이가 손안에 들어와 있나. 친구 고양이는 그 친구 화면에서 스스로 판단한다
  grabs(c) {
    const h = this.hp; if (!h || c.jail || c.out || c.safe > 0 || c.x < -.4) return false; if (this.st === 'plug') return this.an === 'grab' && this.t > .38 && this.t < .58 && !!c.under && hyp(c.x - h[0], c.z - h[2]) < 1.15;
    const A = ATK[this.st]; if (!A || c.under) return false; const t = A.T ? this.t % A.T : this.t; return t >= A.a && t <= A.b && hyp(c.x - h[0], c.z - h[2]) < this.d.grip && Math.abs(c.y + .45 - h[1]) < this.d.grip + .45;
  }
  // 소리 듣기
  noise(x, z, loud, kind, id) {
    loud *= this.d.hear; const d = hyp(x - this.x, z - this.z); if (d > loud || this.st === 'held') return; const k = 1 - d / loud; if (this.st === 'sleep') { this.wake += k * (loud > 18 ? .7 : .16); return; } if (id && this.aw[id] !== undefined) this.aw[id] = Math.min(.95, this.aw[id] + k * .4);
    if (/chase|spot|grab|dive|swipe|carry|stun|slip|ouch|drink|mirror|throw|reach|peek|stomp|plug|wakeup|cageput|put|fury|toexit/.test(this.st)) return; if (this.st === 'alert' && this.t < 1.2) return;
    if (kind === 'dig') { if (k > .12 && this.w.nav.near(x, z, 4)) { this.say('dig'); this.go(x, z, 'tostomp'); } return; } if (loud < 9 && k < .25) return; this.say('hear'); this.go(x + (this.w.rnd() - .5) * 3, z + (this.w.rnd() - .5) * 3, 'alert');
  }
  // 고양이가 일부러 튼 노래·전화·자명종
  lure(k) { if (this.st === 'sleep') { this.wake = k === 'alarm' ? 1 : this.wake + .4; return; } if (/stun|slip|ouch|drink|mirror|carry|cageput|grab|dive|swipe|reach|wakeup|pick|put|fury/.test(this.st)) return; const P = CALL[k]; if (this.st === 'chase' && k !== 'dance' && hyp(P[0] - this.x, P[1] - this.z) > 26) return; this.tgt = null; this.last = null; this.aw = {}; this.trance = k === 'dance' ? 14 : 5; this.go(P[0], P[1], 'event', { ek: k }); this.say(k === 'alarm' ? 'hear' : k, 1); }
  go(x, z, st, extra) { this.goal = [x, z]; this.path = this.w.nav.path(this.x, this.z, x, z); this.pi = 1; this.to(st, null, extra); if (!this.path) { this.to('act', 'look'); this.dur = 1.6; } }
  // 길 따라 걷기. 도착하면 참
  walk(dt, v, near = .7) {
    const p = this.path; if (!p || this.pi >= p.length) { this.v += (0 - this.v) * (1 - Math.exp(-9 * dt)); return true; } let q = p[this.pi]; while (this.pi < p.length - 1 && hyp(q[0] - this.x, q[1] - this.z) < 1.1) q = p[++this.pi]; const d = hyp(q[0] - this.x, q[1] - this.z); if (this.pi === p.length - 1 && d < near) { this.pi++; return true; }
    this.steer(dt, Math.atan2(q[0] - this.x, q[1] - this.z), v); return false;
  }
  steer(dt, a, v) { const da = Math.abs(angd(this.yaw, a)), run = v > 5.5; this.yaw = turn(this.yaw, a, Math.min(1, (this.w.day === 'wet' ? 2.3 : run ? 3.6 : 3.2) * dt / Math.max(da, .001))); const tv = v * clamp(1.25 - da * (run ? .85 : .7), .12, 1); this.v += (tv - this.v) * (1 - Math.exp(-(tv < this.v ? 3.4 : 2.6) * dt)); this.x += Math.sin(this.yaw) * this.v * dt; this.z += Math.cos(this.yaw) * this.v * dt; const b = this; this.w.ph.push(b, 6.5, 1.12); }
  // 물건이 스르륵 날아가는 걸 봤다
  saw(h, id) { if (this.st === 'sleep' || /stun|slip|ouch|drink|mirror|carry|cageput|fury|toexit/.test(this.st) || this.trance > 0) return; const dx = h.hx - this.x, dz = h.hz - this.z, d = hyp(dx, dz); if (d > 26 || Math.abs(angd(this.yaw, Math.atan2(dx, dz))) > 1.15 || this.w.ph.ray(this.x, M.eye, this.z, h.x, h.y + .5, h.z) < .96) return; const c = this.w.cats.get(id); if (c && this.sees(c)) { this.aw[id] = 1; return; } if (/chase|grab|dive|swipe|throw|reach|peek|spot/.test(this.st)) return; this.say('theft', 1); this.aw[id] = Math.max(this.aw[id] || 0, .6); if (c) this.go(c.x + (this.w.rnd() - .5) * 5, c.z + (this.w.rnd() - .5) * 5, 'alert'); }
  // 있어야 할 물건이 없다!
  missing(dt) {
    this.cdGone -= dt; if ((this.gt -= dt) > 0) return false; this.gt = .35; let b = null; for (const h of this.w.loot) { if (h.st === 0 || h.st === 4 || h.known || h.v < 120) continue; const dx = h.hx - this.x, dz = h.hz - this.z, d = hyp(dx, dz); if (d > 13 || d > 2.5 && Math.abs(angd(this.yaw, Math.atan2(dx, dz))) > 1.1 || this.w.ph.ray(this.x, M.eye, this.z, h.hx, h.hy + .6, h.hz) < .95) continue; h.known = 1; this.rage = Math.min(3, this.rage + h.v / 2600 * (LOVE.test(h.k) ? 1.6 : 1)); if (!b || h.v > b.v) b = h; }
    if (!b || this.cdGone > 0 || this.mad) return false; this.cdGone = 10; this.say('gone', 1, { h: b.i }); this.gx = b.hx; this.gz = b.hz; this.to('gone', 'point'); return true;
  }
  s_gone(dt) { this.v *= Math.exp(-8 * dt); this.face(dt, this.gx, this.gz, 9); if (this.t < 1.15) return; let q = null, bd = 34; for (const c of this.w.cats.values()) { if (c.jail || c.out || c.under || c.x < 0) continue; const d = hyp(c.x - this.x, c.z - this.z); if (d < bd) { bd = d; q = c; } } if (q && this.w.rnd() < .55 + this.d.see * .3) this.go(q.x + (this.w.rnd() - .5) * 9, q.z + (this.w.rnd() - .5) * 9, 'alert'); else this.next(); }
  face(dt, x, z, k = 6) { this.yaw = turn(this.yaw, Math.atan2(x - this.x, z - this.z), 1 - Math.exp(-k * dt)); }
  sees(c) {
    if (c.out || c.under || c.jail || c.x < -.5) return 0; const dx = c.x - this.x, dz = c.z - this.z, d = hyp(dx, dz), a = Math.abs(angd(this.yaw, Math.atan2(dx, dz))); if (d > 36 || a > (d < 4.5 ? 1.9 : 1.12)) return 0;
    const ex = this.x + Math.sin(this.yaw) * .8, ez = this.z + Math.cos(this.yaw) * .8, ey = this.eyeLow ? 1.1 : M.eye; if (this.w.ph.ray(ex, ey, ez, c.x, c.y + .62, c.z) < .985 && this.w.ph.ray(ex, ey, ez, c.x, c.y + .9, c.z) < .985) return 0; return 1 - d / 38;
  }
  perceive(dt) {
    let best = null, bv = 0; for (const [id, c] of this.w.cats) { const s = this.sees(c), a = this.aw[id] || 0; const k = s ? 3.1 * s ** 1.3 * (c.sp > 7 ? 1.7 : c.sp > 3.2 ? 1.25 : c.sp > .4 ? .8 : .5) * (c.arm ? 1.7 : 1) * (c.sly || 1) * (1 + Math.min(.6, (c.bw || 0) * .035)) * this.d.see : 0; this.aw[id] = clamp(a + (s ? k * dt : -.30 * dt), 0, 1); if (s) { c.seenAt = this.age; if (this.tgt === id) this.last = [c.x, c.z, c.y]; } const v = this.aw[id] + (s ? .5 * s : 0) + (id === this.tgt ? .25 : 0); if (this.aw[id] >= 1 && v > bv) { bv = v; best = id; } }
    this.see = best; return best;
  }
  step(dt) {
    this.age += dt; this.t += dt; this.say_ -= dt; this.cdDive -= dt; this.cdToe -= dt; this.cdThrow -= dt; this.cdEv -= dt; const w = this.w, D = this.d, run = D.run + this.rage * .28; this.tick -= dt; let sp = null; if (this.st !== 'sleep' && this.tick <= 0) { sp = this.perceive(.1 - this.tick); this.tick = .1; } if (this.trance > 0) { this.trance -= dt; sp = null; if (!/event|act/.test(this.st)) this.trance = 0; else { this.aw = {}; this.see = null; } } const calm = /patrol|act|alert|hunt|tostomp|toplug|event|tocheese|guard|gone/.test(this.st);
    if (calm && sp) { this.tgt = sp; const c = w.cats.get(sp); this.last = [c.x, c.z, c.y]; if (this.st === 'hunt' || this.age - (this.spotAt || -9) < 7) this.to('chase', 'run'); else { this.to('spot', 'point'); this.say('spot', 1); this.emit('spot', { id: sp }); } this.spotAt = this.age; }
    if (this.st === 'patrol' || this.st === 'act' && !(this.trance > 0) || this.st === 'alert') this.missing(dt); const c = this.tgt ? w.cats.get(this.tgt) : null, f = this['s_' + this.st]; if (f) f.call(this, dt, c, run); this.x = clamp(this.x, 1.2, HW - 1.2); this.z = clamp(this.z, 1.2, HD - 1.2);
    if (this.st !== 'sleep') this.hazards(dt);
  }
  hazards(dt) {                                       // 바나나, 쥐덫, 단백질, 거울, 식탁 다리
    if (/slip|ouch|stun|drink|mirror|sleep|wakeup|carry|cageput/.test(this.st)) return; for (const i of this.w.items) { if (i.st !== 2) continue; const d = hyp(i.x - this.x, i.z - this.z); if (i.k === 'banana' && d < 1.7 && this.v > 1.5) { i.st = 3; this.say('slip', 1); this.to('slip', 'slip'); this.dur = 3.4; this.emit('slip', { x: this.x, z: this.z, i: i.id }); return; } if (i.k === 'trap' && d < 1.6) { i.st = 3; this.say('trap', 1); this.to('ouch', 'ouch'); this.dur = 3.6; this.emit('snap', { x: i.x, z: i.z, i: i.id }); return; } if ((i.k === 'shake' || i.k === 'mirror') && d < 13 && !i.used && this.w.nav.clear(this.x, this.z, i.x + (this.x - i.x) / d * 2.2, i.z + (this.z - i.z) / d * 2.2)) { i.used = 1; this.say(i.k === 'shake' ? 'drink' : 'flex', 1); this.go(i.x, i.z, 'tempt', { item: i }); return; } if (i.k === 'decoy' && d < 24 && !i.used && !/chase|grab|dive/.test(this.st)) { i.used = 1; this.go(i.x, i.z, 'alert'); return; } }
    if (this.w.day === 'wet' && this.v > 5.4 && this.age > (this.wetT || 0)) { this.wetT = this.age + 1; if (this.w.rnd() < .075) { this.wetT = this.age + 14; this.say('slip2', 1); this.to('slip', 'slip'); this.dur = 3; this.emit('slip', { x: this.x, z: this.z }); return; } }
    if (this.v > 5.6 && this.cdToe <= 0) for (const o of this.w.legs) if (hyp(o.x - this.x, o.z - this.z) < 1.85) { this.cdToe = 1.2; if (this.w.rnd() < .30) { this.cdToe = 26; this.say('toe', 1); this.to('ouch', 'ouch'); this.dur = 2.7; this.emit('toe', { x: o.x, z: o.z }); return; } }
  }
  up_() { this.y = 0; const p = this.w.nav.near(...this.bed.out); this.x = p[0] + .5; this.z = p[1] + .5; this.yaw = 0; }
  fury() { this.rage = 3; this.mad = 1; if (this.st === 'sleep') this.up_(); if (/carry|cageput/.test(this.st)) { this.say('rage', 1); return; } if (this.ch?.st === 4) this.ch.st = 2; this.eyeLow = false; this.tgt = this.last = this.path = this.hp = null; this.aw = {}; this.trance = 0; this.rush = 0; this.mad = 2; this.to('fury', 'roar'); this.say('rage', 1); this.emit('fury'); }
  s_fury(dt) { this.v *= Math.exp(-8 * dt); if (this.t > 1.32) this.go(EXIT[0], EXIT[1] + (this.idx ? 1.8 : 0), 'toexit'); }
  // 탈출구까지는 한눈팔지 않는다. 바로 앞을 막는 고양이만 덮친다
  s_toexit(dt, c, run) { this.an = 'run'; for (const [id, o] of this.w.cats) if (this.sees(o) && hyp(o.x - this.x, o.z - this.z) < 5) { this.tgt = id; this.last = [o.x, o.z, o.y]; this.spotAt = this.age; return this.to('chase', 'run'); } if (this.walk(dt, run + .9, 1)) { this.to('guard', 'look'); this.dur = 6.5 + this.w.rnd() * 4; this.gn = 0; } }
  s_guard(dt) { this.v *= Math.exp(-6 * dt); this.yaw = turn(this.yaw, -Math.PI / 2 + Math.sin(this.t * .7) * .5, 1 - Math.exp(-3 * dt)); if (this.t > 2.4 && !this.gn) { this.gn = 1; this.an = this.w.rnd() < .5 ? 'flex' : 'curl'; this.ak = (this.ak || 0) + 1; } if (this.t > this.dur) this.next(); }
  s_sleep() { if (this.t > this.d.sleep || this.wake >= 1) { this.to('wakeup', 'roar'); this.up_(); this.say('wake', 1); this.emit('wake'); } else if (this.say_ <= 0 && this.t > 2) { this.say('sleep'); this.say_ = 5; } }
  s_wakeup() { if (this.t > 1.5) this.next(); }
  next() {                                           // 다음에 갈 곳: 생선 근처를 더 자주
    const w = this.w; if (this.mad === 1) return this.fury(); if (this.mad && (this.lp !== 'exit' || w.rnd() < .25)) { this.lp = 'exit'; return this.go(EXIT[0], EXIT[1] + (this.idx ? 1.8 : 0), 'toexit'); } if (this.cdEv <= 0 && !this.mad) { this.cdEv = 34 + w.rnd() * 22; const e = ['phone', 'dance', 'door'][Math.floor(w.rnd() * 3)]; const P = CALL[e]; this.emit('ring', { e }); this.go(P[0], P[1], 'event', { ek: e }); return; }
    const left = {}; for (const h of w.loot) if (h.st === 0) left[h.room] = (left[h.room] || 0) + h.v; const hot = { has: k => (left[k] || 0) > 1500 }, L = PTS.map(p => { const d = hyp(p[0] - this.x, p[1] - this.z); return [p, (this.mad ? (p[0] > 55 && p[1] > 22 && p[1] < 42 ? 3 : .3) : hot.has(p[2]) ? 2.2 : 1) * (d < 5 ? .05 : 1) * (this.lp === p ? 0 : 1) * (.4 + w.rnd())]; }).sort((a, b) => b[1] - a[1]); const p = L[0][0]; this.lp = p; this.go(p[0], p[1], 'patrol', { act: p[3] });
  }
  s_patrol(dt) { this.an = 'walk'; if (this.walk(dt, 3.7 + this.rage * .35)) { const n = this.act; this.to('act', n); this.dur = n === 'look' ? 2.4 : 2.6 + this.w.rnd() * 2; if (/flex|dance|drink/.test(n)) this.say(n); return; } this.holeNear(); this.cheeseNear(); }
  holeNear() { for (const h of this.w.holes) if (!h.st && hyp(h.x - this.x, h.z - this.z) < 9 && this.w.nav.near(h.x, h.z, 3) && this.t > .4) { this.go(h.x, h.z, 'toplug', { hole: h }); return true; } }
  cheeseNear() { if (this.mad) return; for (const c of this.w.loot) if (c.st === 2 && !c.under && c.y < 7 && !(c.vy > 0) && hyp(c.x - this.x, c.z - this.z) < (c.bait ? 26 : 17) && c.x > 0 && this.w.ph.ray(this.x, M.eye, this.z, c.x, c.y + .6, c.z) > .97) { this.go(c.x, c.z, 'tocheese', { ch: c }); return true; } }
  s_act(dt) { this.v *= Math.exp(-6 * dt); if (this.t > this.dur) this.next(); }
  s_alert(dt) { this.an = this.v > 5 ? 'run' : 'walk'; if (this.walk(dt, 5.1)) { this.to('act', this.w.rnd() < .45 ? 'tiptoe' : 'look'); this.dur = 2.2; } else { this.holeNear(); this.cheeseNear(); } }
  s_tiptoe() { }
  s_event(dt) { this.an = 'run'; if (this.walk(dt, 5.3)) { const e = this.ek; this.to('act', { phone: 'phone', dance: 'dance', door: 'curl', alarm: 'smash' }[e]); this.dur = e === 'alarm' ? 2.6 : 6.5; if (this.trance > 0) this.trance = this.dur; if (e === 'phone' || e === 'dance') this.say(e, 1); this.emit('event', { e }); } }
  s_tempt(dt) { const i = this.item; this.an = 'run'; const d = hyp(i.x - this.x, i.z - this.z); if (d < 2.3 || this.walk(dt, 5)) { this.to(i.k === 'shake' ? 'drink' : 'mirror', i.k === 'shake' ? 'drink' : 'flex'); this.dur = i.k === 'shake' ? 6 : 6.5; i.st = 3; this.emit(i.k, { x: i.x, z: i.z, i: i.id }); } }
  s_drink(dt) { this.v *= Math.exp(-8 * dt); if (this.t > this.dur) this.next(); }
  s_mirror(dt) { this.v *= Math.exp(-8 * dt); this.face(dt, this.item.x, this.item.z); if (this.t > this.dur) this.next(); }
  s_slip(dt) { this.v *= Math.exp(-2.2 * dt); this.x += Math.sin(this.yaw) * this.v * dt; this.z += Math.cos(this.yaw) * this.v * dt; this.w.ph.push(this, 6.5, 1.12); if (this.t > this.dur) this.lost(); }
  s_ouch(dt) { this.v *= Math.exp(-7 * dt); if (this.t > this.dur) this.lost(); }
  s_stun(dt) { this.v *= Math.exp(-7 * dt); if (this.t > this.dur) this.lost(); }
  lost() { if (this.last) this.go(this.last[0], this.last[1], 'hunt'); else this.next(); }
  s_spot(dt, c) { this.v *= Math.exp(-8 * dt); if (c) this.face(dt, c.x, c.z, 9); if (this.t > .62) this.to('chase', 'run'); }
  s_chase(dt, c, run) {
    if (!c || c.jail || c.out) { this.tgt = null; this.last = null; return this.next(); } const w = this.w, dx = c.x - this.x, dz = c.z - this.z, d = hyp(dx, dz), s = this.sees(c); this.an = 'run'; if (s) this.lost_ = 0; else this.lost_ = (this.lost_ || 0) + dt;
    if (c.under || c.x < -.5) { const h = c.fell; this.tgt = null; this.aw = {}; if (h && hyp(h.x - this.x, h.z - this.z) < 16) return this.go(h.x, h.z, 'toplug', { hole: h, rush: 1 }); if (c.x < -.5 && hyp(this.x - 2, this.z - DENZ) < 14) { this.go(2.6, DENZ, 'topeek', { spot: [-1, DENZ] }); return; } return this.lost(); }
    if (this.lost_ > this.d.lose) { this.say('lost'); return this.lost(); } if (!this.mad && d > 4.2) for (const h of w.loot) if (h.st === 2 && h.bait === 1 && w.t - h.ft > .35 && hyp(h.x - this.x, h.z - this.z) < 9) { h.bait = 2; if (w.rnd() < .62 + (LOVE.test(h.k) ? .3 : 0)) { this.say('back'); this.tgt = null; this.aw = {}; this.emit('bait', { i: h.i }); return this.go(h.x, h.z, 'tocheese', { ch: h }); } }
    const low = c.y < 1.75, roof = c.roof, aim = Math.abs(angd(this.yaw, Math.atan2(dx, dz)));
    if (roof && low) { if (d < 4.6 || this.path && this.pi >= this.path.length) { this.say('peek'); this.to('peek', 'peek', { spot: [c.x, c.z] }); return; } }
    else if (low && aim < .62 && d > 1.2 && d < 5 && (hyp(dx + (c.vx || 0) * .4 * this.d.lead, dz + (c.vz || 0) * .4 * this.d.lead) - 3.2) / .4 < run + this.d.leap - .3) { this.aim = this.hp = null; this.to('grab', 'grab'); return; }
    else if (low && d > 5.6 && d < 10.5 && aim < .24 && this.cdDive <= 0 && this.v > 5 && w.nav.clear(this.x, this.z, this.x + dx * .92, this.z + dz * .92)) { this.cdDive = this.d.dive + w.rnd() * 3; this.aim = this.hp = null; this.dv = 9; this.to('dive', 'dive'); this.hit = 0; this.emit('dive', {}); return; }
    else if (!low && d < 5.9 && c.y < 6.9 && aim < .9) { this.aim = this.hp = null; this.to('swipe', 'swipe'); return; }
    else if (!low && s && d < 17 && this.cdThrow <= 0 && (this.path && this.pi >= this.path.length || d > 4 && c.y > 3.5)) { this.cdThrow = 3.1 - this.rage * .3; this.say('throw'); this.to('throw', 'throw'); this.shot = 0; return; }
    this.rp = (this.rp || 0) - dt; if (this.rp <= 0 || !this.path) { this.rp = .22; const lead = clamp(d / 14, 0, .55); const tx = s ? c.x + (c.vx || 0) * lead : this.last[0], tz = s ? c.z + (c.vz || 0) * lead : this.last[1]; this.path = w.nav.path(this.x, this.z, tx, tz); this.pi = 1; }
    if (low && d < 6 && w.nav.clear(this.x, this.z, c.x, c.z)) this.steer(dt, Math.atan2(dx, dz), run); else if (this.walk(dt, run, .9)) this.face(dt, c.x, c.z);
  }
  s_hunt(dt) { this.an = 'run'; if (this.walk(dt, 5.9)) { const c = this.tgt && this.w.cats.get(this.tgt); if (c && c.roof && c.y < 1.7 && hyp(c.x - this.x, c.z - this.z) < 6.5 && this.w.rnd() < .7) { this.say('peek'); this.to('peek', 'peek', { spot: [c.x, c.z] }); } else { this.last = null; this.tgt = null; this.to('act', this.w.rnd() < .5 ? 'look' : 'tiptoe'); this.dur = 2.6; this.say('lost'); } } }
  got(id) { this.hp = null; this.say('grab', 1); this.hold = id; this.emit('caught', { id }); this.to('carry', 'curl'); this.path = null; this.flex = 2.1; }
  // 몸을 던져 손이 닿을 거리를 맞춘 뒤 두 손으로 움켜쥔다
  s_grab(dt, c, run) {
    const A = ATK.grab, id = this.strike(c); if (id) return this.got(id); if (this.t < A.c && this.aim) this.face(dt, this.aim[0], this.aim[2], 9); let v = 0; if (this.t < A.a && this.aim) { const s = Math.sin(this.yaw), q = Math.cos(this.yaw); v = clamp(((this.aim[0] - this.x) * s + (this.aim[2] - this.z) * q - 3.0) / Math.max(.06, A.a - this.t), -1.6, run + this.d.leap); } this.v += (v - this.v) * (1 - Math.exp(-(this.t < A.a ? 16 : 9) * dt)); this.x += Math.sin(this.yaw) * this.v * dt; this.z += Math.cos(this.yaw) * this.v * dt; this.w.ph.push(this, 6.5, 1.12); if (this.t > 1.0) this.to('chase', 'run');
  }
  s_dive(dt, c) {
    const A = ATK.dive, id = this.strike(c); if (id) return this.got(id); if (this.t < .30 && this.aim) { this.face(dt, this.aim[0], this.aim[2], 5); const s = Math.sin(this.yaw), q = Math.cos(this.yaw), e = (this.aim[0] - this.x) * s + (this.aim[2] - this.z) * q - 5.7, w = Math.max(0, .22 - this.t); this.dv = clamp((e - 3.4 * w) / (A.a - .22 - Math.max(0, this.t - .22)), 2.5, 14.5); }
    const v = this.t < .22 ? 3.4 : this.t < .70 ? this.dv : Math.max(0, this.dv - (this.t - .70) * 20); this.x += Math.sin(this.yaw) * v * dt; this.z += Math.cos(this.yaw) * v * dt; const h = this.w.ph.push(this, 3, 1.12); this.v = v; if (h && v > 8 && this.t > .3) { this.say('miss', 1); this.to('stun', 'stun'); this.dur = 2.9; this.emit('crash', { x: this.x + Math.sin(this.yaw) * 2, z: this.z + Math.cos(this.yaw) * 2 }); return; } if (this.t > 2.05) { if (!this.done) { this.done = true; this.say('miss'); } this.lost(); }
  }
  s_swipe(dt, c) { const id = this.strike(c); if (id) return this.got(id); let v = 0; if (this.t < .42 && this.aim) { this.face(dt, this.aim[0], this.aim[2], 8); v = clamp((hyp(this.aim[0] - this.x, this.aim[2] - this.z) - 4.4) / Math.max(.1, .49 - this.t), -3, 4.5); } this.v += (v - this.v) * (1 - Math.exp(-8 * dt)); this.x += Math.sin(this.yaw) * this.v * dt; this.z += Math.cos(this.yaw) * this.v * dt; this.w.ph.push(this, 6.5, 1.12); if (this.t > .5 && !this.done) { this.done = true; const h = this.hp || [this.x, 0, this.z]; this.emit('sweep', { x: h[0], z: h[2] }); } if (this.t > 1.15) this.to('chase', 'run'); }
  s_throw(dt, c) { this.v *= Math.exp(-8 * dt); if (c && this.t < .55) this.face(dt, c.x, c.z, 8); if (this.t > .52 && !this.shot) { this.shot = 1; if (c) { const sx = this.x + Math.sin(this.yaw) * 1.5, sz = this.z + Math.cos(this.yaw) * 1.5, sy = 7, D = hyp(c.x - sx, c.z - sz), T = Math.max(.32, D / 21), k = .75; this.emit('shot', { x: sx, y: sy, z: sz, vx: (c.x + (c.vx || 0) * T * k - sx) / T, vz: (c.z + (c.vz || 0) * T * k - sz) / T, vy: (c.y + .5 - sy) / T + .5 * 20 * T }); } } if (this.t > 1.0) this.to('chase', 'run'); }
  s_topeek(dt) { this.an = 'run'; if (this.walk(dt, 6)) { this.say('peek'); this.to('peek', 'peek'); } }
  s_peek(dt, c) { this.v = 0; this.eyeLow = true; if (this.spot) this.face(dt, this.spot[0], this.spot[1], 8); if (this.t > 1.05) { this.aim = this.hp = null; this.to('reach', 'reach'); return; } }
  s_reach(dt, c) { this.v = 0; const o = c && c.y < 2 && c.roof && hyp(c.x - this.x, c.z - this.z) < 9 ? c : null; if (o) this.spot = [c.x, c.z]; if (this.spot) this.face(dt, this.spot[0], this.spot[1], this.t % 1.5 < .82 ? 1.8 : .3); const id = this.strike(o); if (id) { this.eyeLow = false; return this.got(id); } if (this.t > 2.8) { this.eyeLow = false; if (c && this.sees(c)) this.to('chase', 'run'); else { this.tgt = null; this.last = null; this.to('act', 'look'); this.dur = 1.6; } } }
  s_tostomp(dt) { this.an = 'run'; const [gx, gz] = this.goal; if (this.walk(dt, 5.9, 1.4) || hyp(gx - this.x, gz - this.z) < 1.6) this.to('stomp', 'jump'); }
  s_stomp(dt) { this.v = 0; if (this.t > .98 && !this.done) { this.done = true; this.emit('quake', { x: this.x, z: this.z, r: 3.5 }); } if (this.t > 1.5) { this.to('act', 'look'); this.dur = 1.4; } }
  s_toplug(dt) { const h = this.hole; this.an = this.rush ? 'run' : 'walk'; if (!h || h.st) { this.rush = 0; return this.next(); } if (this.walk(dt, this.rush ? 6.4 : 4.6, 2.6) || hyp(h.x - this.x, h.z - this.z) < 2.9) { const r = this.rush; this.rush = 0; this.to('plug', r ? 'grab' : 'smash'); if (!r) this.say('plug'); } }
  s_plug(dt) { this.v *= Math.exp(-9 * dt); const h = this.hole; this.face(dt, h.x, h.z, 7); if (this.an === 'grab') { this.hp = [h.x, .1, h.z]; for (const [id, o] of this.w.cats) if (!o.net && this.grabs(o)) return this.got(id); if (this.t > .95) { this.an = 'smash'; this.ak++; this.t = .0; this.done = false; this.say('plug'); } return; } if (this.t > .75 && !this.done) { this.done = true; this.emit('plug', { id: h.id }); } if (this.t > 1.25) { this.to('act', 'look'); this.dur = 1.1; } }
  s_tocheese(dt) { const c = this.ch; this.an = 'run'; if (!c || c.st !== 2) return this.next(); if (this.t > 6) { this.goal = null; } if (hyp(c.x - this.x, c.z - this.z) < 2.6 || this.walk(dt, 6, 1.6)) { if (hyp(c.x - this.x, c.z - this.z) < 4.2) { this.to('pick', 'grab'); } else this.next(); } }
  s_pick(dt) { this.v *= Math.exp(-8 * dt); const c = this.ch; this.face(dt, c.x, c.z); if (this.t > .42 && !this.done) { this.done = true; if (c.st === 2) { c.st = 4; c.by = null; c.bait = 0; this.emit('mcheese', { i: c.i }); this.say('back', 1); } } if (this.t > .95) { if (c.st === 4) this.go(c.hx, c.hz, 'put'); else this.next(); } }
  s_put(dt) { const c = this.ch; this.an = 'carry'; if (this.walk(dt, 4.4, 2.2) || hyp(c.hx - this.x, c.hz - this.z) < 3.6) { if (!this.done) { this.done = true; this.pt = this.t; this.an = 'lift'; this.ak++; } if (this.t - this.pt > .9) { c.st = 0; c.by = null; c.known = 0; this.emit('home', { i: c.i }); this.next(); } } }
  s_carry(dt) { const w = this.w, id = this.hold, c = w.cats.get(id); if (!c) { this.hold = null; return this.next(); } if (this.flex > 0) { this.flex -= dt; this.v *= Math.exp(-8 * dt); this.an = 'curl'; return; } this.an = 'carry'; if (!this.path) { const g = w.mark.cage[0]; this.path = w.nav.path(this.x, this.z, g.x - 4.2, g.z); this.pi = 1; } if (this.walk(dt, 4.9, 1)) this.to('cageput', 'grab'); }
  free(id) { if (this.hold === id) { this.hold = null; this.say('miss', 1); this.to('stun', 'stun'); this.dur = 1.8; } }
  s_cageput(dt) { this.v = 0; const g = this.w.mark.cage[0]; this.face(dt, g.x, g.z); if (this.t > .5 && !this.done) { this.done = true; const id = this.hold; this.hold = null; this.emit('jail', { id }); this.say('cage', 1); this.aw = {}; this.tgt = null; this.last = null; } if (this.t > 1.1) { this.to('act', 'flex'); this.dur = 2.4; } }
  bell(x, z) { if (this.st === 'sleep') { this.wake = 1; return; } if (/patrol|act|alert|event|toplug|tostomp|tempt/.test(this.st)) { this.say('cheese', 1); this.go(x, z, 'alert'); } }
}
