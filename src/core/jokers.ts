import type { Card, HandType, JokerId, JokerInst } from './types';
import { hasSuit } from './cards';
import { containsFlush, containsPair, containsStraight, containsTwoPair } from './hands';
import { GHOST_LV } from './balance';

export type Rarity = 'common' | 'uncommon' | 'rare';
export type JokerKind = 'chips' | 'mult' | 'xmult' | 'cond' | 'grow' | 'econ' | 'special' | 'rule';
// disguise: 탈 귀신, faceSame: 양반 귀신, wrap: 윤회 귀신, leftTwice: 창귀
export type GhostRule = 'disguise' | 'faceSame' | 'wrap' | 'leftTwice';

export interface ScoreCtx {
  type: HandType;
  played: Card[];
  held: Card[];
  handsLeftAfter: number;
  discardsLeft: number;
  deckSize: number;
  v: number;
  rand: () => number;
}

export interface Emit {
  chips(n: number): void;
  mult(n: number): void;
  xmult(n: number): void;
  coin(n: number): void;
}

export interface JokerDef {
  // 귀신 칸 이름표가 좁을 때 쓰는 짧은 이름
  tag?: string;
  id: JokerId;
  name: string;
  line: string;
  kind: JokerKind;
  rarity: Rarity;
  price: number;
  desc: string;
  initV?: number;
  card?(c: ScoreCtx, card: Card, e: Emit): void;
  held?(c: ScoreCtx, card: Card, e: Emit): void;
  indep?(c: ScoreCtx, e: Emit): void;
  // 자기 상태를 바꾸는 성장 효과. 장산범은 흉내 내지 않는다.
  growOnPlay?(j: JokerInst, type: HandType): void;
  growOnDiscard?(j: JokerInst, cards: Card[]): void;
  growOnClear?(j: JokerInst, discardsUsed: number): void;
  growOnDestroy?(j: JokerInst, count: number): void;
  // true를 돌려주면 사라진다
  afterPlay?(j: JokerInst): boolean;
  // 노잣돈 효과. 장산범도 흉내 낸다.
  discardCoins?(cards: Card[]): number;
  clearCoins?(rand: () => number): number;
  interestCap?: number;
  // 판정·계산 규칙을 바꾸는 효과
  rule?: GhostRule;
  // 우렁각시: 손을 낸 뒤 가장 낮은 카드 1장을 덱 밑으로 보내고 새로 뽑는다
  cycleLowest?: boolean;
  // 삼신할미: 통과하면 가장 많이 계산된 카드의 분신
  birth?: boolean;
  // 바리데기: 지옥행 직전 내기 2번 (한 번 쓰면 떠난다)
  save?: boolean;
  // 성장 귀신의 현재 상태를 보여 주는 문구
  status?(v: number): string;
}

const fmtX = (v: number) => '×' + (Math.round(v * 100) / 100).toString();

