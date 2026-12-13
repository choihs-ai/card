// 자동 플레이 봇. core만 쓰고 화면은 모른다.
import type { Card, HandType, JokerId, JokerInst, Suit } from '../../src/core/types';
import { HAND_TYPES } from '../../src/core/types';
import {
  newRun, startBlind, play, discard, leaveShop, buyItem, buyPack, pickPack, skipPack,
  reroll, sellJoker, useConsumable, previewScore, handCards, canBuyItem, canBuyPack,
  type RunState,
} from '../../src/core/run';
import { JOKER_BY_ID, newJoker, sellPrice } from '../../src/core/jokers';
import { scoreHand } from '../../src/core/scoring';
import { evaluateHand } from '../../src/core/hands';
import { TAROT_BY_ID } from '../../src/core/consumables';
import { JOKER_SLOTS } from '../../src/core/balance';

export type BotKind = 'simple' | 'smart';

export interface BotResult {
  seed: string;
  won: boolean;
  ante: number;
  blind: number;
  actions: number;
  bestHand: number;
  handCounts: Record<HandType, number>;
  error?: string;
}

function subsets(n: number, min: number, max: number): number[][] {
  const out: number[][] = [];
  const rec = (start: number, cur: number[]) => {
    if (cur.length >= min) out.push([...cur]);
    if (cur.length === max) return;
    for (let i = start; i < n; i++) { cur.push(i); rec(i + 1, cur); cur.pop(); }
  };
  rec(0, []);
  return out;
}

function bestPlay(r: RunState): { ids: number[]; score: number } {
  const hand = r.hand;
  const must5 = r.boss?.rules.includes('taesan') && hand.length >= 5;
  let best = { ids: [hand[0]], score: -1 };
  for (const sub of subsets(hand.length, must5 ? 5 : 1, 5)) {
    if (must5 && sub.length !== 5) continue;
    const ids = sub.map(i => hand[i]);
    const s = previewScore(r, ids).score;
    if (s > best.score) best = { ids, score: s };
  }
  return best;
}

function mainSuit(cards: Card[]): [Suit, number] {
  const cnt: Record<Suit, number> = { S: 0, H: 0, D: 0, C: 0 };
  for (const c of cards) cnt[c.suit]++;
  return (Object.entries(cnt) as [Suit, number][]).sort((a, b) => b[1] - a[1])[0];
}

function chooseDiscard(r: RunState): number[] {
  const cards = handCards(r);
  const [suit, n] = mainSuit(cards);
  const byRank = new Map<number, Card[]>();
  for (const c of cards) byRank.set(c.rank, [...(byRank.get(c.rank) ?? []), c]);
  let keep: Card[];
  if (n >= 4) keep = cards.filter(c => c.suit === suit || c.enh === 'wild');
  else {
    keep = cards.filter(c => (byRank.get(c.rank)!.length >= 2));
    if (keep.length === 0) keep = [...cards].sort((a, b) => b.rank - a.rank).slice(0, 2);
  }
  const keepIds = new Set(keep.map(c => c.id));
  return cards.filter(c => !keepIds.has(c.id) && c.enh !== 'steel' && c.enh !== 'gold')
    .sort((a, b) => a.rank - b.rank).slice(0, 5).map(c => c.id);
}

function favoriteHand(r: RunState): HandType {
  const h = history.get(r) ?? [];
  const cnt = Object.fromEntries(HAND_TYPES.map(t => [t, 0])) as Record<HandType, number>;
  for (const rec of h) cnt[evaluateHand(rec.played).type] += 1;
  let best: HandType = 'pair';
  for (const t of HAND_TYPES) if (cnt[t] > cnt[best]) best = t;
  return best;
}

function tarotTargets(_r: RunState, id: keyof typeof TAROT_BY_ID, pool: Card[]): number[] {
  const t = TAROT_BY_ID[id];
  if (t.suit) {
    const [suit] = mainSuit(pool);
    const target = t.suit === suit ? pool.filter(c => c.suit !== suit) : pool.filter(c => c.suit !== t.suit);
    return target.slice(0, t.max).map(c => c.id);
  }
  if (id === 'destroy') return [...pool].sort((a, b) => a.rank - b.rank).slice(0, t.max).map(c => c.id);
  return [...pool].sort((a, b) => b.rank - a.rank).filter(c => !c.enh).slice(0, t.max).map(c => c.id);
}

interface PlayRecord { played: Card[]; held: Card[]; handsLeftAfter: number; discardsLeft: number }
const history = new WeakMap<RunState, PlayRecord[]>();

