// 캐릭터: 모델, 옷, 표정, 동작
import * as T from './lib/three.js';
import { clone } from './lib/three.js';
import { texture } from './load.js';
import { lit } from './world.js';
import { clamp, damp, turn } from './phys.js';

export const SKINS = [
  { id: 'cheese', name: '치즈냥', eye: '#86d84a' }, { id: 'mackerel', name: '고등어냥', eye: '#f2c230' }, { id: 'tuxedo', name: '턱시도냥', eye: '#ffd23a' }, { id: 'calico', name: '삼색냥', eye: '#f0a030' }, { id: 'siamese', name: '샴냥', eye: '#5cc4ff' },
  { id: 'peach', name: '복숭아냥', eye: '#ff7fb0' }, { id: 'tiger', name: '호랑이냥', eye: '#ffb42e' }, { id: 'galaxy', name: '은하냥', eye: '#7af0ff' }, { id: 'gold', name: '황금냥', eye: '#ff8a4a' },
];
export const MSC = 5, CSC = .9;
let partM = null; const part = () => partM ||= lit(new T.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: 0 }), { rim: .15 });

export class Actor {
  constructor(g, scale, mat) {
    this.root = new T.Group(); this.obj = clone(g.scene); this.obj.scale.setScalar(scale); this.root.add(this.obj); this.n = {}; this.mat = mat;
    this.obj.traverse(o => { this.n[o.name] = o; if (o.isSkinnedMesh) { o.material = mat; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } else if (o.isMesh) { o.material = part(); o.castShadow = !/tears|iris|face|nose|mouth/.test(o.name); o.frustumCulled = false; } });
    this.mix = new T.AnimationMixer(this.obj); this.clip = Object.fromEntries(g.animations.map(a => [a.name, a])); this.cur = null; this.name = ''; this.yaw = 0; this.sc = scale;
  }
  play(name, { fade = .14, speed = 1, once = false, at = 0, again = false } = {}) {
    const c = this.clip[name]; if (!c) return null; if (this.name === name && !again) { this.cur.timeScale = speed; return this.cur; }
    const a = this.mix.clipAction(c), was = this.cur; if (was === a) { a.reset(); a.time = at; a.timeScale = speed; a.play(); return a; }
    a.reset(); a.time = at; a.timeScale = speed; a.setLoop(once ? T.LoopOnce : T.LoopRepeat, Infinity); a.clampWhenFinished = once; a.enabled = true; a.setEffectiveWeight(1); a.play();
    if (was) { if (fade > 0) was.crossFadeTo(a, fade, false); else was.stop(); } this.cur = a; this.name = name; return a;
  }
  show(list, on) { for (const k of list) if (this.n[k]) this.n[k].visible = on; }
  world(name, v) { return this.n[name].getWorldPosition(v); }
  gone() { this.mix.stopAllAction(); this.root.removeFromParent(); this.obj.traverse(o => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); this.mat.dispose(); }
}

