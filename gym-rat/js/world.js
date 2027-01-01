// 집: 구워진 빛, 방 가리기, 바닥 반사, 움직이는 것에 비치는 빛
import * as T from './lib/three.js';
import { OUT, BACK } from './plan.js';
import { json, layers, texture, unpack, drop, LOW } from './load.js';

// 무늬마다 [광택, 가장자리 광택, 흐림(높을수록 거침), 요철]
const GA = [[.050, .50, 2.6, .9], [.050, .50, 2.4, .8], [.050, .46, 2.3, .6], [.020, .16, 4.5, 1.2], [.060, .60, 1.4, .35], [0, .04, 5, 1.4], [.010, .08, 5, .8], [.010, .08, 5, .5]];
const GB = [[.034, .30, 3.4, .7], [.045, .42, 2.6, .7], [0, .06, 5, 1.2], [0, .06, 5, 1.4], [.045, .30, 3.2, 1.2], [.050, .46, 2.2, .3], [.30, .56, 2.3, .18], [.060, .55, 1.2, .3], [.060, .56, 1.6, .9], [0, .06, 5, .8], [0, .03, 5, 1.6], [.012, .1, 5, 1.5], [0, .05, 5, 1.4], [0, .05, 5, 1], [0, .06, 5, 1], [.050, .36, 2.8, .7], [0, .06, 5, .8]];
export const PR = { uOut: { value: 80.5 }, uNt: { value: 0 }, uWet: { value: 0 }, uTo: { value: Array.from({ length: 4 }, () => new T.Vector4(0, -99, 0, 0)) }, uTd: { value: Array.from({ length: 4 }, () => new T.Vector4(0, 0, 1, .8)) }, uPr: { value: null }, uPm: { value: new T.Vector4(18, 2, 144, 70) }, uUy: { value: -.45 }, uUnder: { value: 0 }, uLan: { value: Array.from({ length: 6 }, () => new T.Vector4(0, -99, 0, 0)) }, uCh: { value: Array.from({ length: 3 }, () => new T.Vector4(0, -99, 0, 0)) } };
// 정전된 날의 손전등: uTo 자리와 세기, uTd 방향과 빛 원뿔의 cos (네 번째는 쥐)
export const TORCH = `uniform float uNt; uniform vec4 uTo[4],uTd[4];
vec3 torch(vec3 p,vec3 n){ vec3 s=vec3(0.); for(int i=0;i<4;i++){ if(uTo[i].w<=0.) continue; vec3 d=uTo[i].xyz-p; float l=max(length(d),.02); d/=l; float c=smoothstep(uTd[i].w,mix(uTd[i].w,1.,.55),dot(-d,uTd[i].xyz)); s+=(i==3?vec3(1.,.74,.42):vec3(1.,.95,.80))*uTo[i].w*(c+.09/(1.+l*l*1.2))*(.28+.72*max(0.,dot(n,d)))/(1.+l*l*.024); } return s; }
`;
const MOON = 'vec3(.080,.125,.300)';
export const PROBE = TORCH + `uniform float uOut; uniform vec4 uCh[3]; uniform sampler2D uPr; uniform vec4 uPm; uniform float uUnder,uUy; uniform vec4 uLan[6];
vec3 pr1(vec2 u,float r,float c){ vec3 k=texture2D(uPr,vec2((u.x+c)*.5,(u.y+r)/3.)).rgb; return k*k*4.; }
vec3 probe(vec3 p,vec3 n){ if(uUnder>.5||(p.y<uUy&&p.x>-1.8)){ vec3 s=uUnder>.5?vec3(.50,.36,.30)*(.55+.45*max(0.,n.y)):vec3(.20,.13,.10); for(int i=0;i<6;i++){ vec3 d=uLan[i].xyz-p; float l=length(d); s+=vec3(1.,.70,.38)*uLan[i].w*(.35+.65*max(0.,dot(n,d/max(l,.01))))/(1.+l*l*(uUnder>.5?.06:.16)); } return s; }
 vec2 u=clamp((p.xz+uPm.xy)/uPm.zw,.012,.988); float k=clamp((p.y-1.)/4.,0.,1.),j=clamp((p.y-5.)/4.5,0.,1.),w=n.y*.5+.5; vec3 cz=vec3(0.); for(int i=0;i<3;i++){ vec3 d=uCh[i].xyz-p; float l=dot(d,d); cz+=vec3(1.,.70,.28)*uCh[i].w*(.4+.6*max(0.,dot(n,d*inversesqrt(l+.01))))/(1.+l*.55); }
 vec3 up=mix(mix(pr1(u,0.,0.),pr1(u,1.,0.),k),pr1(u,2.,0.),j),dn=mix(mix(pr1(u,0.,1.),pr1(u,1.,1.),k),pr1(u,2.,1.),j); vec3 rr=mix(dn,up,w)+cz; if(uNt>0.) rr=rr*mix(vec3(1.),${MOON},uNt)+torch(p,n)*uNt; return rr; }`;

