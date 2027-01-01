// 스킨 케이스에서 나오는 다른 몸(각진 몸, 블록 몸, 근육 몸…)과 그 재질, 그리고 체형
import * as T from './lib/three.js';
import { model, texture, once, pieces } from './load.js';
import { fur, Arm } from './cat.js';
import { lit } from './world.js';

// ── 몸 그물: 같은 뼈대에 씌우는 다른 살. 뼈 이름으로 이어 붙인다
const bodies = () => once('catx', async () => { const g = await model('data/catx.json'), R = {}; g.scene.traverse(o => { if (o.isSkinnedMesh) R[o.name] = { g: o.geometry, names: o.skeleton.bones.map(b => b.name), inv: o.skeleton.boneInverses, bind: o.bindMatrix.clone() }; }); return R; });
export const gear = set => once('g_' + set, async () => { const [g, map, orm] = await Promise.all([model(`data/g_${set}.json`), texture(`img/g_${set}.webp`, { aniso: 8 }), texture(`img/g_${set}_orm.webp`, { srgb: false })]); return { geo: pieces(g), mat: lit(new T.MeshStandardMaterial({ map, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1 }), { rim: .18, range: [.25, 1.1] }), glow: new T.MeshBasicMaterial({ map, color: new T.Color(1.55, 1.55, 1.55) }) }; });
const pix = async url => { const t = await texture(url, { mips: false }); if (t.magFilter !== T.NearestFilter) { t.magFilter = t.minFilter = T.NearestFilter; t.needsUpdate = true; } return t; };
const GRID = { value: new T.Vector2(70, 130) };
const BY = 'float by(vec2 p){ vec2 q=mod(floor(p),4.); float a=mod(q.x,2.),b=mod(q.y,2.),c=floor(q.x*.5),d=floor(q.y*.5); return ((mod(a+b,2.)*2.+b)*4.+(mod(c+d,2.)*2.+d)+.5)/16.; }\nfloat hx(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }\n';

