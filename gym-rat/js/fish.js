// 생선: 등뼈로 휘는 몸, 팔딱임, 고양이가 이고 가는 자세, 쥐가 꼬리를 잡고 가는 자세
import * as T from './lib/three.js';
import { texture, forget } from './load.js';
import { PR, PROBE } from './world.js';
import { clamp, damp, turn, hyp } from './phys.js';

const N = 9, MID = 5, TAU = Math.PI * 2, H = Math.PI / 2, sm = x => x * x * (3 - 2 * x);
// 성격: 뻣뻣함(0..1), 누울 때 기울기, 납작한지
const KIND = { puffer: { st: .45, roll: 1.0, p: 1.08 }, angler: { st: .6, roll: 1.05, p: .84 }, flatfish: { st: 1.1, roll: 0, flat: 1, sink: .12, p: 1.02 }, croaker: { st: .3, roll: 1.45, dry: 1, p: 1.5 }, tuna: { st: .8, roll: 1.4, p: .78 }, salmon: { p: .92 }, mackerel: { p: 1.12 }, koi: { p: .96 } };

// 가장 큰 덩어리(몸통)만 고른다. 지느러미와 가시는 바닥에 닿으면 접히므로 높이를 잴 때 뺀다
function trunk(g) {
  const p = g.attributes.position, ix = g.index, n = p.count, at = new Map(), up = new Int32Array(n), find = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let i = 0; i < n; i++) { const k = Math.round(p.getX(i) * 2000) + ',' + Math.round(p.getY(i) * 2000) + ',' + Math.round(p.getZ(i) * 2000), q = at.get(k); up[i] = q === undefined ? i : q; if (q === undefined) at.set(k, i); }
  for (let i = 0; i < ix.count; i += 3) { const a = find(ix.getX(i)); up[find(ix.getX(i + 1))] = a; up[find(ix.getX(i + 2))] = find(a); } const bx = new Map(); for (let i = 0; i < n; i++) { const r = find(i), b = bx.get(r) || bx.set(r, [9, -9, 9, -9, 9, -9]).get(r), v = [p.getX(i), p.getY(i), p.getZ(i)]; for (let k = 0; k < 3; k++) { b[k * 2] = Math.min(b[k * 2], v[k]); b[k * 2 + 1] = Math.max(b[k * 2 + 1], v[k]); } }
  let best = -1, bv = -1; for (const [r, b] of bx) { const v = (b[1] - b[0] + .02) * (b[3] - b[2] + .02) * (b[5] - b[4] + .02); if (v > bv) { bv = v; best = r; } } return i => find(i) === best;
}
// 생선 한 마리의 그림 세 장: 색, 요철(+그늘), 광택·무지갯빛·비침. 그 판에 나오는 것만 받는다
const FT = new Map();
export const fishTex = k => { if (!FT.has(k)) FT.set(k, Promise.all([texture(`img/fish/${k}.webp`, { aniso: 8 }), texture(`img/fish/${k}_n.webp`, { srgb: false, aniso: 8 }), texture(`img/fish/${k}_m.webp`, { srgb: false, aniso: 4 })]).catch(e => { FT.delete(k); throw e; })); return FT.get(k); };
// 이번 판에 안 쓰는 그림은 메모리에서 내린다
export function fishKeep(L) { for (const [k, p] of FT) if (!L.includes(k)) { FT.delete(k); p.then(t => t.forEach(q => { q.dispose(); q.image?.close?.(); })).catch(() => {}); for (const e of ['', '_n', '_m']) forget(`timg/fish/${k}${e}.webp`); } }
// 젖은 생선 살갗: 비늘 요철, 얇은 물막에 비친 방, 보는 쪽에 따라 도는 무지갯빛, 빛이 비치는 지느러미.
// 바닥 아래로 내려간 지느러미는 뒤로 접어 바닥에 눕힌다. uFl: 바닥 높이, 길이 쪽 휨, 폭 쪽 휨, 켜짐 / uFd: 머리 방향 / uFs: 금빛, 젖음, 밝기
export function fishSkin([map, tN, tM], { gold = 0, wet = 1 } = {}) {
  const m = new T.MeshStandardMaterial({ map, roughness: .3, metalness: 0, side: T.DoubleSide }), black = fishSkin.k ||= new T.CubeTexture(); m.fl = { uFl: { value: new T.Vector4(0, 0, 0, 0) }, uFd: { value: new T.Vector2(0, 1) }, uFs: { value: new T.Vector3(gold, wet, 1 + gold * .22) }, uEnv: { value: black }, uEnvK: { value: 0 }, tN: { value: tN }, tM: { value: tM } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, PR, m.fl);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPr,vPb; varying float vNy; uniform vec4 uFl; uniform vec2 uFd;\n' + PROBE.replace('+cz;', '+cz*.22;'))
      .replace('#include <project_vertex>', ` if(uFl.w>.5){ vec4 wf=modelMatrix*vec4(transformed,1.); vec2 df=wf.xz-modelMatrix[3].xz, sf=vec2(uFd.y,-uFd.x); float a=dot(df,uFd), b=dot(df,sf), dn=uFl.x+uFl.y*a*a+uFl.z*b*b-wf.y; if(dn>0.){ wf.xz+=-uFd*dn*.95+sf*sign(b)*dn*.45; wf.y+=dn+.012; transformed=(inverse(modelMatrix)*wf).xyz; } }\n#include <project_vertex>`)
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vec4 wq=modelMatrix*vec4(transformed,1.); vec3 wn=inverseTransformDirection(transformedNormal,viewMatrix); vNy=wn.y; vPr=probe(wq.xyz,wn); vPb=probe(wq.xyz,-wn); { float lq=dot(vPr+vPb,vec3(.16,.25,.09)),k=clamp(lq,.34*(1.-.70*uNt),wq.x>80.6?1.25:.60)/max(lq,.02); vPr*=k; vPb*=k; vPr=mix(vPr,vec3(dot(vPr,vec3(.32,.5,.18))),.42); vPb=mix(vPb,vec3(dot(vPb,vec3(.32,.5,.18))),.42); }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPr,vPb; varying float vNy; uniform samplerCube uEnv; uniform float uEnvK,uNt; uniform vec3 uFs; uniform sampler2D tN,tM; vec3 fN; vec4 fT; vec3 fM; float fG;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n fT=texture2D(tN,vMapUv); fM=texture2D(tM,vMapUv).rgb; fG=step(.90,fM.g)*step(.90,fM.b); fM.gb*=1.-fG; if(uFs.x>0.){ float q=dot(diffuseColor.rgb,vec3(.35,.5,.15)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.66,.15)*(.16+1.45*sqrt(q))*(.80+.30*q),uFs.x*(1.-fG)*step(.075,fM.r)); fM.b*=1.-uFs.x*.6; }')
      .replace('#include <roughnessmap_fragment>', ' float roughnessFactor=clamp(fM.r*mix(1.35,1.,uFs.y),.04,1.);')
      .replace('#include <metalnessmap_fragment>', ' float metalnessFactor=uFs.x*.55*step(.075,fM.r);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
 fN=normal; { vec2 k=fT.rg*2.-1.004; vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition); vec2 s0=dFdx(vMapUv),s1=dFdy(vMapUv); vec3 a=cross(q1,normal),b=cross(normal,q0),Tn=a*s0.x+b*s1.x,Bn=a*s0.y+b*s1.y; float dt=dot(q0,a)<0.?-1.:1.,lt=dot(Tn,Tn),lb=dot(Bn,Bn); if(lt>0.&&lb>0.) normal=normalize(dt*(Tn*inversesqrt(lt)*k.x+Bn*inversesqrt(lb)*k.y)+normal*sqrt(max(.05,1.-dot(k,k)))); }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
 vec3 Vv=normalize(vViewPosition),Ns=normalize(normal*.42+fN*.58),Nw=inverseTransformDirection(normal,viewMatrix),Rw=inverseTransformDirection(reflect(-Vv,normal),viewMatrix),Rs=inverseTransformDirection(reflect(-Vv,Ns),viewMatrix); float nv=saturate(dot(normal,Vv)),ns=saturate(dot(Ns,Vv)),lk=clamp(dot(vPr,vec3(.32,.5,.18))*1.05,.04,1.7),occ=fT.b; vec3 al=material.diffuseContribution,rb=.5+.5*cos(6.2832*(nv*1.35+vec3(.10,.43,.77)));
 bool fb=!gl_FrontFacing; vec3 pf=fb?vPb:vPr,pb=fb?vPr:vPb; float ny=fb?-vNy:vNy; reflectedLight.indirectDiffuse=al*(pf*(1.+clamp(Nw.y-ny,-1.,1.)*.55)*mix(.40,1.,occ)+pb*fM.b*.62); reflectedLight.directDiffuse*=lk; reflectedLight.directSpecular*=lk*(.35+.65*occ);
 #if NUM_DIR_LIGHTS > 0
 { vec3 L=directionalLights[0].direction,LC=directionalLights[0].color*lk*RECIPROCAL_PI; float nl=dot(normal,L); reflectedLight.indirectDiffuse+=LC*al*(max(0.,-nl)*fM.b*1.05+(max(0.,(nl+.4)/1.4)-max(0.,nl))*.35); vec3 Hw=normalize(L+Vv); reflectedLight.directSpecular+=LC*pow(saturate(dot(Ns,Hw)),420.)*7.*uFs.y*occ*occ; }
 #endif
 { vec3 e1=min(textureLod(uEnv,Rw,material.roughness*6.5).rgb,4.),e2=min(textureLod(uEnv,Rs,.8).rgb,7.); float f5=pow(1.-ns,5.); vec3 F0=mix(material.specularColorBlended,al,fM.g*.30); reflectedLight.indirectSpecular=(e1*(F0*1.15+fM.g*.34*mix(vec3(.75),rb,.65))+e2*(.040+.80*f5)*uFs.y*clamp(1.30-fM.r*2.4,0.,1.))*uEnvK*(1.-.86*uNt)*mix(.04,1.,occ*occ); reflectedLight.indirectDiffuse+=al*fM.g*rb*lk*.13; }`)
      .replace('#include <opaque_fragment>', ' { float fr=pow(1.-ns,3.); outgoingLight+=vPr*fr*.16*(.35+1.1*diffuseColor.rgb)*occ; outgoingLight=mix(outgoingLight*uFs.z,diffuseColor.rgb*1.9,fG); }\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'fishskin'; return m;
}
// 모델 하나를 등뼈 아홉 마디에 붙인다 (머리는 +z, 꼬리는 -z)
export function rig(g) {
  const body = trunk(g);
  const p = g.attributes.position, b = g.boundingBox, z0 = b.min.z, L = b.max.z - z0, D = L / N, cy = b.max.y * .40, si = new Uint16Array(p.count * 4), sw = new Float32Array(p.count * 4), ext = new Float32Array(10).fill(0); let ly = 0, lz = 0, ln = 0, ty = 0;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) - cy, z = p.getZ(i), s = clamp((z - z0) / D - .5, 0, N - 1.001), a = Math.floor(s), f = sm(s - a); si[i * 4] = a; si[i * 4 + 1] = a + 1; sw[i * 4] = 1 - f; sw[i * 4 + 1] = f; if (body(i)) for (let k = 0; k < 10; k++) { const r = k / 9 * H, v = -(Math.abs(x) * -Math.sin(r) + y * Math.cos(r)); if (v > ext[k]) ext[k] = v; } if (z > b.max.z - .22) { ly += y; lz += z; ln++; } if (Math.abs(z) < .3 && y < ty) ty = y; }
  g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4)); g.boundingSphere.radius *= 1.35; g.fish = { z0, L, D, cy, ext, nose: b.max.z, tail: -z0, tip: [ly / ln, lz / ln], zc: z0 + (MID + .5) * D }; return g;
}

export class Fish {
  constructor(view, geo, mat, kind, name) {
    this.v = view; this.un = mat.fl; this.fl = mat.fl.uFl.value; this.fd = mat.fl.uFd.value; this.k = kind; this.n = name; this.f = geo.fish; this.c = { st: 1, roll: 1.4, ...KIND[kind] }; this.root = new T.Group(); this.piv = new T.Group(); this.root.add(this.piv); this.piv.rotation.order = 'YXZ'; const m = this.mesh = new T.SkinnedMesh(geo, mat), B = this.b = Array.from({ length: N }, () => new T.Bone()), { z0, D, cy, zc } = this.f; m.castShadow = m.receiveShadow = true; m.position.y = -cy; this.piv.add(m);
    B[MID].position.set(0, cy, zc); m.add(B[MID]); for (let i = MID + 1; i < N; i++) { B[i].position.z = z0 + i * D - (i === MID + 1 ? zc : z0 + (i - 1) * D); B[i - 1].add(B[i]); } for (let i = MID - 1; i >= 0; i--) { B[i].position.z = z0 + (i + 1) * D - (i === MID - 1 ? zc : z0 + (i + 2) * D); B[i + 1].add(B[i]); } m.updateMatrixWorld(true); m.bind(new T.Skeleton(B));
    this.halo = view.sprite('#ffc83a', 4.4, .4, view.haloU); view.s.add(this.halo); if (kind === 'angler') { this.lamp = view.sprite('#8ff4ff', 1.5, .8); this.lamp.position.set(0, this.f.tip[0], this.f.tip[1] - (z0 + (N - 1) * D)); B[N - 1].add(this.lamp); }
    this.yaw = null; this.roll = 0; this.pit = 0; this.lift = 0; this.droop = 0; this.curl = 0; this.wag = 0; this.ph = Math.random() * 6; this.u = 0; this.e = 1; this.rest = .3; this.side = 1; this.off = 1.25; this.sl = 0; this.low = 0; this.st = -1; this.hop = 0; this.tw = 1 + Math.random() * 3;
  }
  // 파닥이는 소리: 작고 가까이에서만
  say(k, v = 1) { if (!this.root.visible) return; const p = this.root.position; this.v.emit(k, { x: p.x, y: p.y, z: p.z, v, r: this.c.p || 1, dry: this.c.dry }); }
  gone() { this.root.removeFromParent(); this.halo.removeFromParent(); this.mesh.skeleton.dispose(); this.mesh.material.dispose(); }
  // 닿아 있는 면: 높이, 길이 쪽 휨, 폭 쪽 휨 (없으면 허공)
  on(y, kz = 0, kx = 0) { if (y === undefined) { this.fl.w = 0; return; } this.fl.set(y, kz, kx, 1); this.fd.set(Math.sin(this.yaw), Math.cos(this.yaw)); }
  // 몸 휘기. droop: 양 끝이 등 반대쪽으로, curl: 옆구리 쪽으로, wag: 꼬리 물결
  bend() {
    const q = this.c.st, { D } = this.f, sr = Math.sin(this.roll), cr = Math.cos(this.roll); let lo = 0; for (const s of [1, -1]) { let a = 0, y = 0; for (let i = MID + s, k = 1; i >= 0 && i < N; i += s, k++) { const w = Math.min(1, .55 + k * .2), rx = s * this.droop * w * q, ry = (s * this.curl * w + Math.sin(this.ph - i * .75) * this.wag * (s < 0 ? .5 + k * .32 : .45)) * q; this.b[i].rotation.set(rx, ry, 0); a += -s * rx * cr + s * ry * sr; y += D * Math.sin(a); if (y < lo) lo = y; } } this.sag = -lo;
    this.piv.rotation.set(this.pit, 0, this.roll);
  }
  bottom() { const r = Math.min(8.999, Math.abs(this.roll) / H * 9), i = Math.floor(r), e = this.f.ext; return e[i] + (e[i + 1] - e[i]) * (r - i) - (this.c.sink || .035); }
  at(x, y, z, yaw) { this.root.position.set(x, y, z); this.root.rotation.y = this.yaw = yaw; }
  // 양 끝이 벽에 안 걸리는 방향 고르기
  clear(ph, x, y, z, a, back = 0) { const s = Math.sin(a), c = Math.cos(a); for (const d of [this.f.nose - back, -this.f.tail * .82 - back]) { if (Math.abs(d) < .3) continue; const X = x + s * d, Z = z + c * d; if (!ph.free(X, Z, y, .12, .5) || ph.ray(x, y + .25, z, X, y + .25, Z, .05) < .99) return false; } return true; }
  fit(ph, x, y, z, a) { for (const d of [0, .5, -.5, 1, -1, 1.57]) if (this.clear(ph, x, y, z, a + d)) return a + d; return a; }

  // ── 제자리에 놓여 있을 때: 가끔 팔딱
  idle(h, dt, t, bob) {
    if (this.st !== 0) { this.st = 0; this.hop = 0; } this.tw -= dt; if (this.tw < 0) { this.tw = 2.2 + Math.random() * 3.2; if (!this.c.dry) { this.hop = 1; this.say('flap', .8); } } if (this.hop > 0) this.hop = Math.max(0, this.hop - dt / .62); const j = Math.sin(this.hop * Math.PI), dry = this.c.dry ? .3 : 1; this.roll = damp(this.roll, h.roll || 0, 10, dt); this.pit = damp(this.pit, h.pitch || 0, 10, dt); this.droop = damp(this.droop, (h.sag || 0) + (this.c.flat ? -.10 * j : 0), 9, dt); this.curl = damp(this.curl, 0, 9, dt); this.wag = damp(this.wag, (.05 + .30 * j) * dry, 12, dt); this.ph += dt * (3.2 + 22 * j); this.bend(); this.at(h.x, h.y + bob + this.bottom() + this.sag + j * .20, h.z, h.ry); this.on(h.y + bob, h.kz || 0, h.kx || 0);
  }
  // 접시 위
  plate(h, dt, yaw) { this.st = 4; this.hop = 0; this.roll = damp(this.roll, this.c.flat ? 0 : this.c.roll, 8, dt); this.pit = damp(this.pit, 0, 9, dt); this.droop = damp(this.droop, 0, 8, dt); this.curl = damp(this.curl, .05, 8, dt); this.wag = damp(this.wag, .03, 6, dt); this.ph += dt * 2.2; this.bend(); this.at(h.x, h.y + this.bottom() + this.sag, h.z, yaw); this.on(h.y); }
  // 고양이 머리 위. 문틈·벽 옆에서는 길이 방향으로 돌리고, 낮은 곳에서는 뒤로 끌고 간다
  carry(c, a, dt, t, ph, under) {
    if (this.st !== 1) { this.st = 1; this.hop = 0; this.off = 1.2; this.wag = .5; if (this.yaw === null) this.yaw = c.yaw || 0; } const yaw = a?.yaw ?? c.yaw ?? 0, y = c.y + 1.05, mv = (c.sp || 0) > .5; let off = .25, sl = .35, low = 0;
    if (!under) { const roof = ph.ceil(c.x, c.z, c.y + .95, .2) - c.y; low = roof < 2.05 ? 1 : 0; if (!low) { off = null; for (const d of [1.2, .85, .5, .2]) if (this.clear(ph, c.x, y, c.z, yaw + d, d < .3 ? .4 : 0)) { off = d; break; } if (off === null) { off = 0; sl = .7; } else sl = off < .3 ? .4 : 0; } else { off = 0; sl = 1.15; } }
    this.off = damp(this.off, off, 11, dt); this.sl = damp(this.sl, sl, 11, dt); this.low = damp(this.low, low, 12, dt); this.tw -= dt; if (this.tw < 0) { this.tw = 1.4 + Math.random() * 2.6; if (!this.c.dry) { this.hop = 1; this.say('flap', .7); } } if (this.hop > 0) this.hop = Math.max(0, this.hop - dt / .8); const j = Math.sin(this.hop * Math.PI), step = mv ? Math.sin(t * 18) : 0;
    this.roll = damp(this.roll, 0, 10, dt); this.pit = damp(this.pit, 0, 10, dt); this.droop = damp(this.droop, this.low > .5 ? 0 : .115 + .035 * step, 16, dt); this.curl = damp(this.curl, 0, 9, dt); this.wag = damp(this.wag, (.06 + .34 * j) * (this.c.dry ? .3 : 1), 10, dt); this.ph += dt * (5 + 20 * j); this.bend(); const A = yaw + this.off, sq = a ? a.sq || 1 : 1, b = this.f.ext[0] * .84, up = 1.03 * sq + b + Math.abs(step) * .05 + j * .06; this.at(c.x - Math.sin(A) * this.sl, c.y + up + (b + .06 - up) * this.low, c.z - Math.cos(A) * this.sl, A); this.piv.rotation.z += step * .05; this.on();
  }
  // 떨어뜨린 생선: 바닥에서 팔딱팔딱. 파묻히지 않게 휜 만큼 들어 올린다
  flop(h, dt, t, ph, slap) {
    if (this.st !== 2) { this.yaw ??= h.ry || 0; this.st = 2; this.u = 1; this.e = this.c.dry ? .25 : 1; this.rest = .12; this.to = this.fit(ph, h.x, h.y, h.z, this.yaw ?? 0); this.nf = 0; } const air = Math.abs(h.vy || 0) > 2.5 || h.air; if (air) { this.ph += dt * 26; this.wag = damp(this.wag, .4, 12, dt); this.roll = damp(this.roll, this.side * this.c.roll, 6, dt); this.droop = damp(this.droop, 0, 8, dt); this.curl = damp(this.curl, 0, 8, dt); this.pit = damp(this.pit, 0, 9, dt); this.bend(); this.at(h.x, h.y + this.bottom() + this.sag, h.z, this.yaw); this.on(); return; }
    const R = this.c.roll; if (this.u >= 1) { this.rest -= dt; this.curl = damp(this.curl, this.side * -.03, 10, dt); this.droop = damp(this.droop, 0, 10, dt); this.wag = damp(this.wag, .05 * this.e, 6, dt); this.ph += dt * 5; if (this.rest <= 0) { this.u = 0; this.nf++; this.e = this.c.dry ? .2 : Math.max(.42, this.e * .90); if (!this.c.dry && Math.random() < .55) this.nx = -this.side; else this.nx = this.side; this.r0 = this.roll; this.y0 = this.yaw; this.to = this.fit(ph, h.x, h.y, h.z, this.yaw + (Math.random() - .5) * 1.5); } }
    let j = 0; if (this.u < 1) { this.u = Math.min(1, this.u + dt / (.30 + .26 * this.e)); const u = this.u, arc = 4 * u * (1 - u), k = u < .22 ? -Math.sin(u / .22 * Math.PI) * .10 : Math.sin((u - .22) / .78 * Math.PI) * .22; j = arc * .62 * this.e; const e = sm(clamp((u - .15) / .7, 0, 1)); this.roll = this.r0 + (this.nx * R - this.r0) * e; this.yaw = turn(this.y0, this.to, e); if (this.c.flat) this.droop = -k * 1.2 * this.e; else this.curl = Math.sign(this.roll || 1) * k * this.e * 1.3; this.wag = .16 * this.e * arc; this.ph += dt * 24; if (u >= 1) { this.side = this.nx; this.rest = this.nf % 4 ? .05 + Math.random() * .16 : .7 + Math.random() * 1.3; slap?.(this.e); } }
    else { this.roll = damp(this.roll, this.side * R, 12, dt); } this.pit = damp(this.pit, 0, 9, dt); this.bend(); this.at(h.x, h.y + this.bottom() + this.sag + j, h.z, this.yaw); this.on(h.y);
  }
  // 쥐가 꼬리를 쥐고 거꾸로 들고 간다
  hang(v, yaw, dt, t) { if (this.st !== 3) this.tw = 0; this.st = 3; if ((this.tw -= dt) < 0) { this.tw = .9 + Math.random() * .7; if (!this.c.dry) this.say('flap', 1.2); } this.pit = damp(this.pit, H, 9, dt); this.roll = damp(this.roll, 0, 9, dt); this.droop = damp(this.droop, 0, 9, dt); this.curl = damp(this.curl, Math.sin(t * 5) * .06, 9, dt); this.wag = damp(this.wag, .22, 6, dt); this.ph += dt * 13; this.bend(); this.at(v.x, v.y - this.f.tail * .70, v.z, yaw); this.on(); }
}