const VS = `attribute vec4 tint; attribute vec2 luv; varying vec3 vP,vNr,vT; varying vec2 vU,vL; varying float vK;
#include <common>
#include <shadowmap_pars_vertex>
void main(){
 #include <beginnormal_vertex>
 #include <defaultnormal_vertex>
 #include <begin_vertex>
 #include <project_vertex>
 #include <worldpos_vertex>
 #include <shadowmap_vertex>
 vP=(modelMatrix*vec4(position,1.)).xyz; vNr=dot(normal,normal)>.05?normalize(mat3(modelMatrix)*normal):vec3(.3,.7,.6); vU=uv; vL=luv; vT=tint.rgb; vK=tint.a*255.;
}`;
const FS = `precision highp sampler2DArray; varying vec3 vP,vNr,vT; varying vec2 vU,vL; varying float vK;
uniform sampler2D tL; uniform samplerCube tE; uniform vec3 bA,bB,bC; uniform vec4 G[17]; uniform float uExp,uRef,uFlick,uMin; uniform vec3 uFog; uniform vec4 uCh[3]; uniform float uWet;
${TORCH}
#ifdef DECAL
uniform sampler2D tD;
#else
uniform sampler2DArray tA;
#endif
#include <common>
#include <packing>
#include <bsdfs>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main(){
 vec3 N=normalize(vNr), V=normalize(cameraPosition-vP);
 #ifdef DECAL
 vec3 c=texture2D(tD,vU).rgb*pow(max(vT,vec3(0.)),vec3(2.2)); vec4 g=vec4(.02,.18,3.,.0); float gl=vK/200.; c*=mix(1.,.10,uNt*step(.01,gl)); gl*=1.-uNt;   // 정전이면 텔레비전과 오락기 화면도 꺼진다
 #else
 int k=int(vK+.5); vec3 t=texture(tA,vec3(vU,float(k))).rgb; vec3 c=t*pow(max(vT,vec3(0.)),vec3(2.2)); vec4 g=G[k]; float gl=0.;
 vec2 fx=dFdx(vU),fy=dFdy(vU); float fw=dot(fx,fx)+dot(fy,fy); float h=dot(t,vec3(.33))*g.w*.06/(1.+fw*TX*TX*1.6); vec3 dx=dFdx(vP),dy=dFdy(vP); vec3 r1=cross(dy,N),r2=cross(N,dx); float dt=dot(dx,r1); vec3 gr=sign(dt)*(dFdx(h)*r1+dFdy(h)*r2); vec3 Nb=normalize((abs(dt)+1e-9)*N-clamp(gr,-abs(dt),abs(dt)));
 #endif
 #ifdef DECAL
 vec3 Nb=N;
 #endif
 vec3 l=texture2D(tL,vL).rgb; l=max(l*l*4.*uFlick,vec3(uMin)); for(int i=0;i<3;i++){ vec3 d=uCh[i].xyz-vP; float q=dot(d,d); l+=vec3(1.,.70,.28)*uCh[i].w*max(.12,dot(N,d*inversesqrt(q+.01)))/(1.+q*.55); } if(uNt>0.) l=l*mix(vec3(1.),${MOON},uNt)+torch(vP,N)*uNt; float lum=dot(l,vec3(.3,.5,.2));
 float wt=uWet*step(.92,N.y)*step(vP.y,.07); if(wt>0.){ vec2 wp=vP.xz*.46; float q=sin(wp.x*1.7+sin(wp.y*1.3)*1.6)+sin(wp.y*1.9+sin(wp.x*1.1+2.)*1.7)+.5*sin((wp.x+wp.y)*3.7), pd=smoothstep(-.30,.50,q); c*=mix(.84,.56,pd); Nb=normalize(mix(Nb,N,.45+.55*pd)); g=vec4(mix(g.x+.05,.24,pd),.98,mix(min(g.z,2.2),.0,pd),0.); }
 float sh=1.;
 #if NUM_DIR_LIGHTS>0
 vec3 ld=inverseTransformDirection(directionalLights[0].direction,viewMatrix); float fa=clamp(dot(N,ld)*2.2,0.,1.); sh=mix(1.,getShadowMask(),fa);
 #endif
 vec3 col=c*l*mix(vec3(.30,.27,.36),vec3(1.),sh);
 #ifndef FLAT
 vec3 R=reflect(-V,Nb); vec3 a=(bB-vP)/R,b=(bA-vP)/R; vec3 m=max(a,b); float s=min(min(m.x,m.y),m.z); vec3 q=vP+R*s-bC;
 float f=g.x+(g.y-g.x)*pow(clamp(1.-dot(V,Nb),0.,1.),5.); vec3 e=clamp(textureLod(tE,q,g.z).rgb,0.,12.);
 col+=e*f*uRef*min(1.,.08+lum*1.75)*mix(.45,1.,sh)*(1.-.86*uNt); if(uNt>0.) for(int i=0;i<4;i++){ vec3 d=uTo[i].xyz-vP; float l2=dot(d,d); col+=vec3(1.,.9,.7)*uTo[i].w*uNt*f*2.4*pow(max(0.,dot(R,d*inversesqrt(l2+.01))),60./(1.+g.z))/(1.+l2*.03); }
 #endif
 if(!(dot(col,col)<1e8)) col=c*l; col=mix(col,c*(.6+gl),step(.01,gl)*min(1.,gl*1.2)); col*=uExp;
 float fd=length(cameraPosition-vP); col=mix(col,uFog*(1.-.93*uNt),1.-exp(-fd*fd*.000035));
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

export class World {
  constructor(r) { this.r = r; this.g = new T.Group(); this.rooms = {}; this.mats = []; this.t = 0; this.u = { uExp: { value: 1 }, uFog: { value: new T.Color('#e8c9a0').multiplyScalar(.55) } }; }
  async load(o = {}) {
    const F = { data: 'data/house.json', light: 'img/light.webp', probe: 'img/probe.png', decals: 'img/decals.webp', ta: 'img/ta.webp', ...o }; this.F = F;
    const [h, ta, tb, td, tl, tp] = await Promise.all([json(F.data), layers(F.ta, 4, 8, 1024), layers('img/tb.webp', 4, 17, 512), texture(F.decals, { aniso: 8 }), texture(F.light, { srgb: false, mips: false }), texture(F.probe, { srgb: false, mips: false })]);
    this.h = h; this.tl = tl; this.td = td; this.tp = tp; this.pm = h.pm || [18, 2, 144, 70]; this.peek(tp); this.uS = { value: td }; this.uSk = { value: new T.Vector4(0, 0, 1, 1) }; const pic = h.mark?.picnic?.[0]; this.uC = { value: new T.Vector4((pic?.x || 0) + 5.2, 2, (pic?.z || 0) + .2, F.pan || 0) }; if (F.sky) await this.night(F.sky); const pad = a => { while (a.length < 17) a.push([0, 0, 5, 0]); return a.map(v => new T.Vector4(...v)); }, gA = pad(GA.map((v, i) => F.gA?.[i] || v)), gB = pad(GB.map((v, i) => F.gB?.[i] || v)); this.arr = { A: ta, B: tb }; if (!o.data) this.use();
    const black = new T.WebGLCubeRenderTarget(4).texture;
    for (const id in h.rooms) {
      const b = h.bounds[id], y0 = 0, y1 = h.h, R = this.rooms[id] = { id, g: new T.Group(), b, y0, y1, glow: [] }; R.g.name = id; this.g.add(R.g);
      const U = { tL: { value: tl }, tE: { value: black }, bA: { value: new T.Vector3(b[0] - .1, y0 - .05, b[1] - .1) }, bB: { value: new T.Vector3(b[2] + .1, y1, b[3] + .1) }, bC: { value: new T.Vector3((b[0] + b[2]) / 2, y0 + Math.min(4.2, (y1 - y0) * .45), (b[1] + b[3]) / 2) }, uRef: { value: 1 }, uFlick: { value: 1 }, uMin: { value: id === 'O' ? F.yard || .42 : .010 }, ...this.u }; R.u = U;
      for (const k in h.rooms[id]) {
        const d = h.rooms[id][k], p16 = new Int16Array(unpack(d.p)), P = new Float32Array(p16.length); for (let i = 0; i < P.length; i++) { P[i] = p16[i] / 300; if (id === 'O' && i % 3 === 0 && P[i] < 0) P[i] += 65536 / 300; }
        const n8 = new Int8Array(unpack(d.n)), N = new Int8Array(d.nv * 3); for (let i = 0; i < d.nv; i++) { N[i * 3] = n8[i * 4]; N[i * 3 + 1] = n8[i * 4 + 1]; N[i * 3 + 2] = n8[i * 4 + 2]; }
        const u16 = new Int16Array(unpack(d.u)), W = new Float32Array(u16.length), s = k === 'D' || k === 'S' ? 1 / 32000 : 1 / 1024; for (let i = 0; i < W.length; i++) W[i] = u16[i] * s;
        const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(P, 3)); G.setAttribute('normal', new T.BufferAttribute(N, 3, true)); G.setAttribute('uv', new T.BufferAttribute(W, 2)); G.setAttribute('luv', new T.BufferAttribute(new Uint16Array(unpack(d.l)), 2, true)); G.setAttribute('tint', new T.BufferAttribute(new Uint8Array(unpack(d.c)), 4, true)); const ib = unpack(d.i); G.setIndex(new T.BufferAttribute(d.nv > 65535 ? new Uint32Array(ib) : new Uint16Array(ib), 1)); G.computeBoundingSphere(); G.computeBoundingBox();
        const m = new T.Mesh(G, this.make(k === 'S' && id === 'O' ? 'Y' : k, U, gA, gB)); m.receiveShadow = 'ABD'.includes(k); m.frustumCulled = true; m.matrixAutoUpdate = false; R.g.add(m); if (d.f) { m.userData.near = d.f; (this.far ||= []).push(m); } if (k === 'E') R.glow.push(m.material); if (k === 'M') { R.mirror = m; m.material.uniforms.tE = U.tE; }
      }
    }
    // 지붕과 울타리 너머 높은 하늘 (천장보다 위에만 있어서 집 안에서는 안 보인다)
    if (this.rooms.O && h.sky) { const m = new T.Mesh(new T.CylinderGeometry(60, 60, 62, 48, 1, true), this.make('Y')), c = this.uC.value; m.material.side = T.BackSide; m.position.set(c.x, 45.6, c.z); m.updateMatrix(); m.matrixAutoUpdate = false; this.rooms.O.g.add(m); }
    this.lamps(F.off); return this;
  }
  // 이 방들은 천장 큰 등이 꺼져 있다
  lamps(off = '') { for (const k in this.rooms) for (const m of this.rooms[k].glow) if (m.uniforms?.uOff) m.uniforms.uOff.value = off.includes(k) ? 1 : 0; }
  // 자리마다의 밝기를 읽어 둔다
  peek(tp) { const c = document.createElement('canvas'); c.width = tp.image.width; c.height = tp.image.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(tp.image, 0, 0); this.pd = x.getImageData(0, 0, c.width, c.height).data; this.pw = c.width; this.ph2 = c.height; }
  // 창밖 그림을 바꾼다 (null이면 낮)
  async night(url) { const b = this.h.sky; if (url && b) { this.uS.value = await texture(url, { aniso: 4 }); this.uSk.value.set(b[0], b[1], b[2] - b[0], b[3] - b[1]); } else { this.uS.value = this.td; this.uSk.value.set(0, 0, 1, 1); } }
  // 다 쓴 집을 그래픽 메모리에서 비운다
  free() { this.g.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); for (const k in this.rooms) this.rooms[k].rt?.dispose(); const F = this.F; for (const u of [F.decals, F.light, F.probe, F.sky]) if (u) drop(u); if (F.ta !== 'img/ta.webp') drop(F.ta, 'l'); }
  // 같은 집에 다른 빛을 입힌다
  async skin(F) { const o = this.F; const [tl, tp] = await Promise.all([texture(F.light, { srgb: false, mips: false }), texture(F.probe, { srgb: false, mips: false }), this.night(F.sky)]); this.F = { ...o, ...F }; this.tl = tl; this.tp = tp; this.peek(tp); for (const k in this.rooms) this.rooms[k].u.tL.value = tl; this.lamps(F.off); this.uC.value.w = F.pan || 0; if (this.rooms.O) this.rooms.O.u.uMin.value = F.yard || .42; for (const k of ['light', 'probe', 'sky']) if (o[k] && o[k] !== this.F[k]) drop(o[k]); }
  // 움직이는 것들이 이 장소의 빛을 받게 한다
  use(deep = -.45) { PR.uOut.value = OUT + .1; PR.uPr.value = this.tp; PR.uPm.value.set(...this.pm); PR.uUy.value = deep; }
  make(k, U, gA, gB) {
    if (k === 'E') return new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uF: { value: 1 }, uOff: { value: 0 }, uNt: PR.uNt, ...this.u }, vertexShader: 'attribute vec4 tint; varying vec4 v; varying vec3 n,e; uniform float uOff; void main(){ v=tint; if(uOff>.5&&abs(position.y-10.85)<.09) v=vec4(.36,.36,.39,.24); vec4 p=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; e=-p.xyz; gl_Position=projectionMatrix*p; }', fragmentShader: 'varying vec4 v; varying vec3 n,e; uniform float uF,uNt; void main(){ float r=abs(dot(normalize(n),normalize(e))); vec3 c=pow(max(v.rgb,vec3(0.)),vec3(2.2))*(v.a*2.55)*(.75+.5*r)*uF*(1.-.95*uNt); gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    if (k === 'S') return new T.ShaderMaterial({ uniforms: { tD: this.uS, uSk: this.uSk, uNt: PR.uNt }, vertexShader: 'varying vec2 u; uniform vec4 uSk; void main(){ u=(uv-uSk.xy)/uSk.zw; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D tD; uniform float uNt; void main(){ gl_FragColor=vec4(texture2D(tD,u).rgb*mix(vec3(1.25),vec3(.07,.11,.30),uNt),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    // 마당을 두른 하늘: 끝 장면 카메라에서 본 방향으로 그림을 펴서, 벽이 꺾이는 곳에서도 끊기지 않게 한다 (그림 한 장이 반 바퀴, 거울처럼 이어진다)
    if (k === 'Y') return new T.ShaderMaterial({ uniforms: { tD: this.uS, uC: this.uC, uNt: PR.uNt }, vertexShader: 'varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 w; uniform sampler2D tD; uniform vec4 uC; uniform float uNt; void main(){ vec3 d=w-uC.xyz; float a=.5+(atan(-d.z,-d.x)-uC.w)/3.14159265,t=.166+1.417*d.y/length(d.xz); vec2 u=vec2(abs(mod(a+1.,2.)-1.),1.-clamp(t,.01,.985)); vec3 c=mix(textureLod(tD,u,0.).rgb,textureLod(tD,vec2(u.x,.03),6.).rgb,smoothstep(.88,.98,t)); gl_FragColor=vec4(c*mix(vec3(1.25),vec3(.07,.11,.30),uNt),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    if (k === 'G') return new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: {}, vertexShader: 'varying vec3 n,e; varying vec2 u; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; e=-p.xyz; u=uv; gl_Position=projectionMatrix*p; }', fragmentShader: 'varying vec3 n,e; varying vec2 u; void main(){ float f=pow(max(0.,1.-abs(dot(normalize(n),normalize(e)))),3.); float s=smoothstep(.0,.04,sin((u.x+u.y)*1.1))*.05; gl_FragColor=vec4(vec3(.85,.95,1.),.05+f*.5+s); }' });
    if (k === 'M') return new T.ShaderMaterial({ uniforms: { tE: U.tE, bA: U.bA, bB: U.bB, bC: U.bC, uNt: PR.uNt, ...this.u }, vertexShader: 'varying vec3 vP,vN; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; vN=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 vP,vN; uniform samplerCube tE; uniform vec3 bA,bB,bC; uniform float uNt; void main(){ vec3 V=normalize(cameraPosition-vP),R=reflect(-V,normalize(vN)); vec3 m=max((bB-vP)/R,(bA-vP)/R); float s=min(min(m.x,m.y),m.z); vec3 q=vP+R*s-bC; vec3 c=textureLod(tE,q,0.).rgb*.86*mix(vec3(1.),vec3(.10,.14,.30),uNt)+.015; gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    const un = T.UniformsUtils.merge([T.UniformsLib.lights]); Object.assign(un, U, k === 'D' ? { tD: { value: this.td } } : { tA: { value: this.arr[k] } }, { G: { value: k === 'B' ? gB : gA }, uCh: PR.uCh, uNt: PR.uNt, uWet: PR.uWet, uTo: PR.uTo, uTd: PR.uTd });
    const m = new T.ShaderMaterial({ uniforms: un, vertexShader: VS, fragmentShader: FS, lights: true, defines: k === 'D' ? { DECAL: '' } : { TX: k === 'B' ? '512.' : '1024.' } }); if (k === 'D') { m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -1; } this.mats.push(m); return m;
  }
  // 방마다 주변을 한 번 찍어 바닥과 거울에 비춘다
  capture(scene, hide) {
    const vis = hide.map(o => o.visible); hide.forEach(o => { o.visible = false; }); for (const m of this.mats) { m.defines.FLAT = ''; m.needsUpdate = true; } const tm = this.r.toneMapping; this.r.toneMapping = T.NoToneMapping; const mir = Object.values(this.rooms).map(R => R.mirror).filter(Boolean); mir.forEach(m => { m.visible = false; });
    for (const id in this.rooms) { const R = this.rooms[id], n = LOW ? 64 : 'GTCX'.includes(id) ? 256 : 128, rt = new T.WebGLCubeRenderTarget(n, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, type: T.HalfFloatType }), c = new T.CubeCamera(.1, 120, rt); c.position.copy(R.u.bC.value); this.show(null); c.update(this.r, scene); R.next = rt; }
    for (const id in this.rooms) { const R = this.rooms[id]; R.u.tE.value = R.next.texture; R.rt?.dispose(); R.rt = R.next; } this.r.toneMapping = tm; for (const m of this.mats) { delete m.defines.FLAT; m.needsUpdate = true; } mir.forEach(m => { m.visible = true; }); hide.forEach((o, i) => { o.visible = vis[i]; });
  }
  // 그 자리의 밝기 (눈이 어둠에 익숙해지는 효과에 쓴다)
  lum(x, y, z) { const M = this.pm, w = this.pw / 2, h = this.ph2 / 3, i = Math.max(1, Math.min(w - 2, (x + M[0]) / M[2] * w)) | 0, j = Math.max(1, Math.min(h - 2, (z + M[1]) / M[3] * h)) | 0, r = y < 3 ? 0 : y < 7.5 ? 1 : 2; let s = 0; for (let c = 0; c < 2; c++) { const k = ((r * h + j) * this.pw + c * w + i) * 4, d = this.pd; const a = d[k] / 255, b = d[k + 1] / 255, e = d[k + 2] / 255; s += (a * a * .3 + b * b * .5 + e * e * .2) * 2; } return s; }
  roomAt(x, z, y = 0) { if (this.rooms.X) return 'X'; if (x < -.6) return this.h.sky ? 'L' : null; if (x > OUT) return 'O'; for (const k in this.h.bounds) { const b = this.h.bounds[k]; if (x >= b[0] - .5 && x <= b[2] + .5 && z >= b[1] - .5 && z <= b[3] + .5) return k; } return null; }
  // 문 너머로 보이는 방만 켠다
  show(cam) {
    const far = on => { if (this.far && this.farOn !== on) { this.farOn = on; for (const m of this.far) m.geometry.setDrawRange(0, on ? Infinity : m.userData.near); } }; if (!cam) { far(true); for (const k in this.rooms) this.rooms[k].g.visible = true; return; }
    const fr = this.fr ||= new T.Frustum(), M = this.M4 ||= new T.Matrix4(); fr.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const p = cam.position, on = new Set(), r0 = this.roomAt(p.x, p.z), go = (r, d) => { if (!r || on.has(r) && d > 0) return; on.add(r); if (d > 3) return; for (const q of this.h.portals) { const o = q.a === r ? q.b : q.b === r ? q.a : null; if (!o || on.has(o) || r0 === 'O' && BACK.includes(o)) continue; const B = q.B ||= new T.Box3(new T.Vector3(q.box[0], 0, q.box[1]), new T.Vector3(q.box[2], q.h, q.box[3])); if (B.distanceToPoint(p) < 1.2 || fr.intersectsBox(B)) go(o, d + 1); } };
    far(r0 === 'O' || !r0); if (r0) go(r0, 0); else for (const k in this.rooms) on.add(k); for (const k in this.rooms) this.rooms[k].g.visible = on.has(k); this.seen = on;
  }
}

// 움직이는 물체의 재질을 집 빛에 맞춘다
// glow: 보물 둘레의 노란 빛을 이 물건도 받을지 (생선 자신은 조금만 받아야 제 색이 난다), range: 너무 어둡거나 하얗게 날아가지 않게 밝기 범위를 묶는다
export function lit(m, { rim = .22, amb = 1, glow = 1, range = null } = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, PR); m.userData.sh = s;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPr;\n' + (glow === 1 ? PROBE : PROBE.replace('+cz;', `+cz*${glow.toFixed(2)};`))).replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n wq=instanceMatrix*wq;\n#endif\n wq=modelMatrix*wq; vPr=probe(wq.xyz,inverseTransformDirection(transformedNormal,viewMatrix));' + (range ? `\n float lq=dot(vPr,vec3(.32,.5,.18)); vPr*=clamp(lq,${range[0].toFixed(2)}*(1.-.74*uNt),wq.x>uOut?1.6:${range[1].toFixed(2)})/max(lq,.02);` : ''));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPr;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
 float lk=clamp(dot(vPr,vec3(.32,.5,.18))*1.05,.04,1.7); reflectedLight.indirectDiffuse=vPr*diffuseColor.rgb*${amb.toFixed(2)}; reflectedLight.directDiffuse*=lk; reflectedLight.directSpecular*=lk; reflectedLight.indirectSpecular*=lk;`)
      .replace('#include <opaque_fragment>', `float fr=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.); outgoingLight+=vPr*fr*${rim.toFixed(2)};\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `lit${rim}|${amb}|${glow}|${range}`; return m;
}
