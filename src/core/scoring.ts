import type { Card, HandType, JokerInst } from './types';
import { HAND_BASE, OLD_MAN_X } from './balance';
import { rankChips } from './cards';
import { evaluateHand, type HandRules } from './hands';
import { countEffect, effective, scaleEmit, type Emit, type GhostRule, type ScoreCtx } from './jokers';
import { isDebuffed, type ActiveBoss } from './bosses';
import { containsType } from './oath';

// again: 창귀가 맨 왼쪽 카드를 한 번 더 셀 때, disguise: 탈 귀신이 맨 오른쪽 카드를 둔갑시킬 때
export type StepKind = 'base' | 'chips+' | 'mult+' | 'multx' | 'coin' | 'debuffed' | 'blocked' | 'again' | 'disguise';

export interface ScoreStep {
  source: 'hand' | 'card' | 'held' | 'ghost' | 'oldman' | 'oath';
  // card: 낸 카드 인덱스, held: 손패 인덱스, ghost: 귀신 칸 인덱스
  index: number;
  kind: StepKind;
  value: number;
  chips: number;
  mult: number;
  // 카드에 반응한 귀신이면 그 카드의 인덱스
  cardIndex?: number;
}

export interface ScoreInput {
  played: Card[];
  held: Card[];
  jokers: JokerInst[];
  levels: Record<HandType, number>;
  boss: ActiveBoss | null;
  playedTypes: HandType[];
  handsLeftAfter: number;
  discardsLeft: number;
  deckSize: number;
  oldMan: boolean;
  rand: () => number;
  // 지키고 있는 맹세 (깨졌거나 안 했으면 없음)
  oath?: { type: HandType; mult: number } | null;
}

export interface ScoreResult {
  type: HandType;
  level: number;
  scoring: number[];
  steps: ScoreStep[];
  chips: number;
  mult: number;
  score: number;
  coins: number;
  broken: number[];
  debuffed: number[];
  blocked: boolean;
  // 탈 귀신이 둔갑시킨 카드 (맨 오른쪽 카드의 새 모습)
  disguised: Card | null;
}

export interface ActiveRules extends HandRules {
  disguise: boolean;
  // 창귀 수 (장산범·그림자 귀신이 흉내 내면 늘어난다)
  leftTwice: number;
}

export function rulesOf(jokers: JokerInst[]): ActiveRules {
  const n = (r: GhostRule) => countEffect(jokers, d => d.rule === r);
  return { faceSame: n('faceSame') > 0, wrap: n('wrap') > 0, disguise: n('disguise') > 0, leftTwice: n('leftTwice') };
}

// 탈 귀신: 맨 오른쪽 카드가 바로 왼쪽 카드의 숫자·무늬로 둔갑한다. 강화와 정체(id)는 그대로.
export function disguisePlayed(played: Card[], on: boolean): Card[] {
  if (!on || played.length < 2) return played;
  const n = played.length;
  return [...played.slice(0, n - 1), { ...played[n - 1], suit: played[n - 2].suit, rank: played[n - 2].rank }];
}

// 귀신 규칙까지 반영한 족보
export function handTypeFor(played: Card[], jokers: JokerInst[]): HandType {
  const rules = rulesOf(jokers);
  return evaluateHand(disguisePlayed(played, rules.disguise), rules).type;
}

export function baseFor(type: HandType, level: number, boss: ActiveBoss | null) {
  const b = HAND_BASE[type];
  let chips = b.chips + (level - 1) * b.lvChips;
  let mult = b.mult + (level - 1) * b.lvMult;
  if (boss?.rules.includes('ogwan')) {
    chips = Math.ceil(chips / 2);
    mult = Math.ceil(mult / 2);
  }
  return { chips, mult };
}

