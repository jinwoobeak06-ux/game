// 화면: 집, 쥐, 고양이, 생선, 땅굴, 카메라
import * as T from './lib/three.js';
import { RoomEnvironment } from './lib/three.js';
import { model, texture, LOW } from './load.js';
import { World, PR, lit } from './world.js';
import { DigView } from './dig.js';
import { Actor, CatA, CSC } from './actor.js';
import { MouseA, mouseTex } from './mouse.js';
import { Particles, K } from './fx.js';
import { Props } from './props.js';
import { Fish, rig, folds } from './fish.js';
import { clamp, lerp, damp, hyp, turn, angd, DEN } from './phys.js';
import { TOP, FL } from './tun.js';
import { fishPath, $ } from './ui.js';

const V = (x, y, z) => new T.Vector3(x, y, z), TAU = Math.PI * 2;
const SC = { banana: 1.45, trap: 1.6, shake: 1.6, mirror: 1.7, decoy: 1.15, dbthrow: 1.9, toaster: 1.8, board: 1.7, cereal: 1.9, kettlebells: 2.2, plates: 2, pan: 1.15, duck: 1.55, phone: 1.1, planks: 1, rim: 1, slipper: 1.15 };
const soft = (f, s = 128) => { const c = document.createElement('canvas'); c.width = c.height = s; f(c.getContext('2d'), s); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
// 놓인 면에 잘린 자국이 안 보이게 아래쪽은 빨리 옅어지는 후광
const HALO_UP = () => soft((g, s) => { const h = s / 2, d = g.createImageData(s, s); for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const a = (x + .5 - h) / h, b = (y + .5 - h) / h, r = Math.hypot(a, b > 0 ? b * 3.9 : b), v = Math.max(0, 1 - r), i = (y * s + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = 235 * v * v * (1.35 - .35 * v); } g.putImageData(d, 0, 0); });
const HALO = () => soft((g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(.35, 'rgba(255,255,255,.34)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); });

const rgOf = b => (b.rage || 0) > 2;
export class View {
  constructor(canvas) {
    this.canvas = canvas; const r = this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
    this.s = new T.Scene(); this.sky = new T.Color('#bfe3f5'); this.dirt = new T.Color('#150c08'); this.s.background = this.sky; this.cam = new T.PerspectiveCamera(62, 1, .08, 230);
    const pm = new T.PMREMGenerator(r); this.s.environment = pm.fromScene(new RoomEnvironment(), .04).texture; this.s.environmentIntensity = .55; pm.dispose();
    const S = this.sun = new T.DirectionalLight('#fff3e0', 1.9); S.castShadow = true; S.shadow.mapSize.set(LOW ? 1024 : 2048, LOW ? 1024 : 2048); S.shadow.bias = -.0012; S.shadow.normalBias = .04; S.shadow.radius = 3; const q = S.shadow.camera; q.left = q.bottom = -17; q.right = q.top = 17; q.near = 1; q.far = 70; this.s.add(S, S.target);
    this.fx = new Particles(this.s); this.world = new World(r); this.shake = 0; this.t = 0; this.fr = 0; this.cy = 0; this.cp = .32; this.cd = 4.8; this.zoom = 1; this.ex = 1; this.fov = 62; this.drag = 9; this.cut = null; this.mice = []; this.cats = new Map(); this.dpr = Math.min(devicePixelRatio || 1, LOW ? 1.25 : 2); this.maxDpr = this.dpr; this.cost = []; this.emit = () => {}; this.pop = () => {}; this.under = false; this.dust0 = 0; this.resize();
  }
  resize() { const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; this.W = w; this.H = h; this.r.setPixelRatio(this.dpr); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.asp(); }
  asp() { this.cam.updateProjectionMatrix(); this.fx.u.k.value = this.H * this.dpr / (2 * Math.tan(this.cam.fov * Math.PI / 360)); }
  async load() {
    const [w, gm, gc, st, map, orm, ff, fm, fo] = await Promise.all([this.world.load(), model('data/mouse.json'), model('data/cat.json'), model('data/stuff.json'), texture('img/stuff.webp'), texture('img/stuff_orm.webp', { srgb: false }), model('data/fish.json'), texture('img/fish.webp', { aniso: 8 }), texture('img/fish_orm.webp', { srgb: false }), texture('img/cat_cheese.webp'), mouseTex()]); this.gm = gm; this.gc = gc; this.s.add(w.g);
    this.geo = {}; st.scene.updateMatrixWorld(true); st.scene.traverse(o => { if (!o.isMesh) return; let k = o; while (k && !(k.name in st.meta)) k = k.parent; this.geo[(k || o).name] = plain(o); }); this.mat = lit(new T.MeshStandardMaterial({ map, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1 }), { rim: .10 });
    this.fgeo = {}; ff.scene.updateMatrixWorld(true); ff.scene.traverse(o => { if (!o.isMesh) return; let k = o; while (k && !(k.name in ff.meta)) k = k.parent; this.fgeo[(k || o).name] = rig(plain(o)); }); this.fmat = () => folds(lit(new T.MeshStandardMaterial({ map: fm, roughnessMap: fo, metalnessMap: fo, roughness: 1, metalness: 1, color: '#f2f2f2' }), { rim: .20, glow: .22, range: [.42, .76] }));
    this.halo = HALO(); this.haloU = HALO_UP(); this.fixed(); w.capture(this.s, [this.fx.m, this.stay]); return this;
  }
  thing(n, s = SC[n] || 1) { const m = new T.Mesh(this.geo[n], this.mat); m.castShadow = m.receiveShadow = true; m.scale.setScalar(s); m.key = n; return m; }
  sprite(color, s, o = .8, map = this.halo) { const m = new T.Sprite(new T.SpriteMaterial({ map, color, transparent: true, opacity: o, depthWrite: false, blending: T.AdditiveBlending })); m.scale.setScalar(s); m.renderOrder = 15; return m; }

  // 늘 같은 자리에 있는 것들
  fixed() {
    const M = this.world.h.mark, g = this.stay = new T.Group(); this.s.add(g); this.room = []; const put = (n, m, s, ry = 0) => { const o = this.thing(n, s); o.position.set(m.x, m.y - (m.n ? this.geo[n].boundingBox.min.y * o.scale.y : 0), m.z); o.rotation.y = ry; g.add(o); this.room.push([o, m.room]); return o; };
    this.solid = M.deco.map(d => put({ dumbbell: 'dbthrow' }[d.n] || d.n, d, undefined, (d.ry || 0) * Math.PI / 180)); this.toast = put('toaster', M.toaster[0]); this.traps = M.trap.map((m, i) => { const o = put('trap', m, undefined, i * 1.7); return { ...m, i, o, off: 0 }; }); this.phone = put('phone', M.phone[0]); this.duck = put('duck', { ...M.water[0], y: M.water[0].y - .72 }); this.solid.push(this.phone, this.duck); this.bag = put('bag', { x: M.bag[0].x, y: 3, z: M.bag[0].z, room: 'G' }, 1); this.bag.geometry = this.bag.geometry.clone().translate(0, -8, 0); this.bag.position.y = 11; this.bagV = { a: 0, b: 0, va: 0, vb: 0 }; this.pend = put('pend', M.pendulum[0], 1);
    // 돌아가는 레코드판
    const rc = M.record[0], cv = soft((x, s) => { x.fillStyle = '#17171d'; x.beginPath(); x.arc(s / 2, s / 2, s / 2, 0, 7); x.fill(); x.strokeStyle = 'rgba(255,255,255,.10)'; for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(s / 2, s / 2, s * (.24 + i * .027), .3 * i, .3 * i + 4.6); x.stroke(); } x.fillStyle = '#ee3f35'; x.beginPath(); x.arc(s / 2, s / 2, s * .17, 0, 7); x.fill(); x.fillStyle = '#ffd23a'; x.fillRect(s * .42, s * .40, s * .16, s * .05); x.fillStyle = '#fff'; x.beginPath(); x.arc(s / 2, s / 2, s * .02, 0, 7); x.fill(); }, 256); this.disc = new T.Mesh(new T.CircleGeometry(.92, 40).rotateX(-Math.PI / 2), lit(new T.MeshStandardMaterial({ map: cv, roughness: .3 }), { rim: .1 })); this.disc.position.set(rc.x, rc.y + .06, rc.z); g.add(this.disc); this.room.push([this.disc, 'L']);
    // 고양이 문
    const dc = document.createElement('canvas'); dc.width = 256; dc.height = 288; this.flapC = dc; this.flapT = new T.CanvasTexture(dc); this.flapT.colorSpace = T.SRGBColorSpace; const fg = new T.BoxGeometry(.12, 2.62, 2.32).translate(0, -1.31, 0), fm = lit(new T.MeshStandardMaterial({ map: this.flapT, roughness: .5 }), { rim: .1 }); this.flap = new T.Mesh(fg, fm); this.flap.position.set(92.2, 2.66, 31.5); this.flap.castShadow = true; g.add(this.flap); this.flapN = -1; this.flapA = 0; this.drawFlap(0);
    this.exitGlow = this.sprite('#ffe28a', 7, 0); this.exitGlow.position.set(91.4, 1.6, 31.5); g.add(this.exitGlow); this.eyeA = this.sprite('#ff3a20', .1, 0); g.add(this.eyeA);
    this.domeG = new T.SphereGeometry(1, 28, 12, 0, TAU, 0, Math.PI / 2); this.domeM = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: 'varying vec3 n,e; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; e=-p.xyz; gl_Position=projectionMatrix*p; }', fragmentShader: 'varying vec3 n,e; void main(){ vec3 N=normalize(n); float f=pow(max(0.,1.-abs(dot(N,normalize(e)))),2.6); float s=smoothstep(.80,.86,dot(N,normalize(vec3(-.45,.62,.64))))*.75+smoothstep(.93,.95,dot(N,normalize(vec3(.6,.3,.75))))*.35; gl_FragColor=vec4(vec3(.9,.97,1.),.07+f*.62+s); }' });
  }
  drawFlap(n) { if (n === this.flapN) return; this.flapN = n; const g = this.flapC.getContext('2d'); g.fillStyle = n >= 3 ? '#2fc79c' : '#c9302a'; g.fillRect(0, 0, 256, 288); g.strokeStyle = '#2a1520'; g.lineWidth = 14; g.strokeRect(7, 7, 242, 274); g.fillStyle = '#fff6e0'; g.textAlign = 'center'; g.font = '46px "Black Han Sans",sans-serif'; g.fillText(n >= 3 ? '열렸다!' : '잠김', 128, 82); for (let i = 0; i < 3; i++) { g.fillStyle = i < n ? '#ffd23a' : 'rgba(42,21,32,.45)'; fishPath(g, 62 + i * 66, 156, 29); g.fill(); } g.fillStyle = '#fff6e0'; g.font = '32px "Black Han Sans",sans-serif'; g.fillText(n >= 3 ? '도망쳐!' : `생선 ${n}/3`, 128, 232); this.flapT.needsUpdate = true; }
  relabel() { const n = this.flapN; this.flapN = -1; this.drawFlap(Math.max(0, n)); this.dig?.relabel(); }

  // ── 새 판
  async begin(G, outfit = ['living', 'gym']) {
    this.end(); const tk = this.tk = (this.tk || 0) + 1; this.dig = new DigView(this.world, G.tun); this.s.add(this.dig.g); for (let i = 0; i < 80; i++) this.dig.update(9);
    this.mice = await Promise.all(G.brains.map((b, i) => MouseA.make(this.gm, outfit[i] || outfit[0]))); if (this.tk !== tk) return; for (const m of this.mice) { this.s.add(m.root, m.trail); m.eye = this.cam.position; m.slip = this.thing('slipper'); m.slip.visible = false; this.s.add(m.slip);  }
    this.ch = G.cheese.map(h => { const b = new Fish(this, this.fgeo[h.f], this.fmat(), h.f, h.fn); this.s.add(b.root); if (h.dome) { b.dome = new T.Mesh(this.domeG, this.domeM); b.dome.scale.set(1.28, 1.72, 1.28); b.dome.position.set(h.x, h.y - .04, h.z); b.dome.renderOrder = 16; this.s.add(b.dome); } return b; });
    this.it = G.items.map(i => { const o = this.thing(i.k); this.s.add(o); return o; }); this.props = new Props(this, G.ph, G.mark.dyn, this.solid); this.hs = new Map(); this.shotM = []; this.flapA = 0; this.drawFlap(0); await Promise.all([...G.cats.values()].map(c => { const a = this.cat(c.id, c.skin); a.root.visible = false; return a.wait; })); if (this.tk !== tk) return; this.G = G; this.setUnder(false);
  }
  end() {
    for (const m of this.mice) { m.slip.removeFromParent(); m.gone(); } this.mice = []; for (const c of this.cats.values()) c.gone(); this.cats.clear(); for (const c of this.ch || []) { c.gone(); c.dome?.removeFromParent(); } this.ch = []; for (const o of this.it || []) o.removeFromParent(); this.it = []; for (const h of this.hs?.values() || []) { h.g.removeFromParent(); h.u.removeFromParent(); } this.hs = null; this.props?.dispose(); this.props = null; for (const o of this.shotM || []) o.removeFromParent(); this.shotM = [];
    if (this.dig) { this.dig.g.traverse(o => { o.geometry?.dispose(); }); this.dig.g.removeFromParent(); this.dig = null; } this.fx.clear(); this.G = null; for (const t of this.traps || []) { t.off = 0; t.o.rotation.x = 0; }
  }
  cat(id, skin) { let a = this.cats.get(id); if (!a) { a = new CatA(this.gc, skin); this.s.add(a.root); this.cats.set(id, a); } else if (skin && a.sk !== skin) a.skin(skin); return a; }
  dropCat(id) { const a = this.cats.get(id); if (a) { a.gone(); this.cats.delete(id); } }

  // ── 효과
  puff(x, y, z, n = 6, s = 1, c = '#e8d6c0') { this.fx.burst(n, x, y + .1, z, (u, R) => { const a = R() * TAU, v = (.6 + R() * 1.6) * s; return { vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: .4 + R() * 1.1 * s, c, a: .5, s0: .22 * s, s1: .8 * s, k: K.puff, L: .4 + R() * .45, dr: .94 }; }); }
  spark(x, y, z, n = 12, c = '#ffe28a', s = 1) { this.fx.burst(n, x, y, z, (u, R) => { const a = R() * TAU, b = R() * 3 - .6, v = (1.5 + R() * 3) * s; return { vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: b * s + 1.5, g: 5, fy: -9, c, a: 1, s0: .34 * s, s1: .05, k: R() < .6 ? K.star : K.spark, L: .5 + R() * .5, r: R() * 6, vr: R() * 8 - 4, dr: .95 }; }); }
  confetti(x, y, z, n = 60) { const C = ['#ff5a4a', '#ffd23a', '#2fc79c', '#3f9df0', '#ff9fb6', '#fff6e0']; this.fx.burst(n, x, y, z, (u, R) => { const a = R() * TAU, v = 2 + R() * 5; return { vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 5 + R() * 6, g: 9, fy: y - 3, c: C[Math.floor(R() * 6)], s0: .26, s1: .22, k: K.chip, L: 2 + R() * 1.4, r: R() * 6, vr: R() * 16 - 8, dr: .965 }; }); }
  jolt(k) { this.shake = Math.min(1.2, this.shake + k); }
  // 화면 좌표로
  proj(x, y, z) { const v = (this.pv ||= V()).set(x, y, z).project(this.cam); return { x: (v.x * .5 + .5) * this.W, y: (-v.y * .5 + .5) * this.H, in: v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1, back: v.z > 1 }; }

  // 땅속과 집 사이를 오간다
  setUnder(on) { this.under = on; this.world.g.visible = !on; this.stay.visible = !on; if (this.dig) this.dig.g.visible = on; PR.uUnder.value = on ? 1 : 0; this.s.background = on ? this.dirt : this.sky; this.sun.intensity = on ? .55 : 1.9; }

  // ── 한 장면 그리기. c: 내가 보고 있는 고양이
  frame(dt, c, o = {}) {
    const G = this.G; this.t += dt; this.fr++; const t = this.t, W = this.world, U = this.under; if (this.fr % 2 === 0) this.dig?.update(U ? 4 : 1);
    if (G) this.play(dt, G, c, o); this.stayStep(dt, G); this.camera(dt, c, o);
    // 빛: 방마다 노출을 천천히 맞춘다
    const p = this.cam.position, rm = U ? 'D' : W.roomAt(p.x, p.z) || 'H', q = this.focus || p; this.rm = rm; const lu = (W.lum(p.x, p.y, p.z) + W.lum(q.x, q.y + .8, q.z) * 1.4) / 2.4, want = U ? 1.22 : clamp(1.28 / (Math.pow(lu, .35) + .18), .86, 1.7); this.ex = this.exSnap ? want : damp(this.ex, want, 1.8, dt); this.exSnap = false; this.r.toneMappingExposure = this.ex;
    const f = this.focus || p; this.sun.position.set(f.x + 5, f.y + 34, f.z + 6); this.sun.target.position.set(f.x, f.y, f.z); this.fx.update(dt); this.cam.updateMatrixWorld(); if (!U) W.show(this.cam); const seen = W.seen; for (const [m, r] of this.room) m.visible = !seen || seen.has(r); if (this.ci) this.ci.t += dt; if (this.skip) return; if (this.lite && this.fr % 2) this.r.shadowMap.needsUpdate = true; this.r.render(this.s, this.cam); if (this.ci) this.drawCut();
  }
  // 분노 컷인: 화면을 가로지르는 띠에 포효하는 쥐만 따로 그린다 (배경은 붉은 집중선)
  cutIn(i) { if (this.under || !this.mice[i]) return; this.ci = { t: 0, i }; this.sun.layers.enable(1); this.mice[i].root.traverse(o => o.layers.enable(1)); const e = $('cutin'); e.className = ''; void e.offsetWidth; e.className = 'on'; }
  drawCut() {
    const q = this.ci, m = this.mice[q.i], b = this.G?.brains[q.i], r = this.r, W = this.W, H = this.H, s = this.s; if (!m || !b || q.t > 1.5 || this.under) { this.ci = null; $('cutin').className = ''; return; }
    const c = this.cam2 ||= new T.PerspectiveCamera(24, 1, .1, 60), h = m.world('head', this.hc ||= V()), y = b.yaw + .42, k = Math.min(1, q.t / 1.4), d = 9.6 - 1.6 * k, sk = q.t < 1.3 ? .07 : 0, bh = Math.round(H * .30); c.layers.set(1); c.position.set(b.x + Math.sin(y) * d + (Math.random() - .5) * sk, h.y - .9 + (Math.random() - .5) * sk, b.z + Math.cos(y) * d); c.lookAt(h.x, h.y + .75, h.z); c.aspect = W / bh; c.updateProjectionMatrix(); c.updateMatrixWorld();
    const bg = s.background, vis = m.root.visible; s.background = this.red ||= new T.Color('#7a0d0a'); m.root.visible = true; r.setScissorTest(true); r.setScissor(0, Math.round(H * .35), W, bh); r.setViewport(0, Math.round(H * .35), W, bh); r.render(s, c); r.setScissorTest(false); r.setViewport(0, 0, W, H); m.root.visible = vis; s.background = bg;
  }
  play(dt, G, me, o) {
    const U = this.under, t = this.t, seen = this.world.seen, L = PR.uLan.value; let li = 0;
    // 쥐
    G.brains.forEach((b, i) => {
      const m = this.mice[i]; if (!m) return; { const R = this.world.rooms[this.world.roomAt(b.x, b.z)]; if (R) { m.u.uEnv.value = R.u.tE.value; m.u.uEnvK.value = 1; } } m.update(dt, b); m.rg = damp(m.rg || 0, b.st === 'sleep' ? 0 : G.ph.rug(b.x, b.z), 9, dt); m.root.position.y += m.rg; const d = me ? hyp(b.x - me.x, b.z - me.z) : 30, r = this.world.roomAt(b.x, b.z); m.root.visible = m.trail.visible = !U && (!seen || seen.has(r) || seen.has(null)); m.d = d; const an = m.an;
      for (const [p, s, kind] of m.steps) {
        if (kind === 'whoosh' || kind === 'clap') { if (d < 26 && !U) this.emit('prop', { k: kind === 'clap' ? 'thump' : 'whoosh', x: b.x, y: 4, z: b.z, v: p }); continue; }
        const big = kind === 'slam', k = p * clamp(1 - d / 30, 0, 1) ** 1.6, sx = Math.sin(b.yaw), cx = Math.cos(b.yaw), fw = big ? (an === 'dive' ? 2 : an === 'slip' ? -1.5 : 2.4) : an === 'gallop' && p > .65 && s ? (p > 1 ? 3.2 : 2.6) : .3, fx = b.x + cx * .8 * s + sx * fw, fz = b.z - sx * .8 * s + cx * fw; this.jolt(k * (U ? .20 : big ? .26 : .16)); this.emit('step', { x: b.x, z: b.z, p, d, u: U, room: r }); if (d > 26) continue; if (big) m.frz = .05;
        if (U) { this.mark(fx, fz, p); if (d < 9) for (let q = 0; q < (big ? 7 : 3); q++) this.fx.add(me.x + (Math.random() - .5) * 7, TOP + .2, me.z + (Math.random() - .5) * 7, { vy: -.4, g: 7, fy: FL, c: '#9a7048', s0: .10, s1: .06, k: K.puff, L: .9 }); }
        else if (big) { this.puff(fx, 0, fz, 9, 1.9); this.fx.burst(18, fx, .15, fz, (u) => { const a = u * TAU, v = 9 + Math.random() * 3; return { vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: .5 + Math.random() * .8, dr: .02, c: '#f0e2cc', a: .55, s0: .35, s1: 1.5, k: K.puff, L: .55 }; }); } else if (p > .8 && d < 20) this.puff(fx, 0, fz, 4, 1.35);
      }
      { // 눈길: 쫓는 고양이, 없으면 가까운 고양이
        let q = null, bd = 30; if (/spot|chase|grab|dive|swipe|throw|hunt|reach|peek|carry/.test(b.st)) for (const [id, c] of G.cats) { if (c.out || c.under || c.x < -.5) continue; const e = (b.tgt === id || b.hold === id ? 0 : 6) + hyp(c.x - b.x, c.z - b.z); if (e < bd) { bd = e; q = c; } } m.look = q ? (m.lv ||= V()).set(q.x, q.y + .6, q.z) : null;
        if (!U && d < 24 && m.root.visible) {
          if (/chase|dive|hunt/.test(b.st) && this.fr % (rgOf(b) ? 10 : 17) === 0) { const n = m.world('nose', this.hv ||= V()), sx = Math.sin(b.yaw), cx = Math.cos(b.yaw); for (const s of [1, -1]) this.fx.add(n.x + cx * .25 * s + sx * .4, n.y - .1, n.z - sx * .25 * s + cx * .4, { vx: cx * 1.7 * s + sx * (b.v || 0) * .9, vz: -sx * 1.7 * s + cx * (b.v || 0) * .9, vy: -1.1, dr: .05, c: '#ffffff', a: .62, s0: .16, s1: 1.0, k: K.puff, L: .5 }); }     // 콧김
          if (m.name === 'roar' && m.cur.time > .40 && m.cur.time < 1.22) { this.shake = Math.max(this.shake, .26 * clamp(1 - d / 24, 0, 1)); if (this.fr % 7 === 0) { const n = m.world('jaw', this.hv ||= V()), sx = Math.sin(b.yaw), cx = Math.cos(b.yaw); this.fx.add(n.x + sx * 2, n.y - .2, n.z + cx * 2, { vx: sx * 7, vz: cx * 7, dr: .95, c: '#ffffff', a: .34, s0: 1, s1: 7.5, k: K.ring, L: .5 }); } }     // 고함 울림
          if (m.fn === 'roar' && this.fr % 2 === 0) { const n = m.world('jaw', this.hv ||= V()), sx = Math.sin(b.yaw), cx = Math.cos(b.yaw); this.fx.add(n.x + sx * 1.9 + (Math.random() - .5) * .9, n.y - .35, n.z + cx * 1.9 + (Math.random() - .5) * .9, { vx: sx * (5 + Math.random() * 4) + (Math.random() - .5) * 4, vz: cx * (5 + Math.random() * 4) + (Math.random() - .5) * 4, vy: 1.5 + Math.random() * 2.4, g: 13, c: '#e6f6ff', a: .85, s0: .10 + Math.random() * .07, s1: .05, k: K.puff, L: .55 }); }   // 침
        }
      }
      if (b.st === 'sleep' && this.fr % 46 === 0 && !U) this.fx.add(b.x + .4, b.y + 3.2, b.z - 5, { vx: .5, vy: 1.1, c: '#ffffff', s0: .5, s1: 1.5, k: K.z, L: 2.6, r: -.2, vr: .1 }); if (an === 'dance' && this.fr % 16 === 0) this.fx.add(b.x + (Math.random() - .5) * 5, 7, b.z + (Math.random() - .5) * 5, { vy: 1.6, c: ['#ffd23a', '#ff9fb6', '#7af0ff'][this.fr % 3], s0: .7, s1: .9, k: K.note, L: 1.5, vr: 1 });
      if (/stun|slip|ouch/.test(an) && this.fr % 9 === 0) { const h = m.world('head', this.hv ||= V()), a = t * 5; this.fx.add(h.x + Math.cos(a) * 2.2, h.y + 2.6, h.z + Math.sin(a) * 2.2, { c: '#ffe04a', s0: .55, s1: .3, k: K.star, L: .5, vr: 4 }); }
    });
    // 고양이
    for (const [id, c] of G.cats) {
      const a = this.cat(id, c.skin), mine = c === me; const hid = !!c.under !== U && !mine; a.root.visible = !hid && !(c.out && !o.ending && !mine); const ms = G.brains.length ? Math.min(...G.brains.map(b => /chase|spot|grab|dive|swipe|hunt|reach/.test(b.st) ? hyp(b.x - c.x, b.z - c.z) : 99)) : 99; a.update(dt, c, { scare: ms < 15 && !c.jail });
      if (c.jail === 'hand') { const m = this.mice[c.hold || 0]; if (m) { const v = m.world('pinch', this.hv ||= V()); a.root.position.set(v.x, v.y - .62, v.z); a.yaw = a.root.rotation.y = m.yaw + Math.PI + Math.sin(t * 9) * .5; a.root.rotation.z = Math.sin(t * 11) * .3; c.vx = c.vz = 0; if (mine) this.held = v.clone(); } }
      if (c.under && U && li < 5) { L[li].set(c.x, FL + 1.9, c.z, 1.9); li++; } if (hid && c.under && !U && c.dig && this.fr % 5 === 0) this.puff(c.x, 0, c.z, 1, .6, '#b98a5a'); if (!hid && c.st === 'ground' && c.sp > 4.6 && this.fr % (c.load ? 9 : 7) === 0 && !U) this.puff(c.x, c.y, c.z, 1, .35); if (c.dash && !hid && this.fr % 2 === 0) this.fx.add(c.x, c.y + .5, c.z, { c: '#ffffff', a: .5, s0: .8, s1: .2, k: K.puff, L: .28 });
      if (c.dig && U && this.fr % 3 === 0) this.fx.add(c.x + Math.sin(c.yaw) * .6, c.y + .4, c.z + Math.cos(c.yaw) * .6, { vx: -Math.sin(c.yaw) * 3 + Math.random() * 3 - 1.5, vz: -Math.cos(c.yaw) * 3 + Math.random() * 3 - 1.5, vy: 2 + Math.random() * 2, g: 14, fy: FL, c: ['#a8743f', '#8a5a30', '#c99258'][this.fr % 3], s0: .22, s1: .12, k: K.puff, L: .7 });
      if (c.work === 'dig' && !U && this.fr % 3 === 0) this.fx.add(c.x + Math.sin(c.yaw) * .6, c.y + .2, c.z + Math.cos(c.yaw) * .6, { vx: Math.random() * 4 - 2, vz: Math.random() * 4 - 2, vy: 2.5 + Math.random() * 2.5, g: 15, fy: 0, c: ['#d9a05a', '#8a5a30', '#f0c888'][this.fr % 3], s0: .2, s1: .1, k: K.chip, L: .8, vr: 9 }); if (c.stk > 0 && this.fr % 8 === 0) this.fx.add(c.x + Math.cos(t * 6) * .6, c.y + 1.25, c.z + Math.sin(t * 6) * .6, { c: '#ffe04a', s0: .3, s1: .15, k: K.star, L: .4 });
    } for (const id of [...this.cats.keys()]) if (!G.cats.has(id)) this.dropCat(id);
    if (U) for (const h of G.holes) if (!h.st && li < 6 && me && hyp(h.x - me.x, h.z - me.z) < 14) { L[li].set(h.x, -.9, h.z, 2.2); li++; } while (li < 6) L[li++].set(0, -99, 0, 0); if (!U) { L[0].set(-10, .6, 52, 3.2); L[1].set(-5.2, -.6, 48.4, 1.8); L[2].set(-13.6, -.4, 52, 1.8); L[3].set(-4.6, -.6, 56, 1.8); }
    // 생선
    G.cheese.forEach((h, i) => {
      const q = this.ch[i], c = h.st === 1 ? G.cats.get(h.by) : null; q.root.visible = h.st === 1 ? !!c && !!c.under === U : h.st === 3 ? !U : !!h.under === U || h.st === 4 && !U; let glow = .34 + .14 * Math.sin(t * 3 + i);
      if (c) { q.carry(c, this.cats.get(h.by), dt, t, G.ph, U); glow = .14; }
      else { const b = h.st === 3 && this.mice[0] ? this.mice.find((m, j) => G.brains[j].ch === h || G.brains[j].ci === i) || this.mice[0] : null; if (b) q.hang(b.world('pinch', this.hv ||= V()), b.yaw + 1.2, dt, t); else if (h.st === 4) { q.plate(h, dt, Math.atan2(h.x + 10.6, h.z - 52)); glow = .2; } else if (h.st === 0) { if (h.duck) { const d = this.duck; h.ry = d.rotation.y + 1.57; h.x = h.hx - Math.sin(d.rotation.y) * .34; h.z = h.hz - Math.cos(d.rotation.y) * .34; } q.idle(h, dt, t, h.duck ? Math.sin(t * 1.4) * .08 : 0); } else if (h.calm) q.plate(h, dt, h.ry); else q.flop(h, dt, t, G.ph, e => { if (h.under) return; q.say('flop', .35 + .65 * e); this.fx.burst(7, h.x, h.y + .15, h.z, (u, R) => { const a = R() * TAU, k = 1 + R() * 2.2; return { vx: Math.cos(a) * k, vz: Math.sin(a) * k, vy: 1.6 + R() * 2.4 * e, g: 13, fy: h.y, c: '#c9efff', a: .8, s0: .15, s1: .07, k: K.drop, L: .55 }; }); }); }
      const P = q.root.position; { const C = this.cam.position, a = P.x - C.x, b = P.y - C.y, c = P.z - C.z, l = Math.hypot(a, b, c) || 1, k = .85 / l; q.halo.position.set(P.x + a * k, P.y + b * k * .3, P.z + c * k); q.halo.visible = q.root.visible; } q.halo.material.opacity = glow; q.halo.scale.setScalar(h.st === 4 ? 3 : 4.4); if (h.st !== 1 && q.root.visible && this.fr % 22 === i * 7) this.fx.add(P.x + (Math.random() - .5) * 1.8, P.y - .2 + Math.random() * 1.1, P.z + (Math.random() - .5) * 1.8, { vy: .4, c: '#fff3b0', s0: .1, s1: .42, k: K.spark, L: .7 });
      if (q.dome) { if (h.dome) { const w = me?.work === 'dome' && me.wi === i ? me.wp || 0 : 0; q.dome.position.y = h.y - .04 + w * .5; q.dome.rotation.z = Math.sin(t * 40) * .03 * (w > 0) + w * .16; } else if (!q.dv) q.dv = { x: 3.4, y: 6, z: 2.4 }; else if (q.dome.visible) { q.dv.y -= 22 * dt; q.dome.position.x += q.dv.x * dt; q.dome.position.y += q.dv.y * dt; q.dome.position.z += q.dv.z * dt; q.dome.rotation.z -= 5 * dt; if (q.dome.position.y < .4) { q.dome.visible = false; const p = q.dome.position; this.emit('glass', { x: p.x, y: 0, z: p.z }); this.fx.burst(26, p.x, .4, p.z, (u, R) => { const a = R() * TAU, v = 2 + R() * 5; return { vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 2 + R() * 5, g: 20, c: '#e6f6ff', a: .85, s0: .3, s1: .12, k: K.spark, L: 1.2 + R() * .6, vr: 9, r: R() * 6, dr: .98 }; }); this.pop('쨍그랑!', p.x, 1.6, p.z, 1.2); } } if (U) q.dome.visible = false; else if (h.dome) q.dome.visible = !seen || seen.has('K'); }
    });
    G.cheese.forEach((h, i) => { const p = this.ch[i].root.position; PR.uCh.value[i].set(p.x, p.y + 1.3, p.z, !this.ch[i].root.visible || U ? 0 : h.st === 4 ? .5 : h.st === 1 ? .25 : 1.5 + .2 * Math.sin(t * 2.6 + i)); });
    // 설치물
    G.items.forEach((i, k) => { const q = this.it[k], c = i.st === 1 ? G.cats.get(i.by) : null; q.visible = i.st !== 3 && (c ? !!c.under === U : !U && (!seen || seen.has(this.world.roomAt(i.x, i.z)))); if (c) { q.position.set(c.x - Math.sin(c.yaw) * .45, c.y + .62, c.z - Math.cos(c.yaw) * .45); q.rotation.set(-.5, c.yaw, 0); q.scale.setScalar((SC[i.k] || 1) * .5); } else { q.position.set(i.x, i.y + (i.st === 0 ? .06 + Math.sin(t * 2 + k) * .06 : 0), i.z); q.rotation.set(0, i.st === 0 ? t * .7 : k * 2, 0); q.scale.setScalar(SC[i.k] || 1); } });
    // 구멍
    for (const h of G.holes) { let q = this.hs.get(h.id); if (!q) { q = this.holeMesh(h); this.hs.set(h.id, q); q.a = 0; } q.a = damp(q.a, 1, 9, dt); q.g.visible = !U; q.u.visible = U && !h.st; q.g.scale.setScalar(q.a); q.p.visible = !!h.st; q.r.visible = q.d.visible = !h.st; if (h.st && !q.was) { q.was = 1; q.pa = 1; } if (q.pa > 0) { q.pa = Math.max(0, q.pa - dt * 5); q.p.position.y = .06 + q.pa * 3; } if (q.l) q.l.material.opacity = .30 + .06 * Math.sin(t * 2 + h.id); }
    for (const [id, q] of this.hs) if (!G.holes.some(h => h.id === id)) { q.g.removeFromParent(); q.u.removeFromParent(); this.hs.delete(id); }
    // 날아가는 슬리퍼
    while (this.shotM.length < G.shots.length) { const m = this.thing('slipper'); this.s.add(m); this.shotM.push(m); } this.shotM.forEach((m, i) => { const s = G.shots[i]; m.visible = !!s && !U; if (s) { m.position.set(s.x, s.y, s.z); m.rotation.set(t * 13, t * 5, 0); } });
    this.mice.forEach((m, i) => { const b = G.brains[i], on = b.st === 'throw' && b.t < .52 && !U; m.slip.visible = on; if (on) { const v = m.world('hold', this.hv ||= V()); m.slip.position.copy(v); m.slip.rotation.set(1, m.yaw, 0); } });
    this.props.step(dt, [...G.cats.values()], me?.id, G.brains, (k, p, v) => this.emit('prop', { k, x: p.x, y: p.y, z: p.z, v, room: p.room }), (x, z, l, k) => o.noise?.(x, z, l, k));
  }
  mark(x, z, p) { this.fx.add(x, TOP + .12, z, { c: '#ff6a3a', a: .75 * p, s0: 1.6, s1: 2.2, k: K.foot, L: .9 }); this.fx.add(x, TOP + .1, z, { c: '#ff8a4a', a: .5 * p, s0: 1, s1: 5.5, k: K.ring, L: .55 }); }
  holeMesh(h) {
    const g = new T.Group(), d = new T.Mesh(this.hG ||= new T.CircleGeometry(.80, 30).rotateX(-Math.PI / 2), this.hM ||= new T.MeshBasicMaterial({ map: soft((x, s) => { const r = x.createRadialGradient(s / 2, s * .56, s * .05, s / 2, s / 2, s / 2); r.addColorStop(0, '#0b0503'); r.addColorStop(.62, '#1d0f08'); r.addColorStop(.86, '#5a3820'); r.addColorStop(1, '#7a4e2c'); x.fillStyle = r; x.fillRect(0, 0, s, s); }), polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })), r = this.thing('rim'), p = this.thing('planks'); d.position.y = .075; r.position.y = .05; r.castShadow = false; r.rotation.y = h.id; p.rotation.y = h.id * 1.3; p.position.y = .06; g.add(d, r, p); g.position.set(h.x, this.G.ph.rug(h.x, h.z), h.z); this.s.add(g);
    const u = new T.Group(), l = new T.Mesh(this.cG ||= new T.CylinderGeometry(.62, 1.05, 1.7, 26, 1, true).translate(0, -1.15, 0), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: 'varying float y; void main(){ y=position.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float y; void main(){ float a=smoothstep(-2.,-.3,y); gl_FragColor=vec4(1.,.86,.55,a*.34); }' })), e = new T.Mesh(this.eG ||= new T.CircleGeometry(.72, 28).rotateX(-Math.PI / 2), this.eM ||= new T.MeshBasicMaterial({ color: '#ffe9b8', toneMapped: false })); e.position.y = TOP + .05; u.add(l, e); u.position.set(h.x, 0, h.z); this.s.add(u); return { g, d, r, p, u, a: 0 };
  }
  // 집 안에서 저절로 움직이는 것들
  stayStep(dt, G) {
    const t = this.t; if (!this.stay) return; this.pend.rotation.z = Math.sin(t * 2.1) * .30; this.disc.rotation.y -= dt * (this.discOn > 0 ? 5 : 0); if (this.discOn > 0) this.discOn -= dt; if (this.ringOn > 0) { this.ringOn -= dt; this.phone.rotation.z = Math.sin(t * 60) * .07; this.phone.position.y = 4.05 + Math.abs(Math.sin(t * 30)) * .08; } else { this.phone.rotation.z = 0; this.phone.position.y = 4.05; }
    this.duck.position.y = this.world.h.mark.water[0].y - .72 + Math.sin(t * 1.4) * .08; this.duck.rotation.y = -.5 + Math.sin(t * .5) * .3; { const d = this.duck, p = this.props?.F.find(p => p.o === d); if (p) this.props.place(p, d.position.x, d.position.y, d.position.z, d.rotation.y); } const b = this.bagV; b.va += (-b.a * 9 - b.va * .7) * dt; b.vb += (-b.b * 9 - b.vb * .7) * dt; b.a = clamp(b.a + b.va * dt, -.5, .5); b.b = clamp(b.b + b.vb * dt, -.5, .5); if (G) for (const m of G.brains) { const dx = this.bag.position.x - m.x, dz = this.bag.position.z - m.z, d = hyp(dx, dz); if (d < 2.6 && m.y < 4 && m.st !== 'sleep') { b.va += dz / d * 14 * dt; b.vb -= dx / d * 14 * dt; } } this.bag.rotation.x = b.a; this.bag.rotation.z = b.b;
    if (this.toastT > 0) { this.toastT -= dt; this.toast.scale.set(1.8, 1.8 * (1 + .14 * Math.sin(this.toastT * 34) * this.toastT), 1.8); } for (const q of this.traps) if (q.off > 0) { q.off -= dt; q.o.position.y = Math.abs(Math.sin(clamp(q.off - 8.6, 0, .4) * 7.8)) * 1.2; q.o.rotation.z = q.off > 8.6 ? (9 - q.off) * 15.7 : 0; }
    const open = G?.open; this.flapA = damp(this.flapA, open ? (G.flapUp ? 2.35 + Math.sin(t * 7) * .10 : 1.25 + Math.sin(t * 3) * .08) : 0, 5, dt); this.flap.rotation.z = this.flapA; this.exitGlow.material.opacity = open ? .55 + .2 * Math.sin(t * 5) : 0; if (G) this.drawFlap(G.cheese.filter(h => h.st === 4).length);
  }

  // ── 카메라
  look(dx, dy) { this.cy -= dx; this.cp = clamp(this.cp + dy, -.38, 1.2); this.drag = 0; }
  camera(dt, c, o) {
    const cam = this.cam; this.drag += dt; let fov = this.cam.aspect < 1 ? 74 : 60, sh = this.shake; this.shake = damp(this.shake, 0, 7, dt); const j = () => (Math.random() - .5) * sh * .5;
    if (this.cut) { const q = this.cut; q.t += dt; const k = q.fn(q.t, this); cam.position.set(k.p[0], k.p[1], k.p[2]); cam.up.set(0, 1, 0); cam.lookAt(k.l[0], k.l[1], k.l[2]); fov = k.fov || fov; this.focus = this.focus || V(); this.focus.set(k.f ? k.f[0] : k.l[0], k.f ? k.f[1] : k.l[1], k.f ? k.f[2] : k.l[2]); if (sh > .01) { cam.position.x += j() * .5; cam.position.y += j() * .5; } }
    else if (c && c.jail === 'hand' && this.held && this.G?.brains[c.hold || 0]) {
      const b = this.G.brains[c.hold || 0], sx = Math.sin(b.yaw), sz = Math.cos(b.yaw), F = this.focus ||= V(); F.copy(this.held); const D = this.cam.aspect < 1 ? 11.5 : 9.5, k = Math.max(.42, this.G.ph.ray(b.x, 5.6, b.z, b.x + sx * D, 5.2, b.z + sz * D, .2, q => q.tag === 'mouseonly') * .96), H = this.hc ||= V(); const tx = b.x + sx * D * k, tz = b.z + sz * D * k; if (!this.hOn) { H.set(tx, 5, tz); this.hOn = 1; } H.set(damp(H.x, tx, 5, dt), 5.1, damp(H.z, tz, 5, dt)); cam.position.set(H.x + j(), H.y + j(), H.z); cam.lookAt(b.x + sx * .6, 6.4, b.z + sz * .6); fov = this.cam.aspect < 1 ? 70 : 58; this.cy = b.yaw;
    } else if (c) {
      const F = this.focus ||= V(c.x, c.y, c.z); let tx = c.x, ty = c.y, tz = c.z; if (c.jail === 'hand' && this.held) { tx = this.held.x; ty = this.held.y - .8; tz = this.held.z; } if (hyp(F.x - tx, F.z - tz) > 9 || o.snap) { F.set(tx, ty, tz); this.cdN = null; } else { F.x = damp(F.x, tx, 20, dt); F.z = damp(F.z, tz, 20, dt); F.y = damp(F.y, ty, c.st === 'air' ? 7 : 12, dt); }
      if (this.under) { const por = this.cam.aspect < 1, H = (por ? 13 : 10.5) * this.zoom, B = por ? 5.6 : 6; cam.position.set(F.x + j(), FL + H + j(), F.z + B); cam.lookAt(F.x + (c.vx || 0) * .12, FL + .4, F.z - .9 + (c.vz || 0) * .12); fov = por ? 56 : 50; this.cy = turn(this.cy, 0, 1); }
      else {
        const ph = this.G.ph, load = c.load ? 1 : 0; if (this.drag > .9 && !o.mouseLook && c.sp > 1 && !c.jail) { const s = o.turnX || 0; this.cy -= s * 1.15 * dt; if (this.cp > .75 && c.st !== 'climb') this.cp = damp(this.cp, .42, .8, dt); if (this.cp < .1 && c.st !== 'climb') this.cp = damp(this.cp, .3, .9, dt); }
        const roof = ph.ceil(F.x, F.z, F.y + .92, .12) - F.y, low = roof < 3.1; let D = (this.cam.aspect < 1 ? 5.5 : 4.9) * this.zoom + load * .7 + (o.far || 0), P = this.cp; if (c.jail) D = 7.5; if (low) { D = Math.min(D, 3.7); } const hy = (low ? .72 : 1.0) + load * .35;
        const cs = Math.cos(P), dx = Math.sin(this.cy) * cs, dz = Math.cos(this.cy) * cs; let dy = Math.sin(P); if (low) dy = Math.min(dy, Math.max(.02, (roof - hy - .3) / D)); const y0 = F.y + hy; const skip = q => q.tag === 'mouseonly' || q.tag === 'trapbox'; let k = ph.ray(F.x, y0, F.z, F.x + dx * D, y0 + dy * D, F.z + dz * D, .16, skip); const lim = F.x < -1 ? 0 : 0; k = Math.max(.12, k * .97); const want = D * k; this.cdN = this.cdN == null ? want : want < this.cdN ? damp(this.cdN, want, 26, dt) : damp(this.cdN, want, 3.2, dt); const d = this.cdN; let y = Math.max(F.y + .18, y0 + dy * d); if (F.x < -.7) y = Math.max(y, DEN + .3);
        if (F.x > 0 && F.x < 92) y = Math.min(y, 13.5); cam.position.set(F.x + dx * d + j(), y + j(), F.z + dz * d); const ah = low ? .1 : .30; cam.lookAt(F.x + j() * .3, y0 + ah + (d < 2 ? .1 : 0), F.z); if (c.dash) fov += 7; if (o.near) fov += 5; const a = this.cats.get(c.id); if (a) a.root.visible = d > .85 && !(c.out);
      }
      this.held = c.jail === 'hand' ? this.held : null;
    }
    if (c?.jail !== 'hand') this.hOn = 0; this.fov = damp(this.fov, fov, 5, dt); if (Math.abs(cam.fov - this.fov) > .05) { cam.fov = this.fov; this.asp(); }
  }
  // 느린 기기면 해상도를 낮춘다
  // 느린 휴대폰: 그림자를 작게, 두 장면에 한 번만 다시 그린다
  light() { this.lite = 1; const h = this.sun.shadow; h.mapSize.set(1024, 1024); h.map?.dispose(); h.map = null; this.r.shadowMap.autoUpdate = false; this.r.shadowMap.needsUpdate = true; }
  pace(ms) { const q = this.cost; q.push(ms); if (q.length < 50) return; q.sort((a, b) => a - b); const m = q[25]; q.length = 0; let d = this.dpr; if (m > 24 && d > .8) d = Math.max(.8, d - .25); else if (m > 24 && !this.lite) this.light(); else if (m < 14 && d < this.maxDpr) { if ((this.good = (this.good || 0) + 1) > 6) { d = Math.min(this.maxDpr, d + .15); this.good = 0; } } else this.good = 0; if (d !== this.dpr) { this.dpr = d; this.maxDpr = m > 24 ? Math.max(d, this.maxDpr - .25) : this.maxDpr; this.resize(); } }
}

// 압축된 좌표를 실제 크기로 편다
function plain(mesh) {
  mesh.updateWorldMatrix(true, false); const g = mesh.geometry, p = g.attributes.position, out = new Float32Array(p.count * 3), v = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld); out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z; }
  const q = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(out, 3)); const n = g.attributes.normal, nn = new Float32Array(n.count * 3); for (let i = 0; i < n.count; i++) { nn[i * 3] = n.getX(i); nn[i * 3 + 1] = n.getY(i); nn[i * 3 + 2] = n.getZ(i); } q.setAttribute('normal', new T.BufferAttribute(nn, 3)); const u = g.attributes.uv, uu = new Float32Array(u.count * 2); for (let i = 0; i < u.count; i++) { uu[i * 2] = u.getX(i); uu[i * 2 + 1] = u.getY(i); } q.setAttribute('uv', new T.BufferAttribute(uu, 2)); q.setIndex(g.index); q.computeBoundingBox(); q.computeBoundingSphere(); return q;
}
