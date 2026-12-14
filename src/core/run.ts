import type { BossRule, Card, Consumable, Enh, HandType, JokerId, JokerInst, Suit, TarotId } from './types';
import { ENHS, HAND_TYPES, RANKS, SUITS } from './types';
import {
  ANTES, CONSUMABLE_PRICE, CONSUMABLE_SLOTS, DISCARDS_PER_ROUND, HAND_SIZE, HANDS_PER_ROUND,
  INTEREST_CAP, INTEREST_PER, MAX_SELECT, RARITY_WEIGHT,
  SHOP_PACK_SLOTS, START_MONEY, BLIND_REWARD, roundTarget, targetFor,
} from './balance';
import { Rng, type RngState } from './rng';
import { cardLabel, sortCards, standardDeck } from './cards';
import { JOKERS, JOKER_BY_ID, countEffect, effective, newJoker, sellPrice, type Rarity } from './jokers';
import { BOSS_BY_ANTE, type ActiveBoss } from './bosses';
import { handTypeFor, scoreHand, type ScoreResult } from './scoring';
import { TAROTS, TAROT_BY_ID, applyTarot } from './consumables';
import type { Review } from './review';
import { OATH_BREAK, OATH_BY_TYPE, containsType, oathOffers, type Oath } from './oath';
import { HAND_NAME } from './consumables';
import { BASE_MODS, companionOffer, type RunMods } from './meta';
import { GHOST_LV } from './balance';

export type Phase = 'blind' | 'round' | 'shop' | 'won' | 'lost';
export type PackKind = 'cards' | 'planets' | 'tarots' | 'jokers';
export const PACK_PRICE: Record<PackKind, number> = { cards: 4, planets: 4, tarots: 4, jokers: 6 };

export type ShopItem =
  | { kind: 'joker'; id: JokerId; price: number; sold?: boolean }
  | { kind: 'consumable'; item: Consumable; price: number; sold?: boolean };

export interface ShopPack { kind: PackKind; price: number; sold?: boolean }

export type PackOption =
  | { kind: 'card'; card: Card }
  | { kind: 'joker'; id: JokerId }
  | { kind: 'consumable'; item: Consumable };

export interface OpenPack {
  kind: PackKind;
  options: PackOption[];
  // 부적첩에서 대상을 고를 카드
  targets: Card[];
}

// note: 돈이 아닌 일 (삼신할미의 분신 등)을 장부에 적을 때
export interface SettleLine { label: string; amount: number; note?: boolean }

export interface RunStats {
  bestHand: number;
  bestHandType: HandType | null;
  bestHandCards: Card[];
  handCounts: Record<HandType, number>;
  hands: number;
  discards: number;
  boughtJokers: JokerId[];
  // 업경 앞 맹세: 한 번 / 지키고 통과 (이전 저장에는 없을 수 있다)
  oaths?: number;
  oathsKept?: number;
  oathsBroken?: number;
}

export interface RunState {
  // 2: 귀신 개편 (규칙을 비트는 귀신 8종)
  version: 2;
  seed: string;
  seeded: boolean;
  // 오늘의 심판으로 시작한 판이면 그 날짜 (한국 시간)
  daily?: string;
  ante: number;
  blind: number;
  phase: Phase;
  deck: Card[];
  draw: number[];
  hand: number[];
  discarded: number[];
  faceDown: number[];
  sortMode: 'rank' | 'suit';
  money: number;
  jokers: JokerInst[];
  consumables: Consumable[];
  levels: Record<HandType, number>;
  handsLeft: number;
  discardsLeft: number;
  discardsUsed: number;
  roundScore: number;
  target: number;
  playedTypes: HandType[];
  boss: ActiveBoss | null;
  borrowedRule: BossRule;
  luck: RngState | null;
  shop: { items: ShopItem[]; packs: ShopPack[]; reroll: number; rng: RngState; packCount: number } | null;
  pack: OpenPack | null;
  lastSettle: SettleLine[];
  // 주막 주인 훈수용 기록 (화면에서 채운다)
  review?: Review | null;
  // 이번 심판의 맹세
  oath?: Oath | null;
  // 업경 들여다보기로 본 덱 위 카드 (다음에 뽑을 때까지)
  peek?: number[] | null;
  // 대왕들이 이번 판에 이미 한 '기억' 대사 (같은 말을 두 번 안 하게)
  said?: string[];
  nextId: number;
  nextUid: number;
  stats: RunStats;
  // 이번 심판에서 카드별로 계산된 횟수 (삼신할미)
  scored: Record<number, number>;
  // 화면 쪽 표시: 통과 직후 장면·정산을 아직 다 못 본 상태 (앱을 닫았다 열어도 이어서 보여 준다)
  uiPending?: 'clear' | null;
  // 저승 장부에서 실어 온 조건 (없으면 기본값)
  mods?: RunMods;
  // 길동무 후보 (첫 심판 전에 하나 고른다)
  offer?: JokerId[] | null;
}

