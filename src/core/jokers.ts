import type { Card, HandType, JokerId, JokerInst } from './types';
import { hasSuit, isEven, isOdd } from './cards';
import { containsFlush, containsPair, containsStraight, containsTwoPair } from './hands';

export type Rarity = 'common' | 'uncommon' | 'rare';
export type JokerKind = 'chips' | 'mult' | 'xmult' | 'cond' | 'grow' | 'econ' | 'special';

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
  // 성장 귀신의 현재 상태를 보여 주는 문구
  status?(v: number): string;
}

const allColor = (cards: Card[], red: boolean) =>
  cards.length > 0 && cards.every(c => (red ? hasSuit(c, 'H') || hasSuit(c, 'D') : hasSuit(c, 'S') || hasSuit(c, 'C')));

const fmtX = (v: number) => '×' + (Math.round(v * 100) / 100).toString();

export const JOKERS: JokerDef[] = [
  { id: 'reaper', name: '견습 저승사자', line: '명부 보는 법은 아직 배우는 중', kind: 'chips', rarity: 'common', price: 4,
    desc: '공 +40', indep: (_c, e) => e.chips(40) },
  { id: 'mongdal', name: '몽달귀신', line: '장가도 못 가고 미련만 남았다', kind: 'chips', rarity: 'common', price: 5,
    desc: '남은 버리기 1회마다 공 +25', indep: (c, e) => { if (c.discardsLeft > 0) e.chips(25 * c.discardsLeft); } },
  { id: 'water', name: '물귀신', line: '혼자는 못 간다', kind: 'chips', rarity: 'common', price: 4,
    desc: '짝수 카드(2·4·6·8·10)가 계산될 때마다 공 +10', card: (_c, card, e) => { if (isEven(card.rank)) e.chips(10); } },
  { id: 'tall', name: '그슨대', line: '쳐다볼수록 키가 큰다', kind: 'chips', rarity: 'common', price: 5,
    desc: '족보에 스트레이트가 들어가면 공 +100', indep: (c, e) => { if (containsStraight(c.type)) e.chips(100); } },
  { id: 'oneeye', name: '외눈 도깨비', line: '하나만 본다', kind: 'chips', rarity: 'uncommon', price: 6,
    desc: 'A가 계산될 때마다 공 +20, 덕 +4', card: (_c, card, e) => { if (card.rank === 14) { e.chips(20); e.mult(4); } } },
  { id: 'child', name: '동자신', line: '사탕 주면 도와준다', kind: 'mult', rarity: 'common', price: 4,
    desc: '덕 +4', indep: (_c, e) => e.mult(4) },
  { id: 'twins', name: '쌍둥이 귀신', line: '둘이 같이 다녀야 무섭다', kind: 'mult', rarity: 'common', price: 4,
    desc: '족보에 페어가 들어가면 덕 +8', indep: (c, e) => { if (containsPair(c.type)) e.mult(8); } },
  { id: 'widower', name: '홀아비 귀신', line: '홀수가 편하다', kind: 'mult', rarity: 'common', price: 4,
    desc: '홀수 카드(A·3·5·7·9)가 계산될 때마다 덕 +2', card: (_c, card, e) => { if (isOdd(card.rank)) e.mult(2); } },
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
  { id: 'lovesick', name: '상사병 귀신', line: '하트만 보면 설렌다', kind: 'cond', rarity: 'common', price: 5,
    desc: '하트 카드가 계산될 때마다 덕 +3', card: (_c, card, e) => { if (hasSuit(card, 'H')) e.mult(3); } },
  { id: 'ribbon', name: '빨간 댕기', line: '빨간 것만 좋아한다', kind: 'cond', rarity: 'common', price: 5,
    desc: '낸 카드가 모두 빨간 무늬(♥♦)면 덕 +12', indep: (c, e) => { if (allColor(c.played, true)) e.mult(12); } },
  { id: 'dark', name: '어둑시니', line: '어두울수록 커진다', kind: 'cond', rarity: 'common', price: 5,
    desc: '낸 카드가 모두 검은 무늬(♠♣)면 공 +80', indep: (c, e) => { if (allColor(c.played, false)) e.chips(80); } },
  { id: 'scholar', name: '서생 귀신', line: '과거 시험 준비 사백 년째', kind: 'grow', rarity: 'common', price: 5,
    desc: '손을 낼 때마다 공 +3이 쌓인다',
    indep: (c, e) => { if (c.v > 0) e.chips(c.v); },
    growOnPlay: j => { j.v += 3; },
    status: v => `지금 공 +${v}` },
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
  { id: 'toad', name: '업두꺼비', line: '집에 들면 복이 든다', kind: 'econ', rarity: 'common', price: 4,
    desc: '심판을 통과할 때 1/4 확률로 노잣돈 +10', clearCoins: r => (r() < 0.25 ? 10 : 0) },
  { id: 'pawn', name: '저승 전당포', line: '이자는 성실하게 쳐준다', kind: 'econ', rarity: 'uncommon', price: 6,
    desc: '이자 상한 5 → 10', interestCap: 10 },
  { id: 'money', name: '돈귀신', line: '다이아만 보면 눈이 돌아간다', kind: 'econ', rarity: 'uncommon', price: 6,
    desc: '다이아 카드가 계산될 때마다 1/2 확률로 노잣돈 +1',
    card: (c, card, e) => { if (hasSuit(card, 'D') && c.rand() < 0.5) e.coin(1); } },
  { id: 'rag', name: '넝마주이 귀신', line: '버린 얼굴은 내 거', kind: 'econ', rarity: 'common', price: 4,
    desc: '버린 그림 카드(J·Q·K) 1장마다 노잣돈 +1', discardCoins: cards => cards.filter(c => c.rank >= 11 && c.rank <= 13).length },
  { id: 'empty', name: '빈집 귀신', line: '비어 있을수록 편하다', kind: 'special', rarity: 'uncommon', price: 6,
    desc: '덱이 52장보다 적은 만큼 1장당 공 +4', indep: (c, e) => { const n = 52 - c.deckSize; if (n > 0) e.chips(4 * n); } },
  { id: 'mimic', name: '장산범', line: '네 목소리 좀 빌릴게', kind: 'special', rarity: 'rare', price: 10,
    desc: '바로 오른쪽 귀신의 효과를 흉내 낸다' },
];

export const JOKER_BY_ID = Object.fromEntries(JOKERS.map(j => [j.id, j])) as Record<JokerId, JokerDef>;

export function newJoker(id: JokerId, uid: number): JokerInst {
  return { uid, id, v: JOKER_BY_ID[id].initV ?? 0 };
}

// 효과를 낼 정의와 상태. 장산범은 오른쪽 이웃의 것을 쓴다.
export function effective(jokers: JokerInst[], i: number): { def: JokerDef; v: number } | null {
  const j = jokers[i];
  if (j.id !== 'mimic') return { def: JOKER_BY_ID[j.id], v: j.v };
  const next = jokers[i + 1];
  if (!next || next.id === 'mimic') return null;
  return { def: JOKER_BY_ID[next.id], v: next.v };
}

export function sellPrice(id: JokerId): number {
  return Math.max(1, Math.floor(JOKER_BY_ID[id].price / 2));
}
