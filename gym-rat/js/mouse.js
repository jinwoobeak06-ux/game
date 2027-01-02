// 헬창쥐: 살결·이빨·눈 재질, 표정, 시선, 출렁이는 귀·꼬리·망토
import * as T from './lib/three.js';
import { Actor, MSC } from './actor.js';
import { texture } from './load.js';
import { PR, PROBE } from './world.js';
import { clamp, damp, angd } from './phys.js';
import { Slash } from './fx.js';
import { ATK } from './brain.js';

export const OUTFIT = { living: ['knot'], kitchen: ['acc_kitchen'], gym: ['acc_gym', 'acc_gym_hair'], alley: ['acc_alley', 'acc_alley_chain', 'knot'], park: ['acc_park'], mart: ['acc_mart'], snow: ['acc_snow'], cheese: ['acc_cheese'], space: ['acc_space'], palace: ['acc_palace', 'acc_palace_cape'] };
const PROP = ['prop_bell', 'prop_cup', 'prop_phone'];
const V = (x, y, z) => new T.Vector3(x, y, z), Q = () => new T.Quaternion(), RAD = Math.PI / 180, X_ = V(1, 0, 0), Y_ = V(0, 1, 0), Z_ = V(0, 0, 1);

// ── 재질: 집 빛 + 방 반사 + 살 속으로 비치는 빛
export function flesh(m, u, { rim = .3, sss = 0, env = 1, kind = '' } = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, PR, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPr; varying float vNy;\n' + PROBE).replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vec4 wq=modelMatrix*vec4(transformed,1.); vec3 wn=inverseTransformDirection(transformedNormal,viewMatrix); vNy=wn.y; vPr=probe(wq.xyz,wn);');
    const wb = kind === 'mouth' || kind === 'eye'; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPr; varying float vNy; uniform samplerCube uEnv; uniform float uEnvK,uRage,uNt;').replace('#include <map_fragment>', '{ float cd=length(vViewPosition); if(cd<3.4){ float th=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); if(cd<1.3+2.1*th) discard; } }\n#include <map_fragment>').replace('#include <color_fragment>', kind === 'part' ? 'diffuseColor.rgb*=vColor.rgb;' : '#include <color_fragment>')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>' + (kind === 'part' ? '\n roughnessFactor=vColor.a<.25?.20:vColor.a<.75?.16:.55;' : '')).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>' + (kind === 'part' ? '\n metalnessFactor=vColor.a<.25?1.:0.;' : ''))
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
 vec3 Vv=normalize(vViewPosition),Nw=inverseTransformDirection(normal,viewMatrix),Rw=inverseTransformDirection(reflect(-Vv,normal),viewMatrix); float nv=saturate(dot(normal,Vv)),lk=clamp(dot(vPr,vec3(.32,.5,.18))*1.05,.04,1.7),occ=1.,thin=0.;
 #ifdef USE_ROUGHNESSMAP
 occ=texelRoughness.r; thin=texelRoughness.b;
 #endif
 vec3 pr=vPr;${wb ? ' pr=mix(pr,vec3(dot(pr,vec3(.32,.5,.18))),.62); reflectedLight.directDiffuse=mix(reflectedLight.directDiffuse,material.diffuseContribution*dot(reflectedLight.directDiffuse/max(material.diffuseContribution,vec3(.02)),vec3(.32,.5,.18)),.62);' : ''}
 vec3 amb=pr*(1.+clamp(Nw.y-vNy,-1.,1.)*.50); reflectedLight.indirectDiffuse=amb*material.diffuseContribution; reflectedLight.directDiffuse*=lk; reflectedLight.directSpecular*=lk;
 #if NUM_DIR_LIGHTS > 0
 { vec3 L=directionalLights[0].direction,LC=directionalLights[0].color*lk*RECIPROCAL_PI; float nl=dot(normal,L); reflectedLight.indirectDiffuse+=LC*material.diffuseContribution*vec3(1.,.42,.30)*(max(0.,(nl+.45)/1.45)-max(0.,nl))*(${sss.toFixed(2)}+thin*.9); float bk=pow(saturate(dot(Vv,-normalize(L+normal*.30))),2.5)*thin; reflectedLight.indirectDiffuse+=LC*material.diffuseContribution*vec3(1.15,.36,.24)*bk*2.2; }
 #endif
 { vec3 ev=textureLod(uEnv,Rw,material.roughness*6.).rgb,F0=material.specularColorBlended; float f5=pow(1.-nv,5.); reflectedLight.indirectSpecular=min(ev,vec3(4.))*(F0+(max(vec3(1.-material.roughness),F0)-F0)*f5)*uEnvK*(1.-.86*uNt)*${env.toFixed(2)}*occ; }`)
      .replace('#include <opaque_fragment>', `float fr=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.); outgoingLight+=vPr*fr*${rim.toFixed(2)}*occ*(.35+1.1*diffuseColor.rgb); outgoingLight+=diffuseColor.rgb*uNt*${kind === 'eye' ? '.75' : '0.'}; outgoingLight+=vec3(1.,.10,.03)*uRage*(${kind === 'eye' ? '.55*diffuseColor.r' : kind === 'mouth' ? '.04' : '.05+.75*fr'});${kind === 'eye' ? ' { float h=dot(normal,normalize(Vv+vec3(-.42,.62,.20))); outgoingLight+=(smoothstep(.988,.994,h)+.35*smoothstep(.990,.995,dot(normal,normalize(Vv+vec3(.50,-.45,.20)))))*(.25+.75*lk); }' : ''}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `flesh${rim}|${sss}|${env}|${kind}`; return m;
}

