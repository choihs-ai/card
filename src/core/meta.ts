// 저승 장부: 판이 끝나도 남는 것.
// 할머니는 지옥행을 당해도 49재 처음으로 돌아와 다시 심판을 받는다. 그때마다 향을 받아 모으고,
// 단골 주막에서 향을 써서 다음 판을 조금씩 넉넉하게 시작한다.
// 오늘의 심판과 시드 판에는 장부를 쓰지 않는다 (누구나 같은 조건).
import type { JokerId } from './types';
import { JOKERS, JOKER_BY_ID } from './jokers';
import { DISCARDS_PER_ROUND, JOKER_SLOTS, REROLL_START, SHOP_ITEM_SLOTS, START_MONEY, ANTES } from './balance';
import { Rng } from './rng';

export type UpId = 'purse' | 'regular' | 'sleeve' | 'companion' | 'shelf' | 'discard' | 'slot';

export interface UpgradeDef {
  id: UpId;
  name: string;
  // 단계별 설명 (지금 단계 → 다음 단계에 쓰인다)
  desc: string;
  costs: number[];
}

export const UPGRADES: UpgradeDef[] = [
  { id: 'purse', name: '노잣돈 주머니', desc: '판을 시작할 때 노잣돈 +3', costs: [3, 6] },
  { id: 'regular', name: '단골 손님', desc: '주막 다시 뽑기 첫 값 -1냥', costs: [4, 8] },
  { id: 'sleeve', name: '소매 속 제물', desc: '판을 시작할 때 제물 1장을 쥐고 간다', costs: [5] },
  { id: 'companion', name: '길동무', desc: '판을 시작할 때 귀신 3마리 중 1마리를 데리고 간다', costs: [8] },
  { id: 'shelf', name: '주막 진열대', desc: '주막 물건 칸 +1', costs: [12] },
  { id: 'discard', name: '넉넉한 소매', desc: '명부 대조·업경 심사에서 버리기 +1 (대왕 앞에서는 안 통한다)', costs: [15] },
  { id: 'slot', name: '귀신 자리', desc: '귀신 칸 +1', costs: [22] },
];
export const UPGRADE_BY_ID = Object.fromEntries(UPGRADES.map(u => [u.id, u])) as Record<UpId, UpgradeDef>;

// 처음에는 잠겨 있는 귀신. 향으로 풀면 그 뒤로 주막에 나온다.
export const START_LOCKED: JokerId[] = ['tal', 'yangban', 'yunhoe', 'ureong', 'changgwi', 'samsin', 'shadow', 'mimic', 'crow', 'bari'];
export const UNLOCK_COST = { common: 2, uncommon: 3, rare: 4 } as const;
export const unlockCost = (id: JokerId) => UNLOCK_COST[JOKER_BY_ID[id].rarity];

export interface PastRun {
  won: boolean;
  // 지옥행이면 떨어진 재와 심판 (0 명부 대조, 1 업경 심사, 2 대왕 심판)
  ante: number;
  blind: number;
}

export interface MetaState {
  v: 1;
  hyang: number;
  // 지금까지 받은 향 전부
  total: number;
  ups: Partial<Record<UpId, number>>;
  unlocked: JokerId[];
  // 장부를 쓴 판 수 (오늘의 심판·시드 판 포함)
  runs: number;
  last: PastRun | null;
  // 이 대왕 앞에서 지옥행을 당한 횟수
  fellAt: Partial<Record<number, number>>;
}

export const newMeta = (): MetaState => ({ v: 1, hyang: 0, total: 0, ups: {}, unlocked: [], runs: 0, last: null, fellAt: {} });

export const upLevel = (m: MetaState, id: UpId) => m.ups[id] ?? 0;

export function upCost(m: MetaState, id: UpId): number | null {
  const lv = upLevel(m, id);
  return UPGRADE_BY_ID[id].costs[lv] ?? null;
}

export function buyUpgrade(m: MetaState, id: UpId): boolean {
  const c = upCost(m, id);
  if (c === null || m.hyang < c) return false;
  m.hyang -= c;
  m.ups[id] = upLevel(m, id) + 1;
  return true;
}

export const isLocked = (m: MetaState, id: JokerId) => START_LOCKED.includes(id) && !m.unlocked.includes(id);

export function unlockGhost(m: MetaState, id: JokerId): boolean {
  if (!isLocked(m, id)) return false;
  const c = unlockCost(id);
  if (m.hyang < c) return false;
  m.hyang -= c;
  m.unlocked.push(id);
  return true;
}

// 판에 실어 보내는 조건. 장부를 안 쓰는 판은 기본값.
export interface RunMods {
  money: number;
  rerollStart: number;
  shopSlots: number;
  discards: number;
  slots: number;
  sleeve: boolean;
  companion: boolean;
  // 주막에 나올 수 있는 귀신 (null이면 전부)
  pool: JokerId[] | null;
}

export const BASE_MODS: RunMods = {
  money: START_MONEY, rerollStart: REROLL_START, shopSlots: SHOP_ITEM_SLOTS, discards: DISCARDS_PER_ROUND,
  slots: JOKER_SLOTS, sleeve: false, companion: false, pool: null,
};

export function modsFor(m: MetaState): RunMods {
  return {
    money: START_MONEY + 3 * upLevel(m, 'purse'),
    rerollStart: REROLL_START - upLevel(m, 'regular'),
    shopSlots: SHOP_ITEM_SLOTS + upLevel(m, 'shelf'),
    discards: DISCARDS_PER_ROUND + upLevel(m, 'discard'),
    slots: JOKER_SLOTS + upLevel(m, 'slot'),
    sleeve: upLevel(m, 'sleeve') > 0,
    companion: upLevel(m, 'companion') > 0,
    pool: JOKERS.map(j => j.id).filter(id => !isLocked(m, id)),
  };
}

// 길동무 후보: 풀린 귀신 중 흔한·드문 것 3마리 (시드로 정해진다)
export function companionOffer(seed: string, pool: JokerId[]): JokerId[] {
  const cands = pool.filter(id => JOKER_BY_ID[id].rarity !== 'rare' && !JOKER_BY_ID[id].save);
  return Rng.from(seed, 'companion').shuffle(cands).slice(0, 3);
}

export interface HyangLine { label: string; amount: number }

// 판이 끝났을 때 받는 향. 지옥행이어도 간 만큼은 받는다.
export function hyangFor(res: { won: boolean; ante: number; oathsKept: number }): HyangLine[] {
  const lines: HyangLine[] = [{ label: '저승길 수고비', amount: 1 }];
  const bosses = res.won ? ANTES : res.ante - 1;
  if (bosses > 0) lines.push({ label: `대왕 심판 ${bosses}번 통과`, amount: bosses });
  if (res.won) lines.push({ label: '환생', amount: 4 });
  const oath = Math.floor(res.oathsKept / 3);
  if (oath > 0) lines.push({ label: `지킨 맹세 ${res.oathsKept}번`, amount: oath });
  return lines;
}

export function recordRun(m: MetaState, res: { won: boolean; ante: number; blind: number; oathsKept: number }): HyangLine[] {
  const lines = hyangFor(res);
  const n = lines.reduce((s, l) => s + l.amount, 0);
  m.hyang += n;
  m.total += n;
  m.runs += 1;
  m.last = { won: res.won, ante: res.ante, blind: res.blind };
  if (!res.won) m.fellAt[res.ante] = (m.fellAt[res.ante] ?? 0) + 1;
  return lines;
}