function remember(r: RunState, ids: number[]) {
  const h = history.get(r) ?? [];
  const played = r.hand.filter(id => ids.includes(id)).map(id => ({ ...handCards(r).find(c => c.id === id)! }));
  const held = handCards(r).filter(c => !ids.includes(c.id)).map(c => ({ ...c }));
  h.push({ played, held, handsLeftAfter: r.handsLeft - 1, discardsLeft: r.discardsLeft });
  if (h.length > 12) h.shift();
  history.set(r, h);
}

const KIND_ORDER: Record<string, number> = { chips: 0, cond: 0, mult: 1, econ: 1, special: 1, rule: 1, grow: 2, xmult: 3 };

function arrange(jokers: JokerInst[]): JokerInst[] {
  // 더하기 귀신은 왼쪽, 곱하기 귀신은 오른쪽. 장산범은 가장 센 곱하기 귀신 바로 왼쪽,
  // 그림자 귀신은 맨 오른쪽(바로 왼쪽의 곱하기 귀신을 흉내).
  const rest = jokers.filter(j => j.id !== 'mimic' && j.id !== 'shadow');
  const sorted = [...rest].sort((a, b) => KIND_ORDER[JOKER_BY_ID[a.id].kind] - KIND_ORDER[JOKER_BY_ID[b.id].kind]);
  const mimic = jokers.find(j => j.id === 'mimic');
  if (mimic) sorted.splice(Math.max(0, sorted.length - 1), 0, mimic);
  const shadow = jokers.find(j => j.id === 'shadow');
  if (shadow) sorted.push(shadow);
  return sorted;
}

const ECON_VALUE: Partial<Record<JokerId, number>> = { goblin: 0.1, pawn: 0.06, money: 0.06, rag: 0.06 };
const GROW_BONUS: Partial<Record<JokerId, number>> = { yunhoe: 0.08, hungry: 0.1, totem: 0.1, bead: 0.15, crow: 0.08, incense: 0.05 };
// 지난 손을 다시 계산하는 것만으로는 안 보이는 가치 (족보를 새로 만들어 주거나, 덱·판을 바꾸는 귀신)
const RULE_VALUE: Partial<Record<JokerId, number>> = { tal: 0.35, yangban: 0.15, yunhoe: 0.06, ureong: 0.1, samsin: 0.1, bari: 0.15 };

function lineupValue(r: RunState, jokers: JokerInst[]): number {
  const h = history.get(r) ?? [];
  if (h.length === 0) return jokers.length;
  const ordered = arrange(jokers);
  let total = 0;
  for (const rec of h) {
    total += scoreHand({
      played: rec.played, held: rec.held, jokers: ordered, levels: r.levels, boss: null, playedTypes: [],
      handsLeftAfter: rec.handsLeftAfter, discardsLeft: rec.discardsLeft, deckSize: r.deck.length,
      oldMan: false, rand: () => 0.99,
    }).score;
  }
  const avg = total / h.length;
  let bonus = 0;
  for (const j of jokers) bonus += (ECON_VALUE[j.id] ?? 0) + (RULE_VALUE[j.id] ?? 0) + (GROW_BONUS[j.id] ?? 0) * Math.max(0, 1 - r.ante / 8);
  return avg * (1 + bonus);
}

function bestSwap(r: RunState, id: JokerId): { gain: number; sellUid: number | null } {
  const cur = lineupValue(r, r.jokers);
  const cand = newJoker(id, -1);
  if (r.jokers.length < JOKER_SLOTS) return { gain: lineupValue(r, [...r.jokers, cand]) / Math.max(1, cur), sellUid: null };
  let best = { gain: 0, sellUid: null as number | null };
  for (const j of r.jokers) {
    const v = lineupValue(r, [...r.jokers.filter(x => x.uid !== j.uid), cand]) / Math.max(1, cur);
    if (v > best.gain) best = { gain: v, sellUid: j.uid };
  }
  return best;
}

