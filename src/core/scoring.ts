import type { Card, HandType, JokerInst } from './types';
import { HAND_BASE, OLD_MAN_X } from './balance';
import { rankChips } from './cards';
import { evaluateHand } from './hands';
import { effective, type Emit, type ScoreCtx } from './jokers';
import { isDebuffed, type ActiveBoss } from './bosses';

export type StepKind = 'base' | 'chips+' | 'mult+' | 'multx' | 'coin' | 'debuffed' | 'blocked';

export interface ScoreStep {
  source: 'hand' | 'card' | 'held' | 'ghost' | 'oldman';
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
  const ev = evaluateHand(inp.played);
  const level = inp.levels[ev.type];
  const steps: ScoreStep[] = [];
  const debuffed = [...inp.played, ...inp.held].filter(c => isDebuffed(c, inp.boss)).map(c => c.id);
  const result: ScoreResult = {
    type: ev.type, level, scoring: ev.scoring, steps, chips: 0, mult: 0, score: 0,
    coins: 0, broken: [], debuffed, blocked: false,
  };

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
    type: ev.type, played: inp.played, held: inp.held,
    handsLeftAfter: inp.handsLeftAfter, discardsLeft: inp.discardsLeft,
    deckSize: inp.deckSize, v, rand: inp.rand,
  });

  // 2단계: 계산되는 카드, 왼쪽부터
  for (const idx of ev.scoring) {
    const card = inp.played[idx];
    if (isDebuffed(card, inp.boss)) {
      steps.push({ source: 'card', index: idx, kind: 'debuffed', value: 0, chips, mult });
      continue;
    }
    const e = makeEmit('card', idx);
    e.chips(rankChips(card.rank));
    if (card.enh === 'bonus') e.chips(30);
    else if (card.enh === 'mult') e.mult(4);
    else if (card.enh === 'glass') e.xmult(2);
    inp.jokers.forEach((_, ji) => {
      const eff = effective(inp.jokers, ji);
      if (eff?.def.card) eff.def.card(ctxFor(eff.v), card, makeEmit('ghost', ji, idx));
    });
  }

  // 3단계: 손패에 남은 카드
  inp.held.forEach((card, hi) => {
    if (isDebuffed(card, inp.boss)) return;
    if (card.enh === 'steel') makeEmit('held', hi).xmult(1.5);
    inp.jokers.forEach((_, ji) => {
      const eff = effective(inp.jokers, ji);
      if (eff?.def.held) eff.def.held(ctxFor(eff.v), card, makeEmit('ghost', ji, hi));
    });
  });

  // 4단계: 귀신 독립 효과
  inp.jokers.forEach((_, ji) => {
    const eff = effective(inp.jokers, ji);
    if (eff?.def.indep) eff.def.indep(ctxFor(eff.v), makeEmit('ghost', ji));
  });

  if (inp.oldMan) makeEmit('oldman', inp.jokers.length).xmult(OLD_MAN_X);

  result.chips = chips;
  result.mult = mult;
  result.score = Math.floor(chips * mult + 1e-9);
  result.coins = coins;

  // 6단계: 도깨비불 꺼짐
  for (const idx of ev.scoring) {
    const card = inp.played[idx];
    if (card.enh === 'glass' && !isDebuffed(card, inp.boss) && inp.rand() < 0.25) result.broken.push(card.id);
  }
  return result;
}
