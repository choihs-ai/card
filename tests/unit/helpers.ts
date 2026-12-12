import type { Card, Enh, HandType, JokerId, Rank, Suit } from '../../src/core/types';
import { HAND_TYPES } from '../../src/core/types';
import { newJoker } from '../../src/core/jokers';
import { scoreHand, type ScoreInput } from '../../src/core/scoring';

let nid = 1000;
export function c(s: string, enh?: Enh): Card {
  const suitCh = s[0];
  const suit = ({ '♠': 'S', '♥': 'H', '♦': 'D', '♣': 'C', S: 'S', H: 'H', D: 'D', C: 'C' } as Record<string, Suit>)[suitCh];
  const r = s.slice(1);
  const rank = ({ A: 14, K: 13, Q: 12, J: 11 } as Record<string, number>)[r] ?? Number(r);
  return { id: nid++, suit, rank: rank as Rank, enh };
}
export const cards = (s: string) => s.split(' ').map(x => c(x));
export const levels = () => Object.fromEntries(HAND_TYPES.map(h => [h, 1])) as Record<HandType, number>;
export const jokers = (...ids: JokerId[]) => ids.map((id, i) => newJoker(id, i + 1));

export function score(played: Card[], opts: Partial<ScoreInput> = {}) {
  return scoreHand({
    played, held: [], jokers: [], levels: levels(), boss: null, playedTypes: [],
    handsLeftAfter: 2, discardsLeft: 3, deckSize: 52, oldMan: false, rand: () => 0.99,
    ...opts,
  });
}