export const modsOf = (r: RunState): RunMods => r.mods ?? BASE_MODS;
export const slotsOf = (r: RunState) => modsOf(r).slots;

const zeroLevels = () => Object.fromEntries(HAND_TYPES.map(h => [h, 1])) as Record<HandType, number>;

export function newRun(seed: string, seeded = false, mods: RunMods | null = null): RunState {
  const deck = standardDeck(1);
  const bossRng = Rng.from(seed, 'boss');
  const borrowedRule = bossRng.pick<BossRule>(['jingwang', 'chogang', 'songje', 'ogwan', 'yeomra', 'byeonseong', 'taesan']);
  const r: RunState = {
    version: 2, seed, seeded, ante: 1, blind: 0, phase: 'blind',
    deck, draw: [], hand: [], discarded: [], faceDown: [], sortMode: 'rank',
    money: START_MONEY, jokers: [], consumables: [], levels: zeroLevels(),
    handsLeft: HANDS_PER_ROUND, discardsLeft: DISCARDS_PER_ROUND, discardsUsed: 0,
    roundScore: 0, target: targetFor(1, 0), playedTypes: [], boss: null, borrowedRule,
    luck: null, shop: null, pack: null, lastSettle: [],
    nextId: deck.length + 1, nextUid: 1, scored: {},
    stats: { bestHand: 0, bestHandType: null, bestHandCards: [], handCounts: Object.fromEntries(HAND_TYPES.map(h => [h, 0])) as Record<HandType, number>, hands: 0, discards: 0, boughtJokers: [] },
  };
  if (mods) applyMods(r, mods);
  return r;
}

function applyMods(r: RunState, mods: RunMods) {
  r.mods = mods;
  r.money = mods.money;
  r.discardsLeft = mods.discards;
  if (mods.sleeve) r.consumables.push({ kind: 'planet', hand: Rng.from(r.seed, 'sleeve').pick(['pair', 'twopair', 'three', 'flush', 'straight'] as HandType[]) });
  if (mods.companion) r.offer = companionOffer(r.seed, mods.pool ?? JOKERS.map(j => j.id));
}

// 길동무 고르기 (null이면 혼자 간다)
export function pickCompanion(r: RunState, id: JokerId | null): boolean {
  if (!r.offer) return false;
  if (id !== null) {
    if (!r.offer.includes(id) || r.jokers.length >= slotsOf(r)) return false;
    r.jokers.push(newJoker(id, r.nextUid++));
  }
  r.offer = null;
  return true;
}

export const cardById = (r: RunState, id: number) => r.deck.find(c => c.id === id)!;
export const handCards = (r: RunState) => r.hand.map(id => cardById(r, id));

export function bossFor(r: RunState, ante: number): ActiveBoss {
  const id = BOSS_BY_ANTE[ante - 1];
  if (id === 'jeonryun') {
    const rules: BossRule[] = ['facedown', r.borrowedRule];
    const boss: ActiveBoss = { id, rules };
    if (r.borrowedRule === 'byeonseong') boss.suit = Rng.from(r.seed, 'boss', 'suit', ante).pick(SUITS);
    return boss;
  }
  const boss: ActiveBoss = { id, rules: [id] };
  if (id === 'byeonseong') boss.suit = Rng.from(r.seed, 'boss', 'suit', ante).pick(SUITS);
  return boss;
}

export function upcomingBoss(r: RunState): ActiveBoss {
  return bossFor(r, r.ante);
}

export function handSizeNow(r: RunState): number {
  return r.boss?.rules.includes('jingwang') ? HAND_SIZE - 1 : HAND_SIZE;
}