export const JOKERS: JokerDef[] = [
  { id: 'reaper', name: '견습 저승사자', tag: '견습 사자', line: '명부 보는 법은 아직 배우는 중', kind: 'chips', rarity: 'common', price: 4,
    desc: '공 +40', indep: (_c, e) => e.chips(40) },
  { id: 'mongdal', name: '몽달귀신', line: '장가도 못 가고 미련만 남았다', kind: 'chips', rarity: 'common', price: 5,
    desc: '남은 버리기 1회마다 공 +25', indep: (c, e) => { if (c.discardsLeft > 0) e.chips(25 * c.discardsLeft); } },
  { id: 'tall', name: '그슨대', line: '쳐다볼수록 키가 큰다', kind: 'chips', rarity: 'common', price: 5,
    desc: '족보에 스트레이트가 들어가면 공 +100', indep: (c, e) => { if (containsStraight(c.type)) e.chips(100); } },
  { id: 'oneeye', name: '외눈 도깨비', line: '하나만 본다', kind: 'chips', rarity: 'uncommon', price: 6,
    desc: 'A가 계산될 때마다 공 +20, 덕 +4', card: (_c, card, e) => { if (card.rank === 14) { e.chips(20); e.mult(4); } } },
  { id: 'twins', name: '쌍둥이 귀신', line: '둘이 같이 다녀야 무섭다', kind: 'mult', rarity: 'common', price: 4,
    desc: '족보에 페어가 들어가면 덕 +8', indep: (c, e) => { if (containsPair(c.type)) e.mult(8); } },
  { id: 'rooster', name: '새벽닭', line: '울기 전에 끝내라', kind: 'mult', rarity: 'common', price: 5,
    desc: '그 심판의 마지막 내기면 덕 +15', indep: (c, e) => { if (c.handsLeftAfter === 0) e.mult(15); } },
  { id: 'incense', name: '향불', line: '다 타면 끝', kind: 'mult', rarity: 'uncommon', price: 5, initV: 20,
    desc: '덕 +20. 손을 낼 때마다 1씩 줄고 0이 되면 사라진다',
    indep: (c, e) => { if (c.v > 0) e.mult(c.v); },
    afterPlay: j => { j.v -= 1; return j.v <= 0; },
    status: v => `지금 덕 +${v}` },
  { id: 'ducks', name: '원앙 귀신', line: '저승에서도 둘씩', kind: 'xmult', rarity: 'uncommon', price: 7,
    desc: '족보에 투페어가 들어가면 덕 ×2', indep: (c, e) => { if (containsTwoPair(c.type)) e.xmult(2); } },
  { id: 'egg', name: '달걀귀신', line: '얼굴이 없으니 군말도 없다', kind: 'xmult', rarity: 'uncommon', price: 6,
    desc: '낸 카드가 3장 이하면 덕 ×2', indep: (c, e) => { if (c.played.length <= 3) e.xmult(2); } },
  { id: 'fox', name: '구미호', line: '같은 빛깔로 홀린다', kind: 'xmult', rarity: 'uncommon', price: 7,
    desc: '족보에 플러시가 들어가면 덕 ×2', indep: (c, e) => { if (containsFlush(c.type)) e.xmult(2); } },
  { id: 'maiden', name: '처녀귀신', line: '한이 많을수록 세다', kind: 'xmult', rarity: 'rare', price: 8,
    desc: '덕 ×1.5', indep: (_c, e) => e.xmult(1.5) },
  { id: 'king', name: '임금 귀신', line: '왕은 손에 쥐고 있어야 왕', kind: 'xmult', rarity: 'rare', price: 8,
    desc: '손패에 남은 K 1장마다 덕 ×1.5', held: (_c, card, e) => { if (card.rank === 13) e.xmult(1.5); } },
  { id: 'hungry', name: '아귀', line: '버린 건 다 먹는다', kind: 'grow', rarity: 'common', price: 5,
    desc: '카드를 1장 버릴 때마다 공 +2가 쌓인다',
    indep: (c, e) => { if (c.v > 0) e.chips(c.v); },
    growOnDiscard: (j, cards) => { j.v += 2 * cards.length; },
    status: v => `지금 공 +${v}` },
  { id: 'totem', name: '장승', line: '가만히 서 있는 게 일', kind: 'grow', rarity: 'uncommon', price: 6,
    desc: '버리기를 한 번도 안 쓰고 심판을 통과하면 덕 +3이 쌓인다',
    indep: (c, e) => { if (c.v > 0) e.mult(c.v); },
    growOnClear: (j, used) => { if (used === 0) j.v += 3; },
    status: v => `지금 덕 +${v}` },
  { id: 'bead', name: '여우 구슬', line: '모을수록 빛난다', kind: 'grow', rarity: 'uncommon', price: 7, initV: 1,
    desc: '플러시가 들어간 족보를 낼 때마다 덕 ×0.1이 쌓인다',
    indep: (c, e) => { if (c.v > 1) e.xmult(c.v); },
    growOnPlay: (j, t) => { if (containsFlush(t)) j.v = Math.round((j.v + 0.1) * 100) / 100; },
    status: v => `지금 덕 ${fmtX(v)}` },
  { id: 'crow', name: '저승까마귀', line: '명부를 또 잃어버렸다', kind: 'grow', rarity: 'rare', price: 8, initV: 1,
    desc: '덱에서 카드가 1장 사라질 때마다 덕 ×0.25가 쌓인다',
    indep: (c, e) => { if (c.v > 1) e.xmult(c.v); },
    growOnDestroy: (j, n) => { j.v = Math.round((j.v + 0.25 * n) * 100) / 100; },
    status: v => `지금 덕 ${fmtX(v)}` },
  { id: 'goblin', name: '도깨비', line: '금 나와라 뚝딱', kind: 'econ', rarity: 'common', price: 5,
    desc: '심판을 통과할 때 노잣돈 +3', clearCoins: () => 3 },
  { id: 'pawn', name: '저승 전당포', line: '이자는 성실하게 쳐준다', kind: 'econ', rarity: 'uncommon', price: 6,
    desc: '이자 상한 5 → 10', interestCap: 10 },
  { id: 'money', name: '돈귀신', line: '다이아만 보면 눈이 돌아간다', kind: 'econ', rarity: 'uncommon', price: 6,
    desc: '다이아 카드가 계산될 때마다 1/2 확률로 노잣돈 +1',
    card: (c, card, e) => { if (hasSuit(card, 'D') && c.rand() < 0.5) e.coin(1); } },
  { id: 'rag', name: '넝마주이 귀신', tag: '넝마주이', line: '버린 얼굴은 내 거', kind: 'econ', rarity: 'common', price: 4,
    desc: '버린 그림 카드(J·Q·K) 1장마다 노잣돈 +1', discardCoins: cards => cards.filter(c => c.rank >= 11 && c.rank <= 13).length },
  { id: 'empty', name: '빈집 귀신', line: '비어 있을수록 편하다', kind: 'special', rarity: 'uncommon', price: 6,
    desc: '덱이 52장보다 적은 만큼 1장당 공 +4', indep: (c, e) => { const n = 52 - c.deckSize; if (n > 0) e.chips(4 * n); } },
  { id: 'mimic', name: '장산범', line: '네 목소리 좀 빌릴게', kind: 'special', rarity: 'rare', price: 10,
    desc: '바로 오른쪽 귀신의 효과를 흉내 낸다' },
  // ---------- 규칙을 비트는 귀신 ----------
  { id: 'tal', name: '탈 귀신', line: '얼굴만 바꾸면 남이지', kind: 'rule', rarity: 'rare', price: 8, rule: 'disguise',
    desc: '맨 오른쪽에 낸 카드가 바로 왼쪽 카드로 둔갑한다 (숫자·무늬)' },
  { id: 'yangban', name: '양반 귀신', line: '양반은 다 거기서 거기다', kind: 'rule', rarity: 'uncommon', price: 6, rule: 'faceSame',
    desc: 'J·Q·K는 서로 같은 숫자로 친다 (페어·트리플·풀하우스·포카드)' },
  { id: 'yunhoe', name: '윤회 귀신', line: '끝이 처음이고 처음이 끝이라', kind: 'rule', rarity: 'common', price: 5, rule: 'wrap',
    desc: '스트레이트가 K·A·2처럼 돌아 이어져도 된다. 스트레이트를 낼 때마다 덕 +4가 쌓인다',
    indep: (c, e) => { if (c.v > 0) e.mult(c.v); },
    growOnPlay: (j, t) => { if (containsStraight(t)) j.v += 4; },
    status: v => `지금 덕 +${v}` },
  { id: 'ureong', name: '우렁각시', line: '안 보는 사이에 치워 둘게요', kind: 'rule', rarity: 'common', price: 4, cycleLowest: true,
    desc: '손을 낼 때마다 남은 손패에서 가장 낮은 카드 1장을 덱 맨 밑으로 보내고 1장 더 뽑는다' },
  { id: 'changgwi', name: '창귀', line: '앞장서는 건 내가 하지', kind: 'rule', rarity: 'uncommon', price: 6, rule: 'leftTwice',
    desc: '맨 왼쪽에 낸 카드는 족보에 안 들어가도 계산되고, 한 번 더 계산된다' },
  { id: 'samsin', name: '삼신할미', line: '귀한 것은 하나 더 점지해 주마', kind: 'rule', rarity: 'uncommon', price: 7, birth: true,
    desc: '심판을 통과하면 그 심판에서 가장 많이 계산된 카드의 분신 1장이 덱에 생긴다' },
  { id: 'shadow', name: '그림자 귀신', line: '앞사람 하는 대로 따라 한다', kind: 'special', rarity: 'rare', price: 9,
    desc: '바로 왼쪽 귀신의 효과를 흉내 낸다' },
  { id: 'bari', name: '바리데기', line: '저승길은 내가 잘 알아', kind: 'rule', rarity: 'uncommon', price: 6, save: true,
    desc: '내기를 다 써도 업보를 못 갚으면 내기 2번을 더 얻어 온다. 한 번 쓰면 떠난다' },
];

