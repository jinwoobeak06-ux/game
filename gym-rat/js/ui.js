// 화면 위에 그리는 것들: 말풍선, 표시, 지도, 창
import { HW, HD, DOOR, ENTRY, NAME, COLOR as COL } from './plan.js';
import { clamp, hyp, DEN } from './phys.js';
import { S, X0, Z0, NX, NZ } from './tun.js';
import { LOOT, KINDS, won } from './loot.js';
import { SKIN, SKINS } from './skins.js';
import { money } from './save.js';
export const $ = id => document.getElementById(id);
export const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h !== undefined) e.innerHTML = h; return e; };
export const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// 물건 그림 (한 장에 8칸씩)
export const li = k => { const i = KINDS.indexOf(k); return `<i class="li" style="background-position:${-(i % 8) * 44}px ${-Math.floor(i / 8) * 44}px"></i>`; }, nm8 = n => (n || '').replace(/ ?<.*>/, '').replace('하체는 언젠가 ', '').replace('금괴 세 개', '금괴');
export const PAW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 11c4 0 7 4 7 7 0 4-4 3-7 3s-7 1-7-3c0-3 3-7 7-7zM4 8a2 2.500 0 1 1 .1 0zM9.500 5a2 2.500 0 1 1 .1 0zM15 5a2 2.500 0 1 1 .1 0zM20 8a2 2.500 0 1 1 .1 0z"/></svg>';
const Q = 8, OX = 5, OZ = 2;         // 지도 칸: 1단위 = 8점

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
  marks(list, top = 175) {
    const v = this.v, W = v.W, H = v.H, keep = new Set(); for (const [k, c, x, y, z, t, ic] of list) {
      keep.add(k); let m = this.mk.get(k); if (!m) { const e = el('div', 'mk ' + c, `<div><span></span><b><i></i></b></div>`); this.L.append(e); m = { e, s: e.querySelector('span'), i: e.querySelector('i'), c }; this.mk.set(k, m); } if (m.c !== c) { m.e.className = 'mk ' + c; m.c = c; m.out = null; } if (m.ic !== ic) { m.ic = ic; m.i.innerHTML = ic; } if (m.t !== t) { m.t = t; m.s.textContent = t; m.hw = c === 'pal lb' ? m.s.offsetWidth / 2 + 5 : 0; }
      const q = v.proj(x, y, z); let X = q.x, Y = q.y; if (q.back) { X = W - X; Y = H; } const px = 30, bot = H - 60; const out = q.back || X < px || X > W - px || Y < top || Y > bot; if (out) { const dx = X - W / 2, dy = Y - H / 2, s = Math.min((W / 2 - px) / Math.abs(dx || 1), (dy < 0 ? H / 2 - top : bot - H / 2) / Math.abs(dy || 1)); X = W / 2 + dx * s; Y = H / 2 + dy * s; } if (m.hw) X = clamp(X, m.hw, W - m.hw); if (m.out !== out) { m.out = out; m.e.classList.toggle('off', out); } m.e.style.opacity = out ? .8 : 1; m.e.style.transform = `translate(${X | 0}px,${Y | 0}px)`;
    } for (const [k, m] of this.mk) if (!keep.has(k)) { m.e.remove(); this.mk.delete(k); }
  }
  // 남은 시간, 봉투, 의뢰, 겨눈 물건
  clock(left, G, last) { const t = Math.ceil(left), m = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, c = $('clock'), op = G.open, w = `${op ? 'open ' : ''}${left < 31 ? 'last' : left < 61 ? 'hurry' : ''}`; if (this.ckT !== m) { this.ckT = m; $('ck').textContent = m; } if (this.ckC !== w) { this.ckC = w; c.className = w; } const d = Math.ceil(left - last), q = op ? '탈출구 열림!' : `탈출구까지 ${Math.floor(d / 60)}:${String(d % 60).padStart(2, '0')}`; if (this.ckQ !== q) { this.ckQ = q; $('ckl').textContent = q; } }
  bag(c) { const v = won(c.bv || 0), n = c.bn ? c.bn + '개' : ''; if (this.bgV !== v) { this.bgV = v; $('bagv').textContent = v; } if (this.bgN !== n) { this.bgN = n; $('bagn').textContent = n; } }
  missions(L) { $('mis').innerHTML = L.map(q => `<div class="${q.ok ? 'ok' : ''}"><i></i><span>${esc(q.n)}${q.g > 1 && !q.ok ? ` ${q.p}/${q.g}` : ''}</span></div>`).join(''); this.misT = Math.max(this.misT || 0, 4.5); }
  // 의뢰는 처음과 달라졌을 때만 보여 준다
  misStep(dt) { if (this.misT > -1) { this.misT -= dt; $('mis').classList.toggle('off', this.misT <= 0); } }
  aim(X, view) { const e = $('aim'), h = X?.k === 'loot' ? X.h : null, at = h ? [h.x, h.y + (h.fish ? 1.5 : 1.35), h.z] : X?.at ? [X.at[0], X.at[1] + 1.2, X.at[2]] : null; if (!X || !at) { if (this.amK) { this.amK = ''; e.className = ''; e.style.opacity = ''; } return; } const k = X.k + X.n; if (this.amK !== k) { this.amK = k; const t = h ? LOOT[h.k].t : 0; e.className = 'on t' + Math.min(2, t); const [a, b, c] = e.firstElementChild.children; a.textContent = X.n; b.textContent = h && !h.dome ? won(h.v) : ''; b.hidden = !b.textContent; c.textContent = h && !h.dome ? (h.w > 2.4 ? '무거움' : h.w < .55 ? '가벼움' : '') : X.k === 'save' ? '꾹 누르기' : ''; c.hidden = !c.textContent; } const q = view.proj(...at); e.style.opacity = q.back ? 0 : 1; e.style.transform = `translate(${clamp(q.x, 74, view.W - 74) | 0}px,${clamp(q.y, view.H > 620 ? 268 : 150, view.H - 120) | 0}px)`; }
  money() { for (const e of document.querySelectorAll('[data-money]')) e.textContent = won(money()); }
  mug(id) { const i = Math.max(0, SKINS.findIndex(s => s.id === id)), c = 34; return `<i class="pf" style="width:${c}px;height:${c}px;background-position:${-(i % 6) * c}px ${-Math.floor(i / 6) * c}px;background-size:${6 * c}px auto"></i>`; }
  clear() { this.amK = ''; $('aim').className = ''; $('aim').style.opacity = ''; for (const m of [this.bb, this.mk]) { for (const b of m.values()) b.e.remove(); m.clear(); } for (const t of this.tx) t.e.remove(); this.tx.length = 0; $('tip').classList.remove('on'); }

  // ── 지도
  plan(W) {
    const c = this.base = document.createElement('canvas'); c.width = (HW + OX + 6) * Q; c.height = (HD + OZ * 2) * Q; const g = c.getContext('2d'); g.scale(Q, Q); g.translate(OX, OZ); g.fillStyle = '#3a2418'; g.fillRect(-OX, -OZ, 200, 100);
    for (const k in COL) { const b = W.house.bounds[k]; if (!b) continue; g.fillStyle = COL[k]; g.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]); } g.fillStyle = 'rgba(42,21,32,.20)'; for (const o of W.ph.all) { if (!o.s || o.x0 < 0 || o.y0 > 1.8 || o.y1 < .5 || o.tag === 'wall' || o.tag === 'flap') continue; if (o.k === 'c') { g.beginPath(); g.arc(o.x, o.z, o.r, 0, 7); g.fill(); } else g.fillRect(o.x0, o.z0, o.x1 - o.x0, o.z1 - o.z0); }
    g.fillStyle = '#3a2418'; for (const o of W.ph.all) if (o.tag === 'wall' && o.y0 < .1 && o.y1 > 9 && o.k === 'b') g.fillRect(o.x0, o.z0, o.x1 - o.x0, o.z1 - o.z0); g.fillStyle = '#7ec46a'; g.fillRect(HW + 1, DOOR - 7.5, 6, 15); g.fillStyle = '#ee3a2e'; g.fillRect(HW - .4, DOOR - 1.2, 1.6, 2.4); { const E = ENTRY; g.fillStyle = '#7fd0f0'; g.fillRect(E.x - 1.2, E.z - E.w / 2, 1.5, E.w); g.fillStyle = '#fff'; g.fillRect(E.x - .6, E.z - E.w / 2, .3, E.w); g.fillRect(E.x - 1.2, E.z - .15, 1.5, .3); } this.tc = document.createElement('canvas'); this.tc.width = NX; this.tc.height = NZ; this.tv = -1;
  }
  tun(T) { if (this.tv === T.ver) return; this.tv = T.ver; const g = this.tc.getContext('2d'), im = g.createImageData(NX, NZ); for (let i = 0; i < T.d.length; i++) if (T.d[i] >= 128) { im.data[i * 4] = 92; im.data[i * 4 + 1] = 48; im.data[i * 4 + 2] = 20; im.data[i * 4 + 3] = 190; } g.putImageData(im, 0, 0); }
  // 지도 위 표시. s: 1단위가 몇 점인지
  dots(g, G, me, k, rot = 0) {
    this.tun(G.tun); g.imageSmoothingEnabled = true; g.drawImage(this.tc, X0 - S / 2, Z0 - S / 2, NX * S, NZ * S); const up = (x, z, f) => { g.save(); g.translate(x, z); g.rotate(-rot); g.scale(k, k); f(); g.restore(); };
    for (const h of G.holes) { g.fillStyle = h.st ? '#7a6a5a' : '#1d0f08'; g.beginPath(); g.arc(h.x, h.z, .8 + .3 * k, 0, 7); g.fill(); } g.lineWidth = .35; g.strokeStyle = '#2a1520'; for (const h of G.loot) if ((h.st === 0 || h.st === 2) && !h.fish) { const t = LOOT[h.k].t; g.fillStyle = h.st === 2 ? '#fff' : t === 2 ? '#ffb300' : '#ffe27a'; g.beginPath(); g.arc(h.x, h.z, (.55 + t * .22) * (.6 + .4 * k), 0, 7); g.fill(); if (t) g.stroke(); } for (const h of G.loot) if (h.fish && (h.st === 0 || h.st === 2 || h.st === 4)) up(h.x, h.z, () => { g.fillStyle = h.gold ? '#ffcf2e' : '#7fd0f0'; g.strokeStyle = '#2a1520'; g.lineWidth = .5; fishPath(g, 0, 0, 2.7); g.fill(); g.stroke(); g.fillStyle = '#2a1520'; g.beginPath(); g.arc(-1.4, -.25, .34, 0, 7); g.fill(); });
    for (const [id, c] of G.cats) { if (c.out) continue; const mine = c === me; up(c.x, c.z, () => { g.rotate(rot); g.rotate(Math.PI - c.yaw); g.fillStyle = mine ? '#ee3a2e' : c.jail ? '#777' : '#3f9df0'; g.strokeStyle = '#fff'; g.lineWidth = .5; g.beginPath(); g.moveTo(0, -2); g.lineTo(1.4, 1.5); g.lineTo(0, .7); g.lineTo(-1.4, 1.5); g.closePath(); g.fill(); g.stroke(); }); }
    if (G.D?.ping >= 99) for (const b of G.brains) up(b.x, b.z, () => { const mad = /spot|chase|grab|dive|swipe|hunt/.test(b.st); g.strokeStyle = '#2a1520'; g.lineWidth = .5; g.fillStyle = mad ? '#ee3a2e' : '#9a90ad'; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 1.55, -1.35, 1.15, 0, 7); g.fill(); g.stroke(); } g.beginPath(); g.arc(0, 0, 1.75, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#2a1520'; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * .62, -.25, .26, 0, 7); g.fill(); } g.fillStyle = '#ffb3c4'; g.beginPath(); g.arc(0, .55, .42, 0, 7); g.fill(); });
    for (const p of this.pings || []) { g.strokeStyle = `rgba(238,58,46,${clamp(p.t, 0, 1)})`; g.lineWidth = .7 * k + .2; g.beginPath(); g.arc(p.x, p.z, (1 - p.t) * 5 + 1, 0, 7); g.stroke(); } if (G.open) up(HW, DOOR, () => { g.fillStyle = '#2fc79c'; g.strokeStyle = '#fff'; g.lineWidth = .5; g.beginPath(); g.arc(0, 0, 2.2, 0, 7); g.fill(); g.stroke(); });
  }
  mini(G, me, rot) { const c = $('mini'), g = c.getContext('2d'), n = c.width, z = n / 46; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#3a2418'; g.fillRect(0, 0, n, n); g.translate(n / 2, n / 2); g.rotate(rot); g.scale(z, z); g.translate(-me.x, -me.z); g.drawImage(this.base, -OX, -OZ, this.base.width / Q, this.base.height / Q); this.dots(g, G, me, 1.15, rot); }
  big(c, G, me) { const w = Math.min(1160, Math.round(c.clientWidth * 2)); c.width = w; c.height = Math.round(w * this.base.height / this.base.width); const g = c.getContext('2d'), z = w / (this.base.width / Q); g.drawImage(this.base, 0, 0, c.width, c.height); g.scale(z, z); g.translate(OX, OZ); this.dots(g, G, me, 1.25); g.fillStyle = '#2a1520'; g.font = '3.6px "Black Han Sans",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = .8; g.lineJoin = 'round'; for (const k in NAME) { const b = this.v.world.h.bounds[k]; const x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2; g.strokeText(NAME[k], x, y); g.fillText(NAME[k], x, y); } for (const [t, x, z, a] of [['들어온 창문', ENTRY.x - 2.9, ENTRY.z, -Math.PI / 2], ['탈출구', HW + 3.6, DOOR, Math.PI / 2]]) { g.save(); g.translate(x, z); g.rotate(a); g.font = '2.6px "Black Han Sans",sans-serif'; g.fillStyle = '#ffe9c4'; g.fillText(t, 0, 0); g.restore(); } }
  ping(x, z) { const L = this.pings ||= []; L.push({ x, z, t: 1 }); if (L.length > 6) L.shift(); }
}
