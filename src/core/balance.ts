import type { HandType } from './types';

export const HAND_SIZE = 8;
export const MAX_SELECT = 5;
export const HANDS_PER_ROUND = 4;
export const DISCARDS_PER_ROUND = 3;
export const JOKER_SLOTS = 5;
export const CONSUMABLE_SLOTS = 2;
export const START_MONEY = 4;
export const ANTES = 8;

export const HAND_BASE: Record<HandType, { chips: number; mult: number; lvChips: number; lvMult: number }> = {
  high: { chips: 5, mult: 1, lvChips: 10, lvMult: 1 },
  pair: { chips: 10, mult: 2, lvChips: 15, lvMult: 1 },
  twopair: { chips: 20, mult: 2, lvChips: 20, lvMult: 1 },
  three: { chips: 30, mult: 3, lvChips: 20, lvMult: 2 },
  straight: { chips: 35, mult: 4, lvChips: 30, lvMult: 3 },
  flush: { chips: 30, mult: 4, lvChips: 15, lvMult: 2 },
  full: { chips: 40, mult: 4, lvChips: 25, lvMult: 2 },
  four: { chips: 60, mult: 7, lvChips: 30, lvMult: 3 },
  sflush: { chips: 100, mult: 8, lvChips: 40, lvMult: 4 },
};

// 앤티별 명부 대조 업보. 업경 심사 ×1.5, 대왕 심판 ×2.
export const ANTE_BASE = [300, 800, 1900, 4200, 8000, 14500, 25000, 42000];
export const BLIND_MULT = [1, 1.5, 2];
export const BLIND_REWARD = [3, 4, 5];

// 1,000 이상은 100 단위, 그 아래는 50 단위로 반올림
export const roundTarget = (raw: number) => (raw >= 1000 ? Math.round(raw / 100) * 100 : Math.round(raw / 50) * 50);

export function targetFor(ante: number, blind: number): number {
  return roundTarget(ANTE_BASE[ante - 1] * BLIND_MULT[blind]);
}

export const INTEREST_PER = 5;
export const INTEREST_CAP = 5;
export const INTEREST_CAP_PAWN = 10;

export const REROLL_START = 4;
export const CONSUMABLE_PRICE = 3;
export const SHOP_ITEM_SLOTS = 3;
export const SHOP_PACK_SLOTS = 2;
export const RARITY_WEIGHT = { common: 70, uncommon: 25, rare: 5 } as const;

export const OLD_MAN_X = 1.5;

// 한이 풀린다: 대왕 심판을 함께 넘은 귀신은 점수 효과(공·덕 더하기, 덕 곱하기의 덤)가 단계마다 커진다
// 객체로 둔 것은 봇 조정 도구에서 바꿔 보려고
export const GHOST_LV = { grow: 0.15, max: 7 };