export const JOKER_BY_ID = Object.fromEntries(JOKERS.map(j => [j.id, j])) as Record<JokerId, JokerDef>;

export function newJoker(id: JokerId, uid: number): JokerInst {
  return { uid, id, v: JOKER_BY_ID[id].initV ?? 0 };
}

// 효과를 낼 정의와 상태. 장산범은 오른쪽, 그림자 귀신은 왼쪽 이웃의 것을 쓴다.
// 흉내 내는 귀신끼리는 서로 흉내 내지 못한다.
const COPIERS = new Set<JokerId>(['mimic', 'shadow']);
export function effective(jokers: JokerInst[], i: number): { def: JokerDef; v: number } | null {
  const j = jokers[i];
  if (!COPIERS.has(j.id)) return { def: JOKER_BY_ID[j.id], v: j.v };
  const other = jokers[j.id === 'mimic' ? i + 1 : i - 1];
  if (!other || COPIERS.has(other.id)) return null;
  return { def: JOKER_BY_ID[other.id], v: other.v };
}

// 흉내까지 쳐서 이 줄에서 어떤 효과가 몇 번 나오는지 센다
export function countEffect(jokers: JokerInst[], pred: (d: JokerDef) => boolean): number {
  let n = 0;
  jokers.forEach((_, i) => { const e = effective(jokers, i); if (e && pred(e.def)) n++; });
  return n;
}

export function sellPrice(id: JokerId): number {
  return Math.max(1, Math.floor(JOKER_BY_ID[id].price / 2));
}

// ---------- 한이 풀린다 ----------

// 단계별 배율: 0단계 ×1, 1단계 ×1.5, 2단계 ×2, 3단계 ×2.5
export const ghostScale = (lv: number | undefined) => 1 + GHOST_LV.grow * (lv ?? 0);

// 귀신이 내는 점수 효과에 단계를 반영한다. 덕 곱하기는 1을 넘는 부분만 커진다 (×1.5 → ×1.75 → ×2 …).
export function scaleEmit(e: Emit, lv: number | undefined): Emit {
  const s = ghostScale(lv);
  if (s === 1) return e;
  return {
    chips: n => e.chips(Math.round(n * s)),
    mult: n => e.mult(Math.round(n * s * 10) / 10),
    xmult: n => e.xmult(Math.round((1 + (n - 1) * s) * 100) / 100),
    coin: n => e.coin(n),
  };
}
