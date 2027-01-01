// 상점 주인: 헬창 악어 사장. 무섭게 생겼지만 마음씨는 곱다. 계산대에 두 손 짚고 기대어 손님을 맞는다
import * as T from './lib/three.js';
import { Actor } from './actor.js';
import { texture, model, once } from './load.js';
import { fur } from './cat.js';
import { clamp, damp, angd } from './phys.js';

export const KSC = 2.75;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion(), RAD = Math.PI / 180, X_ = V(1), Y_ = V(0, 1), Z_ = V(0, 0, 1), sm = u => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);
const LA = { L: V(1, .25, -.34).normalize(), R: V(1, -.25, .34).normalize() };
// 그림에 담긴 쇠(파란 칸 꽉 참)와 금(점 색의 알파 0)을 알아듣게 덧붙인다
const metal = (m, u, o, test, rough) => { fur(m, u, o); const f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n { float mt=${test}; metalnessFactor=mt;${rough ? ` roughnessFactor=mix(roughnessFactor,${rough},mt);` : ''} }`).replace('thin=texelRoughness.b;', 'thin=texelRoughness.b*(1.-step(.9,texelRoughness.b));'); }; m.customProgramCacheKey = () => 'croc' + test + (o.kind || ''); return m; };
export const crocKit = () => once('croc', async () => { const n = { srgb: false }; const [g, a, nm, o] = await Promise.all([model('data/croc.json'), texture('img/croc.webp', { aniso: 8 }), texture('img/croc_n.webp', n), texture('img/croc_orm.webp', n)]); return { g, a, nm, o }; });

// ── 표정: j 턱 sl/sr 입꼬리(왼·오른) w 옆으로 u 윗입술 bi 눈썹 안 bl/br 눈썹 바깥 lu/ld 꺼풀 p 동공(0 실금..1 동그랗게) t 혀 wk 윙크(오른눈)
const F0 = { j: 0, sl: 0, sr: 0, w: 0, u: 0, bi: 0, bl: 0, br: 0, lu: 0, ld: 0, p: .05, t: 0, k: 0, wk: 0 };
const FACE = {
  smirk: { sl: 1, sr: .25, w: .35, bi: -.15, bl: .55, br: -.15, lu: 3, ld: 4, k: .3 }, warm: { j: 3, sl: 1.1, sr: .9, w: .6, bi: .25, bl: .5, br: .4, lu: 3, ld: 13, p: .16, k: .7 }, grin: { j: 5, sl: 1.3, sr: 1.1, w: .9, u: .9, bi: -.45, bl: .7, br: .4, lu: 7, ld: 15, k: .8 }, laugh: { j: 11, sl: 1.3, sr: 1.3, w: .8, u: .6, bi: .4, bl: .6, br: .6, lu: 34, ld: 26, p: .2, t: .4, k: 1 },
  focus: { sl: .3, sr: 0, bi: -.7, bl: .2, br: 0, lu: 11, ld: 12, p: .02 }, wow: { j: 15, sl: .4, sr: .4, w: -.2, bi: .9, bl: 1, br: 1, lu: -15, ld: -8, p: .42 }, wink: { j: 4, sl: 1.3, sr: .9, w: .6, bi: .1, bl: .8, br: .1, lu: 2, ld: 8, wk: 1, k: .8 }, flex: { j: 1, sl: .9, sr: .9, w: 1, u: 1, bi: -.9, bl: .3, br: .3, lu: 13, ld: 20, k: .9 }, ease: { sl: .5, sr: .5, bi: .2, lu: 46, ld: 16 },
};
// 동작 안에서 표정이 바뀌는 때
const ACT = { salute: [[0, 'smirk'], [.5, 'wink'], [1.5, 'warm']], thumb: [[0, 'smirk'], [.3, 'grin'], [1.5, 'warm']], flex: [[0, 'grin'], [.5, 'flex'], [1.15, 'grin'], [1.35, 'flex'], [2.1, 'grin']], laugh: [[0, 'laugh'], [1.6, 'warm']], neck: [[0, 'ease'], [.6, 'focus'], [1.1, 'ease'], [1.7, 'focus'], [2.2, 'smirk']] };

export class CrocA extends Actor {
  constructor(k) {
    const black = CrocA.black ||= new T.CubeTexture(), u = { uEnv: { value: black }, uEnvK: { value: 0 }, uT: { value: 0 }, uFade: { value: .9 }, uGlowC: { value: new T.Color(0, 0, 0) }, uSp: { value: new T.Vector4(1, 0, 0, 0) }, uFx: { value: null }, uIa: { value: new T.Color('#ffd23a') }, uIb: { value: new T.Color('#e2560c') }, uPup: { value: .05 }, uEg: { value: .22 } }, S = o => new T.MeshStandardMaterial(o);
    super(k.g, KSC, metal(S({ map: k.a, normalMap: k.nm, roughnessMap: k.o, roughness: 1, metalness: 1 }), u, { rim: .5 }, 'step(.9,texelRoughness.b)')); this.u = u; const M = this.ms = { eyes: fur(S({ roughness: .06 }), u, { kind: 'eye', rim: 0 }), teeth: metal(S({ vertexColors: true, roughness: .24, metalness: 1 }), u, { kind: 'part', rim: .08 }, '1.-step(.25,vColor.a)', '.20') };
    this.obj.traverse(o => { if (o.isMesh) { const m = { eyes: 'eyes', teeth: 'teeth', chain: 'teeth' }[o.name]; if (m) { o.material = M[m]; o.castShadow = false; } } }); const N = this.n; this.rest = {}; for (const q in N) this.rest[q] = N[q].position.clone();
    const tr = new Set(['neck', 'head']); for (const c of k.g.animations) for (const t of c.tracks) tr.add(t.name.slice(0, t.name.indexOf('.'))); this.B = [...tr].map(q => N[q]).filter(b => b).map(b => ({ b, q: b.quaternion.clone(), p: b.position.clone(), s: b.scale.clone(), dq: b.quaternion.clone(), dp: b.position.clone(), ds: b.scale.clone(), oq: Q(), op: V(), os: V() }));
    this.meta = k.g.meta?.clips || {}; this.bt = this.bd = 0; this.f = { ...F0 }; this.tf = F0; this.t = 0; this.blink = 2; this.bk = 0; this.ay = this.ap = this.ey = this.ep = 0; this.sac = [0, 0, 1]; this.talk = 0; this.base = 'lean'; this.queue = null; this.still = 0; this.mood = 'smirk'; this.set('smirk'); this.start('lean');
  }
  start(name, fade) { const c = this.clip[name]; if (!c) return; const m = this.meta[name] || {}; if (this.cur) for (const e of this.B) { e.oq.copy(e.dq); e.op.copy(e.dp); e.os.copy(e.ds); } const a = this.mix.clipAction(c), was = this.cur; a.reset(); a.setLoop(m.once ? T.LoopOnce : T.LoopRepeat, Infinity); a.clampWhenFinished = !!m.once; a.enabled = true; a.setEffectiveWeight(1); a.play(); if (was && was !== a) was.stop(); this.cur = a; this.name = name; this.once = !!m.once; this.bd = was ? fade ?? m.fade ?? .3 : 0; this.bt = 0; }
  // 한 번 하는 몸짓. 하던 게 있으면 이어서 바로 바꾼다
  act(name) { if (this.clip[name]) { this.start(name); this.still = 0; } }
  say(t = 1.3) { this.talk = Math.max(this.talk, t); }
  set(f) { if (FACE[f] && this.fn !== f) { this.fn = f; this.tf = { ...F0, ...FACE[f] }; } }
  // o.look 바라볼 곳(세계), o.base 기본 자세
  update(dt, c, o = {}) {
    const N = this.n, R = this.rest, r = this.root; this.t += dt; this.u.uT.value = this.t; if (o.base && o.base !== this.base) { this.base = o.base; if (!this.once) this.start(o.base); } if (this.once && this.cur.time >= this.cur.getClip().duration - .02) this.start(this.base, .22); if (!this.once && this.base === 'lean' && (this.still += dt) > 13) { this.still = -Math.random() * 8; this.act('neck'); }
    for (const e of this.B) { e.b.quaternion.copy(e.q); e.b.position.copy(e.p); e.b.scale.copy(e.s); } this.mix.update(dt); this.bt += dt; const mx = this.bt < this.bd, k = mx ? sm(this.bt / this.bd) : 1; for (const e of this.B) { const b = e.b; e.q.copy(b.quaternion); e.p.copy(b.position); e.s.copy(b.scale); if (mx) { b.quaternion.copy(e.oq).slerp(e.q, k); b.position.lerpVectors(e.op, e.p, k); b.scale.lerpVectors(e.os, e.s, k); } e.dq.copy(b.quaternion); e.dp.copy(b.position); e.ds.copy(b.scale); }
    r.position.set(c.x, c.y, c.z); r.rotation.y = c.yaw;
    // 표정, 깜빡임, 말하기
    const A = ACT[this.name]; let w = o.mood || this.mood; if (A) for (const [t, n] of A) if (this.cur.time >= t) w = n; this.set(w); const f = this.f; for (const q in f) f[q] = damp(f[q], this.tf[q], 11, dt);
    let j = f.j, lu = f.lu, ld = f.ld; this.blink -= dt; if (this.blink < 0) { this.bk = .20; this.blink = 2 + Math.random() * 4; } this.bk = Math.max(0, this.bk - dt); const bl = this.bk > 0 ? Math.sin(Math.min(1, (.20 - this.bk) / .20) * Math.PI) : 0; lu += (64 - lu) * bl; ld += (14 - ld) * bl; if (this.talk > 0) { this.talk -= dt; j += Math.max(0, Math.sin(this.t * 15) * .6 + Math.sin(this.t * 24) * .5 + .3) * 8 * Math.min(1, this.talk * 5); } if (this.fn === 'laugh') j += Math.abs(Math.sin(this.t * 12.5)) * 6;
    const mov = (n, x, y, z) => { const b = N[n], q = R[n]; b.position.set(q.x + x, q.y + y, q.z + z); }, qa = CrocA.qa ||= Q(), qb = CrocA.qb ||= Q(); N.jaw.quaternion.setFromAxisAngle(X_, j * RAD);
    for (const [n, s] of [['L', 1], ['R', -1]]) { const sc = n === 'L' ? f.sl : f.sr, bo = n === 'L' ? f.bl : f.br, wk = n === 'R' ? f.wk : 0; mov('lipU' + n, s * f.u * .005, f.u * .022, -f.u * .004); mov('lipC' + n, s * f.w * .012, sc * .026, -f.w * .012 - sc * .006); mov('cheek' + n, s * f.k * .004, f.k * .014 * (.4 + .6 * sc), f.k * .004); mov('browI' + n, s * Math.min(0, f.bi) * .008, f.bi * .022, f.bi < 0 ? .004 : 0); mov('browO' + n, 0, bo * .022, 0); N['lidU' + n].quaternion.setFromAxisAngle(LA[n], (lu + (50 - lu) * wk + this.ep / RAD * .40) * RAD); N['lidD' + n].quaternion.setFromAxisAngle(LA[n], -(ld + (22 - ld) * wk) * RAD); }
    N.tongA.quaternion.setFromAxisAngle(X_, -f.t * 6 * RAD); N.tongB.quaternion.setFromAxisAngle(X_, f.t * 9 * RAD); this.u.uPup.value = clamp(f.p, 0, 1);
    // 알통: 굽힐수록 짧고 굵게. 힘줄 때 가슴 근육이 번갈아 튄다
    for (const [n, i] of [['L', 0], ['R', 1]]) { const q = N['fore' + n].quaternion, a = 2 * Math.acos(Math.min(1, Math.abs(q.w))), e = sm(clamp((a - .2) / 1.7, 0, 1)), b = N['bic' + n], p = R['bic' + n]; b.scale.setScalar(1 + .20 * e); b.position.set(p.x, p.y + .014 * e, p.z + .008 * e); const pk = this.pec > 0 ? Math.max(0, Math.sin(this.t * 15 + i * 3.14)) * .020 * Math.min(1, this.pec * 3) : 0, pe = N['pec' + n], pr = R['pec' + n]; pe.position.set(pr.x, pr.y + pk, pr.z + pk * .5); } if (this.pec > 0) this.pec -= dt;
    r.updateMatrixWorld(true); this.chin = damp(this.chin ?? 0, o.chin ? 1 : 0, 6, dt); this.aim(dt, o.look || null);
  }
  // 고개와 눈으로 손님을 좇는다. 손은 계산대에 붙어 있다
  aim(dt, look) {
    const N = this.n, H = CrocA.h ||= V(), D = CrocA.d ||= V(), F = CrocA.v ||= V(), qr = CrocA.q1 ||= Q(), qi = CrocA.q2 ||= Q(), qh = CrocA.q3 ||= Q(), qn = CrocA.q4 ||= Q(), qp = CrocA.q5 ||= Q(), a = CrocA.q6 ||= Q(), e = CrocA.q7 ||= Q(), w = look ? (/neck/.test(this.name) ? .15 : /flex|laugh/.test(this.name) ? .35 : .88) : 0; this.root.getWorldQuaternion(qr); qi.copy(qr).invert(); N.head.getWorldQuaternion(qh); N.head.getWorldPosition(H); H.y += .6; let ty = 0, tp = 0;
    if (w > 0) { D.copy(look).sub(H).applyQuaternion(qi); F.set(0, 0, 1).applyQuaternion(qh).applyQuaternion(qi); const y1 = Math.atan2(D.x, D.z), p1 = Math.atan2(-D.y, Math.hypot(D.x, D.z)), y0 = Math.atan2(F.x, F.z), p0 = Math.atan2(-F.y, Math.hypot(F.x, F.z)); if (Math.abs(y1) < 1.9) { ty = clamp(angd(y0, y1), -.92, .92) * w; tp = clamp(p1 - p0, -.50, .40) * w; if (this.chin > .01) tp += (clamp(.15 - p0, -.5, .4) - tp) * this.chin; } }
    this.ay = damp(this.ay, ty, 5, dt); this.ap = damp(this.ap, tp, 5, dt); const ro = k => a.setFromAxisAngle(Y_, this.ay * k).multiply(e.setFromAxisAngle(X_, this.ap * k)).premultiply(qr).multiply(qi); N.neck.parent.getWorldQuaternion(qp); N.neck.getWorldQuaternion(qn); qn.premultiply(ro(.34)); N.neck.quaternion.copy(qp.invert()).multiply(qn); qh.premultiply(ro(1)); N.head.quaternion.copy(qn.invert()).multiply(qh); N.neck.updateMatrixWorld(true);
    let ey = 0, ep = 0; if (look) { D.copy(look); N.head.worldToLocal(D); D.sub(F.set(0, .32, .24)); ey = clamp(Math.atan2(D.x, D.z), -.40, .40); ep = clamp(Math.atan2(-D.y, Math.hypot(D.x, D.z)), -.26, .34); } else { this.sac[2] -= dt; if (this.sac[2] < 0) this.sac = [(Math.random() - .5) * .55, (Math.random() - .5) * .16, .7 + Math.random() * 2]; ey = this.sac[0]; ep = this.sac[1]; } this.ey = damp(this.ey, ey, 16, dt); this.ep = damp(this.ep, ep, 16, dt); for (const [n, s] of [['L', 1], ['R', -1]]) N['eye' + n].quaternion.setFromAxisAngle(Y_, this.ey - s * .03).multiply(e.setFromAxisAngle(X_, this.ep)); N.head.updateMatrixWorld(true);
  }
  gone() { for (const k in this.ms) this.ms[k].dispose(); super.gone(); }
}
