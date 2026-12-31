// 먼지·별·색종이·음표 같은 입자
import * as T from './lib/three.js';
const N = 520;

function atlas() {
  const S = 64, c = document.createElement('canvas'); c.width = S * 4; c.height = S * 3; const g = c.getContext('2d');
  const at = (i, f) => { g.save(); g.translate((i % 4) * S + S / 2, (i >> 2) * S + S / 2); f(); g.restore(); };
  at(0, () => { const r = g.createRadialGradient(0, 0, 2, 0, 0, 29); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.6, 'rgba(255,255,255,.75)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(-32, -32, 64, 64); });
  at(1, () => { g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 12 : 28; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); });
  at(2, () => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -27); g.bezierCurveTo(9, -8, 18, 2, 18, 11); g.arc(0, 11, 18, 0, Math.PI); g.bezierCurveTo(-18, 2, -9, -8, 0, -27); g.fill(); });
  at(3, () => { g.fillStyle = '#fff'; g.fillRect(-24, -10, 48, 20); });
  at(4, () => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, 24); g.bezierCurveTo(-38, -4, -18, -30, 0, -11); g.bezierCurveTo(18, -30, 38, -4, 0, 24); g.fill(); });
  at(5, () => { g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 23, 0, 7); g.stroke(); });
  at(6, () => { const r = g.createRadialGradient(0, 0, 0, 0, 0, 30); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(-32, -32, 64, 64); });
  at(7, () => { g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 6 : 28; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); });
  at(8, () => { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-9, 17, 10, 7.5, -.4, 0, 7); g.fill(); g.fillRect(-2, -22, 5, 39); g.beginPath(); g.moveTo(1, -24); g.quadraticCurveTo(24, -14, 13, 6); g.quadraticCurveTo(14, -8, 1, -9); g.fill(); });
  at(9, () => { g.fillStyle = '#fff'; g.font = '900 54px "Black Han Sans",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Z', 0, 3); });
  at(10, () => { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 9, 14, 17, 0, 0, 7); g.fill(); for (const [x, y] of [[-15, -11], [-5, -20], [6, -20], [16, -11]]) { g.beginPath(); g.ellipse(x, y, 5, 7, 0, 0, 7); g.fill(); } });
  at(11, () => { g.strokeStyle = '#fff'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(-20, 0); g.lineTo(20, 0); g.stroke(); });
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.flipY = false; return t;
}
export const K = { puff: 0, star: 1, drop: 2, chip: 3, heart: 4, ring: 5, glow: 6, spark: 7, note: 8, z: 9, foot: 10, line: 11 };

export class Particles {
  constructor(scene) {
    this.p = []; this.i = 0; const g = new T.BufferGeometry(); this.pos = new Float32Array(N * 3); this.col = new Float32Array(N * 4); this.dat = new Float32Array(N * 3);
    g.setAttribute('position', new T.BufferAttribute(this.pos, 3)); g.setAttribute('col', new T.BufferAttribute(this.col, 4)); g.setAttribute('dat', new T.BufferAttribute(this.dat, 3)); g.boundingSphere = new T.Sphere(new T.Vector3(), 1e4);
    for (let i = 0; i < N; i++) this.p.push({ l: 0 });
    this.u = { map: { value: atlas() }, k: { value: 800 } };
    this.m = new T.Points(g, new T.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: `attribute vec4 col; attribute vec3 dat; varying vec4 vc; varying vec2 vd; uniform float k; void main(){ vc=col; vd=dat.yz; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=dat.x*k/-m.z; }`,
      fragmentShader: `uniform sampler2D map; varying vec4 vc; varying vec2 vd; void main(){ vec2 p=gl_PointCoord-.5; float s=sin(vd.x),c=cos(vd.x); p=mat2(c,-s,s,c)*p; if(max(abs(p.x),abs(p.y))>.5) discard; float i=floor(vd.y+.5); vec2 uv=(vec2(mod(i,4.),floor(i/4.))+p+.5)/vec2(4.,3.); vec4 t=texture2D(map,uv); gl_FragColor=vec4(vc.rgb,vc.a*t.a); if(gl_FragColor.a<.02) discard; #include <colorspace_fragment>
      }`.replace('#include', '\n#include') })); this.m.frustumCulled = false; this.m.renderOrder = 20; scene.add(this.m);
  }
  add(x, y, z, o) { const q = this.p[this.i = (this.i + 1) % N]; Object.assign(q, { x, y, z, vx: 0, vy: 0, vz: 0, g: 0, dr: 1, s0: .3, s1: .3, a: 1, r: 0, vr: 0, k: 0, c: '#fff', L: .6, fy: 0 }, o); q.l = q.L; const c = C(q.c); q.R = c.r; q.G = c.g; q.B = c.b; }
  burst(n, x, y, z, f) { for (let i = 0; i < n; i++) this.add(x, y, z, f(i / n, Math.random)); }
  update(dt) {
    const { pos, col, dat } = this;
    for (let i = 0; i < N; i++) {
      const q = this.p[i]; if (q.l <= 0) { dat[i * 3] = 0; col[i * 4 + 3] = 0; continue; } q.l -= dt; const u = 1 - Math.max(0, q.l) / q.L, d = Math.pow(q.dr, dt * 60);
      q.vx *= d; q.vy = q.vy * d - q.g * dt; q.vz *= d; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.r += q.vr * dt; if (q.y < q.fy + .03 && q.g) { q.y = q.fy + .03; q.vy *= -.3; q.vx *= .7; q.vz *= .7; }
      pos[i * 3] = q.x; pos[i * 3 + 1] = q.y; pos[i * 3 + 2] = q.z; col[i * 4] = q.R; col[i * 4 + 1] = q.G; col[i * 4 + 2] = q.B; col[i * 4 + 3] = q.a * (u < .1 ? u * 10 : 1 - Math.pow(u, 2.5)); dat[i * 3] = q.s0 + (q.s1 - q.s0) * u; dat[i * 3 + 1] = q.r; dat[i * 3 + 2] = q.k;
    }
    const a = this.m.geometry.attributes; a.position.needsUpdate = a.col.needsUpdate = a.dat.needsUpdate = true;
  }
  clear() { for (const q of this.p) q.l = 0; }
}
const cc = {}; const C = h => cc[h] || (cc[h] = new T.Color(h).convertLinearToSRGB().convertSRGBToLinear());