function smartShop(r: RunState) {
  for (let guard = 0; guard < 30; guard++) {
    let did = false;
    const shop = r.shop!;
    // 귀신: 최근 손을 새 조합으로 다시 계산해서 이득일 때만
    shop.items.forEach((it, i) => {
      if (it.sold || it.kind !== 'joker') return;
      const { gain, sellUid } = bestSwap(r, it.id);
      const need = sellUid === null ? 1.02 : 1.15;
      if (gain < need) return;
      if (sellUid !== null) {
        if (r.money + sellPrice(r.jokers.find(j => j.uid === sellUid)!.id) < it.price) return;
        sellJoker(r, sellUid);
      }
      if (!canBuyItem(r, i)) { buyItem(r, i); did = true; }
      r.jokers = arrange(r.jokers);
    });
    // 제물·부적
    shop.items.forEach((it, i) => {
      if (it.sold || it.kind !== 'consumable') return;
      if (r.money - it.price < 4) return;
      if (it.item.kind === 'planet' && it.item.hand !== favoriteHand(r)) return;
      if (!canBuyItem(r, i)) { buyItem(r, i); did = true; }
    });
    // 제물은 바로 쓴다
    for (let i = r.consumables.length - 1; i >= 0; i--) if (r.consumables[i].kind === 'planet') useConsumable(r, i, []);
    // 꾸러미
    shop.packs.forEach((p, i) => {
      if (p.sold || r.money - p.price < 5) return;
      if (!canBuyPack(r, i)) {
        buyPack(r, i);
        did = true;
        resolvePack(r);
      }
    });
    if (!did && r.money >= shop.reroll + 8 && r.jokers.length < JOKER_SLOTS) {
      reroll(r);
      did = true;
    }
    if (!did) break;
  }
}

function resolvePack(r: RunState) {
  const pack = r.pack!;
  let pickIdx = -1;
  let targets: number[] = [];
  let bestGain = 1.02;
  pack.options.forEach((o, i) => {
    if (o.kind !== 'joker' || r.jokers.length >= JOKER_SLOTS) return;
    const g = bestSwap(r, o.id).gain;
    if (g > bestGain) { bestGain = g; pickIdx = i; }
  });
  if (pickIdx < 0) pack.options.forEach((o, i) => {
    if (pickIdx >= 0) return;
    if (o.kind === 'consumable' && o.item.kind === 'planet' && o.item.hand === favoriteHand(r)) pickIdx = i;
  });
  if (pickIdx < 0) pack.options.forEach((o, i) => {
    if (pickIdx >= 0) return;
    if (o.kind === 'card' && o.card.enh) pickIdx = i;
    if (o.kind === 'consumable' && o.item.kind === 'tarot') {
      pickIdx = i;
      targets = tarotTargets(r, o.item.id, pack.targets);
    }
    if (o.kind === 'consumable' && o.item.kind === 'planet') pickIdx = i;
  });
  if (pickIdx < 0 || pickPack(r, pickIdx, targets)) skipPack(r);
  r.jokers = arrange(r.jokers);
}

function useRoundConsumables(r: RunState) {
  for (let i = r.consumables.length - 1; i >= 0; i--) {
    const c = r.consumables[i];
    if (c.kind === 'planet') useConsumable(r, i, []);
    else useConsumable(r, i, tarotTargets(r, c.id, handCards(r)));
  }
}

export function playRun(seed: string, kind: BotKind, onShop?: (r: RunState) => void): BotResult {
  const r = newRun(seed);
  let actions = 0;
  try {
    while (r.phase !== 'won' && r.phase !== 'lost') {
      if (++actions > 3000) throw new Error('행동 3000회 초과 (무한 반복 의심)');
      if (r.phase === 'blind') { startBlind(r); continue; }
      if (r.phase === 'round') {
        if (r.hand.length === 0) throw new Error('손패 0장인데 라운드가 끝나지 않음');
        if (kind === 'smart') useRoundConsumables(r);
        const best = bestPlay(r);
        const need = r.target - r.roundScore;
        const onPace = best.score * r.handsLeft >= need;
        if (kind === 'smart' && best.score < need && !onPace && r.discardsLeft > 0) {
          const ids = chooseDiscard(r);
          if (ids.length > 0) { discard(r, ids); continue; }
        }
        remember(r, best.ids);
        play(r, best.ids);
        continue;
      }
      if (r.phase === 'shop') {
        if (kind === 'smart') smartShop(r);
        else {
          const i = r.shop!.items.findIndex((it, k) => it.kind === 'joker' && !canBuyItem(r, k));
          if (i >= 0) buyItem(r, i);
        }
        if (r.pack) skipPack(r);
        onShop?.(r);
        leaveShop(r);
        continue;
      }
    }
  } catch (e) {
    return { seed, won: false, ante: r.ante, blind: r.blind, actions, bestHand: r.stats.bestHand, handCounts: r.stats.handCounts, error: (e as Error).message };
  }
  return { seed, won: r.phase === 'won', ante: r.ante, blind: r.blind, actions, bestHand: r.stats.bestHand, handCounts: r.stats.handCounts };
}
