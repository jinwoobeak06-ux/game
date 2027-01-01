// 클로드 밖(깃허브 같은 곳)에서 친구랑 하기.
//  모두의 아지트: 같은 주소를 연 사람은 저절로 한곳에 모인다 (연결 서버에 정해 둔 자리 네 개를 돌려 쓴다)
//  번호 방: 여섯 자리 번호를 아는 사람끼리만 모인다
//  쥐네 집: 같은 큰 손을 탄 넷까지만 따로 모인다
// 어디든 한 사람이 가운데 서서 모두의 소식을 나눠 주고, 그 사람이 나가면 먼저 온 사람이 이어받는다.
import { Peer } from './lib/peer.js';

const PRE = 'gymrat-heist-', SLOT = [1, 2, 3, 4], now = () => performance.now() / 1000, sleep = s => new Promise(ok => setTimeout(ok, s * 1000)), fail = k => Object.assign(new Error(k), { k }), ICE = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }], opt = () => ({ debug: 0, config: { iceServers: ICE }, ...(window.__peer || {}) }), hid = (c, g) => PRE + c + (g > 1 ? '-' + g : ''), rid = () => Math.random().toString(36).slice(2, 10).padEnd(8, '0'), AK = /^[a-z0-9]{8}$/;
// 연결 서버에 이름을 올린다
const reg = id => new Promise((ok, no) => { let done = 0; const p = id ? new Peer(id, opt()) : new Peer(opt()), end = e => { if (done) return; done = 1; clearTimeout(T); if (e) { p.destroy(); no(e); } else ok(p); }, T = setTimeout(() => end(fail('net')), 12000); p.on('open', () => end()); p.on('error', e => end(fail(e.type === 'unavailable-id' ? 'taken' : 'net'))); p.on('disconnected', () => { if (done && !p.destroyed) setTimeout(() => { if (!p.destroyed && p.disconnected) try { p.reconnect(); } catch { /* 다음에 다시 */ } }, 1500); }); });
const send = (c, m) => { if (c?.open && !(c.dataChannel?.bufferedAmount > 9e4)) try { c.send(m); } catch { /* 끊기는 중 */ } };

