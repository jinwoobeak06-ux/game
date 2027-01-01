// 땅굴: 자유롭게 파고, 무너지고, 메워지는 땅속 한 층
import * as T from './lib/three.js';
import { PR, PROBE, lit } from './world.js';
import { HW, HD, NAME, COLOR } from './plan.js';
import { S, X0, Z0, NX, NZ, CH, TOP, FL } from './tun.js';
export class DigView {
  constructor(world, tun) {
    this.tn = tun; this.rocks = tun.rocks; this.g = new T.Group(); this.g.visible = false; this.ch = {};
    const U = { tA: { value: world.arr.B }, uExp: world.u.uExp, ...PR }; this.U = U;
    const mk = (tint, lay, k) => new T.ShaderMaterial({ uniforms: { ...U, uT: { value: new T.Color(tint) }, uL: { value: lay }, uK: { value: k } }, vertexShader: `varying vec3 vP,vN,vI; ${PROBE}\n void main(){ vec4 w=modelMatrix*vec4(position,1.);\n#ifdef USE_INSTANCING\n w=modelMatrix*instanceMatrix*vec4(position,1.); vN=normalize(mat3(instanceMatrix)*normal);\n#else\n vN=normal;\n#endif\n vP=w.xyz; vI=probe(w.xyz-vec3(0.,.6,0.),vN); gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `precision highp sampler2DArray; varying vec3 vP,vN,vI; uniform sampler2DArray tA; uniform vec3 uT; uniform float uL,uExp,uK; ${PROBE}\n void main(){ vec3 n=normalize(vN); vec2 u=abs(n.y)>.6?vP.xz:abs(n.x)>abs(n.z)?vP.zy:vP.xy; vec3 t=texture(tA,vec3(u/4.6,uL)).rgb*uT; vec3 l=probe(vP,n); float ao=uK<.5?smoothstep(-2.1,-1.2,vP.y)*.6+.4:1.; float rim=uK<.5?smoothstep(-.75,-.44,vP.y)*.5:0.; vec3 c=t*l*(ao+rim); gl_FragColor=vec4(c*uExp,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
    this.mTop = mk('#8a6248', 10, 1); this.mWall = mk('#ffd9ae', 10, 0); this.mRock = mk('#cfc6bd', 11, 1);
    const fl = new T.Mesh(new T.PlaneGeometry(NX * S, NZ * S).rotateX(-Math.PI / 2), mk('#f2c794', 10, 1)); fl.position.set(X0 + NX * S / 2, FL, Z0 + NZ * S / 2); this.g.add(fl);
    const rg = new T.IcosahedronGeometry(1, 2), p = rg.attributes.position, v = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + .13 * Math.sin(v.x * 5 + 1) * Math.cos(v.z * 4) + .08 * Math.sin(v.y * 7); p.setXYZ(i, v.x * k, v.y * k, v.z * k); } rg.computeVertexNormals();
    const im = new T.InstancedMesh(rg, this.mRock, this.rocks.length), M = new T.Matrix4(), q = new T.Quaternion(); this.rocks.forEach((o, i) => im.setMatrixAt(i, M.compose(v.set(o.x, -1.5, o.z), q.setFromEuler(new T.Euler(o.a, o.a * 2, 0)), new T.Vector3(o.r, 1.25, o.r * .92)))); im.computeBoundingSphere(); this.g.add(im);
    this.plan(world); this.loot();
  }
  // 흙 속에 묻힌 잡동사니: 파다 보면 나온다
  loot() {
    const r = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(4711), M = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3(), mk = (g, c, n, sc, tilt) => { const m = new T.InstancedMesh(g, lit(new T.MeshStandardMaterial({ color: c, roughness: .55 }), { rim: .1 }), n); for (let i = 0; i < n; i++) { const s = sc * (.8 + r() * .5); m.setMatrixAt(i, M.compose(v.set(3 + r() * (HW - 6), FL + .06, 2 + r() * (HD - 4)), q.setFromEuler(new T.Euler((r() - .5) * tilt, r() * 6, (r() - .5) * tilt)), new T.Vector3(s, s, s))); } m.computeBoundingSphere(); this.g.add(m); };
    mk(new T.CylinderGeometry(.26, .26, .07, 18), '#ffc93a', 46, 1, .5); mk(new T.SphereGeometry(.17, 14, 10), '#5fb8e8', 26, 1, 0); mk(new T.TorusGeometry(.17, .06, 8, 18).rotateX(Math.PI / 2), '#ff7f96', 26, 1, .6); const b = new T.CapsuleGeometry(.07, .5, 4, 8).rotateZ(Math.PI / 2); mk(b, '#fff3dc', 40, 1.1, .3); mk(new T.IcosahedronGeometry(.16, 0), '#b9a38c', 150, 1, 2);
    const w = new T.CatmullRomCurve3([[-.5, 0, 0], [-.2, .1, .14], [.1, 0, -.1], [.4, .12, .1], [.62, 0, 0]].map(a => new T.Vector3(...a))); mk(new T.TubeGeometry(w, 14, .07, 7), '#ff9f9f', 30, 1, 0);
  }
  // 위쪽 집의 벽을 분필선처럼 보여 준다
  plan(W) {
    const P = [], I = []; const q = (x0, z0, x1, z1) => { const n = P.length / 3; P.push(x0, TOP + .03, z0, x1, TOP + .03, z0, x1, TOP + .03, z1, x0, TOP + .03, z1); I.push(n, n + 2, n + 1, n, n + 3, n + 2); };
    for (const c of W.h.col) if (c[7] === 'wall' && c[2] === 0 && c[5] > 9 && c[1] > -2) q(c[1], c[3], c[4], c[6]); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); const TINT = { L: '#ffb95e', V: '#d8ffe8', K: '#8fe0b0', H: '#ff7a4a', E: '#ffd9a0', T: '#6fd8ff', B: '#c98aff', C: '#ff9fc0', Q: '#ffb070', G: '#7f9cff', P: '#6fe0d0', U: '#ffe9a0' }; for (const k in TINT) { const b = W.h.bounds[k]; if (!b) continue; const f = new T.Mesh(new T.PlaneGeometry(b[2] - b[0], b[3] - b[1]).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: TINT[k], transparent: true, opacity: .075, depthWrite: false, toneMapped: false })); f.position.set((b[0] + b[2]) / 2, TOP + .02, (b[1] + b[3]) / 2); f.renderOrder = 1; this.g.add(f); }
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: '#ffe9c4', transparent: true, opacity: .30, depthWrite: false, toneMapped: false })); m.renderOrder = 2; this.g.add(m);
    for (const [k, n] of Object.entries(NAME)) { const b = W.h.bounds[k], cv = document.createElement('canvas'); cv.width = 512; cv.height = 192; const x = cv.getContext('2d'); x.font = '130px "Black Han Sans"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ffe9c4'; x.fillText(n, 256, 100); const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; const s = new T.Mesh(new T.PlaneGeometry(8, 3).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: t, transparent: true, opacity: .34, depthWrite: false, toneMapped: false })); s.position.set((b[0] + b[2]) / 2, TOP + .04, (b[1] + b[3]) / 2); s.renderOrder = 2; this.g.add(s); (this.names ||= []).push([cv, x, n, t]); }
  }
  relabel() { for (const [cv, x, n, t] of this.names) { x.clearRect(0, 0, 512, 192); x.font = '130px "Black Han Sans"'; x.fillText(n, 256, 100); t.needsUpdate = true; } }
  // 바뀐 구역만 다시 만든다
  update(max = 3) { let n = 0; const q = this.tn.dirty; for (const k of q) { if (n++ >= max) break; q.delete(k); this.build((k / 100) | 0, k % 100); } }
  build(ci, cj) {
    const i0 = ci * CH, j0 = cj * CH; if (i0 >= NX - 1 || j0 >= NZ - 1) return; const P = [], I = [], W = [], WN = [], WI = [], d = this.tn.d;
    for (let j = j0; j < Math.min(NZ - 1, j0 + CH); j++) for (let i = i0; i < Math.min(NX - 1, i0 + CH); i++) {
      const k = j * NX + i, v = [d[k], d[k + 1], d[k + NX + 1], d[k + NX]], x = X0 + i * S, z = Z0 + j * S, c = [[x, z], [x + S, z], [x + S, z + S], [x, z + S]], q = [];
      if (v[0] < 128 && v[1] < 128 && v[2] < 128 && v[3] < 128) { const b = P.length / 3; for (const [a, e] of c) P.push(a, TOP, e); I.push(b, b + 2, b + 1, b, b + 3, b + 2); continue; }
      for (let a = 0; a < 4; a++) { const b = (a + 1) & 3; if (v[a] < 128) q.push([c[a][0], c[a][1], 0]); if (v[a] < 128 !== v[b] < 128) { const t = (128 - v[a]) / (v[b] - v[a]); q.push([c[a][0] + (c[b][0] - c[a][0]) * t, c[a][1] + (c[b][1] - c[a][1]) * t, v[a] < 128 ? 1 : 2]); } } if (q.length < 3) continue;
      const b = P.length / 3; for (const e of q) P.push(e[0], TOP, e[1]); for (let a = 1; a < q.length - 1; a++) I.push(b, b + a + 1, b + a);
      for (let a = 0; a < q.length; a++) { const e = q[a], f = q[(a + 1) % q.length]; if (e[2] === 1 && f[2] === 2) { const w = W.length / 3; for (const o of [e, f]) { const g = 1.2, nx = this.tn.at(o[0] + g, o[1]) - this.tn.at(o[0] - g, o[1]), nz = this.tn.at(o[0], o[1] + g) - this.tn.at(o[0], o[1] - g), l = Math.hypot(nx, nz) || 1; for (const y of [TOP, FL]) { W.push(o[0], y, o[1]); WN.push(nx / l, 0, nz / l); } } WI.push(w, w + 1, w + 2, w + 2, w + 1, w + 3); } }
    }
    const id = ci * 100 + cj, o = this.ch[id] ||= [0, 1].map(a => { const m = new T.Mesh(new T.BufferGeometry(), a ? this.mWall : this.mTop); if (a) this.mWall.side = T.DoubleSide; this.g.add(m); return m; });
    [[P, null, I], [W, WN, WI]].forEach(([p, n, ix], a) => { const g = o[a].geometry; g.dispose(); const h = new T.BufferGeometry(); h.setAttribute('position', new T.Float32BufferAttribute(p, 3)); if (!n) { n = new Array(p.length).fill(0); for (let e = 1; e < n.length; e += 3) n[e] = 1; } h.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); h.setIndex(ix); if (p.length) h.computeBoundingSphere(); else h.boundingSphere = new T.Sphere(new T.Vector3(), 0); o[a].geometry = h; o[a].visible = p.length > 0; });
  }
}
