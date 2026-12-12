import type { Card, Rank, Suit } from './types';
import { RANKS, SUITS } from './types';

export function standardDeck(startId = 1): Card[] {
  const cards: Card[] = [];
  let id = startId;
  for (const suit of SUITS) for (const rank of RANKS) cards.push({ id: id++, suit, rank });
  return cards;
}

export function rankChips(rank: Rank): number {
  if (rank === 14) return 11;
  if (rank >= 11) return 10;
  return rank;
}

export const isFace = (r: Rank) => r >= 11 && r <= 13;
export const isEven = (r: Rank) => r <= 10 && r % 2 === 0;
export const isOdd = (r: Rank) => r === 14 || (r <= 9 && r % 2 === 1);
export const isRed = (s: Suit) => s === 'H' || s === 'D';

export function hasSuit(card: Card, suit: Suit): boolean {
  return card.enh === 'wild' || card.suit === suit;
}

export function rankLabel(r: Rank): string {
  return r === 14 ? 'A' : r === 13 ? 'K' : r === 12 ? 'Q' : r === 11 ? 'J' : String(r);
}

export const SUIT_GLYPH: Record<Suit, string> = { S: '♠', H: '♥', D: '♦', C: '♣' };

export function cardLabel(c: Card): string {
  return SUIT_GLYPH[c.suit] + rankLabel(c.rank);
}

const SUIT_ORDER: Record<Suit, number> = { S: 0, H: 1, C: 2, D: 3 };

export function sortCards(cards: Card[], mode: 'rank' | 'suit'): Card[] {
  return [...cards].sort((a, b) =>
    mode === 'rank'
      ? b.rank - a.rank || SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit]
      : SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit] || b.rank - a.rank,
  );
}
