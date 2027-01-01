// 파일 불러오기: 진행률, 그림, 압축 풀기, 캐릭터 모델
import * as T from './lib/three.js';
import { GLTFLoader, unzlibSync } from './lib/three.js';

export const LOW = (navigator.deviceMemory && navigator.deviceMemory <= 3) || /[?#]low\b/.test(location.href);
const KB = { 'data/house.json': 3607, 'data/mouse.json': 1599, 'img/ta.webp': 1306, 'data/stuff.json': 1219, 'data/fish.json': 1041, 'img/croc_n.webp': 1038, 'data/loot.json': 940, 'img/loot.webp': 831, 'img/tb.webp': 817, 'data/croc.json': 758, 'img/light.webp': 670, 'img/decals.webp': 643, 'data/hide.json': 614, 'img/stuff.webp': 612, 'img/croc.webp': 495, 'img/mouse_n.webp': 472, 'img/hdec.webp': 472, 'data/thief.json': 458, 'img/hlight.webp': 249, 'img/fish/flatfish_n.webp': 225, 'img/mouse_kitchen.webp': 223, 'img/cat/n.webp': 211, 'img/croc_orm.webp': 164, 'img/mouth_n.webp': 158, 'img/mouth.webp': 132, 'img/fish/bream_n.webp': 132, 'img/fish/flatfish.webp': 127, 'img/fish.webp': 125, 'img/fish/bream.webp': 103, 'img/cat/cheese.webp': 98, 'data/hand.json': 97, 'img/fish/tuna_n.webp': 89, 'img/loot_orm.webp': 83, 'img/mouse_orm.webp': 82, 'img/probe.png': 81, 'img/stuff_orm.webp': 75, 'img/cat/siamese.webp': 74, 'img/cat/tuxedo.webp': 68, 'img/cat/sack.webp': 62, 'data/sack.json': 56, 'img/fish/tuna.webp': 53, 'img/fur.webp': 47, 'img/eye.webp': 33, 'img/cat/orm.webp': 24, 'img/fish/flatfish_m.webp': 21, 'img/fish/bream_m.webp': 19, 'img/hprobe.png': 13, 'img/fish/tuna_m.webp': 13 };
const prog = new Map(); let onProg = null;
export function progress(fn) { onProg = fn; }
const tick = (u, v) => { prog.set(u, v); if (!onProg) return; let a = 0, b = 0; for (const k in KB) { b += KB[k]; a += KB[k] * (prog.get(k) || 0); } onProg(a / b); };

async function bytes(url) {
  const r = await fetch(url + (window.__v || '')); if (!r.ok) throw new Error(url + ' ' + r.status);
  if (!r.body?.getReader) { const b = new Uint8Array(await r.arrayBuffer()); tick(url, 1); return b; }
  const rd = r.body.getReader(), parts = []; let n = 0; const tot = (KB[url] || 100) * 1024;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; tick(url, Math.min(.98, n / tot)); }
  const a = new Uint8Array(n); let o = 0; for (const p of parts) { a.set(p, o); o += p.length; } tick(url, 1); return a;
}
export const json = async url => JSON.parse(new TextDecoder().decode(await bytes(url)));
export const buffer = async url => (await bytes(url)).buffer;

export async function picture(url, half = false) {
  const b = new Blob([await bytes(url)], { type: url.endsWith('.png') ? 'image/png' : 'image/webp' });
  if (window.createImageBitmap) try { const im = await createImageBitmap(b, { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); if (!half || !LOW) return im; const sm = await createImageBitmap(im, { resizeWidth: im.width >> 1, resizeHeight: im.height >> 1, resizeQuality: 'high' }); im.close?.(); return sm; } catch { /* 옛 브라우저 */ }
  const i = new Image(); i.src = URL.createObjectURL(b); await i.decode(); return i;
}
const memo = new Map(); export const once = (k, f) => { if (!memo.has(k)) memo.set(k, f().catch(e => { memo.delete(k); throw e; })); return memo.get(k); };
export const forget = k => { memo.delete(k); };
export function texture(url, { srgb = true, repeat = false, mips = true, aniso = 4, flip = false, half = false } = {}) {
  return once('t' + url, async () => { const t = new T.Texture(await picture(url, half)); t.flipY = flip; if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso; if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; if (!mips) { t.generateMipmaps = false; t.minFilter = T.LinearFilter; } t.needsUpdate = true; return t; });
}
// 한 장에 모인 무늬를 층으로 나눠 GPU 배열로
export async function layers(url, cols, n, size) {
  const im = await picture(url), s = im.width / cols, out = LOW ? size / 2 : size, cv = document.createElement('canvas'); cv.width = cv.height = out; const x = cv.getContext('2d', { willReadFrequently: true }), d = new Uint8Array(out * out * 4 * n);
  for (let i = 0; i < n; i++) { x.drawImage(im, (i % cols) * s, Math.floor(i / cols) * s, s, s, 0, 0, out, out); d.set(x.getImageData(0, 0, out, out).data, i * out * out * 4); }
  im.close?.(); const t = new T.DataArrayTexture(d, out, out, n); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = LOW ? 2 : 8; t.needsUpdate = true; return t;
}
export function b64(s) { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s); const q = atob(s), a = new Uint8Array(q.length); for (let i = 0; i < q.length; i++) a[i] = q.charCodeAt(i); return a; }
export const unpack = s => { const a = unzlibSync(b64(s)); return a.byteOffset % 4 ? a.slice().buffer : a.buffer.slice(a.byteOffset, a.byteOffset + a.byteLength); };

const gl = new GLTFLoader();
export const model = url => once('m' + url, async () => { const j = await json(url), b = j.z ? new Uint8Array(unpack(j.z)) : b64(j.glb); return new Promise((ok, no) => gl.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '', g => ok({ scene: g.scene, animations: g.animations, meta: j.meta || {} }), no)); });

// 모델 하나에 든 여러 물건을 이름 → 모양으로 나눈다
function plain(mesh) {
  mesh.updateWorldMatrix(true, false); const g = mesh.geometry, p = g.attributes.position, out = new Float32Array(p.count * 3), v = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld); out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z; }
  const q = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(out, 3)); const n = g.attributes.normal, nn = new Float32Array(n.count * 3); for (let i = 0; i < n.count; i++) { nn[i * 3] = n.getX(i); nn[i * 3 + 1] = n.getY(i); nn[i * 3 + 2] = n.getZ(i); } q.setAttribute('normal', new T.BufferAttribute(nn, 3)); const u = g.attributes.uv, uu = new Float32Array(u.count * 2); for (let i = 0; i < u.count; i++) { uu[i * 2] = u.getX(i); uu[i * 2 + 1] = u.getY(i); } q.setAttribute('uv', new T.BufferAttribute(uu, 2)); q.setIndex(g.index); q.computeBoundingBox(); q.computeBoundingSphere(); return q;
}
export function pieces(g) { const R = {}; g.scene.updateMatrixWorld(true); g.scene.traverse(o => { if (!o.isMesh) return; let k = o; while (k && !(k.name in g.meta)) k = k.parent; R[(k || o).name] = plain(o); }); return R; }