export function oldManActive(r: RunState): boolean {
  return r.ante === ANTES;
}

function luckRng(r: RunState): Rng {
  return new Rng(r.luck!);
}

function drawCards(r: RunState, rng: Rng | null) {
  const size = handSizeNow(r);
  const drawn: number[] = [];
  while (r.hand.length < size && r.draw.length > 0) {
    const id = r.draw.shift()!;
    r.hand.push(id);
    drawn.push(id);
    if (r.boss?.rules.includes('facedown') && rng && rng.chance(0.25)) r.faceDown.push(id);
  }
  if (drawn.length) r.peek = null;
  applySort(r);
  return drawn;
}

export function applySort(r: RunState) {
  r.hand = sortCards(handCards(r), r.sortMode).map(c => c.id);
}

export function setSort(r: RunState, mode: 'rank' | 'suit') {
  r.sortMode = mode;
  applySort(r);
}

export function reorderHand(r: RunState, ids: number[]) {
  if (ids.length === r.hand.length && ids.every(id => r.hand.includes(id))) r.hand = [...ids];
}

export function reorderJokers(r: RunState, uids: number[]) {
  if (uids.length !== r.jokers.length) return;
  const next = uids.map(u => r.jokers.find(j => j.uid === u)).filter(Boolean) as JokerInst[];
  if (next.length === r.jokers.length) r.jokers = next;
}

// oath: 업경 앞에서 맹세할 족보 (그 심판에 나온 것 중 하나, 안 하면 생략)
export function startBlind(r: RunState, oath?: HandType | null): number[] {
  if (r.phase !== 'blind') throw new Error('startBlind: phase ' + r.phase);
  r.phase = 'round';
  r.boss = r.blind === 2 ? bossFor(r, r.ante) : null;
  r.target = targetFor(r.ante, r.blind);
  const od = oath && oathOffers(r.seed, r.ante, r.blind).includes(oath) ? OATH_BY_TYPE[oath] : undefined;
  r.oath = od ? { ...od, kept: true } : null;
  if (od) r.stats.oaths = (r.stats.oaths ?? 0) + 1;
  r.handsLeft = HANDS_PER_ROUND;
  // 넉넉한 소매의 버리기 덤은 대왕 앞에서는 안 통한다
  r.discardsLeft = r.boss?.rules.includes('chogang') ? 1 : r.boss ? DISCARDS_PER_ROUND : modsOf(r).discards;
  r.discardsUsed = 0;
  r.roundScore = 0;
  r.playedTypes = [];
  r.faceDown = [];
  r.discarded = [];
  r.hand = [];
  r.scored = {};
  const deckRng = Rng.from(r.seed, 'deck', r.ante, r.blind);
  r.draw = deckRng.shuffle(r.deck.map(c => c.id));
  const luck = Rng.from(r.seed, 'luck', r.ante, r.blind);
  const drawn = drawCards(r, luck);
  r.luck = luck.s;
  return drawn;
}

export interface PlayOutcome {
  result: ScoreResult;
  playedIds: number[];
  drawn: number[];
  cleared: boolean;
  lost: boolean;
  destroyedJokers: number[];
  // 우렁각시가 덱 밑으로 보낸 카드
  cycled: number[];
  // 이 손으로 맹세가 깨졌다 (업보가 늘었다)
  oathBroken: boolean;
  // 바리데기가 내기 2번을 얻어 왔다 (바리데기는 떠난다)
  saved: boolean;
}

// ---------- 업경 들여다보기: 1냥을 내고 덱 위 3장을 미리 본다 ----------
export const PEEK_COST = 1;
export const PEEK_COUNT = 3;

export function canPeek(r: RunState): string | null {
  if (r.phase !== 'round') return '심판 중에만 볼 수 있다';
  if (r.peek?.length) return '이미 비춰 봤다';
  if (r.draw.length === 0) return '덱이 비었다';
  if (r.money < PEEK_COST) return '노잣돈이 모자란다';
  return null;
}

// 다음에 받을 순서대로
export function peekTop(r: RunState): number[] {
  const err = canPeek(r);
  if (err) throw new Error(err);
  r.money -= PEEK_COST;
  r.peek = r.draw.slice(0, PEEK_COUNT);
  return r.peek;
}

