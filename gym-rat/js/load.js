// 파일 불러오기: 진행률, 그림, 압축 풀기, 캐릭터 모델
import * as T from './lib/three.js';
import { GLTFLoader, unzlibSync } from './lib/three.js';

export const LOW = (navigator.deviceMemory && navigator.deviceMemory <= 3) || /[?#]low\b/.test(location.href);
const KB = { 'data/house.json': 2537, 'data/mouse.json': 1600, 'data/cat.json': 738, 'data/stuff.json': 1220, 'img/ta.webp': 1313, 'img/tb.webp': 818, 'img/decals.webp': 603, 'img/light.webp': 508, 'img/probe.png': 90, 'img/stuff.webp': 613, 'img/stuff_orm.webp': 75, 'data/fish.json': 918, 'img/fish.webp': 273, 'img/fish_orm.webp': 2, 'img/mouse_n.webp': 473, 'img/mouse_orm.webp': 82, 'img/mouth.webp': 133, 'img/mouth_n.webp': 158, 'img/eye.webp': 34 };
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