class Room {
  // lob: 모두의 아지트. 여기서는 쥐네 집에 가 있는 사람(z)에게는 남의 자리를 보내지 않는다
  constructor(code, { id, max = 4, lob = false } = {}) { this.code = code; this.id = id || rid(); this.max = max; this.lob = lob; this.st = {}; this.n = 0; this.P = new Map(); this.C = new Map(); this.up = null; this.hub = false; this.gen = 1; this.live = true; this.F = new Set(); this.E = new Set(); this.bt = now(); this.gap = -99; this.iv = setInterval(() => this.beat(), 1000); this.bye = () => this.close(); addEventListener('pagehide', this.bye); }
  get name() { return this.code; }
  // 누군가와 이어질 수 있는 상태인지 (가운데에 섰거나 가운데 사람과 이어졌거나)
  get ok() { return this.hub || !!this.up; }
  peers() { return [{ peer: this.id, sameTab: true, presence: this.st }, ...[...this.P].map(([peer, p]) => ({ peer, sameTab: false, presence: p.d }))]; }
  onPeers(f, e) { this.F.add(f); if (e) this.E.add(e); return () => { this.F.delete(f); this.E.delete(e); }; }
  fire() { for (const f of this.F) f(); }
  away(i) { return this.lob && !!this.P.get(i)?.d?.z; }
  list(i) { return [[this.id, this.n, this.st], ...[...this.P].filter(([k]) => k !== i).map(([k, q]) => [k, q.n, q.d])]; }
  // 내 상태: 얕게 합치고, null은 지운다
  async presence(p) { const s = { ...this.st }; for (const k in p) if (p[k] === null || p[k] === undefined) delete s[k]; else s[k] = p[k]; this.st = s; const m = { i: this.id, n: ++this.n, d: s }; if (this.hub) { for (const [k, c] of this.C) if (!this.away(k)) send(c, m); } else send(this.up, m); this.fire(); }
  put(i, n, d) { const p = this.P.get(i); if (i === this.id || !AK.test(i) || !d || typeof d !== 'object' || p && !(n > p.n) || !p && this.P.size > 15) return false; this.P.set(i, { n, d, t: now() }); this.fire(); return true; }
  drop(i) { if (this.P.delete(i)) this.fire(); }
  beat() {
    const t = now(), slept = t - this.bt > 6; this.bt = t; if (slept) { this.gap = t; for (const c of this.hub ? this.C.values() : this.up ? [this.up] : []) c.lt = Math.max(c.lt, t - 5); if (this.hub && this.lob) { this.since = t; this.lookAt = t + .5; } }   // 화면이 꺼졌다 켜졌다
    if (this.hub) {
      for (const [i, c] of this.C) if (t - c.lt > 11) { c.close(); this.gone(i, c); } else send(c, { p: 1 }); for (const [i, p] of this.P) if (!this.C.has(i) && t - Math.max(p.t, this.since) > 12) { this.drop(i); for (const c of this.C.values()) send(c, { x: i }); }
      if (this.lob && t > this.lookAt) { this.lookAt = t + (++this.looks < 4 ? 7 * this.looks : 60); this.look(); }
    } else if (this.up) { send(this.up, { p: 1 }); if (t - this.up.lt > 8) this.orphan(); }
  }
  // ── 가운데 선 사람
  serve(p) {
    this.peer = p; this.hub = true; this.up = null; this.since = now(); this.looks = 0; this.lookAt = now() + 2.5; p.on('error', e => { if (e.type === 'unavailable-id' && this.peer === p && this.hub && this.lob) this.move(this.gen); });
    p.on('connection', c => {
      const i = String(c.metadata?.i || ''); c.lt = now();
      c.on('open', () => {
        if (!this.live || !this.hub || this.peer !== p || !AK.test(i)) return c.close(); const full = this.C.size >= this.max - 1;
        if (c.metadata?.q) { send(c, { q: 1, age: now() - this.since, full: full ? 1 : 0 }); setTimeout(() => c.close(), 900); return; }
        if (!this.C.has(i) && full) { send(c, { full: 1 }); setTimeout(() => c.close(), 600); return; }
        const o = this.C.get(i); this.C.set(i, c); if (o && o !== c) o.close(); c.lt = now(); send(c, { hi: 1, g: this.gen, h: this.id, a: this.list(i) });
      });
      c.on('data', m => { if (this.C.get(i) !== c || !m || typeof m !== 'object') return; c.lt = now(); if (m.bye) return this.gone(i, c); if (m.i !== i || typeof m.n !== 'number') return; const z = this.away(i); if (!this.put(i, m.n, m.d)) return; if (z && !this.away(i)) send(c, { a: this.list(i) }); for (const [k, q] of this.C) if (k !== i && !this.away(k)) send(q, m); });
      c.on('close', () => this.gone(i, c)); c.on('error', () => this.gone(i, c));
    });
  }
  gone(i, c) { if (this.C.get(i) !== c) return; this.C.delete(i); this.drop(i); for (const q of this.C.values()) send(q, { x: i }); }
  // ── 손님: 열려 있을 만한 자리 몇 군데에 한꺼번에 노크해서 먼저 열리는 곳에 들어간다
  async dial(gens, ms = 12000) {
    if (!this.peer || this.peer.destroyed || this.peer.disconnected || this.hub) { const o = this.peer; this.peer = await reg(); this.hub = false; o?.destroy(); if (!this.live) { this.peer.destroy(); throw fail('bye'); } } const P = this.peer;
    return new Promise((ok, no) => {
      let left = gens.length, done = 0, full = 0; const cs = gens.map(g => ({ g, c: P.connect(hid(this.code, g), { serialization: 'json', reliable: false, metadata: { i: this.id } }) })), end = (e, w) => { if (done) return; done = 1; clearTimeout(T); P.off('error', bad); for (const q of cs) if (q !== w) try { q.c?.close(); } catch { /* 이미 닫힘 */ } if (e) no(e); else ok(); }, one = () => { if (--left <= 0) end(fail(full ? 'full' : 'none')); }, bad = e => { if (e.type === 'peer-unavailable') one(); else if (/network|server|socket/.test(e.type)) end(fail('net')); }, T = setTimeout(() => end(fail(full ? 'full' : 'none')), ms); P.on('error', bad);
      for (const q of cs) q.c?.on('data', m => {
        if (!m || typeof m !== 'object' || done && this.up !== q.c) return; if (m.full) { full = 1; q.c.close(); one(); return; }
        if (m.hi && !done) { if (!this.live) return end(fail('bye')); this.up = q.c; q.c.lt = now(); this.gen = m.g || q.g; this.host = m.h; const keep = new Set((m.a || []).map(a => a[0])); for (const i of [...this.P.keys()]) if (!keep.has(i)) this.P.delete(i); for (const a of m.a || []) this.put(a[0], a[1], a[2]); q.c.on('close', () => { if (this.up === q.c) this.orphan(); }); end(null, q); send(q.c, { i: this.id, n: ++this.n, d: this.st }); this.fire(); return; }
        if (this.up !== q.c) return; q.c.lt = now(); if (m.bye) this.orphan(); else if (m.mv) this.hop(m.mv); else if (m.a) { for (const a of m.a) this.put(a[0], a[1], a[2]); } else if (m.x) this.drop(m.x); else if (m.i) this.put(m.i, m.n, m.d);
      });
    });
  }
  // 가운데 사람이 사라졌다: 먼저 온 순서대로 자리를 잇는다
  async orphan() {
    if (!this.live || this.mig) return; this.mig = 1; const c = this.up; this.up = null; try { c?.close(); } catch { /* 이미 닫힘 */ } this.P.delete(this.host); this.fire(); const L = [[this.id, this.st], ...[...this.P].map(([i, p]) => [i, p.d])].sort((a, b) => (a[1]?.z || 0) - (b[1]?.z || 0) || (a[1]?.j || 0) - (b[1]?.j || 0) || (a[0] < b[0] ? -1 : 1)), k = L.findIndex(a => a[0] === this.id), t0 = now();
    if (this.lob) { const me = k === 0 && t0 - this.gap > 15; if (!me) await sleep(.7 + .4 * Math.min(k, 6)); await this.find(me ? this.gen % SLOT.length + 1 : 0); this.mig = 0; return; }
    const g = this.gen + 1; while (this.live && now() - t0 < 26) { try { if (now() - t0 >= k * 7) { const p = await reg(hid(this.code, g)); if (!this.live) return p.destroy(); this.peer?.destroy(); this.gen = g; this.C.clear(); this.serve(p); this.mig = 0; return; } await sleep(1.2); await this.dial([g], 5000); this.mig = 0; return; } catch (e) { if (e.k === 'taken') try { await this.dial([g], 6000); this.mig = 0; return; } catch { /* 다시 */ } await sleep(.6); } }
    if (this.live) { const E = [...this.E]; this.close(); for (const f of E) f(); }
  }

