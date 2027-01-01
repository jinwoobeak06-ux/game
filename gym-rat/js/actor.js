// 캐릭터: 모델, 옷, 표정, 동작
import * as T from './lib/three.js';
import { clone } from './lib/three.js';
import { lit } from './world.js';

export const MSC = 5;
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
