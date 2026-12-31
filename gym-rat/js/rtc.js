// 클로드 밖(깃허브 같은 곳)에서 친구랑 하기: 방 번호 여섯 자리로 만난다.
// 방장이 가운데 서서 모두의 소식을 나눠 주고, 방장이 나가면 가장 먼저 온 사람이 이어받는다.
import { Peer } from './lib/peer.js';

const PRE = 'gymrat-heist-', MAX = 4, now = () => performance.now() / 1000, sleep = s => new Promise(ok => setTimeout(ok, s * 1000)), fail = k => Object.assign(new Error(k), { k }), opt = () => ({ debug: 0, ...(window.__peer || {}) }), hid = (c, g) => PRE + c + (g > 1 ? '-' + g : '');
// 연결 서버에 이름을 올린다
const reg = id => new Promise((ok, no) => { let done = 0; const p = id ? new Peer(id, opt()) : new Peer(opt()), end = e => { if (done) return; done = 1; clearTimeout(T); if (e) { p.destroy(); no(e); } else ok(p); }, T = setTimeout(() => end(fail('net')), 12000); p.on('open', () => end()); p.on('error', e => end(fail(e.type === 'unavailable-id' ? 'taken' : 'net'))); p.on('disconnected', () => { if (done && !p.destroyed) setTimeout(() => { if (!p.destroyed && p.disconnected) try { p.reconnect(); } catch { /* 다음에 다시 */ } }, 1500); }); });
const send = (c, m) => { if (c?.open && !(c.dataChannel?.bufferedAmount > 9e4)) try { c.send(m); } catch { /* 끊기는 중 */ } };