  // ── 모두의 아지트: 열린 곳을 찾아 들어가고, 아무도 없으면 내가 연다. 될 때까지 되풀이한다
  async find(first = 0) {
    for (let r = 0; this.live; r++) try {
      if (!first) try { await this.dial(SLOT, r ? 5500 : 3200); return; } catch (e) { if (e.k === 'full') { this.next(); continue; } if (e.k !== 'none') throw e; }
      const S = SLOT.map((_, i) => SLOT[((first || 1) - 1 + i) % SLOT.length]); first = 0;
      for (const s of S) { if (!this.live) return; try { const p = await reg(hid(this.code, s)); if (!this.live) return p.destroy(); this.peer?.destroy(); this.gen = s; this.C.clear(); this.serve(p); this.fire(); return; } catch (e) { if (e.k !== 'taken') throw e; } try { await this.dial([s], 6000); return; } catch (e) { if (e.k === 'full') { this.next(); break; } if (e.k !== 'none') throw e; } }
    } catch (e) { if (!this.live) return; this.bad = (this.bad || 0) + 1; this.fire(); await sleep(Math.min(20, 2 + this.bad * 3)); }
  }
  // 열두 명이 찼으면 옆 아지트로
  next() { this.k = ((this.k || 0) + 1) % 6; this.code = this.base + (this.k ? 'x' + this.k : ''); }
  // 둘로 갈라져 모이지 않았나 둘러본다: 더 오래된 아지트 쪽으로 합친다
  // 누가 있는데도 끝내 안 이어지면(막힌 인터넷) wall을 세워 알려 준다
  look() {
    const P = this.peer, S = new Map(), no = e => { if (e.type === 'peer-unavailable') for (const k of S.keys()) if (String(e.message).endsWith(k)) S.set(k, 0); }; P.on('error', no);
    const L = SLOT.filter(s => s !== this.gen).map(s => { const k = hid(this.code, s), c = P.connect(k, { serialization: 'json', reliable: false, metadata: { i: this.id, q: 1 } }); S.set(k, 1); c?.on('open', () => S.set(k, 0)); c?.on('data', m => { if (!m?.q || !this.hub || this.mig || this.peer !== P || m.full) return; const d = m.age - (now() - this.since); if (d > .5 || Math.abs(d) <= .5 && s < this.gen) this.move(s); }); return c; }); setTimeout(() => { for (const c of L) try { c?.close(); } catch { /* 이미 닫힘 */ } }, 11000);
    setTimeout(() => { P.off('error', no); if (!this.live || this.peer !== P || !this.hub) return; const w = !this.C.size && !P.disconnected && [...S.values()].some(v => v); this.walls = w ? (this.walls || 0) + 1 : 0; this.wall = this.walls > 1; if (w) this.lookAt = Math.min(this.lookAt, now() + 6); this.fire(); }, 13000);
  }
  async move(s) { if (this.mig || !this.hub) return; this.mig = 1; for (const c of this.C.values()) send(c, { mv: s }); const p = this.peer; this.peer = null; this.hub = false; this.C.clear(); setTimeout(() => p.destroy(), 400); try { await this.dial([s], 8000); } catch { await this.find(); } this.mig = 0; }
  async hop(s) { if (this.mig || !SLOT.includes(s)) return; this.mig = 1; const c = this.up; this.up = null; try { c?.close(); } catch { /* 이미 닫힘 */ } try { await sleep(.3); await this.dial([s], 8000); } catch { await this.find(); } this.mig = 0; }