// ── 표정: j 턱(도) u 윗입술 w 입꼬리 옆 s 입꼬리 위 d 아랫입술 bi/bo 눈썹 안·밖 lu/ld 꺼풀(도) lt 꺼풀 기울기 t 혀 n 코 k 볼
const F0 = { j: 0, u: 0, w: 0, s: 0, d: 0, bi: 0, bo: 0, lu: 4, ld: 4, lt: 5, t: 0, n: 0, k: 0, o: 0 };      // o: 혀를 아래 이 너머로 늘어뜨림
const FACE = {
  calm: {}, mean: { j: -1, u: .18, s: -.25, bi: -.45, bo: .1, lu: 14, ld: 12, lt: 13 }, angry: { j: 3, u: .62, w: .5, s: -.15, d: .5, bi: -1, bo: .35, lu: 12, ld: 16, lt: 20, n: .7, k: .4 }, grit: { j: -2.5, u: 1, w: 1, s: -.05, d: 1, bi: -1, bo: .1, lu: 20, ld: 24, lt: 18, n: 1, k: .8 },
  roar: { j: 30, u: 1.35, w: .55, s: .1, d: 1.1, bi: -1.05, bo: .75, lu: 0, ld: 14, lt: 22, t: .55, n: 1, k: .7 }, shout: { j: 21, u: .8, w: .35, d: .6, bi: -.9, bo: .5, lu: 2, ld: 12, lt: 20, t: .2, n: .7, k: .5 }, pant: { j: 11, u: .6, w: .45, d: .5, bi: -.95, bo: .35, lu: 8, ld: 14, lt: 20, t: .35, n: .6, k: .3 },
  inhale: { j: 7, u: .1, w: -.4, bi: -.3, bo: .5, lu: -8, ld: 2, lt: 12 }, shock: { j: 15, u: .1, w: -.5, s: -.2, bi: .9, bo: 1.1, lu: -16, ld: -6, lt: -4 }, evil: { j: 5, u: .75, w: 1, s: .95, d: .35, bi: -.8, bo: .9, lu: 10, ld: 22, lt: 17, k: .8, n: .3 },
  smug: { j: 1, u: .15, w: .75, s: .85, bi: -.1, bo: .8, lu: 20, ld: 18, lt: 2, k: .5 }, happy: { j: 9, u: .4, w: .85, s: 1.15, d: .2, bi: .5, bo: .7, lu: 10, ld: 26, lt: -5, k: .9 }, effort: { j: 2, u: .85, w: .9, s: -.1, d: .8, bi: -.7, bo: -.2, lu: 26, ld: 30, lt: 10, n: .8, k: .9 },
  pain: { j: 17, u: .9, w: .8, s: -.45, d: .9, bi: .7, bo: -.5, lu: 40, ld: 36, lt: -10, t: .1, n: .8, k: 1 }, dizzy: { j: 9, u: 0, w: -.1, s: -.4, d: .2, bi: .8, bo: -.2, lu: 22, ld: 8, lt: -10, t: 1.2 }, sleep: { j: 6, u: 0, w: -.1, s: .1, bi: .25, bo: 0, lu: 62, ld: 13, lt: -3, t: .1 }, sniff: { j: 0, u: .35, w: -.3, bi: -.3, bo: .6, lu: 16, ld: 14, lt: 10, n: 1 }, gulp: { j: 13, u: .2, w: -.7, s: .1, bi: .4, bo: .4, lu: 50, ld: 16, lt: -2 }, puff: { j: 22, u: .30, w: .30, s: -.25, d: .55, bi: .80, bo: -.30, lu: 23, ld: 9, lt: -11, n: .7, k: .35, o: 1 }, peep: { j: 4, u: .5, w: .9, s: .9, bi: -.4, bo: 1, lu: -10, ld: 18, lt: 12, k: .6 },
};
// 동작 안에서 표정이 바뀌는 때(초)
const ACT = {
  roar: [[0, 'inhale'], [.30, 'roar'], [1.26, 'angry']], point: [[0, 'shock'], [.13, 'shout'], [.55, 'angry']], run: [[0, 'pant']], gallop: [[0, 'grit']], walk: [[0, 'mean']], carry: [[0, 'evil']], idle: [[0, 'mean']], grab: [[0, 'angry'], [.16, 'shout'], [.40, 'grit'], [.75, 'mean']], stuff: [[0, 'evil'], [.40, 'grit'], [.62, 'smug']], dive: [[0, 'angry'], [.20, 'roar'], [.64, 'pain'], [1.10, 'grit'], [1.6, 'angry']], swipe: [[0, 'angry'], [.30, 'roar'], [.72, 'grit']], throw: [[0, 'grit'], [.40, 'shout'], [.75, 'angry']],
  jump: [[0, 'grit'], [.40, 'roar'], [.98, 'grit'], [1.25, 'angry']], smash: [[0, 'grit'], [.42, 'roar'], [.76, 'grit'], [1.1, 'mean']], lift: [[0, 'effort'], [.6, 'smug']], slip: [[0, 'shock'], [.48, 'pain'], [.95, 'dizzy'], [2.5, 'effort'], [3.1, 'angry']], ouch: [[0, 'pain']], stun: [[0, 'dizzy']], peek: [[0, 'mean'], [.42, 'peep']], reach: [[0, 'effort']], curl: [[0, 'grit'], [.62, 'effort'], [1.1, 'smug']], show: [[0, 'evil'], [.55, 'happy'], [1.1, 'evil']], flex: [[0, 'smug'], [.45, 'grit'], [.95, 'smug'], [1.6, 'grit'], [2.1, 'happy'], [2.75, 'grit']],
  drink: [[0, 'happy'], [.30, 'gulp'], [1.75, 'happy']], look: [[0, 'mean']], tiptoe: [[0, 'peep']], sniff: [[0, 'sniff']], phone: [[0, 'happy']], dance: [[0, 'happy']], pushup: [[0, 'effort'], [.42, 'grit']], sleep: [[0, 'sleep']], nap: [[0, 'sleep']], pant: [[0, 'puff']], stuck: [[0, 'effort'], [.55, 'roar'], [1.1, 'grit']],
};
const FROM = { peek: .26, reach: .30, pushup: .32, sleep: .40, nap: .40, dive: .20 };
const LOOKW = { run: .75, gallop: .8, walk: .55, idle: .8, carry: .3, curl: .1, show: .2, point: .7, grab: .45, dive: .5, swipe: .5, throw: .7, tiptoe: .3, look: .15, stuff: .2, smash: .15, jump: .15, pant: .12 };
const RATE = { roar: 30, shout: 26, shock: 30, pain: 28 }, CYC = /^(run|gallop|walk|carry)$/;