// 휘두른 자국: 손끝이 지나간 길을 카메라 쪽으로 펼친 띠에 발톱 자국 세 줄로 그린다
const SH = 12, SS = 4;
export class Slash {
  constructor() {
    const R = this.R = (SH - 1) * SS + 1, g = new T.BufferGeometry(), ix = [], uv = new Float32Array(R * 2); this.P = new Float32Array(R * 6); this.A = new Float32Array(R * 2); this.C = new Float32Array(R * 3); this.h = []; for (let i = 0; i < R; i++) uv[i * 2 + 1] = 1;
    for (let i = 0; i < R - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    g.setAttribute('position', new T.BufferAttribute(this.P, 3)); g.setAttribute('al', new T.BufferAttribute(this.A, 1)); g.setAttribute('e', new T.BufferAttribute(uv, 1)); g.setIndex(ix);
    this.m = new T.Mesh(g, Slash.mat ||= new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: 'attribute float al,e; varying vec2 v; void main(){ v=vec2(al,e); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 v; float c(float x){ float w=.030+.075*v.x; float d=(v.y-x)/w; return exp(-d*d); } void main(){ float s=max(max(c(.18),c(.5)),c(.82)),f=smoothstep(0.,.25,v.y)*smoothstep(1.,.75,v.y); float a=min(1.,v.x)*(.95*s+.30*f); if(a<.01) discard; gl_FragColor=vec4(mix(vec3(1.,.72,.36),vec3(1.,.99,.94),clamp(s*1.2*v.x+.15,0.,1.)),a); }` })); this.m.frustumCulled = false; this.m.renderOrder = 18; this.m.visible = false;
  }
  // on이면 손끝 자리 p를 새로 적는다. eye: 카메라, w: 띠 반폭, k: 진하기
  step(t, on, p, eye, w = .6, k = 1, life = .17) {
    const h = this.h; while (h.length && (t - h[h.length - 1].t > life || h[h.length - 1].t > t)) h.pop(); if (on) { const q = h.length >= SH ? h.pop() : { p: new Float32Array(3) }; q.t = t; p.toArray(q.p); h.unshift(q); this.k = k; this.w = w; }
    const n = h.length; this.m.visible = n > 1; if (n < 2) return; const { P, A, R, C } = this;
    for (let i = 0; i < R; i++) { const f = Math.min(i / SS, n - 1), a = Math.min(n - 2, Math.floor(f)), u = f - a, q0 = h[Math.max(0, a - 1)].p, q1 = h[a].p, q2 = h[a + 1].p, q3 = h[Math.min(n - 1, a + 2)].p, w0 = u * (-.5 + u * (1 - .5 * u)), w1 = 1 + u * u * (1.5 * u - 2.5), w2 = u * (.5 + u * (2 - 1.5 * u)), w3 = u * u * (.5 * u - .5); for (let c = 0; c < 3; c++) C[i * 3 + c] = q0[c] * w0 + q1[c] * w1 + q2[c] * w2 + q3[c] * w3; A[i * 2] = A[i * 2 + 1] = Math.max(0, 1 - (t - (h[a].t + (h[a + 1].t - h[a].t) * u)) / life) ** 1.2 * this.k * Math.max(0, 1 - f / (n - 1)) ** .5 * Math.min(1, .25 + i / 5); }
    let sx = 0, sy = 1, sz = 0;
    for (let i = 0; i < R; i++) {
      const a = Math.max(0, i - 1) * 3, b = Math.min(R - 1, i + 1) * 3, o = i * 3, tx = C[a] - C[b], ty = C[a + 1] - C[b + 1], tz = C[a + 2] - C[b + 2], ex = eye.x - C[o], ey = eye.y - C[o + 1], ez = eye.z - C[o + 2]; let x = ty * ez - tz * ey, y = tz * ex - tx * ez, z = tx * ey - ty * ex; const l = Math.hypot(x, y, z); if (l > 1e-4) { sx = x / l; sy = y / l; sz = z / l; } const W = this.w * (.35 + .65 * Math.min(1, A[i * 2] / (this.k || 1)));
      P[i * 6] = C[o] - sx * W; P[i * 6 + 1] = C[o + 1] - sy * W; P[i * 6 + 2] = C[o + 2] - sz * W; P[i * 6 + 3] = C[o] + sx * W; P[i * 6 + 4] = C[o + 1] + sy * W; P[i * 6 + 5] = C[o + 2] + sz * W;
    }
    const at = this.m.geometry.attributes; at.position.needsUpdate = at.al.needsUpdate = true;
  }
}