export function canPlay(r: RunState, ids: number[]): string | null {
  if (r.phase !== 'round') return '지금은 낼 수 없다';
  if (ids.length < 1) return '카드를 골라야 한다';
  if (ids.length > MAX_SELECT) return '최대 5장';
  if (r.handsLeft <= 0) return '내기를 다 썼다';
  if (r.boss?.rules.includes('taesan') && ids.length !== 5 && r.hand.length >= 5) return '태산대왕: 반드시 5장';
  return null;
}

function destroyCards(r: RunState, ids: number[]) {
  if (ids.length === 0) return;
  r.deck = r.deck.filter(c => !ids.includes(c.id));
  r.hand = r.hand.filter(id => !ids.includes(id));
  r.draw = r.draw.filter(id => !ids.includes(id));
  r.discarded = r.discarded.filter(id => !ids.includes(id));
  for (const j of r.jokers) JOKER_BY_ID[j.id].growOnDestroy?.(j, ids.length);
}

// 미리 보기용: 상태와 난수를 바꾸지 않는다.
export function previewScore(r: RunState, ids: number[]): ScoreResult {
  const ordered = r.hand.filter(id => ids.includes(id));
  const played = ordered.map(id => cardById(r, id));
  const held = r.hand.filter(id => !ids.includes(id)).map(id => cardById(r, id));
  const jokers = r.jokers.map(j => ({ ...j }));
  const ev = scoreHand({
    played, held, jokers, levels: r.levels, boss: r.boss, playedTypes: r.playedTypes,
    handsLeftAfter: r.handsLeft - 1, discardsLeft: r.discardsLeft, deckSize: r.deck.length,
    oldMan: oldManActive(r), rand: () => 0.99, oath: r.oath?.kept ? r.oath : null,
  });
  // 성장 귀신의 "이번 손 포함" 값을 반영해서 다시 계산
  for (const j of jokers) JOKER_BY_ID[j.id].growOnPlay?.(j, ev.type);
  return scoreHand({
    played, held, jokers, levels: r.levels, boss: r.boss, playedTypes: r.playedTypes,
    handsLeftAfter: r.handsLeft - 1, discardsLeft: r.discardsLeft, deckSize: r.deck.length,
    oldMan: oldManActive(r), rand: () => 0.99, oath: r.oath?.kept ? r.oath : null,
  });
}