// ── 옛날 3D 재질. ps1 꼭짓점이 덜컥거리고 그림이 휘는 도트 질감, lcd 초록 네 가지 색 액정, wire 선만 있는 오락기, glitch 깨진 자료, voxel 블록, sack 봉투
export function retro(u, mode, o) {
  const vox = mode === 'voxel', plain = !o.map, m = fur(new T.MeshStandardMaterial({ map: o.map || null, color: o.color || '#ffffff', flatShading: true, vertexColors: !plain, roughness: .92, metalness: 0 }), u, { kind: 'rt', rim: vox ? .16 : .08 }), f = m.onBeforeCompile, un = { uFr: o.fr || { value: 0 }, uGrid: GRID, uNeon: { value: new T.Color(o.neon || '#39ff8a') }, uTt: u.uT, uBs: o.bs || { value: 0 } };
  m.onBeforeCompile = s => {
    f(s); Object.assign(s.uniforms, un);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAf; uniform vec2 uGrid; uniform float uTt,uBs;\n' + BY).replace('#include <project_vertex>', `#include <project_vertex>\n { vec4 sq=gl_Position;${mode === 'glitch' ? ' float gb=floor(position.y*8.),gt=floor(uTt*16.),gr=hx(vec2(gb,gt)); if(gr>.97-.42*uBs) sq.x+=(fract(gr*91.)-.5)*.16*sq.w; if(hx(vec2(gt,3.))<.35*uBs) sq.xy+=(vec2(hx(position.xy+gt),hx(position.yz+gt))-.5)*.05*sq.w;' : ''}${vox ? '' : ' sq.xy=floor(sq.xy/sq.w*uGrid+.5)/uGrid*sq.w;'} gl_Position=sq; }${plain ? '' : ' vAf=vec3(uv*gl_Position.w,gl_Position.w);'}`);
    let F = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAf; uniform float uFr,uBs; uniform vec3 uNeon;\n' + BY);
    if (!plain) F = F.replace('#include <map_fragment>', `vec2 auv=vAf.xy/vAf.z; bool isf=auv.x<.25&&auv.y<.5; if(isf) auv+=vec2(mod(uFr,4.)*.25,floor(uFr*.25+.01)*.5); vec4 tx=texture2D(map,auv);${mode === 'glitch' ? ' { float gt=floor(uT*9.),bu=uBs; vec2 o=vec2(.012+.03*bu,0.); tx.r=texture2D(map,auv+o).r; tx.b=texture2D(map,auv-o).b; vec2 c=floor(vec2(auv.x*32.,auv.y*16.)); float h=hx(floor(c*.5)+gt); if(h>.93-.35*bu) tx.rgb=mod(c.x+c.y,2.)>.5?vec3(1.,0.,.85):vec3(.01); else if(h<.05+.10*bu) tx.rgb=vec3(0.,.95,1.); }' : ''} diffuseColor.rgb*=tx.rgb;`).replace('#include <color_fragment>', vox ? '#include <color_fragment>' : '');
    if (mode === 'wire') F = F.replace('#include <opaque_fragment>', `float we=${plain ? '1.' : 'min(min(vColor.r,vColor.g),vColor.b)'},ww=fwidth(we),wl=1.-smoothstep(ww*.6,ww*1.8,we+${plain ? '9.' : '0.'}),wy=${plain ? '0.' : 'isf?step(.70,min(tx.r,min(tx.g,tx.b))):0.'},wg=${plain ? '0.' : 'isf?step(.35,tx.g)*step(tx.r,.30)*step(tx.b,.30):0.'}; outgoingLight=vec3(.003,.014,.013)+uNeon*(wl*1.7+wy*.95+wg*.45)+uNeon*.05*pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.);\n#include <opaque_fragment>`);
    if (mode === 'glitch') F = F.replace('#include <opaque_fragment>', `outgoingLight=outgoingLight*(.86+.22*step(.5,fract(gl_FragCoord.y*.25+uT*3.)))+${plain ? 'diffuseColor.rgb' : 'tx.rgb'}*(.10+.35*uBs);\n#include <opaque_fragment>`);
    F = F.replace('#include <dithering_fragment>', mode === 'lcd' ? 'float ll=pow(clamp(dot(gl_FragColor.rgb,vec3(.30,.59,.11)),0.,1.),.78); ll=floor(clamp(ll*4.1-.45+by(gl_FragCoord.xy*.5)*.9,0.,3.)); gl_FragColor.rgb=ll<.5?vec3(.050,.130,.085):ll<1.5?vec3(.165,.350,.185):ll<2.5?vec3(.470,.640,.150):vec3(.745,.870,.300);' : mode === 'wire' ? '' : vox ? '' : 'gl_FragColor.rgb=floor(gl_FragColor.rgb*20.+by(gl_FragCoord.xy*.5))/20.;'); s.fragmentShader = F;
  };
  m.customProgramCacheKey = () => `retro${mode}|${plain ? 1 : 0}`; return m;
}
// 반짝이는 90년대 컴퓨터 그림: 하늘과 땅이 비치는 크롬
export function chrome(u, map) {
  const m = fur(new T.MeshStandardMaterial({ map, roughness: .3, metalness: 0 }), u, { kind: 'ch', rim: 0 }), f = m.onBeforeCompile;
  m.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `{ vec3 rr=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix); float y=rr.y+.05*sin(rr.x*7.+uT*.7),lu=dot(diffuseColor.rgb,vec3(.30,.59,.11)); vec3 sk=mix(vec3(1.,.97,1.),mix(vec3(.30,.62,1.),vec3(.06,.10,.62),smoothstep(.30,.95,y)),smoothstep(.0,.42,y)),gd=mix(vec3(.07,.01,.16),mix(vec3(.72,.16,.62),vec3(1.,.66,.42),smoothstep(-.45,-.95,y)),smoothstep(0.,-.50,y)),ch=mix(gd,sk,smoothstep(-.012,.012,y)); float am=clamp(dot(vPr,vec3(.32,.5,.18))*1.1+.28,.30,1.15); outgoingLight=ch*(.16+.95*smoothstep(.01,.55,lu))*am; float hh=pow(saturate(dot(normal,normalize(normalize(vViewPosition)+vec3(-.45,.75,.25)))),90.); outgoingLight+=vec3(1.4)*hh; }\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'chrome'; return m;
}

// 유령: 비쳐 보이는 몸. 아래로 갈수록 옅어진다. 깊이만 먼저 그려서 겹친 속살이 안 보이게 한다
export function spook(u, o, fade) {
  const m = fur(new T.MeshStandardMaterial({ ...o, roughness: 1, metalness: 0, transparent: true }), u, { kind: 'gh', rim: .5 }), f = m.onBeforeCompile;
  m.onBeforeCompile = s => { f(s); s.uniforms.uLH = { value: new T.Vector2(...(fade || [0, 1])) }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uLH;').replace('#include <opaque_fragment>', `float hy=(vOb.y-uLH.x)*uLH.y; float gf=pow(1.-saturate(dot(normal,normalize(vViewPosition))),1.5); diffuseColor.a=clamp(.46+.50*gf+.07*sin(hy*11.-uT*3.),0.,.95)${fade ? '*smoothstep(-.04,.50,hy)' : ''}; outgoingLight=mix(outgoingLight,diffuseColor.rgb*vec3(.62,.86,1.10),.62)+vec3(.22,.62,1.)*gf*.60;\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'spook' + (fade ? 1 : 0); return m;
}
const veil = () => { const m = new T.MeshBasicMaterial({ colorWrite: false }); m.transparent = true; return m; };