  close() { if (!this.live) return; this.live = false; clearInterval(this.iv); removeEventListener('pagehide', this.bye); for (const c of this.hub ? this.C.values() : [this.up]) send(c, { bye: 1 }); const p = this.peer; setTimeout(() => p?.destroy(), 350); this.F.clear(); this.E.clear(); }
  async leave() { this.close(); }
}
// 번호 방
async function join(code, host) {
  if (host) for (let k = 0; ; k++) { const c = String(1e5 + Math.floor(Math.random() * 9e5)); try { const p = await reg(hid(c, 1)), R = new Room(c); R.serve(p); return R; } catch (e) { if (e.k !== 'taken' || k > 3) throw e; } }
  const R = new Room(String(code)); try { await R.dial([1, 2, 3]); return R; } catch (e) { R.close(); throw e; }
}
// 모두의 아지트: 주소마다 하나씩. 바로 돌려주고, 이어지는 일은 뒤에서 한다
function all(ver) { let h = 7; for (const c of location.host + location.pathname.replace(/index\.html$/, '')) h = h * 31 + c.charCodeAt(0) >>> 0; const R = new Room(`all${ver}${h.toString(36)}`, { max: 12, lob: true }); R.base = R.code; R.find(); return R; }
// 쥐네 집: 출발을 알린 고양이가 열고, 같이 탄 친구들이 들어온다
async function game(k, id, host) {
  const R = new Room('g' + k, { id }); try { if (host) R.serve(await reg(hid(R.code, 1))); else for (let t = 0; ; t++) try { await R.dial([1], 4000); break; } catch (e) { if (t > 1 || e.k === 'full') throw e; await sleep(.3); } return R; } catch (e) { R.close(); throw e; }
}
export const lobby = () => ({ p2p: true, join, all, game });