const PAW_UP = { walk: .04, trot: .035, panic: .045, push: .055, carry: .015, nap: .17 };       // 걸을 때 발끝이 바닥에 잠기지 않게
const FLIP = .44, sm3 = u => u * u * (3 - 2 * u);      // 2단 점프 공중제비
export class CatA extends Actor {
  constructor(g, skin) { super(g, CSC, lit(new T.MeshStandardMaterial({ roughness: .8 }), { rim: .38 })); this.iris = lit(new T.MeshStandardMaterial({ vertexColors: true, roughness: .12, color: '#86d84a' }), { rim: 0 }); if (this.n.iris) this.n.iris.material = this.iris; this.face('normal'); this.wait = this.skin(skin || 'cheese').catch(() => {}); this.idle = 0; this.blink = 2; }
  async skin(id) { if (this.sk === id) return; this.sk = id; const s = SKINS.find(k => k.id === id) || SKINS[0], t = await texture(`img/cat_${s.id}.webp`); if (this.sk !== id) return; this.mat.map = t; this.mat.metalness = s.id === 'gold' ? .35 : 0; this.mat.roughness = s.id === 'gold' ? .42 : .8; this.mat.needsUpdate = true; this.iris.color.set(s.eye); this.ready = true; }
  face(f) { if (this.f === f) return; this.f = f; this.show(['face_normal', 'iris', 'mouth_w'], f === 'normal'); this.show(['face_panic', 'tears'], f === 'panic'); this.show(['face_happy'], f === 'happy'); this.show(['face_dizzy'], f === 'dizzy'); }
  update(dt, c, o = {}) {
    const sp = c.sp || 0, sc = o.scare, r = this.root; let an, k = 1, f = sc ? 'panic' : 'normal', once = false, fade = .12; this.idle = sp > .3 || c.st !== 'ground' ? 0 : this.idle + dt;
    if (c.jail === 'hand') { an = 'held'; k = 1.3; f = 'panic'; } else if (c.jail === 'cage') { an = c.rattle ? 'bars' : 'sit'; f = c.rattle ? 'panic' : 'normal'; k = 1.2; }
    else if (c.out) { an = 'win'; f = 'happy'; } else if (c.tumble) { an = 'fly'; k = 1.8; f = 'dizzy'; } else if (c.stk > 0) { an = 'hit'; f = 'dizzy'; k = 1.3; }
    else if (c.emo === 'meow' || c.emo === 'wave') { an = 'wave'; f = 'happy'; k = 1.4; } else if (c.emo === 'win') { an = 'win'; f = 'happy'; } else if (c.work === 'dig') { an = 'dig'; k = 1.3; f = 'normal'; } else if (c.work === 'dome') { an = 'strain'; f = 'panic'; } else if (c.work) { an = 'push'; k = .8; f = 'normal'; }
    else if (c.st === 'swim') { an = 'swim'; k = .7 + sp * .3; f = 'panic'; } else if (c.st === 'climb') { an = 'climb'; k = sp > .4 ? 1.15 : .001; } else if (c.st === 'mantle') { an = 'climb'; k = 2; }
    else if (c.st === 'under') { an = c.load ? 'carry' : c.dig ? 'dig' : sp > 3.6 ? 'trot' : sp > .4 ? 'walk' : 'idle'; k = c.load ? clamp(sp / 2.8, .3, 1.8) : c.dig ? 1.5 : sp > 3.6 ? clamp(sp / 3.9, .7, 2.1) : sp > .4 ? clamp(sp / 1.7, .6, 1.8) : 1; }
    else if (c.dash) { an = 'dash'; k = 1.5; fade = .04; } else if (c.st === 'air') { if (c.load) { an = 'strain'; f = 'panic'; } else if ((c.air || 0) > .62) { an = 'fly'; k = 1.3; f = 'panic'; fade = .2; } else { an = 'hop'; k = 1.25; once = true; fade = .05; } }
    else if (c.load) { an = sp > .4 ? 'carry' : 'strain'; k = sp > .4 ? clamp(sp / 2.8, .5, 1.8) : .28; f = sc ? 'panic' : 'normal'; }
    else if (sp > 3.4) { an = sc ? 'panic' : 'trot'; k = clamp(sp / 3.6, .7, 1.9); } else if (sp > .35) { an = 'walk'; k = clamp(sp / 1.7, .5, 1.8); }
    else if (sc) an = 'scared'; else if (this.idle > 9) an = 'sit'; else an = 'idle';
    if (c.flip && !this.wf) { this.fl = 0; this.play('hop', { speed: 1.35, once: true, fade: .04, again: true }); an = 'hop'; } this.wf = c.flip; if (this.fl < FLIP) { an = 'hop'; once = true; f = sc ? 'panic' : 'happy'; }
    if (once && this.name === an) this.cur.timeScale = k; else this.play(an, { speed: k, once, fade }); this.face(f); this.mix.update(dt);
    r.position.set(c.x, c.y, c.z); this.yaw = turn(this.yaw, c.yaw || 0, 1 - Math.exp(-18 * dt)); r.rotation.set(0, this.yaw, 0);
    // 착지할 때 납작, 뛸 때 길쭉
    const v = c.vy || 0, tg = c.st === 'air' ? clamp(1 + Math.abs(v) * .012, 1, 1.2) : 1; if (this.was === 'air' && c.st === 'ground') this.sq = .72; this.was = c.st; this.sq = damp(this.sq ?? 1, tg, 12, dt); const q = 1 / Math.sqrt(this.sq); this.obj.scale.set(CSC * q, CSC * this.sq, CSC * q);
    if (this.fl < FLIP && !c.tumble) { this.fl = c.st === 'ground' ? FLIP : this.fl + dt; const a = this.fl >= FLIP ? 0 : 6.2832 * sm3(this.fl / FLIP), h = .58; this.obj.rotation.x = a; this.obj.position.set(0, h - h * Math.cos(a), -h * Math.sin(a)); }
    else if (c.tumble) { this.obj.rotation.x += dt * 13; this.obj.position.y = .5 - .5 * Math.cos(this.obj.rotation.x); } else { this.obj.rotation.x = this.obj.position.z = 0; this.obj.position.y = this.up = damp(this.up || 0, PAW_UP[this.name] || 0, 14, dt); }
  }
}
