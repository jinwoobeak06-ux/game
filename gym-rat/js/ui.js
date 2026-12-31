// 화면 위에 그리는 것들: 말풍선, 표시, 지도, 창
import { clamp, hyp, DEN } from './phys.js';
import { S, X0, Z0, NX, NZ } from './tun.js';
export const $ = id => document.getElementById(id);
export const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h !== undefined) e.innerHTML = h; return e; };
export const face = k => `<img src="img/ui/f_${k}.webp" alt="">`, PAW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 11c4 0 7 4 7 7 0 4-4 3-7 3s-7 1-7-3c0-3 3-7 7-7zM4 8a2 2.500 0 1 1 .1 0zM9.500 5a2 2.500 0 1 1 .1 0zM15 5a2 2.500 0 1 1 .1 0zM20 8a2 2.500 0 1 1 .1 0z"/></svg>';
const COL = { L: '#e9bd86', K: '#e6ddd0', H: '#d99a62', T: '#a9d8d2', B: '#e2b1b9', G: '#a7adb8', U: '#d6d0c2', D: '#8a5a34' }, NAME = { L: '거실', K: '주방', H: '복도', T: '욕실', B: '침실', G: '헬스장', U: '세탁실' };
const Q = 8, OX = 18, OZ = 2;         // 지도 칸: 1단위 = 8점

// 캔버스에 생선 모양 길을 낸다 (가운데 x,y, 반너비 w, 머리는 왼쪽)
export function fishPath(g, x, y, w) { const k = w / 15; g.beginPath(); const p = (a, b) => [x + (a - 15.5) * k, y + (b - 11.3) * k]; g.moveTo(...p(1, 11.5)); g.bezierCurveTo(...p(6, 2.5), ...p(16, 2), ...p(22.5, 9)); g.lineTo(...p(30, 3)); g.quadraticCurveTo(...p(32, 11), ...p(30, 19.5)); g.lineTo(...p(22.5, 13.5)); g.bezierCurveTo(...p(16, 20.5), ...p(6, 20.5), ...p(1, 11.5)); g.closePath(); }

