// 업경 앞 맹세: 심판을 시작할 때 족보 하나를 맹세한다.
// 그 족보가 들어간 손은 덕이 곱해지고, 다른 손을 내면 맹세가 깨져 업보가 늘어난다.
// 지킨 채로 통과하면 노잣돈을 더 받는다.
import type { HandType } from './types';
import { Rng } from './rng';
import { containsFlush, containsPair, containsStraight, containsTwoPair } from './hands';

export interface OathDef { type: HandType; mult: number; coins: number }
export interface Oath extends OathDef { kept: boolean }

// 쉬운 족보일수록 덜 곱한다
export const OATHS: readonly OathDef[] = [
  { type: 'pair', mult: 1.5, coins: 1 },
  { type: 'twopair', mult: 2, coins: 2 },
  { type: 'three', mult: 2, coins: 2 },
  { type: 'straight', mult: 2.5, coins: 3 },
  { type: 'flush', mult: 2.5, coins: 3 },
  { type: 'full', mult: 3, coins: 4 },
];
export const OATH_BY_TYPE = Object.fromEntries(OATHS.map(o => [o.type, o])) as Partial<Record<HandType, OathDef>>;
// 맹세를 깨면 남은 심판의 업보가 이만큼 곱해진다
export const OATH_BREAK = 1.25;
export const OATH_OFFERS = 3;

// 낸 족보에 맹세한 족보가 들어가 있나 (귀신 조건과 같은 기준: 풀하우스에는 페어·투페어·트리플이 들어 있다)
export function containsType(t: HandType, want: HandType): boolean {
  switch (want) {
    case 'pair': return containsPair(t);
    case 'twopair': return containsTwoPair(t);
    case 'three': return t === 'three' || t === 'full' || t === 'four';
    case 'straight': return containsStraight(t);
    case 'flush': return containsFlush(t);
    default: return t === want;
  }
}

// 그 심판에서 맹세할 수 있는 족보 3개 (시드로 정해진다)
export function oathOffers(seed: string, ante: number, blind: number): HandType[] {
  const picked = Rng.from(seed, 'oath', ante, blind).shuffle(OATHS.map(o => o.type)).slice(0, OATH_OFFERS);
  return OATHS.map(o => o.type).filter(t => picked.includes(t));
}