export function scoreHand(inp: ScoreInput): ScoreResult {
  const rules = rulesOf(inp.jokers);
  const played = disguisePlayed(inp.played, rules.disguise);
  const ev = evaluateHand(played, rules);
  const level = inp.levels[ev.type];
  const steps: ScoreStep[] = [];
  const debuffed = [...played, ...inp.held].filter(c => isDebuffed(c, inp.boss)).map(c => c.id);
  // 창귀: 맨 왼쪽 카드는 족보에 안 들어가도 계산된다
  const scoring = rules.leftTwice > 0 && played.length > 0 && !ev.scoring.includes(0) ? [0, ...ev.scoring] : ev.scoring;
  const disguised = played !== inp.played ? played[played.length - 1] : null;
  const result: ScoreResult = {
    type: ev.type, level, scoring, steps, chips: 0, mult: 0, score: 0,
    coins: 0, broken: [], debuffed, blocked: false, disguised,
  };
  if (disguised) steps.push({ source: 'card', index: played.length - 1, kind: 'disguise', value: 0, chips: 0, mult: 0 });

  if (inp.boss?.rules.includes('yeomra') && inp.playedTypes.includes(ev.type)) {
    result.blocked = true;
    steps.push({ source: 'hand', index: 0, kind: 'blocked', value: 0, chips: 0, mult: 0 });
    return result;
  }

  let { chips, mult } = baseFor(ev.type, level, inp.boss);
  steps.push({ source: 'hand', index: 0, kind: 'base', value: 0, chips, mult });

  let coins = 0;
  const makeEmit = (source: ScoreStep['source'], index: number, cardIndex?: number): Emit => ({
    chips: n => { chips += n; steps.push({ source, index, kind: 'chips+', value: n, chips, mult, cardIndex }); },
    mult: n => { mult += n; steps.push({ source, index, kind: 'mult+', value: n, chips, mult, cardIndex }); },
    xmult: n => { mult *= n; steps.push({ source, index, kind: 'multx', value: n, chips, mult, cardIndex }); },
    coin: n => { coins += n; steps.push({ source, index, kind: 'coin', value: n, chips, mult, cardIndex }); },
  });

  const ctxFor = (v: number): ScoreCtx => ({
    type: ev.type, played, held: inp.held,
    handsLeftAfter: inp.handsLeftAfter, discardsLeft: inp.discardsLeft,
    deckSize: inp.deckSize, v, rand: inp.rand,
  });

  // 2단계: 계산되는 카드, 왼쪽부터. 창귀가 있으면 맨 왼쪽 카드는 한 번 더.
  for (const idx of scoring) {
    const card = played[idx];
    if (isDebuffed(card, inp.boss)) {
      steps.push({ source: 'card', index: idx, kind: 'debuffed', value: 0, chips, mult });
      continue;
    }
    const reps = idx === 0 ? 1 + rules.leftTwice : 1;
    for (let k = 0; k < reps; k++) {
      if (k > 0) steps.push({ source: 'card', index: idx, kind: 'again', value: k, chips, mult });
      const e = makeEmit('card', idx);
      e.chips(rankChips(card.rank));
      if (card.enh === 'bonus') e.chips(30);
      else if (card.enh === 'mult') e.mult(4);
      else if (card.enh === 'glass') e.xmult(2);
      inp.jokers.forEach((_, ji) => {
        const eff = effective(inp.jokers, ji);
        if (eff?.def.card) eff.def.card(ctxFor(eff.v), card, scaleEmit(makeEmit('ghost', ji, idx), inp.jokers[ji].lv));
      });
    }
  }

  // 3단계: 손패에 남은 카드
  inp.held.forEach((card, hi) => {
    if (isDebuffed(card, inp.boss)) return;
    if (card.enh === 'steel') makeEmit('held', hi).xmult(1.5);
    inp.jokers.forEach((_, ji) => {
      const eff = effective(inp.jokers, ji);
      if (eff?.def.held) eff.def.held(ctxFor(eff.v), card, scaleEmit(makeEmit('ghost', ji, hi), inp.jokers[ji].lv));
    });
  });

  // 4단계: 귀신 독립 효과
  inp.jokers.forEach((_, ji) => {
    const eff = effective(inp.jokers, ji);
    if (eff?.def.indep) eff.def.indep(ctxFor(eff.v), scaleEmit(makeEmit('ghost', ji), inp.jokers[ji].lv));
  });

  if (inp.oldMan) makeEmit('oldman', inp.jokers.length).xmult(OLD_MAN_X);
  // 맹세한 족보가 들어간 손: 맨 마지막에 덕을 곱한다
  if (inp.oath && containsType(ev.type, inp.oath.type)) makeEmit('oath', 0).xmult(inp.oath.mult);

  result.chips = chips;
  result.mult = mult;
  result.score = Math.floor(chips * mult + 1e-9);
  result.coins = coins;

  // 6단계: 도깨비불 꺼짐
  for (const idx of scoring) {
    const card = played[idx];
    if (card.enh === 'glass' && !isDebuffed(card, inp.boss) && inp.rand() < 0.25) result.broken.push(card.id);
  }
  return result;
}
