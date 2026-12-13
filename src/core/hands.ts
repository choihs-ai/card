import type { Card, HandType, Rank } from './types';

// 귀신이 바꾸는 판정 규칙
export interface HandRules {
  // 양반 귀신: J·Q·K는 서로 같은 숫자로 친다
  faceSame?: boolean;
  // 윤회 귀신: 스트레이트가 K·A·2처럼 돌아 이어져도 된다
  wrap?: boolean;
}

export interface HandEval {
  type: HandType;
  // 계산되는 카드의 인덱스 (입력 배열 기준, 왼쪽부터)
  scoring: number[];
}

function isFlush(cards: Card[]): boolean {
  if (cards.length !== 5) return false;
  const suits = new Set(cards.filter(c => c.enh !== 'wild').map(c => c.suit));
  return suits.size <= 1;
}

function isStraight(cards: Card[], wrap = false): boolean {
  if (cards.length !== 5) return false;
  const ranks = cards.map(c => c.rank).sort((a, b) => a - b);
  if (new Set(ranks).size !== 5) return false;
  if (ranks[4] - ranks[0] === 4) return true;
  // A-2-3-4-5
  if (ranks.join(',') === '2,3,4,5,14') return true;
  if (!wrap) return false;
  // 2~A를 고리로 보고 다섯 칸이 이어지는지 본다 (Q-K-A-2-3 등)
  const set = new Set(ranks.map(r => r - 2));
  return ranks.some(r => [0, 1, 2, 3, 4].every(k => set.has((r - 2 + k) % 13)));
}

export function evaluateHand(cards: Card[], rules: HandRules = {}): HandEval {
  const n = cards.length;
  const all = cards.map((_, i) => i);
  if (n === 0) return { type: 'high', scoring: [] };

  const flush = isFlush(cards);
  const straight = isStraight(cards, rules.wrap);
  if (flush && straight) return { type: 'sflush', scoring: all };

  const key = (r: Rank): Rank => (rules.faceSame && r >= 11 && r <= 13 ? 13 : r);
  const groups = new Map<Rank, number[]>();
  cards.forEach((c, i) => {
    const g = groups.get(key(c.rank)) ?? [];
    g.push(i);
    groups.set(key(c.rank), g);
  });
  const sized = [...groups.values()].sort((a, b) => b.length - a.length || cards[b[0]].rank - cards[a[0]].rank);
  const sorted = (idx: number[]) => [...idx].sort((a, b) => a - b);

  if (sized[0].length >= 4) return { type: 'four', scoring: sorted(sized[0].slice(0, 4)) };
  if (sized[0].length === 3 && sized[1]?.length >= 2) return { type: 'full', scoring: all };
  if (flush) return { type: 'flush', scoring: all };
  if (straight) return { type: 'straight', scoring: all };
  if (sized[0].length === 3) return { type: 'three', scoring: sorted(sized[0]) };
  if (sized[0].length === 2 && sized[1]?.length === 2) return { type: 'twopair', scoring: sorted([...sized[0], ...sized[1]]) };
  if (sized[0].length === 2) return { type: 'pair', scoring: sorted(sized[0]) };

  let hi = 0;
  cards.forEach((c, i) => { if (c.rank > cards[hi].rank) hi = i; });
  return { type: 'high', scoring: [hi] };
}

export const containsPair = (t: HandType) => t === 'pair' || t === 'twopair' || t === 'three' || t === 'full' || t === 'four';
export const containsTwoPair = (t: HandType) => t === 'twopair' || t === 'full';
export const containsStraight = (t: HandType) => t === 'straight' || t === 'sflush';
export const containsFlush = (t: HandType) => t === 'flush' || t === 'sflush';
