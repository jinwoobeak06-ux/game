// 큰손: 바닥에서 솟아 손바닥을 펴고 기다리다가, 고양이들이 올라서면 움켜쥐고 땅속으로 사라진다
import * as T from './lib/three.js';
import { clone } from './lib/three.js';
import { model, texture } from './load.js';
import { PR, PROBE } from './world.js';
import { clamp, damp } from './phys.js';

export const HSC = [.62, .74, .86, .98];                                              // 인원마다 손 크기
export const FUR = [['#f0821e', '#a8480e', '#ff86a2'], ['#7d8fa6', '#46566c', '#ff93ad'], ['#3d3550', '#201b2e', '#f07a9a'], ['#f3dcb4', '#c08a50', '#ff8ca8']];
const X_ = new T.Vector3(1, 0, 0), Z_ = new T.Vector3(0, 0, 1), sm = u => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u), lerp = (a, b, k) => a + (b - a) * k;
function fur(m, u) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, PR, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPr,vOb,vOn; varying vec4 vRg;\n' + PROBE).replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vec4 wq=modelMatrix*vec4(transformed,1.); vPr=probe(wq.xyz,inverseTransformDirection(transformedNormal,viewMatrix)); vOb=position; vOn=normal; vRg=color;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPr,vOb,vOn; varying vec4 vRg; uniform sampler2D uFurT; uniform vec3 uF1,uF2,uPd; uniform float uGlow; uniform vec3 uGc; vec3 gF; float gR;')
      .replace('#include <color_fragment>', ` { vec3 an=abs(normalize(vOn)); an=pow(an,vec3(4.)); an/=an.x+an.y+an.z; vec3 a=texture2D(uFurT,vOb.zy*vec2(.12,.55).yx).rgb,b=texture2D(uFurT,vec2(vOb.x*.55,vOb.z*.14)).rgb,c=texture2D(uFurT,vec2(vOb.x*.55,vOb.y*.14)).rgb; vec3 a2=texture2D(uFurT,vec2(vOb.y*.55,vOb.z*.14)).rgb; vec3 f=a2*an.x+b*an.y+c*an.z; gF=f; float t=vOb.z+.35*sin(vOb.x*1.3)+.25*sin(vOb.y*2.1); float st=smoothstep(.25,.55,sin(t*3.6)*.5+.5)*smoothstep(-.35,-1.1,vOb.y)*.0+smoothstep(.30,.62,sin(t*3.4)*.5+.5)*smoothstep(.1,-.55,vOb.y);
 vec3 fc=mix(uF1,uF2,st*.85)*(.90+.20*f.r); float pn=sin(vOb.x*9.)*sin(vOb.z*9.); vec3 pc=uPd*(.94+.06*pn)*(.90+.20*f.r); float sl=step(.12,vRg.b)*(1.-vRg.r)*(1.-vRg.g); float sL=(vRg.b-.15)/.85*6.6, ew=fwidth(sL)*1.3+.02; float st2=smoothstep(-ew,ew,(abs(fract(sL/1.02+.16)-.5)-.25)*1.02); float cuff=1.-smoothstep(.54,.60,sL); st2*=1.-cuff; float rb=.82+.18*smoothstep(-.6,.6,sin(atan(vOb.x,vOb.y+.72)*22.)); vec3 kn=texture2D(uFurT,vOb.zy*.9).rgb; vec3 sc=mix(vec3(.90,.86,.78),vec3(.045,.045,.06),st2)*(.86+.28*kn.r)*mix(1.,rb,cuff); vec3 cw=vec3(.93,.90,.82); float wf=clamp(vRg.r,0.,1.),wp=clamp(vRg.g,0.,1.); diffuseColor.rgb=fc*wf+pc*wp+sc*sl+cw*max(0.,1.-wf-wp-sl); gR=mix(.92,.42,wp); if(sl>.5) gR=.95; if(wf+wp+sl<.4) gR=.25; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;').replace('#include <normal_fragment_maps>', ' { vec3 dx=dFdx(vOb),dy=dFdy(vOb); float h=gF.r*(.010*vRg.r+.003*vRg.g); vec3 vp=-vViewPosition; vec3 px=dFdx(vp),py=dFdy(vp); vec3 r1=cross(py,normal),r2=cross(normal,px); float dt=dot(px,r1); vec3 gr=sign(dt)*(dFdx(h)*r1+dFdy(h)*r2); normal=normalize(abs(dt)*normal-gr); }')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
 float ao=vRg.a, lk=clamp(dot(vPr,vec3(.32,.5,.18))*1.05,.04,1.7); vec3 pr=vPr*min(1.,.80/max(.02,dot(vPr,vec3(.32,.5,.18)))); reflectedLight.indirectDiffuse=pr*diffuseColor.rgb*(.30+.70*ao); lk=min(lk,.85); reflectedLight.directDiffuse*=lk*(.45+.55*ao); reflectedLight.directSpecular*=lk; reflectedLight.indirectSpecular*=lk*ao;
 #if NUM_DIR_LIGHTS > 0
 { vec3 L=directionalLights[0].direction; float nl=dot(normal,L); reflectedLight.indirectDiffuse+=directionalLights[0].color*lk*RECIPROCAL_PI*diffuseColor.rgb*(max(0.,(nl+.5)/1.5)-max(0.,nl))*mix(vec3(.25),vec3(.75,.32,.26),vRg.g); }
 #endif`)
      .replace('#include <opaque_fragment>', 'float fr=pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.5); outgoingLight+=min(vPr,vec3(.9))*fr*.26*(.12+diffuseColor.rgb)*vRg.a; outgoingLight+=uGc*uGlow*(vRg.g*.55+fr*.5);\n#include <opaque_fragment>');
  }; m.customProgramCacheKey = () => 'bighand'; return m;
}
let geo = null, tex = null; export const loadHand = async () => { const [g, t] = await Promise.all([model('data/hand.json'), texture('img/fur.webp', { srgb: false, repeat: true })]); geo = g; tex = t; };
export class BigHand {
  constructor(i, sc = HSC[i]) {
    const F = FUR[i]; this.i = i; this.sc = sc; this.u = { uFurT: { value: tex }, uF1: { value: new T.Color(F[0]) }, uF2: { value: new T.Color(F[1]) }, uPd: { value: new T.Color(F[2]) }, uGlow: { value: 0 }, uGc: { value: new T.Color('#ffd98a') } }; this.root = new T.Group(); this.obj = clone(geo.scene); this.obj.scale.setScalar(sc); this.root.add(this.obj); this.n = {}; this.mat = fur(new T.MeshStandardMaterial({ vertexColors: true, roughness: .9 }), this.u); this.obj.traverse(o => { this.n[o.name] = o; if (o.isSkinnedMesh) { o.material = this.mat; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
    this.q = {}; for (const k in this.n) this.q[k] = this.n[k].quaternion.clone(); this.c = [0, 0, 0, 0]; this.to = [0, 0, 0, 0]; this.spd = 9; this.y = 0; this.yt = 0; this.tilt = 0; this.tt = 0; this.roll = 0; this.rt = 0; this.t = i * 1.7; this.press = 0; this.shake = 0; this.glow = 0; this.gt = 0; this.at = [0, 0, 0]; this.ry = 0; this.e = new T.Quaternion(); this.k = 1;
  }
  put(x, y, z, ry = 0) { this.at = [x, y, z]; this.ry = ry; return this; }
  // 얼마나 움켜쥘지 (0 활짝, 1 주먹). one을 주면 손가락마다
  curl(k, one) { this.to = one || [k, k, k, k]; return this; }
  tick(dt) {
    this.t += dt; const t = this.t, n = this.n; for (let i = 0; i < 4; i++) { const w = this.to[i]; this.c[i] = damp(this.c[i], w, this.spd * (1 - i * .06), dt); } this.y = damp(this.y, this.yt, 10, dt); this.tilt = damp(this.tilt, this.tt, 9, dt); this.roll = damp(this.roll, this.rt, 9, dt); this.press = damp(this.press, 0, 6, dt); this.shake = damp(this.shake, 0, 3.2, dt); this.glow = damp(this.glow, this.gt, 7, dt); this.u.uGlow.value = this.glow;
    const br = Math.sin(t * 1.3) * .5 + .5; for (let i = 0; i < 3; i++) { const c = this.c[i], id = (1 - Math.min(1, c * 3)) * (Math.sin(t * 1.1 + i * .9) * .03 + .03 + (Math.sin(t * .43 + i * 2.1) > .93 ? .16 * Math.abs(Math.sin(t * 9)) : 0)), a = -.01 + id + c * 1.42 + this.press * .05, b = id * .8 + c * 1.62, d = id * .6 + c * 1.18; n[`f${i}a`].quaternion.setFromAxisAngle(X_, a); n[`f${i}b`].quaternion.setFromAxisAngle(X_, b); n[`f${i}c`].quaternion.setFromAxisAngle(X_, d); if (c < .6) n[`f${i}a`].quaternion.premultiply(this.e.setFromAxisAngle(new T.Vector3(0, 1, 0), (1 - i) * -.05 * (1 - c))); }
    { const c = this.c[3], A = this.ax ||= new T.Vector3(.55, 0, .85).normalize(), B = this.bx ||= new T.Vector3(.62, -.22, .74).normalize(), id = (1 - c) * Math.sin(t * .9 + 4) * .04; n.tha.quaternion.setFromAxisAngle(A, id + c * 1.15); n.thb.quaternion.setFromAxisAngle(B, id + c * .95); n.thc.quaternion.setFromAxisAngle(B, c * .80); }
    n.wrist.quaternion.setFromAxisAngle(X_, this.tilt).multiply(this.e.setFromAxisAngle(Z_, this.roll)); const s = this.shake, j = k => Math.sin(t * 47 + k * 2.1) * s * .09; this.root.position.set(this.at[0] + j(0), this.at[1] + this.y - this.press * .10 + br * .015 + j(1), this.at[2] + j(2)); this.root.rotation.y = this.ry; const q = (1 + this.press * .03) * this.k, k = this.sc; this.obj.scale.set(k * q, k * (1 - this.press * .05) * this.k, k * q);
  }
  // 손바닥 위 자리(원래 자세의 좌표)를 지금 자세로
  seat(v, x, y, z) { return v.set(x, y + .62, z - 1.30).applyMatrix4(this.n.palm.matrixWorld); }
  gone() { this.root.removeFromParent(); this.obj.traverse(o => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); this.mat.dispose(); }
}
