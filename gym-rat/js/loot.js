// 훔칠 물건: 이름, 값, 무게, 크기, 귀한 정도(0..2), 어울리는 방. 판마다 다르게 놓는다
import { rng, hyp } from './phys.js';
import { SPOTS } from './spots.js';
import { MID, HZ, HOUSE } from './plan.js';

const L = (n, v, w, t, r, s = 1.15, o = {}) => ({ n, v, w, t, r, s, ...o });
export const LOOT = {
  sock: L('양말 한 짝', 30, .3, 0, 'BUTGC', 1.1), tissue: L('두루마리 휴지', 40, .5, 0, 'TKLQ', 1.05), ramen: L('컵라면', 60, .5, 0, 'KLGP'), can: L('참치 캔', 90, .7, 0, 'KUVP', 1.2), chick: L('닭가슴살', 70, .6, 0, 'KGQ'), remote: L('리모컨', 80, .4, 0, 'LBP'), book: L('운동 비법서', 100, 1.2, 0, 'LGBHP'), cactus: L('선인장', 110, 1, 0, 'LHTBV', 1.05), toycar: L('장난감 자동차', 120, .8, 0, 'LBHP', 1.1), keys: L('열쇠 꾸러미', 130, .4, 0, 'HKUE', 1.25),
  glasses: L('선글라스', 170, .3, 1, 'BHLCE', 1.2), dryer: L('드라이기', 160, 1.1, 1, 'TBC', 1.1), lp: L('초판 LP', 180, .7, 1, 'LGP'), perfume: L('근육 향수', 190, .6, 1, 'TBC', 1.2), teddy: L('애착 곰인형', 200, 1, 1, 'BLP', 1.05, { love: 1 }), protein: L('단백질 통', 210, 1.8, 1, 'GKQP', 1.1, { love: 1 }), wallet: L('지갑', 220, .4, 1, 'HLBEC'), teapot: L('은주전자', 230, 1.4, 1, 'KLV', 1.05), uku: L('우쿨렐레', 240, 1.2, 1, 'LBPV', 1.05), shoe: L('한정판 운동화', 250, 1.2, 1, 'HGUEC', 1.05), headphone: L('헤드폰', 260, .8, 1, 'GLBP', 1.05), cash: L('비상금 뭉치', 280, .5, 1, 'BUHLVE'), gamepad: L('게임기', 290, .8, 1, 'LBP', 1.1), camera: L('카메라', 300, 1, 1, 'LBCV', 1.05), piggy: L('벌크업 저금통', 310, 2, 1, 'BGP', 1.05), cake: L('득근 케이크', 330, 2.2, 1, 'KP', 1.05), cleaner: L('로봇 청소기', 340, 2.6, 1, 'HLUVE', 1.1, { floor: 1 }),
  smart: L('최신 스마트폰', 420, .5, 2, 'LBGQ', 1.1), cupg: L('피트니스 우승컵', 450, 2, 2, 'GLP', 1.05, { love: 1 }), watch: L('금시계', 480, .5, 2, 'BTCQ', 1.15), medal: L('금메달', 500, .7, 2, 'GLP', 1.15, { love: 1 }), laptop: L('노트북', 520, 1.8, 2, 'LBP'), jewel: L('보석함', 620, 1.8, 2, 'BTC', 1.05), paint: L('명화 <근육의 밤>', 660, 2.8, 2, 'LHE', 1.05), ring: L('다이아 반지', 700, .3, 2, 'BTKCQ', 1.2), belt: L('챔피언 벨트', 740, 2.4, 2, 'GBC', 1, { love: 1 }), gdumb: L('황금 덤벨', 820, 4.5, 2, 'GUV', 1.15, { love: 1 }), crown: L('황금 왕관', 900, 1.6, 2, 'BLC', 1.1), gold: L('금괴 세 개', 980, 4, 2, 'UBV', 1.1),
  mug: L('하체는 언젠가 머그컵', 50, .5, 0, '', 1, { own: 1 }), frame: L('아기 때 사진', 90, .7, 0, '', 1, { own: 1, love: 1 }), globe: L('지구본', 160, 1.3, 1, '', 1, { own: 1 }), trophy: L('동네 대회 트로피', 270, 1.4, 1, '', 1.35, { own: 1, love: 1 }), vase: L('도자기 꽃병', 320, 2, 1, '', 1.6, { own: 1 }),
  bream: L('도미', 760, 3.5, 3, 'L', 1, { fish: 1 }), mackerel: L('고등어', 680, 3, 3, 'K', 1, { fish: 1 }), puffer: L('복어', 720, 3.2, 3, 'K', 1, { fish: 1 }), koi: L('비단잉어', 880, 3.5, 3, 'T', 1, { fish: 1 }), angler: L('심해 아귀', 1100, 4.5, 3, 'C', 1, { fish: 1 }), tuna: L('통참치', 1200, 5.5, 3, 'G', 1, { fish: 1 }), salmon: L('연어', 820, 3.6, 3, 'G', 1, { fish: 1 }), flatfish: L('광어', 780, 3.2, 3, 'U', 1, { fish: 1 }), croaker: L('굴비', 700, 2.6, 3, 'P', 1, { fish: 1 }),
};
export const KINDS = Object.keys(LOOT);
// 도감 묶음: 다 모으면 한 번 큰 상금
export const SETS = [{ k: 'fish', n: '대물', v: 8000, f: k => LOOT[k].fish }, { k: 't2', n: '귀한 물건', v: 5000, f: k => LOOT[k].t === 2 }, { k: 't1', n: '쏠쏠한 물건', v: 3000, f: k => LOOT[k].t === 1 }, { k: 't0', n: '잡동사니', v: 1500, f: k => LOOT[k].t === 0 }].map(s => ({ ...s, L: KINDS.filter(s.f) }));
export { NAME as ROOMK } from './plan.js';
const WT = [[.80, .20, 0], [.34, .60, .06], [.05, .50, .45], [0, .22, .78]];          // 자리마다 싼 것·쏠쏠한 것·귀한 것이 나올 확률