// ── 스프링 뼈: 뼈 끝이 뒤늦게 따라온다
export class Chain {
  constructor(bones, tip, o) { this.b = bones; this.o = { stiff: 60, drag: 6, grav: 0, ...o }; this.L = bones.map((b, i) => (bones[i + 1] ? bones[i + 1].position.clone() : tip.clone())); this.p = bones.map(() => V()); this.v = bones.map(() => V()); this.on = false; }
  reset() { this.on = false; }
  step(dt, col, sc) {
    const o = this.o, P = Chain.P ||= V(), D = Chain.D ||= V(), N = Chain.N ||= V(), qp = Chain.qp ||= Q(), qw = Chain.qw ||= Q(), qd = Chain.qd ||= Q(), qi = Chain.qi ||= Q(), S = Chain.S ||= V();
    for (let i = 0; i < this.b.length; i++) {
      const b = this.b[i]; b.parent.matrixWorld.decompose(P, qp, S); P.copy(b.position).applyMatrix4(b.parent.matrixWorld); qw.copy(qp).multiply(b.quaternion); D.copy(this.L[i]).applyQuaternion(qw); const len = D.length() * sc; D.setLength(len).add(P);
      const p = this.p[i], v = this.v[i]; if (!this.on || p.distanceToSquared(D) > 9 * len * len) { p.copy(D); v.set(0, 0, 0); }
      const n = clamp(Math.ceil(dt * 90), 1, 5), h = dt / n; for (let k = 0; k < n; k++) { v.x += ((D.x - p.x) * o.stiff - v.x * o.drag) * h; v.y += ((D.y - p.y) * o.stiff - v.y * o.drag - o.grav) * h; v.z += ((D.z - p.z) * o.stiff - v.z * o.drag) * h; p.addScaledVector(v, h); N.copy(p).sub(P).normalize(); p.copy(P).addScaledVector(N, len); v.addScaledVector(N, -v.dot(N)); }
      N.copy(p).sub(P).normalize(); D.sub(P).normalize(); const lim = o.max || 1.2, a = Math.acos(clamp(D.dot(N), -1, 1)); if (a > lim) { qd.setFromUnitVectors(D, N).slerp(qi.identity(), 1 - lim / a); p.copy(P).addScaledVector(N.copy(D).applyQuaternion(qd), len); }
      if (col) for (const [c, r] of col) { S.copy(p).sub(c); const d = S.length(); if (d < r) { p.copy(c).addScaledVector(S, r / Math.max(d, .001)); p.sub(P).setLength(len).add(P); } }
      if (o.floor !== undefined && p.y < o.floor) { const dy = Math.min(o.floor - P.y, len * .98), hz = Math.hypot(p.x - P.x, p.z - P.z) || 1, k = Math.sqrt(Math.max(1e-6, len * len - dy * dy)) / hz; p.set(P.x + (p.x - P.x) * k, P.y + dy, P.z + (p.z - P.z) * k); if (v.y < 0) v.y = 0; }
      N.copy(p).sub(P).normalize(); qd.setFromUnitVectors(D, N); qi.copy(qp).invert(); b.quaternion.premultiply(qd.premultiply(qi).multiply(qp)); b.updateMatrix(); b.matrixWorld.multiplyMatrices(b.parent.matrixWorld, b.matrix);
    }
    this.on = true;
  }
}
// 옷마다 같이 쓰는 그림
export const mouseTex = () => { const nl = { srgb: false, half: true }; return Promise.all([texture('img/mouse_n.webp', nl), texture('img/mouse_orm.webp', nl), texture('img/mouth.webp', { aniso: 8 }), texture('img/mouth_n.webp', nl), texture('img/eye.webp')]); };
// 바닥에 닿을 수 있는 곳: 뼈에서 살갗까지 거리
const TOUCH = [['toeL', .13], ['toeR', .13], ['footL', .36], ['footR', .36], ['handL', .28], ['handR', .28], ['f1bL', .14], ['f1bR', .14], ['foreL', .38], ['foreR', .38], ['hips', .75], ['chest', .95]];
// 세게 휘두르는 때: 어느 손, 언제부터 언제까지, 얼마나 진하게
const SWING = { swipe: ['R', .40, .66, 1], grab: ['LR', .22, .42, .6], smash: ['LR', .59, .77, .7], jump: ['LR', .84, 1, .7], throw: ['R', .42, .60, .6], dive: ['LR', .19, .34, .4] }, TIP = [[.0167, -.0919, .0221], [.0194, -.1005, .0131], [.0177, -.0895, .0006]];
const LA = { L: V(1, .10, -.22).normalize(), R: V(1, -.10, .22).normalize() };
export class MouseA extends Actor {
  static async make(g, id) { const [a, [n, o, m, mn, e]] = await Promise.all([texture(`img/mouse_${id}.webp`, { aniso: 8, half: true }), mouseTex()]); return new MouseA(g, { a, n, o, m, mn, e }, id); }
  constructor(g, t, id) {
    const black = MouseA.black ||= new T.CubeTexture(), u = { uEnv: { value: black }, uEnvK: { value: 0 }, uRage: { value: 0 } }, S = o => new T.MeshStandardMaterial(o);
    super(g, MSC, flesh(S({ map: t.a, normalMap: t.n, roughnessMap: t.o, roughness: 1 }), u, { rim: .42, sss: .22, env: .8 })); this.u = u; this.id = id; this.meta = g.meta || {};
    const M = this.ms = { teeth: flesh(S({ map: t.m, normalMap: t.mn, roughness: .15 }), u, { rim: .05, sss: .22, env: 1.6, kind: 'mouth' }), eyes: flesh(S({ map: t.e, roughness: .07 }), u, { rim: 0, sss: .3, env: 1.3, kind: 'eye' }), part: flesh(S({ vertexColors: true, roughness: .5 }), u, { rim: .2, sss: .1, env: 1.1, kind: 'part' }) };
    this.obj.traverse(o => { if (o.isMesh) { const k = o.name === 'teeth' ? 'teeth' : o.name === 'eyes' ? 'eyes' : o.name === 'mouse' ? null : 'part'; if (k) { o.material = M[k]; o.castShadow = k === 'part' && o.name !== 'whisk'; } } });
    for (const k of [...new Set(Object.values(OUTFIT).flat())]) if (this.n[k]) this.n[k].visible = OUTFIT[id].includes(k);
    for (const k of PROP) this.n[k].visible = false; this.rest = {}; for (const k in this.n) this.rest[k] = this.n[k].position.clone(); this.f = { ...F0 }; this.tf = F0; this.fr = 12; this.steps = []; this.blink = 1.5; this.bk = 0; this.talk = 0; this.look = null; this.ay = this.ap = this.ey = this.ep = 0; this.lean = this.lp = 0; this.foot = 0; this.t = 0; this.pj = [0, 0]; this.pv = [0, 0]; this.lookK = 0; this.sac = [0, 0, 0]; this.hot = 0;
    const N = this.n, B = (...a) => a.map(k => N[k]); this.ch = { earL: new Chain(B('earL', 'earTL'), V(.06, .20, 0), { stiff: 560, drag: 17, max: .60 }), earR: new Chain(B('earR', 'earTR'), V(-.06, .20, 0), { stiff: 560, drag: 17, max: .60 }), tail: new Chain(B('tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6'), V(0, .15, -.02), { stiff: 150, drag: 8, grav: 10, max: .8, floor: .25 }) };
    if (OUTFIT[id].includes('knot')) this.ch.knot = new Chain(B('knot1', 'knot2'), V(0, -.13, -.04), { stiff: 34, drag: 4.5, grav: 26, max: 1.9 }); if (id === 'palace') this.ch.cape = new Chain(B('cape1', 'cape2', 'cape3'), V(0, -.30, -.04), { stiff: 40, drag: 5, grav: 18, max: 1.1, floor: .15 });
    this.col = [[V(), 1.5], [V(), 1.25], [V(), .95]];
    const tr = new Set(['neck', 'head']); for (const c of g.animations) for (const k of c.tracks) tr.add(k.name.slice(0, k.name.indexOf('.'))); for (const k in this.ch) for (const b of this.ch[k].b) tr.add(b.name);
    this.B = [...tr].map(k => N[k]).filter(b => b).map(b => ({ b, q: b.quaternion.clone(), p: b.position.clone(), s: b.scale.clone(), dq: b.quaternion.clone(), dp: b.position.clone(), ds: b.scale.clone(), lq: b.quaternion.clone(), oq: Q(), op: V(), os: V(), ax: V(1, 0, 0), w: 0 })); this.bt = this.bd = 0; this.ldt = 1 / 60; this.lift = 0; this.sl = { L: new Slash(), R: new Slash() }; this.trail = new T.Group(); this.trail.add(this.sl.L.m, this.sl.R.m);
  }
  gone() { for (const k in this.ms) this.ms[k].dispose(); this.trail.removeFromParent(); this.sl.L.m.geometry.dispose(); this.sl.R.m.geometry.dispose(); super.gone(); }
  say(t = 1.4) { this.talk = Math.max(this.talk, t); }
  set(f) { if (FACE[f] && this.fn !== f) { this.fn = f; this.tf = { ...F0, ...FACE[f] }; this.fr = RATE[f] || 13; } }
  // 새 동작 시작: 지금 보이는 자세와 그 움직임에서 이어 받아 fade초 동안 새 동작으로 넘어간다. 몇 번을 겹쳐 바꿔도 튀지 않는다
  play(name, { fade = .14, once = false, at = 0 } = {}) {
    const c = this.clip[name]; if (!c) return null; const a = this.mix.clipAction(c), was = this.cur, q = MouseA.pq ||= Q();
    if (was) for (const e of this.B) { e.oq.copy(e.dq); e.op.copy(e.dp); e.os.copy(e.ds); q.copy(e.lq).invert().premultiply(e.dq); if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w); const s = Math.hypot(q.x, q.y, q.z); e.w = s > 1e-5 ? Math.min(16, 2 * Math.atan2(s, q.w) / this.ldt) : 0; if (e.w) e.ax.set(q.x / s, q.y / s, q.z / s); }
    this.bd = was ? fade : 0; this.bt = 0; a.reset(); a.time = at; a.timeScale = 1; a.setLoop(once ? T.LoopOnce : T.LoopRepeat, Infinity); a.clampWhenFinished = once; a.enabled = true; a.setEffectiveWeight(1); a.play(); if (was && was !== a) was.stop(); this.cur = a; this.name = name; return a;
  }
  // b: 머리 쪽(Brain)이나 방장이 보내 준 상태
  update(dt, b) {
    for (const e of this.B) { e.b.quaternion.copy(e.q); e.b.position.copy(e.p); e.b.scale.copy(e.s); }
    const C = this.meta.clips || {}, v = b.v || 0; let an = b.an || 'idle'; this.steps.length = 0; this.t += dt; if (b.st === 'cageput') an = 'stuff'; const mv = an === 'run' || an === 'walk' || an === 'carry'; if (mv && v < .45) an = an === 'carry' ? 'show' : 'idle'; if (an === 'curl' && b.st === 'carry') an = 'show';
    const ch = /chase|dive|grab|swipe|hunt/.test(b.st), rg = b.rage || 0; this.hot = clamp(this.hot + (ch ? dt : -dt * .8), 0, 6); if (an === 'run' && ch && (this.gal ? this.hot > .8 && v > 3.5 : (this.hot > 2.4 || rg > 1.5) && v > 5)) { an = 'gallop'; this.gal = true; } else if (an !== 'gallop' && !(b.st === 'chase')) this.gal = false; else if (an === 'run') this.gal = false;
    if (an !== this.an || b.ak !== this.ak && !CYC.test(an)) { const c = C[an] || {}, cy = CYC.test(an), wc = CYC.test(this.an || ''); let at = 0; if (cy && wc && this.cur) at = this.cur.time / this.cur.getClip().duration * (this.clip[an]?.duration || 0); this.an = an; this.play(an, { fade: Math.max(.09, c.fade ?? .18, an === 'reach' ? 0 : FROM[this.name] || 0), once: !!c.once && !(b.st === 'act' && an === 'smash'), at }); this.foot = -1; }
    this.ak = b.ak; const N = this.n; N.prop_bell.visible = an === 'curl'; N.prop_cup.visible = an === 'drink'; N.prop_phone.visible = an === 'phone'; this.tick(dt, { b, v, an });
  }
  // 뼈 섞기가 끝난 뒤 얹는 것들
  tick(dt, { b = {}, v = 0, an = this.name } = {}) {
    const N = this.n, R = this.rest, C = (this.meta.clips || {})[this.name] || {}, cur = this.cur, r = this.root, f = this.f;
    if (cur && C.v) { cur.timeScale = clamp(v / C.v, .45, 1.6); }
    if (dt > 0) { const u0 = cur ? cur.time : 0; const go = !(this.frz > 0); if (go) { this.mix.update(dt); this.bt += dt; } else this.frz -= dt; if (go && cur && C.hit) { const D = cur.getClip().duration, u1 = cur.time; for (const [t, s, p, k] of C.hit) if (u1 >= u0 ? t > u0 && t <= u1 : t > u0 || t <= u1) this.steps.push([p, s, k]); } }
    // 앞 동작에서 넘어오는 중이면 섞는다
    { const mixing = this.bt < this.bd, u = mixing ? this.bt / this.bd : 1, k = u * u * (3 - 2 * u), g = (1 - Math.exp(-14 * this.bt)) / 14, q = MouseA.pq ||= Q(); for (const e of this.B) { const o = e.b; if (dt > 0) { e.q.copy(o.quaternion); e.p.copy(o.position); e.s.copy(o.scale); e.lq.copy(e.dq); } if (mixing) { q.setFromAxisAngle(e.ax, e.w * g).multiply(e.oq); o.quaternion.copy(q.slerp(e.q, k)); o.position.lerpVectors(e.op, e.p, k); o.scale.lerpVectors(e.os, e.s, k); } e.dq.copy(o.quaternion); e.dp.copy(o.position); e.ds.copy(o.scale); } if (dt > 0) this.ldt = dt; }
    if (b.x !== undefined) { r.position.set(b.x, b.y || 0, b.z); const w = dt > 0 ? clamp(angd(this.yaw, b.yaw) / dt, -5, 5) : 0, ru = C.v && this.name !== 'walk' ? 1 : 0; this.lean = damp(this.lean, -w * v * .0095 * ru, 7, dt); this.lp = damp(this.lp, clamp(((v - (this.pv0 ?? v)) / Math.max(dt, .004)) * .010, -.16, .12) * ru, 6, dt); this.pv0 = v; this.yaw = r.rotation.y = b.yaw; this.obj.rotation.set((b.tilt || 0) + this.lp, 0, this.lean); }
    // 표정
    const A = ACT[this.name]; if (A && cur) { let k = A[0][1]; for (const [t, n] of A) if (cur.time >= t) k = n; this.set(this.force || k); } for (const k in f) f[k] = dt > 0 ? damp(f[k], this.tf[k], this.fr, dt) : this.tf[k];
    let j = f.j, lu = f.lu, ld = f.ld; if (this.talk > 0) { this.talk -= dt; j += Math.max(0, Math.sin(this.t * 19) * .6 + Math.sin(this.t * 31) * .5 + .25) * 11; } if (this.fn === 'roar') j += Math.sin(this.t * 55) * 1.6; if (this.fn === 'pant') j += Math.sin(this.t * 9) * 4; if (this.fn === 'puff') j += 4 * f.o * Math.cos((cur ? cur.time : this.t) * 8.3776);
    if (dt > 0 && this.fn !== 'sleep') { this.blink -= dt; if (this.blink < 0) { this.bk = .17; this.blink = 1.6 + Math.random() * 3.2; } this.bk = Math.max(0, this.bk - dt); const k = this.bk > 0 ? Math.sin(Math.min(1, (.17 - this.bk) / .17) * Math.PI) : 0; lu += (64 - lu) * k; ld += (14 - ld) * k; }
    const mov = (n, x, y, z) => { const o = N[n], q = R[n]; o.position.set(q.x + x, q.y + y, q.z + z); }; N.jaw.quaternion.setFromAxisAngle(X_, j * RAD);
    for (const [n, s] of [['L', 1], ['R', -1]]) { mov('lipU' + n, s * f.u * .010, f.u * .046, -f.u * .012); mov('lipC' + n, s * f.w * .030, f.s * .036, -f.w * .022); mov('cheek' + n, s * f.k * .006, f.k * .024, f.k * .006); mov('browI' + n, s * Math.min(0, f.bi) * .012, f.bi * .040, f.bi < 0 ? .006 : 0); mov('browO' + n, 0, f.bo * .036, 0); const q = Chain.qa ||= Q(), z = Chain.qb ||= Q(); N['lidU' + n].quaternion.setFromAxisAngle(LA[n], (lu + this.ep / RAD * .45) * RAD).premultiply(q.setFromAxisAngle(Z_, s * f.lt * RAD)); N['lidD' + n].quaternion.setFromAxisAngle(LA[n], -ld * RAD).premultiply(z.setFromAxisAngle(Z_, s * f.lt * .25 * RAD)); }
    mov('lipD', 0, -f.d * .030, f.d * .004); mov('nose', 0, f.n * .012, -f.n * .004); N.tongA.quaternion.setFromAxisAngle(X_, -f.t * 10 * RAD); N.tongB.quaternion.setFromAxisAngle(X_, (f.t * 16 + f.o * 45) * RAD); mov('tongB', 0, f.t * .020 + f.o * .015, f.t * .040 + f.o * .160);
    // 이두: 굽힐수록 짧고 굵게, 가슴: 출렁
    for (const [n, i] of [['L', 0], ['R', 1]]) { const q = N['fore' + n].quaternion, a = 2 * Math.acos(Math.min(1, Math.abs(q.w))), k = Math.min(1, a / 2.1), e = k * k * (3 - 2 * k), o = N['bic' + n], p = R['bic' + n], w = R['fore' + n]; o.scale.setScalar(1 + .17 * e); o.position.set(p.x - w.x * .03 * e, p.y - w.y * .03 * e, p.z + .010 * e); if (dt > 0) { const y = N.chest.matrixWorld.elements[13], ac = clamp(((y - (this.cy ?? y)) / Math.max(dt, .004) - (this.cv || 0)), -14, 14); if (i) { this.cv = (y - (this.cy ?? y)) / Math.max(dt, .004); this.cy = y; } this.pv[i] += (-this.pj[i] * 520 - this.pv[i] * 15) * dt - ac * .012; this.pj[i] = clamp(this.pj[i] + this.pv[i] * dt, -.035, .035); } mov('pec' + n, 0, this.pj[i] + (C.pec ? .020 * Math.max(0, Math.sin(this.t * 13 + i * 3.1)) : 0), 0); }
    this.obj.position.y = 0; r.updateMatrixWorld(true); { const nap = this.name === 'nap', y0 = nap ? 0 : b.y || 0; let up = 0; if (this.bt < this.bd + .1 && !nap) for (const [n, h] of TOUCH) up = Math.max(up, y0 + h - N[n].matrixWorld.elements[13]); this.lift = Math.max(up, dt > 0 ? damp(this.lift, 0, 16, dt) : this.lift); if (this.lift > .004) { this.obj.position.y = this.lift; r.updateMatrixWorld(true); } this.ch.tail.o.floor = y0 + .22; this.ch.earL.o.floor = this.ch.earR.o.floor = y0 + .30; if (this.ch.cape) this.ch.cape.o.floor = y0 + .15; }
    this.grasp(dt, b); this.aim(dt, b);
    { const c = this.col; N.head.getWorldPosition(c[0][0]); c[0][0].y += 1.3; N.chest.getWorldPosition(c[1][0]); N.hips.getWorldPosition(c[2][0]); this.ch.earL.step(dt, null, MSC); this.ch.earR.step(dt, null, MSC); this.ch.tail.step(dt, [c[1], c[2]], MSC); this.ch.knot?.step(dt, [c[0]], MSC); this.ch.cape?.step(dt, [c[1], c[2]], MSC); }
    if (dt > 0 && this.eye) { const w = SWING[this.name], v = MouseA.v1 ||= V(), q = MouseA.v2 ||= V(); for (const n of 'LR') { const on = !!w && w[0].includes(n) && cur.time >= w[1] && cur.time <= w[2] && !(this.frz > 0), sl = this.sl[n]; if (!on && !sl.h.length) { sl.m.visible = false; continue; } if (on) { v.set(0, 0, 0); for (let i = 0; i < 3; i++) { const t = TIP[i], s = n === 'L' ? 1 : -1; v.add(q.set(t[0] * s, t[1], t[2]).applyMatrix4(N['f' + i + 'b' + n].matrixWorld)); } v.multiplyScalar(1 / 3); } sl.step(this.t, on, v, this.eye, .62, w ? w[3] : sl.k); } }
    const rg = b.rage || 0; this.u.uRage.value = damp(this.u.uRage.value, rg > 2 ? .30 + .16 * Math.sin(this.t * 9) : /chase|dive|grab|swipe|hunt/.test(b.st || '') ? .10 : 0, 4, dt || 1);
  }
  // 공격하는 손을 진짜 겨눈 곳(b.hp)까지 뻗는다. 보이는 손과 잡히는 자리가 똑같아진다
  grasp(dt, b) {
    const A = ATK[this.name] || (this.name === 'grab' ? ATK.grab : null), t = this.cur ? this.cur.time : 0, G = this.gh ||= V(); let w = 0; if (A && b.hp && b.st !== 'carry') { G.set(...b.hp); const u = clamp((t - A.c + .10) / (A.a - A.c + .06), 0, 1), d = clamp((t - A.b) / .24, 0, 1); w = u * u * (3 - 2 * u) * (1 - d * d * (3 - 2 * d)); this.gone1 = A.one; } this.gw = w > 0 ? w : damp(this.gw || 0, 0, 14, dt || .001); if (this.gw < .01) return;
    const N = this.n, P = this.gp ||= { L: V(), R: V(), m: V(), t: V() }, L = this.gone1 ? ['R'] : ['L', 'R']; for (const n of L) this.palm(n, P[n]); P.m.copy(P.R); if (L.length > 1) P.m.add(P.L).multiplyScalar(.5); for (const n of L) { P.t.copy(P[n]).sub(P.m).multiplyScalar(.85).add(G).sub(P[n]).multiplyScalar(this.gw).add(P[n]); this.ik(n, P.t); }
  }
  palm(n, o) { return o.set(n === 'L' ? .075 : -.075, -.10, .024).applyMatrix4(this.n['hand' + n].matrixWorld); }
  // 두 마디 팔: 팔꿈치를 굽혀 거리를 맞추고, 어깨를 돌려 방향을 맞춘다
  ik(n, T_) {
    const N = this.n, arm = N['arm' + n], el = N['fore' + n], K = this.kk ||= Array.from({ length: 7 }, () => V()), [S, E, W, a, c, ax, q0] = K, q = this.kq ||= Q(), qp = this.kr ||= Q(); arm.getWorldPosition(S); el.getWorldPosition(E); this.palm(n, W); const la = E.distanceTo(S), lb = W.distanceTo(E), d = clamp(T_.distanceTo(S), Math.abs(la - lb) + .1, (la + lb) * .999); a.copy(S).sub(E).normalize(); c.copy(W).sub(E).normalize(); const t0 = Math.acos(clamp(a.dot(c), -1, 1)), t1 = Math.acos(clamp((la * la + lb * lb - d * d) / (2 * la * lb), -1, 1)); ax.crossVectors(a, c); if (ax.lengthSq() < 1e-6) ax.set(0, 1, 0); ax.normalize();
    const turnW = (o, r) => { o.parent.getWorldQuaternion(qp); o.quaternion.premultiply(qp).premultiply(r).premultiply(qp.invert()); o.updateMatrixWorld(true); }; turnW(el, q.setFromAxisAngle(ax, t1 - t0)); this.palm(n, W); a.copy(W).sub(S).normalize(); c.copy(T_).sub(S).normalize(); turnW(arm, q.setFromUnitVectors(a, c));
  }
  // 고개와 눈이 고양이를 따라간다
  aim(dt, b) {
    const N = this.n, H = MouseA.v1 ||= V(), D = MouseA.v2 ||= V(), F = MouseA.v3 ||= V(), qr = MouseA.q1 ||= Q(), qi = MouseA.q2 ||= Q(), qh = MouseA.q3 ||= Q(), qn = MouseA.q4 ||= Q(), qp = MouseA.q5 ||= Q(), a = MouseA.q6 ||= Q(), e = MouseA.q7 ||= Q(); const w = this.look ? LOOKW[this.name] ?? 0 : 0; this.root.getWorldQuaternion(qr); qi.copy(qr).invert(); N.head.getWorldQuaternion(qh); N.head.getWorldPosition(H); let ty = 0, tp = 0;
    if (w > 0) { D.copy(this.look).sub(H); D.y -= 1.2; D.applyQuaternion(qi); F.set(0, 0, 1).applyQuaternion(qh).applyQuaternion(qi); const y1 = Math.atan2(D.x, D.z), p1 = Math.atan2(-D.y, Math.hypot(D.x, D.z)), y0 = Math.atan2(F.x, F.z), p0 = Math.atan2(-F.y, Math.hypot(F.x, F.z)); ty = clamp(angd(y0, y1), -1.05, 1.05) * w; tp = clamp(p1 - p0, -.75, .62) * w; if (Math.abs(angd(0, y1)) > 2.1) ty = tp = 0; }
    this.ay = damp(this.ay, ty, 9, dt); this.ap = damp(this.ap, tp, 9, dt); const ro = k => a.setFromAxisAngle(Y_, this.ay * k).multiply(e.setFromAxisAngle(X_, this.ap * k)).premultiply(qr).multiply(qi);
    if (Math.abs(this.ay) + Math.abs(this.ap) > .002) { N.neck.parent.getWorldQuaternion(qp); N.neck.getWorldQuaternion(qn); qn.premultiply(ro(.38)); N.neck.quaternion.copy(qp.invert()).multiply(qn); qh.premultiply(ro(1)); N.head.quaternion.copy(qn.invert()).multiply(qh); N.neck.updateMatrixWorld(true); }
    let ey = 0, ep = 0; if (this.look && (w > 0 || /peek|reach/.test(this.name))) { D.copy(this.look); N.head.worldToLocal(D); D.sub(F.set(0, .26, .21)); ey = clamp(Math.atan2(D.x, D.z), -.46, .46); ep = clamp(Math.atan2(-D.y, Math.hypot(D.x, D.z)), -.34, .40); } else { this.sac[2] -= dt; if (this.sac[2] < 0) this.sac = [(Math.random() - .5) * .5, (Math.random() - .5) * .2, .5 + Math.random() * 1.6]; ey = this.sac[0]; ep = this.sac[1]; }
    if (/dizzy/.test(this.fn)) { ey = Math.cos(this.t * 9) * .34; ep = Math.sin(this.t * 9) * .26; } this.ey = damp(this.ey, ey, 20, dt); this.ep = damp(this.ep, ep, 20, dt); for (const [n, s] of [['L', 1], ['R', -1]]) N['eye' + n].quaternion.setFromAxisAngle(Y_, (this.fn === 'dizzy' ? s : 1) * this.ey - s * .035).multiply(e.setFromAxisAngle(X_, this.ep)); N.head.updateMatrixWorld(true);
  }
}
