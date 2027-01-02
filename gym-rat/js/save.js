// 저장: 돈, 가진 스킨·모자, 도감, 기록. 이 기기에 저장하고, 클로드에서 열었으면 계정에도 저장한다
import { SKIN, HAT, SHAPE } from './skins.js';
import { LOOT } from './loot.js';
const KEY = 'gymrat-thief-1', GIFT = 5000, FREE = ['cheese', 'mackerel', 'tuxedo', 'calico', 'siamese'];
export const save = { skin: 'cheese', hat: '', shape: '', diff: 1, sfx: .9, bgm: .6, sens: 1, name: '', earn: 0, spent: 0, runs: 0, wins: 0, best: 0, own: [], hats: [], shapes: [], pity: 0, pity2: 0, loot: {}, sets: {}, tips: {}, met: {} };
let cloud = null, timer = 0;
const clean = () => { if (![0, 1, 2].includes(save.diff)) save.diff = 1; save.own = [...new Set([...FREE, ...(Array.isArray(save.own) ? save.own : [])])].filter(k => SKIN[k]); save.hats = [...new Set(Array.isArray(save.hats) ? save.hats : [])].filter(k => HAT[k]); if (!save.own.includes(save.skin)) save.skin = 'cheese'; if (save.hat && !save.hats.includes(save.hat)) save.hat = ''; save.shapes = [...new Set(Array.isArray(save.shapes) ? save.shapes : [])].filter(k => SHAPE[k]); if (!save.shapes.includes(save.shape)) save.shape = ''; for (const k of ['earn', 'spent', 'runs', 'wins', 'best', 'pity', 'pity2']) save[k] = Math.max(0, Math.round(+save[k] || 0)); for (const k of ['loot', 'sets', 'tips', 'met']) if (!save[k] || typeof save[k] !== 'object') save[k] = {}; };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { /* 저장이 막혀 있으면 이번만 기억한다 */ }
// 옛 생선 게임에서 쓰던 이름과 소리 크기는 이어 쓴다
try { if (!localStorage.getItem(KEY)) { const o = JSON.parse(localStorage.getItem('gymrat-heist-1')) || {}; for (const k of ['sfx', 'bgm', 'sens', 'name', 'diff']) if (o[k] !== undefined) save[k] = o[k]; } } catch { /* 없으면 새로 */ }
clean();
export const money = () => Math.max(0, GIFT + save.earn - save.spent);
export function store() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 위와 같음 */ } if (cloud) { clearTimeout(timer); timer = setTimeout(() => { const { skin, hat, shape, diff, name, earn, spent, runs, wins, best, pity, pity2, own, hats, shapes, loot, sets, met } = save; cloud.set({ v: 4, skin, hat, shape, diff, name, earn, spent, runs, wins, best, pity, pity2, own, hats, shapes, loot, sets, met }).catch(() => {}); }, 900); } }
export async function openCloud(done) {
  try {
    const c = window.claude; if (!c?.use) return; const [db, user] = await Promise.all([c.use('db'), c.use('user')]); if (!db || !user) return; const id = await user.id(); if (!id) return; const ref = db.doc(`data/users/${id}/thief`), s = await ref.get(), d = s.exists ? s.data() : null;
    if (d) { for (const k of ['earn', 'spent', 'runs', 'wins', 'best', 'pity', 'pity2']) save[k] = Math.max(save[k] || 0, +d[k] || 0); save.own = [...save.own, ...(d.own || [])]; save.hats = [...save.hats, ...(d.hats || [])]; save.shapes = [...save.shapes, ...(d.shapes || [])]; for (const k in d.loot || {}) if (LOOT[k]) save.loot[k] = Math.max(save.loot[k] || 0, +d.loot[k] || 0); for (const k in d.met || {}) save.met[k] = 1; for (const k in d.sets || {}) save.sets[k] = 1; if (!save.picked) { if (SKIN[d.skin]) save.skin = d.skin; if (HAT[d.hat]) save.hat = d.hat; if (SHAPE[d.shape]) save.shape = d.shape; } if (!save.name && typeof d.name === 'string') save.name = d.name.slice(0, 8); clean(); } cloud = ref; store(); done?.();
  } catch { /* 클로드 밖에서는 이 기기에만 저장 */ }
}
// 도둑 등급: 지금까지 번 돈
export const RANK = [[0, '좀도둑'], [3000, '골목 도둑'], [8000, '밤손님'], [16000, '소문난 도둑'], [30000, '큰손의 오른팔'], [50000, '그림자 고양이'], [80000, '괴도'], [130000, '전설의 괴도'], [200000, '세상을 훔친 고양이']];
export const rank = (v = save.earn) => { let i = 0; while (i < RANK.length - 1 && v >= RANK[i + 1][0]) i++; return { i, n: RANK[i][1], at: RANK[i][0], next: RANK[i + 1]?.[0] ?? null }; };