// ── 표정 이름 → 도트 얼굴 칸 (0 보통 1 감음 2 웃음 3 깜짝 4 어질 5 슬픔)
const FRM = { joy: 2, happy: 2, panic: 3, scared: 3, alert: 3, dizzy: 4, pain: 4, sad: 5, sleep: 1, meow: 2 };
const HIDE = ['thief', 'eyes', 'teeth', 'whisk', 'ribbon'], lin = a => a.map(v => Math.pow(v, 2.2)), R_ = [.5, .75, .25, .125];
export class Body {
  // s: 스킨 한 줄 (v에 몸 정보). 필요한 자료를 다 받은 뒤 만들어 돌려준다
  static async make(a, s) {
    const v = s.v, K = v.body ? await bodies() : null, b = new Body(a, s), retroM = /^(ps1|lcd|wire|glitch|voxel)$/.test(v.mode); let map = null;
    if (retroM) { map = await pix(`img/cat/${v.mode === 'voxel' ? 'voxel' : 'poly'}.webp`); b.mat = retro(a.u, v.mode, { map, fr: b.fr, bs: b.bs, neon: v.neon }); b.smat = retro(a.ud, v.mode, { color: v.sack || '#c9a06a', bs: b.bs, neon: v.neon }); b.arm = v.mode === 'voxel' ? { box: 30, uv: [.89, .78, 0, 0], col: [lin([.12, .11, .15]), lin([.95, .92, .88])] } : { as: 7, ar: 4, low: 1, uv: R_ }; }
    else if (v.mode === 'chrome') { b.mat = chrome(a.u, await texture('img/cat/film.webp', { aniso: 8 })); b.smat = chrome(a.ud, null); b.arm = {}; b.keep = ['eyes', 'teeth', 'whisk', 'ribbon']; }
    else if (v.mode === 'ghost') { const n = { srgb: false }, [m, nm, o] = await Promise.all([texture(`img/cat/${s.id}.webp`, { aniso: 8 }), texture('img/cat/n.webp', n), texture('img/cat/orm.webp', n)]), q = { map: m, normalMap: nm, roughnessMap: o }; { const g = a.n.thief.geometry, P = g.attributes.position; let lo = 1e9, hi = -1e9; for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y < lo) lo = y; if (y > hi) hi = y; } b.mat = spook(a.u, q, [lo, 1.9 / (hi - lo)]); } b.amat = spook(a.u, q, 0); b.smat = spook(a.ud, { color: '#cfe6ff' }, 0); b.pre = veil(); b.arm = {}; b.keep = ['eyes', 'teeth', 'whisk', 'ribbon']; }
    else { const d = v.body ? v.body + '_' : '', n = { srgb: false }, [m, nm, o, fx] = await Promise.all([texture(`img/cat/${s.id}.webp`, { aniso: 8 }), texture(`img/cat/${d}n.webp`, n), texture(`img/cat/${d}orm.webp`, n), s.fx ? texture(`img/cat/${s.id}_fx.webp`, n) : null]), t = b.mat = fur(new T.MeshStandardMaterial({ map: m, normalMap: nm, roughnessMap: o, roughness: 1, metalness: 0 }), a.u); if (fx) t.defines = { ...t.defines, FX: '' }; else t.defines = { ...t.defines }; b.fx = fx; b.arm = v.arm || {}; b.keep = ['eyes', 'teeth', 'whisk', 'ribbon'].filter(k => !(v.off || []).includes(k)); }
    if (v.body) { const D = K[v.body], sk = new T.Skeleton(D.names.map(q => a.n[q]), D.inv), m = b.m = new T.SkinnedMesh(D.g, b.mat); m.bind(sk, D.bind); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; }
    // 달린 물건: '묶음.이름@뼈'