export function play(r: RunState, ids: number[]): PlayOutcome {
  const err = canPlay(r, ids);
  if (err) throw new Error(err);
  const playedIds = r.hand.filter(id => ids.includes(id));
  const played = playedIds.map(id => cardById(r, id));
  const held = r.hand.filter(id => !ids.includes(id)).map(id => cardById(r, id));
  const luck = luckRng(r);

  // 이번 손 포함 성장: 족보를 먼저 알아야 해서 판정만 한 번 한다
  const preType = handTypeFor(played, r.jokers);
  for (const j of r.jokers) JOKER_BY_ID[j.id].growOnPlay?.(j, preType);

  r.handsLeft -= 1;
  const result = scoreHand({
    played, held, jokers: r.jokers, levels: r.levels, boss: r.boss, playedTypes: r.playedTypes,
    handsLeftAfter: r.handsLeft, discardsLeft: r.discardsLeft, deckSize: r.deck.length,
    oldMan: oldManActive(r), rand: () => luck.next(), oath: r.oath?.kept ? r.oath : null,
  });
  r.playedTypes.push(result.type);
  for (const idx of result.scoring) r.scored[playedIds[idx]] = (r.scored[playedIds[idx]] ?? 0) + 1;
  r.roundScore += result.score;
  r.money += result.coins;
  r.stats.hands += 1;
  r.stats.handCounts[result.type] += 1;
  if (result.score > r.stats.bestHand) {
    r.stats.bestHand = result.score;
    r.stats.bestHandType = result.type;
    r.stats.bestHandCards = played.map(c => ({ ...c }));
  }

  r.hand = r.hand.filter(id => !ids.includes(id));
  r.discarded.push(...playedIds);
  r.faceDown = r.faceDown.filter(id => !ids.includes(id));
  destroyCards(r, result.broken);

  const destroyedJokers: number[] = [];
  r.jokers = r.jokers.filter(j => {
    const gone = JOKER_BY_ID[j.id].afterPlay?.(j) ?? false;
    if (gone) destroyedJokers.push(j.uid);
    return !gone;
  });

  // 맹세한 족보가 안 들어간 손: 맹세가 깨지고 업보가 늘어난다 (통과 판정 전에)
  let oathBroken = false;
  if (r.oath?.kept && !containsType(result.type, r.oath.type)) {
    r.oath.kept = false;
    r.target = roundTarget(r.target * OATH_BREAK);
    oathBroken = true;
    r.stats.oathsBroken = (r.stats.oathsBroken ?? 0) + 1;
  }

  let drawn: number[] = [];
  const cycled: number[] = [];
  const cleared = r.roundScore >= r.target;
  let lost = false;
  let saved = false;
  if (cleared) {
    r.luck = luck.s;
    settle(r);
  } else {
    // 우렁각시: 뽑기 전에, 남은 손패(플레이어가 본 카드)에서 가장 낮은 카드를 덱 밑으로
    const cycles = countEffect(r.jokers, d => !!d.cycleLowest);
    for (let k = 0; k < cycles && r.draw.length > 0 && r.hand.length > 0; k++) {
      const low = r.hand.reduce((a, b) => (cardById(r, b).rank < cardById(r, a).rank ? b : a));
      r.hand = r.hand.filter(id => id !== low);
      r.faceDown = r.faceDown.filter(id => id !== low);
      r.draw.push(low);
      cycled.push(low);
    }
    drawn = drawCards(r, luck);
    r.luck = luck.s;
    if (r.handsLeft <= 0 || r.hand.length === 0) {
      // 바리데기: 손패가 남아 있으면 내기 2번을 얻어 오고 떠난다
      const bari = r.jokers.findIndex(j => JOKER_BY_ID[j.id].save);
      if (r.hand.length > 0 && bari >= 0) {
        r.jokers.splice(bari, 1);
        r.handsLeft += 2;
        saved = true;
      } else {
        lost = true;
        r.phase = 'lost';
      }
    }
  }
  return { result, playedIds, drawn, cleared, lost, destroyedJokers, cycled, saved, oathBroken };
}

export function canDiscard(r: RunState, ids: number[]): string | null {
  if (r.phase !== 'round') return '지금은 버릴 수 없다';
  if (ids.length < 1) return '카드를 골라야 한다';
  if (ids.length > MAX_SELECT) return '최대 5장';
  if (r.discardsLeft <= 0) return '버리기를 다 썼다';
  return null;
}

export function discard(r: RunState, ids: number[]): { drawn: number[]; coins: number } {
  const err = canDiscard(r, ids);
  if (err) throw new Error(err);
  const cards = r.hand.filter(id => ids.includes(id)).map(id => cardById(r, id));
  r.discardsLeft -= 1;
  r.discardsUsed += 1;
  r.stats.discards += 1;
  let coins = 0;
  r.jokers.forEach((j, i) => {
    JOKER_BY_ID[j.id].growOnDiscard?.(j, cards);
    const eff = effective(r.jokers, i);
    if (eff?.def.discardCoins) coins += eff.def.discardCoins(cards);
  });
  r.money += coins;
  r.hand = r.hand.filter(id => !ids.includes(id));
  r.faceDown = r.faceDown.filter(id => !ids.includes(id));
  r.discarded.push(...cards.map(c => c.id));
  const luck = luckRng(r);
  const drawn = drawCards(r, luck);
  r.luck = luck.s;
  if (r.hand.length === 0 && r.roundScore < r.target) r.phase = 'lost';
  return { drawn, coins };
}

export function interestCap(r: RunState): number {
  let cap = INTEREST_CAP;
  r.jokers.forEach((_, i) => {
    const eff = effective(r.jokers, i);
    if (eff?.def.interestCap) cap = Math.max(cap, eff.def.interestCap);
  });
  return cap;
}