export class UI {
  constructor(view) { this.v = view; this.L = $('layer'); this.bb = new Map(); this.mk = new Map(); this.tx = []; this.said = {}; view.pop = (t, x, y, z, s) => this.text(t, x, y, z, s); }
  // 쥐나 고양이 머리 위 말풍선
  bubble(key, text, at, { mad = false, cat = false, t = 2.2 } = {}) { let b = this.bb.get(key); if (b) b.e.remove(); const e = el('div', 'bb' + (mad ? ' mad' : cat ? ' cat' : '')), s = el('span'); s.textContent = text; e.append(s); this.L.append(e); b = { e, at, t }; this.bb.set(key, b); }
  text(t, x, y, z, s = 1) { const e = el('div', 'tx'), q = el('span'); q.textContent = t; q.style.fontSize = Math.round(30 * s) + 'px'; e.append(q); this.L.append(e); this.tx.push({ e, x, y, z, t: .9 }); if (this.tx.length > 7) this.tx.shift().e.remove(); }
  say(t, c = '') { const s = $('say'); s.className = ''; s.textContent = t; void s.offsetWidth; s.className = 'on ' + c; }
  // 안내 한 줄. key가 있으면 한 번만
  tip(t, sec = 4, key) { if (key) { if (this.said[key]) return; this.said[key] = 1; } const e = $('tip'); e.innerHTML = t; e.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => e.classList.remove('on'), sec * 1000); }
  // 매 프레임: 표시들을 화면 자리로
  frame(dt) {
    const v = this.v, W = v.W, H = v.H; for (const [k, b] of this.bb) { b.t -= dt; const p = b.at(); if (b.t <= 0 || !p) { b.e.remove(); this.bb.delete(k); continue; } const q = v.proj(p[0], p[1], p[2]); let x = q.x, y = q.y; if (q.back) { b.e.style.opacity = 0; continue; } const w = Math.min(W / 2, b.e.firstChild.offsetWidth / 2 + 6); x = clamp(x, w, W - w); y = clamp(y, 150, H - 150); b.e.style.opacity = 1; b.e.style.transform = `translate(${x | 0}px,${y | 0}px)`; }
    for (let i = this.tx.length - 1; i >= 0; i--) { const t = this.tx[i]; t.t -= dt; if (t.t <= 0) { t.e.remove(); this.tx.splice(i, 1); continue; } const q = v.proj(t.x, t.y, t.z); t.e.style.opacity = q.back ? 0 : 1; t.e.style.transform = `translate(${clamp(q.x, 60, W - 60) | 0}px,${clamp(q.y, 120, H - 120) | 0}px)`; }
  }
  // 월드 표시. list: [key, 종류, x,y,z, 글, 그림]
  marks(list) {
    const v = this.v, W = v.W, H = v.H, keep = new Set(); for (const [k, c, x, y, z, t, ic] of list) {
      keep.add(k); let m = this.mk.get(k); if (!m) { const e = el('div', 'mk ' + c, `<div><span></span><b><i></i></b></div>`); this.L.append(e); m = { e, s: e.querySelector('span'), i: e.querySelector('i'), c }; this.mk.set(k, m); } if (m.c !== c) { m.e.className = 'mk ' + c; m.c = c; } if (m.ic !== ic) { m.ic = ic; m.i.innerHTML = ic; } if (m.t !== t) { m.t = t; m.s.textContent = t; }
      const q = v.proj(x, y, z); let X = q.x, Y = q.y; if (q.back) { X = W - X; Y = H; } const px = 30, top = 175, bot = H - 60; const out = q.back || X < px || X > W - px || Y < top || Y > bot; if (out) { const dx = X - W / 2, dy = Y - H / 2, s = Math.min((W / 2 - px) / Math.abs(dx || 1), (dy < 0 ? H / 2 - top : bot - H / 2) / Math.abs(dy || 1)); X = W / 2 + dx * s; Y = H / 2 + dy * s; } m.e.style.opacity = out ? .8 : 1; m.e.style.transform = `translate(${X | 0}px,${Y | 0}px)`;
    } for (const [k, m] of this.mk) if (!keep.has(k)) { m.e.remove(); this.mk.delete(k); }
  }
  clear() { for (const m of [this.bb, this.mk]) { for (const b of m.values()) b.e.remove(); m.clear(); } for (const t of this.tx) t.e.remove(); this.tx.length = 0; $('tip').classList.remove('on'); }

  // ── 지도
  plan(W) {
    const c = this.base = document.createElement('canvas'); c.width = (92 + OX + 6) * Q; c.height = (66 + OZ * 2) * Q; const g = c.getContext('2d'); g.scale(Q, Q); g.translate(OX, OZ); g.fillStyle = '#3a2418'; g.fillRect(-OX, -OZ, 200, 100); g.fillStyle = COL.D; g.beginPath(); g.ellipse(-9.5, 52, 7.6, 8.6, 0, 0, 7); g.fill(); g.fillRect(-4, 51, 5, 2); g.fillRect(-4, 55.6, 5, 2.2);
    for (const k in COL) { const b = W.house.bounds[k]; if (!b || k === 'D') continue; g.fillStyle = COL[k]; g.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]); } g.fillStyle = 'rgba(42,21,32,.20)'; for (const o of W.ph.all) { if (!o.s || o.x0 < 0 || o.y0 > 1.8 || o.y1 < .5 || o.tag === 'wall' || o.tag === 'flap') continue; if (o.k === 'c') { g.beginPath(); g.arc(o.x, o.z, o.r, 0, 7); g.fill(); } else g.fillRect(o.x0, o.z0, o.x1 - o.x0, o.z1 - o.z0); }
    g.fillStyle = '#3a2418'; for (const o of W.ph.all) if (o.tag === 'wall' && o.y0 < .1 && o.y1 > 9 && o.k === 'b') g.fillRect(o.x0, o.z0, o.x1 - o.x0, o.z1 - o.z0); g.fillStyle = '#7ec46a'; g.fillRect(93, 24, 6, 15); g.fillStyle = '#ee3a2e'; g.fillRect(91.6, 30.3, 1.6, 2.4); this.tc = document.createElement('canvas'); this.tc.width = NX; this.tc.height = NZ; this.tv = -1;
  }
  tun(T) { if (this.tv === T.ver) return; this.tv = T.ver; const g = this.tc.getContext('2d'), im = g.createImageData(NX, NZ); for (let i = 0; i < T.d.length; i++) if (T.d[i] >= 128) { im.data[i * 4] = 92; im.data[i * 4 + 1] = 48; im.data[i * 4 + 2] = 20; im.data[i * 4 + 3] = 190; } g.putImageData(im, 0, 0); }
  // 지도 위 표시. s: 1단위가 몇 점인지
  dots(g, G, me, k, rot = 0) {
    this.tun(G.tun); g.imageSmoothingEnabled = true; g.drawImage(this.tc, X0 - S / 2, Z0 - S / 2, NX * S, NZ * S); const up = (x, z, f) => { g.save(); g.translate(x, z); g.rotate(-rot); g.scale(k, k); f(); g.restore(); };
    for (const h of G.holes) { g.fillStyle = h.st ? '#7a6a5a' : '#1d0f08'; g.beginPath(); g.arc(h.x, h.z, .8 + .3 * k, 0, 7); g.fill(); } for (const h of G.cheese) if (h.st !== 4 || k > .5) up(h.x, h.z, () => { g.fillStyle = h.st === 4 ? '#2fc79c' : h.st === 1 ? '#fff' : '#ffcf2e'; g.strokeStyle = '#2a1520'; g.lineWidth = .5; fishPath(g, 0, 0, 2.7); g.fill(); g.stroke(); g.fillStyle = '#2a1520'; g.beginPath(); g.arc(-1.4, -.25, .34, 0, 7); g.fill(); });
    for (const [id, c] of G.cats) { if (c.out) continue; const mine = c === me; up(c.x, c.z, () => { g.rotate(rot); g.rotate(Math.PI - c.yaw); g.fillStyle = mine ? '#ee3a2e' : c.jail ? '#777' : '#3f9df0'; g.strokeStyle = '#fff'; g.lineWidth = .5; g.beginPath(); g.moveTo(0, -2); g.lineTo(1.4, 1.5); g.lineTo(0, .7); g.lineTo(-1.4, 1.5); g.closePath(); g.fill(); g.stroke(); }); }
    for (const p of this.pings || []) { g.strokeStyle = `rgba(238,58,46,${clamp(p.t, 0, 1)})`; g.lineWidth = .7 * k + .2; g.beginPath(); g.arc(p.x, p.z, (1 - p.t) * 5 + 1, 0, 7); g.stroke(); } if (G.open) up(92, 31.5, () => { g.fillStyle = '#2fc79c'; g.strokeStyle = '#fff'; g.lineWidth = .5; g.beginPath(); g.arc(0, 0, 2.2, 0, 7); g.fill(); g.stroke(); });
  }
  mini(G, me, rot) { const c = $('mini'), g = c.getContext('2d'), n = c.width, z = n / 46; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#3a2418'; g.fillRect(0, 0, n, n); g.translate(n / 2, n / 2); g.rotate(rot); g.scale(z, z); g.translate(-me.x, -me.z); g.drawImage(this.base, -OX, -OZ, this.base.width / Q, this.base.height / Q); this.dots(g, G, me, 1.15, rot); }
  big(c, G, me) { const w = Math.min(1160, Math.round(c.clientWidth * 2)); c.width = w; c.height = Math.round(w * this.base.height / this.base.width); const g = c.getContext('2d'), z = w / (this.base.width / Q); g.drawImage(this.base, 0, 0, c.width, c.height); g.scale(z, z); g.translate(OX, OZ); this.dots(g, G, me, 1.25); g.fillStyle = '#2a1520'; g.font = '3.6px "Black Han Sans",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = .8; g.lineJoin = 'round'; for (const k in NAME) { const b = this.v.world.h.bounds[k]; const x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2; g.strokeText(NAME[k], x, y); g.fillText(NAME[k], x, y); } g.strokeText('고양이 굴', -9, 40); g.fillText('고양이 굴', -9, 40); }
  ping(x, z) { const L = this.pings ||= []; L.push({ x, z, t: 1 }); if (L.length > 6) L.shift(); }
}