for (const q of v.parts || []) { const [, set, k, w, bone] = /^(\w+)\.(\w+)([@*])(\w+)$/.exec(q), G = await gear(set), m = new T.Mesh(G.geo[k], w === '*' ? G.glow : G.mat); m.castShadow = w === '@'; m.receiveShadow = w === '@'; m.scale.setScalar(.5); b.parts.push([m, bone]); }
    return b;
  }
  constructor(a, s) { this.a = a; this.s = s; this.fr = { value: 0 }; this.bs = { value: 0 }; this.t = Math.random() * 5; this.keep = []; this.parts = []; }
  // 입히기: 원래 살을 감추고 새 살과 팔을 단다
  on() {
    const a = this.a, N = a.n, v = this.s.v; for (const k of HIDE) if (N[k]) N[k].visible = this.keep.includes(k); if (this.m) N.thief.parent.add(this.m); else { N.thief.visible = true; N.thief.material = this.mat; } a.arms.L.gone(); a.arms.R.gone(); a.arms = { L: new Arm(this.amat || this.mat, this.arm), R: new Arm(this.amat || this.mat, this.arm) }; a.root.add(a.arms.L.m, a.arms.R.m); if (this.pre) this.haze(); if (this.smat) a.sk.material = this.smat; this.orb = []; for (const [m, b] of this.parts) { if (b === 'orbit') { a.root.add(m); this.orb.push(m); } else N[b].add(m); } GRID.value.set(innerWidth / 6.6, innerHeight / 6.6); a.tune(v.tune || null);
  }
  // 유령: 깊이만 그리는 짝을 붙인다
  haze() { const a = this.a, N = a.n, t = N.thief, p = this.pm = new T.SkinnedMesh(t.geometry, this.pre); p.bind(t.skeleton, t.bindMatrix); p.frustumCulled = false; t.parent.add(p); this.px = [p]; for (const k of ['L', 'R']) { const q = new T.Mesh(a.arms[k].g, this.pre); q.frustumCulled = false; a.root.add(q); this.px.push(q); } for (const q of this.px) q.renderOrder = 5; for (const q of [t, a.arms.L.m, a.arms.R.m]) { q.renderOrder = 6; q.castShadow = false; } }
  tick(dt) {
    const a = this.a; this.t += dt; for (const [m, b] of this.parts) if (b === 'hat' && !this.s.v.hat) m.visible = !a.hatM; const O = this.orb; if (O?.length) for (let i = 0; i < O.length; i++) { const q = this.t * 1.5 + i * 2.094, r = .62 + .05 * Math.sin(this.t * 2.1 + i), m = O[i]; m.position.set(Math.cos(q) * r, .78 + .16 * Math.sin(this.t * 1.7 + i * 2.1), Math.sin(q) * r); m.scale.setScalar(.44 + .05 * Math.sin(this.t * 9 + i * 3)); m.rotation.z = .25 * Math.sin(this.t * 6 + i); } let k = FRM[a.fn] ?? 0; if (k !== 2 && k !== 4 && a.bk > 0) k = 1; this.fr.value = k; if (this.s.v.mode === 'glitch') { const q = this.t % 3.1; this.bs.value = q < .34 || (q > 1.6 && q < 1.72) ? 1 : .0; }
  }
  // 벗기기: 원래대로
  gone(last) { const a = this.a, N = a.n; this.m?.removeFromParent(); for (const q of this.px || []) q.removeFromParent(); if (this.px) { N.thief.renderOrder = 0; N.thief.castShadow = true; } for (const [m] of this.parts) m.removeFromParent(); if (!last) { for (const k of HIDE) if (N[k]) N[k].visible = true; N.thief.material = a.mat; a.arms.L.gone(); a.arms.R.gone(); a.arms = { L: new Arm(a.mat), R: new Arm(a.mat) }; a.root.add(a.arms.L.m, a.arms.R.m); a.sk.material = a.ms.sack; a.tune(null); } this.mat?.dispose(); this.amat?.dispose(); this.pre?.dispose(); this.smat?.dispose(); this.m?.skeleton.dispose(); }
}
