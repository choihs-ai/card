export type Suit = 'S' | 'H' | 'D' | 'C';
export const SUITS: readonly Suit[] = ['S', 'H', 'D', 'C'];
export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;
export const RANKS: readonly Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

// 염주, 연꽃, 도깨비불, 엽전, 돌부처, 둔갑
export type Enh = 'bonus' | 'mult' | 'glass' | 'gold' | 'steel' | 'wild';
export const ENHS: readonly Enh[] = ['bonus', 'mult', 'glass', 'gold', 'steel', 'wild'];

export interface Card {
  id: number;
  suit: Suit;
  rank: Rank;
  enh?: Enh;
}

export type HandType =
  | 'high' | 'pair' | 'twopair' | 'three' | 'straight'
  | 'flush' | 'full' | 'four' | 'sflush';

export const HAND_TYPES: readonly HandType[] = [
  'high', 'pair', 'twopair', 'three', 'straight', 'flush', 'full', 'four', 'sflush',
];

export type JokerId =
  | 'reaper' | 'mongdal' | 'tall' | 'oneeye' | 'twins'
  | 'rooster' | 'incense' | 'ducks' | 'egg' | 'fox'
  | 'maiden' | 'king' | 'hungry' | 'totem' | 'bead'
  | 'crow' | 'goblin' | 'pawn' | 'money' | 'rag'
  | 'empty' | 'mimic'
  // 규칙을 비트는 귀신
  | 'tal' | 'yangban' | 'yunhoe' | 'ureong' | 'changgwi' | 'samsin' | 'shadow' | 'bari';

export interface JokerInst {
  uid: number;
  id: JokerId;
  // 성장 귀신의 누적값, 향불의 남은 양
  v: number;
  // 한이 풀린 단계 (대왕 심판을 함께 넘을 때마다 +1, 최대 GHOST_LV_MAX). 점수 효과가 커진다.
  lv?: number;
}

export type TarotId =
  | 'suitS' | 'suitH' | 'suitD' | 'suitC'
  | 'enhBonus' | 'enhMult' | 'enhGlass' | 'enhGold' | 'enhSteel' | 'enhWild'
  | 'clone' | 'destroy';

export type Consumable =
  | { kind: 'planet'; hand: HandType }
  | { kind: 'tarot'; id: TarotId };

export type BossId = 'jingwang' | 'chogang' | 'songje' | 'ogwan' | 'yeomra' | 'byeonseong' | 'taesan' | 'jeonryun';
export type BossRule = Exclude<BossId, 'jeonryun'> | 'facedown';