// 한 판의 물건들. ev: 오늘의 사건, fish: 생선 자리들(sim이 고른다)
export function spread(seed, players = 1, ev = {}) {
  const r = rng(seed * 131 + 17), out = [], n = [9, 17, 11, 5].map((k, i) => Math.round(k * (1 + .22 * (players - 1)) * (i === 0 && ev.cash ? 1.3 : 1))), P = SPOTS[HOUSE].map(s => [s, r()]).sort((a, b) => a[1] - b[1]).map(a => a[0]), used = new Map(), rc = {};
  const near = s => out.some(o => o.room === s[3] && Math.abs(o.y - s[1]) < 1.4 && hyp(o.x - s[0], o.z - s[2]) < (s[4] ? 1.7 : 5)), cnt = [0, 0, 0, 0];
  for (let pass = 0; pass < 2; pass++) for (const s of P) {
    const c = s[4]; if (cnt[c] >= n[c] || s.u === seed && 0 || near(s)) continue; if ((rc[s[3]] || 0) > 5 + players * 1.4 + (ev.room === s[3] ? 6 : 0) && !pass) continue;
    let q = r(), t = q < WT[c][0] ? 0 : q < WT[c][0] + WT[c][1] ? 1 : 2; let C = KINDS.filter(k => LOOT[k].t === t && !LOOT[k].own && (LOOT[k].r.includes(s[3]) || r() < .10) && (!LOOT[k].floor || c === 0) && (used.get(k) || 0) < (t === 2 ? 1 : 2)); if (ev.cash && r() < .35) C = ['cash']; if (!C.length) continue;
    const k = C[Math.floor(r() * C.length)], K = LOOT[k]; used.set(k, (used.get(k) || 0) + 1); cnt[c]++; rc[s[3]] = (rc[s[3]] || 0) + 1; out.push({ k, x: s[0], y: s[1], z: s[2], room: s[3], c, ry: (r() - .5) * 1.4 + face(s), v: Math.round(K.v * (.9 + r() * .2) * (ev.room === s[3] ? 1.5 : 1) / 10) * 10 });
  } return out;
}
// 여분: 판이 끝날 때까지 물건이 떨어지지 않게 미리 정해 둔다
export function extra(seed, n, ev = {}) {
  const r = rng(seed * 211 + 5), out = [], S = SPOTS[HOUSE].filter(s => s[4] < 3); for (let g = 0; out.length < n && g < n * 6; g++) {
    const s = S[Math.floor(r() * S.length)], c = s[4]; if (out.some(o => hyp(o.x - s[0], o.z - s[2]) < .5 && Math.abs(o.y - s[1]) < 1)) continue; const q = r(), t = q < WT[c][0] ? 0 : q < WT[c][0] + WT[c][1] ? 1 : 2, C = KINDS.filter(k => LOOT[k].t === t && !LOOT[k].own && (LOOT[k].r.includes(s[3]) || r() < .10) && (!LOOT[k].floor || c === 0)); if (!C.length) continue;
    const k = C[Math.floor(r() * C.length)], K = LOOT[k]; out.push({ k, x: s[0], y: s[1], z: s[2], room: s[3], c, ry: (r() - .5) * 1.4 + face(s), v: Math.round(K.v * (.9 + r() * .2) * (ev.room === s[3] ? 1.5 : 1) / 10) * 10 });
  } return out;
}
// 물건이 방 가운데를 보게 놓는다
const face = s => { const m = MID[s[3]]; return m ? Math.atan2(m[0] - s[0], m[1] - s[2]) : s[2] < HZ ? 0 : Math.PI; };
export const won = v => Math.round(v).toLocaleString('ko-KR') + '원';
