// 자동 플레이 봇. core만 쓰고 화면은 모른다.
import type { Card, HandType, JokerId, JokerInst, Suit } from '../../src/core/types';
import { HAND_TYPES } from '../../src/core/types';
import {
  newRun, startBlind, play, discard, leaveShop, buyItem, buyPack, pickPack, skipPack,
  reroll, sellJoker, useConsumable, previewScore, handCards, canBuyItem, canBuyPack,
  pickCompanion, slotsOf, type RunState,
} from '../../src/core/run';
import { JOKER_BY_ID, newJoker, sellPrice } from '../../src/core/jokers';
import { scoreHand } from '../../src/core/scoring';
import { evaluateHand } from '../../src/core/hands';
import { TAROT_BY_ID } from '../../src/core/consumables';
import { roundTarget } from '../../src/core/balance';
import type { RunMods } from '../../src/core/meta';
import { OATH_BREAK, containsType, oathOffers } from '../../src/core/oath';

// oath: 전략 봇 + 업경 앞 맹세를 쓴다
export type BotKind = 'simple' | 'smart' | 'oath';

export interface BotResult {
  seed: string;
  won: boolean;
  ante: number;
  blind: number;
  actions: number;
  bestHand: number;
  handCounts: Record<HandType, number>;
  oaths: number;
  oathsKept: number;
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

// keep: 맹세를 지키는 손 중 가장 센 것 (없으면 null)
function bestPlay(r: RunState): { ids: number[]; score: number; breaks: boolean; keep: { ids: number[]; score: number } | null } {
  const hand = r.hand;
  const must5 = r.boss?.rules.includes('taesan') && hand.length >= 5;
  const oath = r.oath?.kept ? r.oath : null;
  let best = { ids: [hand[0]], score: -1, breaks: false };
  let keep: { ids: number[]; score: number } | null = null;
  for (const sub of subsets(hand.length, must5 ? 5 : 1, 5)) {
    if (must5 && sub.length !== 5) continue;
    const ids = sub.map(i => hand[i]);
    const res = previewScore(r, ids);
    const breaks = !!oath && !containsType(res.type, oath.type);
    if (res.score > best.score) best = { ids, score: res.score, breaks };
    if (oath && !breaks && (!keep || res.score > keep.score)) keep = { ids, score: res.score };
  }
  return { ...best, keep };
}

// 맹세: 최근에 낸 손의 75% 이상에 들어 있던 족보 중 가장 많이 곱해 주는 것. 기록이 없으면 원페어만.
function chooseOath(r: RunState): HandType | null {
  const offers = oathOffers(r.seed, r.ante, r.blind);
  const h = history.get(r) ?? [];
  if (h.length < 4) return offers.includes('pair') ? 'pair' : null;
  let pick: HandType | null = null;
  let bestMult = 0;
  for (const t of offers) {
    const f = h.filter(rec => containsType(evaluateHand(rec.played).type, t)).length / h.length;
    const mult = { pair: 1.5, twopair: 2, three: 2, straight: 2.5, flush: 2.5, full: 3 }[t as 'pair'] ?? 0;
    if (f >= 0.75 && mult > bestMult) { pick = t; bestMult = mult; }
  }
  return pick;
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
  if (r.jokers.length < slotsOf(r)) return { gain: lineupValue(r, [...r.jokers, cand]) / Math.max(1, cur), sellUid: null };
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
    if (!did && r.money >= shop.reroll + 8 && r.jokers.length < slotsOf(r)) {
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
    if (o.kind !== 'joker' || r.jokers.length >= slotsOf(r)) return;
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

export interface PlayInfo { ante: number; blind: number; target: number; score: number; handsUsed?: number }
export interface PlayOpts { mods?: RunMods | null; onPlay?: (p: PlayInfo) => void }

export function playRun(seed: string, kind: BotKind, onShop?: (r: RunState) => void, opts: PlayOpts = {}): BotResult {
  const r = newRun(seed, false, opts.mods ?? null);
  let actions = 0;
  try {
    while (r.phase !== 'won' && r.phase !== 'lost') {
      if (++actions > 3000) throw new Error('행동 3000회 초과 (무한 반복 의심)');
      if (r.phase === 'blind') {
        // 길동무: 후보 중 가장 센 귀신 (기록이 없으니 공덕 효과가 큰 쪽)
        if (r.offer) pickCompanion(r, kind === 'simple' ? r.offer[0] : pickFirstGhost(r, r.offer));
        startBlind(r, kind === 'oath' ? chooseOath(r) : null);
        continue;
      }
      if (r.phase === 'round') {
        if (r.hand.length === 0) throw new Error('손패 0장인데 라운드가 끝나지 않음');
        if (kind !== 'simple') useRoundConsumables(r);
        const found = bestPlay(r);
        let best: { ids: number[]; score: number } = found;
        let need = r.target - r.roundScore;
        if (found.breaks) {
          // 맹세를 깨도 늘어난 업보까지 한 번에 갚으면 깬다. 아니면 지키는 손, 없으면 버려서 찾는다.
          const needAfter = roundTarget(r.target * OATH_BREAK) - r.roundScore;
          if (found.score < needAfter) {
            if (found.keep) best = found.keep;
            else if (r.discardsLeft > 0) {
              const ids = chooseDiscard(r);
              if (ids.length > 0) { discard(r, ids); continue; }
            }
            if (best === found) need = needAfter;
          }
        }
        const onPace = best.score * r.handsLeft >= need;
        if (kind !== 'simple' && best.score < need && !onPace && r.discardsLeft > 0) {
          const ids = chooseDiscard(r);
          if (ids.length > 0) { discard(r, ids); continue; }
        }
        remember(r, best.ids);
        const info = { ante: r.ante, blind: r.blind, target: r.target, used: 1 + (4 - r.handsLeft) };
        const o = play(r, best.ids);
        opts.onPlay?.({ ante: info.ante, blind: info.blind, target: info.target, score: o.result.score, handsUsed: o.cleared || o.lost ? info.used : undefined });
        continue;
      }
      if (r.phase === 'shop') {
        if (kind !== 'simple') smartShop(r);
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
    return { seed, won: false, ante: r.ante, blind: r.blind, actions, bestHand: r.stats.bestHand, handCounts: r.stats.handCounts, oaths: r.stats.oaths ?? 0, oathsKept: r.stats.oathsKept ?? 0, error: (e as Error).message };
  }
  return { seed, won: r.phase === 'won', ante: r.ante, blind: r.blind, actions, bestHand: r.stats.bestHand, handCounts: r.stats.handCounts, oaths: r.stats.oaths ?? 0, oathsKept: r.stats.oathsKept ?? 0 };
}

// 기록이 없을 때 고르는 첫 귀신: 흔한 손(원페어·투페어·하이카드) 몇 개에 붙여 본다
function pickFirstGhost(r: RunState, offer: JokerId[]): JokerId {
  const sample: Card[][] = [
    [{ id: -1, suit: 'S', rank: 9 }, { id: -2, suit: 'H', rank: 9 }],
    [{ id: -1, suit: 'S', rank: 7 }, { id: -2, suit: 'H', rank: 7 }, { id: -3, suit: 'S', rank: 12 }, { id: -4, suit: 'D', rank: 12 }],
    [{ id: -1, suit: 'C', rank: 14 }],
  ];
  let best = offer[0], bestV = -1;
  for (const id of offer) {
    let v = 0;
    for (const played of sample) v += scoreHand({ played, held: [], jokers: [newJoker(id, -1)], levels: r.levels, boss: null, playedTypes: [], handsLeftAfter: 2, discardsLeft: 2, deckSize: 52, oldMan: false, rand: () => 0.99 }).score;
    v *= 1 + (ECON_VALUE[id] ?? 0) + (GROW_BONUS[id] ?? 0);
    if (v > bestV) { bestV = v; best = id; }
  }
  return best;
}
