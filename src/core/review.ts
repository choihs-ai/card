// 주막 주인의 훈수: 낸 손을, 그때 손패로 낼 수 있었던 가장 센 손과 비교해 둔다.
// 상태를 바꾸지 않는 계산(bestPlay)과 기록(notePlay)만 있다. 문구는 화면 쪽에서 만든다.
import type { Card, HandType } from './types';
import { MAX_SELECT } from './balance';
import { canPlay, cardById, previewScore, type RunState } from './run';
import { containsType } from './oath';

export interface BestPlay { cards: Card[]; score: number; type: HandType }
export interface Miss {
  handNo: number;          // 그 심판에서 몇 번째 손이었나 (1부터)
  played: Card[];
  type: HandType;
  score: number;
  best: Card[];
  bestType: HandType;
  bestScore: number;
}
export interface Review { ante: number; blind: number; hands: number; miss: Miss | null }

// 훈수로 칠 만큼 아까웠나: 1.5배 이상, 30 이상 차이
const MISS_RATIO = 1.5;
const MISS_GAP = 30;

// 앞면 카드만으로 낼 수 있는 가장 센 손. 뒷면 카드는 플레이어가 몰랐으니 셈에서 뺀다.
// 맹세를 지키는 중이면 지키는 손 중에서 고른다 (지킬 손이 없을 때만 전부).
export function bestPlay(r: RunState): BestPlay | null {
  const open = r.hand.filter(id => !r.faceDown.includes(id));
  const oath = r.oath?.kept ? r.oath.type : null;
  type Found = { ids: number[]; score: number; type: HandType };
  let best: Found | null = null;
  let keep: Found | null = null;
  for (let mask = 1; mask < 1 << open.length; mask++) {
    const ids = open.filter((_, i) => mask & (1 << i));
    if (ids.length > MAX_SELECT || canPlay(r, ids)) continue;
    const res = previewScore(r, ids);
    if (!best || res.score > best.score) best = { ids, score: res.score, type: res.type };
    if (oath && containsType(res.type, oath) && (!keep || res.score > keep.score)) keep = { ids, score: res.score, type: res.type };
  }
  if (keep) best = keep;
  if (!best) return null;
  const ids = best.ids;
  return { cards: r.hand.filter(id => ids.includes(id)).map(id => ({ ...cardById(r, id) })), score: best.score, type: best.type };
}

// 낸 손 하나를 기록한다. 그 손으로 업보를 갚았으면 훈수할 일이 아니다.
export function notePlay(r: RunState, best: BestPlay | null, played: Card[], type: HandType, score: number, cleared: boolean) {
  if (!r.review || r.review.ante !== r.ante || r.review.blind !== r.blind) r.review = { ante: r.ante, blind: r.blind, hands: 0, miss: null };
  const rv = r.review;
  rv.hands += 1;
  if (cleared || !best) return;
  const gap = best.score - score;
  if (best.score < score * MISS_RATIO || gap < MISS_GAP) return;
  if (rv.miss && rv.miss.bestScore - rv.miss.score >= gap) return;
  rv.miss = { handNo: rv.hands, played: played.map(c => ({ ...c })), type, score, best: best.cards, bestType: best.type, bestScore: best.score };
}

// 지금 심판(또는 방금 끝난 심판)의 기록
export function currentReview(r: RunState): Review | null {
  const rv = r.review;
  return rv && rv.ante === r.ante && rv.blind === r.blind && rv.hands > 0 ? rv : null;
}
