// 의뢰: 판마다 세 가지. 끝날 때 해낸 만큼 보너스를 받는다
import { rng } from './phys.js';
import { LOOT, ROOMK } from './loot.js';
import { DAYROOM } from './plan.js';
const M = [
  { k: 'room', n: a => `${ROOMK[a]} 물건 3개 훔치기`, v: 300, w: 2, a: r => DAYROOM[Math.floor(r() * DAYROOM.length)], g: 3, f: (s, a) => s.L.filter(h => h.room === a).length },
  { k: 'fish', n: () => '생선 한 마리 훔치기', v: 400, w: 1.4, g: 1, f: s => s.L.filter(h => h.fish).length },
  { k: 'rich', n: () => '귀한 물건 2개 훔치기', v: 400, w: 1.3, g: 2, f: s => s.L.filter(h => LOOT[h.k].t === 2).length },
  { k: 'love', n: () => '쥐의 보물 하나 훔치기', v: 350, w: 1, g: 1, tip: '우승컵·메달·벨트·황금 덤벨·곰인형·단백질 통', f: s => s.L.filter(h => LOOT[h.k].love).length },
  { k: 'many', n: () => '물건 10개 훔치기', v: 350, w: 1.2, g: 10, f: s => s.L.length },
  { k: 'cheap', n: () => '100원도 안 되는 물건 3개', v: 250, w: .8, g: 3, f: s => s.L.filter(h => h.v < 100).length },
  { k: 'clean', n: () => '한 번도 안 잡히고 나가기', v: 500, w: 1, g: 1, end: 1, f: s => s.out && !s.caught ? 1 : 0 },
  { k: 'late', n: () => '30초 남기고 나가기', v: 450, w: .8, g: 1, end: 1, f: s => s.out && s.left <= 30 ? 1 : 0 },
  { k: 'dig', n: () => '굴 2번 뚫기', v: 200, w: .9, g: 2, f: s => s.stat.holes },
  { k: 'fall', n: () => '쥐를 넘어뜨리거나 덫에 걸리게 하기', v: 400, w: .9, g: 1, f: s => s.fell },
  { k: 'lure', n: () => '전화·자명종·전축으로 꾀어내기', v: 200, w: .9, g: 1, f: s => s.stat.lure },
  { k: 'bait', n: () => '물건을 던져 쥐 속이기', v: 300, w: .9, g: 1, f: s => s.bait },
  { k: 'save', n: () => '잡힌 친구 구해 주기', v: 400, w: .7, g: 1, f: s => s.stat.save },
  { k: 'far', n: () => '멀리서(9m) 팔 뻗어 훔치기', v: 250, w: 1, g: 1, f: s => s.far },
];
export function missions(seed, runs = 9) { const r = rng(seed * 97 + 41), out = []; const L = runs < 1 ? M.filter(m => /room|many|dig/.test(m.k)) : M; let g = 0; while (out.length < 3 && g++ < 90) { const T = L.reduce((a, m) => a + m.w, 0); let v = r() * T, q = L[0]; for (const m of L) if ((v -= m.w) <= 0) { q = m; break; } if (out.some(o => o.k === q.k)) continue; const a = q.a?.(r); out.push({ k: q.k, m: q, a, n: q.n(a), v: q.v, g: q.g, p: 0, ok: false }); } return out; }
// s: { L 내 봉투의 물건, stat, caught, out, left, fell, bait, far }
export function judge(list, s, end = false) { const fresh = []; for (const q of list) { if (q.m.end && !end) continue; q.p = Math.min(q.g, q.m.f(s, q.a)); const ok = q.p >= q.g; if (ok && !q.ok) fresh.push(q); q.ok = ok; } return fresh; }