function settle(r: RunState) {
  const luck = luckRng(r);
  const lines: SettleLine[] = [];
  const blindNames = ['명부 대조', '업경 심사', '대왕 심판'];
  lines.push({ label: `${blindNames[r.blind]} 통과`, amount: BLIND_REWARD[r.blind] });
  if (r.oath?.kept) {
    lines.push({ label: `맹세를 지켰다 (${HAND_NAME[r.oath.type]})`, amount: r.oath.coins });
    r.stats.oathsKept = (r.stats.oathsKept ?? 0) + 1;
  }
  if (r.handsLeft > 0) lines.push({ label: `남은 내기 ${r.handsLeft}회`, amount: r.handsLeft });
  const interest = Math.min(Math.floor(r.money / INTEREST_PER), interestCap(r));
  if (interest > 0) lines.push({ label: `이자 (${r.money}냥)`, amount: interest });
  const gold = handCards(r).filter(c => c.enh === 'gold').length;
  if (gold > 0) lines.push({ label: `엽전 카드 ${gold}장`, amount: gold * 3 });
  r.jokers.forEach((j, i) => {
    const eff = effective(r.jokers, i);
    if (eff?.def.clearCoins) {
      const n = eff.def.clearCoins(() => luck.next());
      if (n > 0) lines.push({ label: JOKER_BY_ID[j.id].name + (j.id === 'mimic' ? ` (${eff.def.name} 흉내)` : ''), amount: n });
    }
  });
  // 삼신할미: 이번 심판에서 가장 많이 계산된 카드의 분신
  const births = countEffect(r.jokers, d => !!d.birth);
  if (births > 0) {
    const counted = Object.entries(r.scored)
      .map(([id, n]) => ({ card: r.deck.find(c => c.id === Number(id)), n }))
      .filter((x): x is { card: Card; n: number } => !!x.card)
      .sort((a, b) => b.n - a.n || b.card.rank - a.card.rank || a.card.id - b.card.id);
    const best = counted[0]?.card;
    if (best) {
      for (let k = 0; k < births; k++) {
        r.deck.push({ id: r.nextId++, suit: best.suit, rank: best.rank, enh: best.enh });
        lines.push({ label: `삼신할미: ${cardLabel(best)} 분신이 덱에 생겼다`, amount: 0, note: true });
      }
    }
  }
  for (const j of r.jokers) JOKER_BY_ID[j.id].growOnClear?.(j, r.discardsUsed);
  // 한이 풀린다: 대왕 심판을 함께 넘은 귀신은 한 단계 오른다
  if (r.blind === 2) {
    const up = r.jokers.filter(j => (j.lv ?? 0) < GHOST_LV.max);
    for (const j of up) j.lv = (j.lv ?? 0) + 1;
    if (up.length) lines.push({ label: `귀신 ${up.length}마리의 한이 조금 풀렸다`, amount: 0, note: true });
  }
  r.luck = luck.s;
  r.money += lines.reduce((s, l) => s + l.amount, 0);
  r.lastSettle = lines;

  if (r.ante === ANTES && r.blind === 2) {
    r.phase = 'won';
    return;
  }
  r.phase = 'shop';
  r.hand = [];
  r.faceDown = [];
  openShop(r);
}

// ---------- 주막 ----------

function rollRarity(rng: Rng): Rarity {
  return rng.weighted<Rarity>([['common', RARITY_WEIGHT.common], ['uncommon', RARITY_WEIGHT.uncommon], ['rare', RARITY_WEIGHT.rare]]);
}

function availableJokers(r: RunState, exclude: JokerId[]): JokerId[] {
  const owned = r.jokers.map(j => j.id);
  const pool = modsOf(r).pool;
  return JOKERS.map(j => j.id).filter(id => !owned.includes(id) && !exclude.includes(id) && (!pool || pool.includes(id)));
}

function rollJoker(r: RunState, rng: Rng, exclude: JokerId[]): JokerId | null {
  const avail = availableJokers(r, exclude);
  if (avail.length === 0) return null;
  const rarity = rollRarity(rng);
  const pool = avail.filter(id => JOKER_BY_ID[id].rarity === rarity);
  return rng.pick(pool.length ? pool : avail);
}

function rollConsumable(rng: Rng, planet: boolean): Consumable {
  return planet ? { kind: 'planet', hand: rng.pick(HAND_TYPES) } : { kind: 'tarot', id: rng.pick(TAROTS).id };
}