class Room {
  constructor(code) { this.code = code; this.id = Math.random().toString(36).slice(2, 10).padEnd(8, '0'); this.st = {}; this.n = 0; this.P = new Map(); this.C = new Map(); this.up = null; this.hub = false; this.gen = 1; this.live = true; this.F = new Set(); this.E = new Set(); this.iv = setInterval(() => this.beat(), 1000); this.bye = () => this.close(); addEventListener('pagehide', this.bye); }
  get name() { return this.code; }
  peers() { return [{ peer: this.id, sameTab: true, presence: this.st }, ...[...this.P].map(([peer, p]) => ({ peer, sameTab: false, presence: p.d }))]; }
  onPeers(f, e) { this.F.add(f); if (e) this.E.add(e); return () => { this.F.delete(f); this.E.delete(e); }; }
  fire() { for (const f of this.F) f(); }
  // 내 상태: 얕게 합치고, null은 지운다
  async presence(p) { const s = { ...this.st }; for (const k in p) if (p[k] === null || p[k] === undefined) delete s[k]; else s[k] = p[k]; this.st = s; const m = { i: this.id, n: ++this.n, d: s }; if (this.hub) for (const c of this.C.values()) send(c, m); else send(this.up, m); this.fire(); }
  put(i, n, d) { const p = this.P.get(i); if (i === this.id || !d || typeof d !== 'object' || p && !(n > p.n)) return false; this.P.set(i, { n, d, t: now() }); this.fire(); return true; }
  drop(i) { if (this.P.delete(i)) this.fire(); }
  beat() {
    const t = now(); if (this.hub) { for (const [i, c] of this.C) if (t - c.lt > 11) { c.close(); this.gone(i, c); } else send(c, { p: 1 }); for (const [i, p] of this.P) if (!this.C.has(i) && t - Math.max(p.t, this.since) > 12) { this.drop(i); for (const c of this.C.values()) send(c, { x: i }); } }
    else if (this.up) { send(this.up, { p: 1 }); if (t - this.up.lt > 8) this.orphan(); }
  }
  // ── 방장
  serve(p) { this.peer = p; this.hub = true; this.since = now(); p.on('connection', c => { const i = String(c.metadata?.i || ''); c.lt = now(); c.on('open', () => { if (!this.live || !/^[a-z0-9]{8}$/.test(i)) return c.close(); if (!this.C.has(i) && this.C.size >= MAX - 1) { send(c, { full: 1 }); setTimeout(() => c.close(), 600); return; } const o = this.C.get(i); this.C.set(i, c); if (o && o !== c) o.close(); c.lt = now(); send(c, { hi: 1, g: this.gen, h: this.id, a: [[this.id, this.n, this.st], ...[...this.P].filter(([k]) => k !== i).map(([k, q]) => [k, q.n, q.d])] }); }); c.on('data', m => { if (this.C.get(i) !== c || !m || typeof m !== 'object') return; c.lt = now(); if (m.bye) return this.gone(i, c); if (m.i === i && typeof m.n === 'number' && this.put(i, m.n, m.d)) for (const [k, q] of this.C) if (k !== i) send(q, m); }); c.on('close', () => this.gone(i, c)); c.on('error', () => this.gone(i, c)); }); }
  gone(i, c) { if (this.C.get(i) !== c) return; this.C.delete(i); this.drop(i); for (const q of this.C.values()) send(q, { x: i }); }
  // ── 손님: 같은 번호로 이어진 방 몇 개에 한꺼번에 노크해서 먼저 열리는 곳에 들어간다
  async dial(gens, ms = 12000) {
    if (!this.peer || this.peer.destroyed || this.hub) { this.peer = await reg(); this.hub = false; } const P = this.peer;
    return new Promise((ok, no) => {
      let left = gens.length, done = 0, full = 0; const cs = gens.map(g => ({ g, c: P.connect(hid(this.code, g), { serialization: 'json', reliable: false, metadata: { i: this.id } }) })), end = (e, w) => { if (done) return; done = 1; clearTimeout(T); P.off('error', bad); for (const q of cs) if (q !== w) try { q.c?.close(); } catch { /* 이미 닫힘 */ } if (e) no(e); else ok(); }, one = () => { if (--left <= 0) end(fail(full ? 'full' : 'none')); }, bad = e => { if (e.type === 'peer-unavailable') one(); else if (/network|server|socket/.test(e.type)) end(fail('net')); }, T = setTimeout(() => end(fail(full ? 'full' : 'none')), ms); P.on('error', bad);
      for (const q of cs) q.c?.on('data', m => { if (done && this.up !== q.c) return; if (m?.full) { full = 1; q.c.close(); one(); } else if (m?.hi && !done) { this.up = q.c; q.c.lt = now(); this.gen = m.g || q.g; this.host = m.h; const keep = new Set((m.a || []).map(a => a[0])); for (const i of [...this.P.keys()]) if (!keep.has(i)) this.P.delete(i); for (const a of m.a || []) this.put(a[0], a[1], a[2]); q.c.on('close', () => { if (this.up === q.c) this.orphan(); }); end(null, q); send(q.c, { i: this.id, n: ++this.n, d: this.st }); this.fire(); } else if (this.up === q.c) { q.c.lt = now(); if (m?.bye) this.orphan(); else if (m?.x) this.drop(m.x); else if (m?.i) this.put(m.i, m.n, m.d); } });
    });
  }
  // 방장이 사라졌다: 먼저 온 순서대로 자리를 잇는다
  async orphan() {
    if (!this.live || this.mig) return; this.mig = 1; const c = this.up; this.up = null; try { c?.close(); } catch { /* 이미 닫힘 */ } this.P.delete(this.host); this.fire(); const g = this.gen + 1, L = [[this.id, this.st], ...[...this.P].map(([i, p]) => [i, p.d])].sort((a, b) => (a[1]?.j || 0) - (b[1]?.j || 0) || (a[0] < b[0] ? -1 : 1)), k = L.findIndex(a => a[0] === this.id), t0 = now();
    while (this.live && now() - t0 < 26) { try { if (now() - t0 >= k * 7) { const p = await reg(hid(this.code, g)); if (!this.live) return p.destroy(); this.peer?.destroy(); this.gen = g; this.C.clear(); this.serve(p); this.mig = 0; return; } await sleep(1.2); await this.dial([g], 5000); this.mig = 0; return; } catch (e) { if (e.k === 'taken') try { await this.dial([g], 6000); this.mig = 0; return; } catch { /* 다시 */ } await sleep(.6); } }
    if (this.live) { const E = [...this.E]; this.close(); for (const f of E) f(); }
  }
  close() { if (!this.live) return; this.live = false; clearInterval(this.iv); removeEventListener('pagehide', this.bye); for (const c of this.hub ? this.C.values() : [this.up]) send(c, { bye: 1 }); const p = this.peer; setTimeout(() => p?.destroy(), 350); this.F.clear(); this.E.clear(); }
  async leave() { this.close(); }
}
async function open(code, host) {
  if (host) for (let k = 0; ; k++) { const c = String(1e5 + Math.floor(Math.random() * 9e5)); try { const p = await reg(hid(c, 1)), R = new Room(c); R.serve(p); return R; } catch (e) { if (e.k !== 'taken' || k > 3) throw e; } }
  const R = new Room(String(code)); try { await R.dial([1, 2, 3]); return R; } catch (e) { R.close(); throw e; }
}
export const lobby = () => ({ p2p: true, presence: async () => {}, peers: () => [], onPeers: () => () => {}, join: open });