function rollItems(r: RunState, rng: Rng): ShopItem[] {
  const items: ShopItem[] = [];
  const shown: JokerId[] = [];
  for (let i = 0; i < modsOf(r).shopSlots; i++) {
    const roll = rng.weighted<'joker' | 'planet' | 'tarot'>([['joker', 70], ['planet', 15], ['tarot', 15]]);
    const jid = roll === 'joker' ? rollJoker(r, rng, shown) : null;
    if (jid) {
      shown.push(jid);
      items.push({ kind: 'joker', id: jid, price: JOKER_BY_ID[jid].price });
    } else {
      items.push({ kind: 'consumable', item: rollConsumable(rng, roll === 'planet' || (roll === 'joker' && rng.chance(0.5))), price: CONSUMABLE_PRICE });
    }
  }
  return items;
}

function openShop(r: RunState) {
  const rng = Rng.from(r.seed, 'shop', r.ante, r.blind);
  const items = rollItems(r, rng);
  const packs: ShopPack[] = [];
  for (let i = 0; i < SHOP_PACK_SLOTS; i++) {
    const kind = rng.weighted<PackKind>([['cards', 35], ['planets', 25], ['tarots', 25], ['jokers', 15]]);
    packs.push({ kind, price: PACK_PRICE[kind] });
  }
  r.shop = { items, packs, reroll: modsOf(r).rerollStart, rng: rng.s, packCount: 0 };
}

export function reroll(r: RunState): boolean {
  if (!r.shop || r.pack || r.money < r.shop.reroll) return false;
  r.money -= r.shop.reroll;
  r.shop.reroll += 1;
  const rng = new Rng(r.shop.rng);
  r.shop.items = rollItems(r, rng);
  r.shop.rng = rng.s;
  return true;
}

export function canBuyItem(r: RunState, i: number): string | null {
  const it = r.shop?.items[i];
  if (!it || it.sold) return '없음';
  if (r.pack) return '꾸러미를 먼저 닫아야 한다';
  if (r.money < it.price) return '노잣돈이 모자란다';
  if (it.kind === 'joker' && r.jokers.length >= slotsOf(r)) return '귀신 칸이 꽉 찼다';
  if (it.kind === 'consumable' && r.consumables.length >= CONSUMABLE_SLOTS) return '소모품 칸이 꽉 찼다';
  return null;
}

export function buyItem(r: RunState, i: number): boolean {
  if (canBuyItem(r, i)) return false;
  const it = r.shop!.items[i];
  r.money -= it.price;
  it.sold = true;
  if (it.kind === 'joker') {
    r.jokers.push(newJoker(it.id, r.nextUid++));
    r.stats.boughtJokers.push(it.id);
  } else r.consumables.push(it.item);
  return true;
}

export function sellJoker(r: RunState, uid: number): boolean {
  const i = r.jokers.findIndex(j => j.uid === uid);
  if (i < 0) return false;
  r.money += sellPrice(r.jokers[i].id);
  r.jokers.splice(i, 1);
  return true;
}

export function sellConsumable(r: RunState, i: number): boolean {
  if (!r.consumables[i]) return false;
  r.consumables.splice(i, 1);
  r.money += 1;
  return true;
}

function randomCard(rng: Rng, id: number): Card {
  const card: Card = { id, suit: rng.pick(SUITS), rank: rng.pick(RANKS) };
  if (rng.chance(0.2)) card.enh = rng.pick<Enh>(ENHS);
  return card;
}

export function canBuyPack(r: RunState, i: number): string | null {
  const p = r.shop?.packs[i];
  if (!p || p.sold) return '없음';
  if (r.pack) return '꾸러미를 먼저 닫아야 한다';
  if (r.money < p.price) return '노잣돈이 모자란다';
  return null;
}

export function buyPack(r: RunState, i: number): boolean {
  if (canBuyPack(r, i)) return false;
  const shop = r.shop!;
  const p = shop.packs[i];
  r.money -= p.price;
  p.sold = true;
  shop.packCount += 1;
  const rng = Rng.from(r.seed, 'pack', r.ante, r.blind, shop.packCount);
  const options: PackOption[] = [];
  let targets: Card[] = [];
  if (p.kind === 'cards') {
    for (let k = 0; k < 3; k++) options.push({ kind: 'card', card: randomCard(rng, r.nextId++) });
  } else if (p.kind === 'planets') {
    const pool = rng.shuffle([...HAND_TYPES]).slice(0, 3);
    for (const h of pool) options.push({ kind: 'consumable', item: { kind: 'planet', hand: h } });
  } else if (p.kind === 'tarots') {
    const pool = rng.shuffle(TAROTS.map(t => t.id)).slice(0, 3);
    for (const id of pool) options.push({ kind: 'consumable', item: { kind: 'tarot', id } });
    targets = rng.shuffle([...r.deck]).slice(0, 8);
    targets = sortCards(targets, 'rank');
  } else {
    const shown: JokerId[] = [];
    for (let k = 0; k < 2; k++) {
      const id = rollJoker(r, rng, shown);
      if (id) { shown.push(id); options.push({ kind: 'joker', id }); }
    }
  }
  r.pack = { kind: p.kind, options, targets };
  return true;
}

export function pickPack(r: RunState, optionIndex: number, targetIds: number[] = []): string | null {
  const pack = r.pack;
  if (!pack) return '열린 꾸러미가 없다';
  const opt = pack.options[optionIndex];
  if (!opt) return '없음';
  if (opt.kind === 'joker') {
    if (r.jokers.length >= slotsOf(r)) return '귀신 칸이 꽉 찼다';
    r.jokers.push(newJoker(opt.id, r.nextUid++));
    r.stats.boughtJokers.push(opt.id);
  } else if (opt.kind === 'card') {
    r.deck.push(opt.card);
  } else if (opt.item.kind === 'planet') {
    r.levels[opt.item.hand] += 1;
  } else {
    const t = TAROT_BY_ID[opt.item.id];
    const targets = pack.targets.filter(c => targetIds.includes(c.id)).map(c => cardById(r, c.id)).filter(Boolean);
    if (targets.length < 1) return '대상 카드를 골라야 한다';
    if (targets.length > t.max) return `최대 ${t.max}장`;
    useTarotOn(r, opt.item.id, targets);
  }
  r.pack = null;
  return null;
}

export function skipPack(r: RunState) {
  r.pack = null;
}

function useTarotOn(r: RunState, id: TarotId, targets: Card[]) {
  const { added, removed } = applyTarot(id, targets, r.deck, () => r.nextId++);
  if (removed.length) {
    r.hand = r.hand.filter(x => !removed.includes(x));
    r.draw = r.draw.filter(x => !removed.includes(x));
    for (const j of r.jokers) JOKER_BY_ID[j.id].growOnDestroy?.(j, removed.length);
  }
  // 라운드 중 분신은 버린 더미로 (이번 라운드에는 안 나옴)
  if (added.length && r.phase === 'round') r.discarded.push(...added.map(c => c.id));
}

export function canUseConsumable(r: RunState, i: number, targetIds: number[]): string | null {
  const c = r.consumables[i];
  if (!c) return '없음';
  if (c.kind === 'planet') return null;
  if (r.phase !== 'round') return '부적은 심판 중에 손패에 쓴다';
  const t = TAROT_BY_ID[c.id];
  if (targetIds.length < 1) return '손패에서 대상 카드를 먼저 고른다';
  if (targetIds.length > t.max) return `최대 ${t.max}장까지`;
  return null;
}

export function useConsumable(r: RunState, i: number, targetIds: number[]): string | null {
  const err = canUseConsumable(r, i, targetIds);
  if (err) return err;
  const c = r.consumables[i];
  if (c.kind === 'planet') r.levels[c.hand] += 1;
  else useTarotOn(r, c.id, targetIds.filter(id => r.hand.includes(id)).map(id => cardById(r, id)));
  r.consumables.splice(i, 1);
  if (r.phase === 'round') applySort(r);
  return null;
}

export function leaveShop(r: RunState) {
  if (r.phase !== 'shop') throw new Error('leaveShop: phase ' + r.phase);
  r.pack = null;
  r.shop = null;
  if (r.blind === 2) {
    r.ante += 1;
    r.blind = 0;
  } else r.blind += 1;
  r.target = targetFor(r.ante, r.blind);
  r.phase = 'blind';
  r.boss = null;
}

export function deckRemaining(r: RunState): number {
  return r.draw.length;
}

export function suitName(s: Suit): string {
  return { S: '스페이드', H: '하트', D: '다이아', C: '클로버' }[s];
}
