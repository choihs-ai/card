import type { Card, Consumable, Enh, HandType, Suit, TarotId } from './types';

export const HAND_NAME: Record<HandType, string> = {
  high: '하이카드', pair: '원페어', twopair: '투페어', three: '트리플', straight: '스트레이트',
  flush: '플러시', full: '풀하우스', four: '포카드', sflush: '스트레이트 플러시',
};

export const PLANET: Record<HandType, { name: string; why: string }> = {
  high: { name: '정화수', why: '가장 소박한 한 그릇' },
  pair: { name: '북어', why: '두 마리씩 묶어 판다' },
  twopair: { name: '곶감', why: '두 줄로 꿴다' },
  three: { name: '삼색 나물', why: '세 가지' },
  straight: { name: '조율이시', why: '대추·밤·배·감을 순서대로' },
  flush: { name: '백설기', why: '한 빛깔' },
  full: { name: '시루떡', why: '집들이 떡' },
  four: { name: '막걸리', why: '한 동이 꽉 채움' },
  sflush: { name: '돼지머리', why: '제사상의 끝판' },
};

export interface TarotDef {
  id: TarotId;
  name: string;
  desc: string;
  max: number;
  suit?: Suit;
  enh?: Enh;
}

export const ENH_NAME: Record<Enh, string> = {
  bonus: '염주', mult: '연꽃', glass: '도깨비불', gold: '엽전', steel: '돌부처', wild: '둔갑',
};

export const ENH_DESC: Record<Enh, string> = {
  bonus: '계산될 때 공 +30',
  mult: '계산될 때 덕 +4',
  glass: '계산될 때 덕 ×2, 그 뒤 1/4 확률로 꺼져서 사라짐',
  gold: '라운드가 끝날 때 손패에 있으면 노잣돈 +3',
  steel: '내지 않고 손패에 남아 있으면 덕 ×1.5',
  wild: '모든 무늬로 친다',
};

export const TAROTS: TarotDef[] = [
  { id: 'suitS', name: '스페이드 부적', desc: '무늬를 ♠로 바꾼다', max: 3, suit: 'S' },
  { id: 'suitH', name: '하트 부적', desc: '무늬를 ♥로 바꾼다', max: 3, suit: 'H' },
  { id: 'suitD', name: '다이아 부적', desc: '무늬를 ♦로 바꾼다', max: 3, suit: 'D' },
  { id: 'suitC', name: '클로버 부적', desc: '무늬를 ♣로 바꾼다', max: 3, suit: 'C' },
  { id: 'enhBonus', name: '염주 부적', desc: '염주를 붙인다. ' + ENH_DESC.bonus, max: 2, enh: 'bonus' },
  { id: 'enhMult', name: '연꽃 부적', desc: '연꽃을 붙인다. ' + ENH_DESC.mult, max: 2, enh: 'mult' },
  { id: 'enhGlass', name: '도깨비불 부적', desc: '도깨비불을 붙인다. ' + ENH_DESC.glass, max: 1, enh: 'glass' },
  { id: 'enhGold', name: '엽전 부적', desc: '엽전을 붙인다. ' + ENH_DESC.gold, max: 1, enh: 'gold' },
  { id: 'enhSteel', name: '돌부처 부적', desc: '돌부처를 붙인다. ' + ENH_DESC.steel, max: 1, enh: 'steel' },
  { id: 'enhWild', name: '둔갑 부적', desc: '둔갑을 붙인다. ' + ENH_DESC.wild, max: 2, enh: 'wild' },
  { id: 'clone', name: '분신 부적', desc: '고른 카드와 똑같은 카드를 덱에 1장 더한다', max: 1 },
  { id: 'destroy', name: '소멸 부적', desc: '고른 카드를 덱에서 없앤다', max: 2 },
];

export const TAROT_BY_ID = Object.fromEntries(TAROTS.map(t => [t.id, t])) as Record<TarotId, TarotDef>;

export function consumableName(c: Consumable): string {
  return c.kind === 'planet' ? PLANET[c.hand].name : TAROT_BY_ID[c.id].name;
}

export function consumableDesc(c: Consumable): string {
  return c.kind === 'planet'
    ? `${HAND_NAME[c.hand]} 1레벨 올림. ${PLANET[c.hand].why}.`
    : TAROT_BY_ID[c.id].desc + (TAROT_BY_ID[c.id].max > 1 ? ` (최대 ${TAROT_BY_ID[c.id].max}장)` : ' (1장)');
}

// 부적을 대상 카드에 적용. 덱 배열을 직접 바꾸고, 새로 생긴 카드와 지운 카드 id를 돌려준다.
export function applyTarot(id: TarotId, targets: Card[], deck: Card[], nextId: () => number): { added: Card[]; removed: number[] } {
  const t = TAROT_BY_ID[id];
  const added: Card[] = [];
  const removed: number[] = [];
  for (const card of targets.slice(0, t.max)) {
    if (t.suit) card.suit = t.suit;
    else if (t.enh) card.enh = t.enh;
    else if (id === 'clone') {
      const copy: Card = { ...card, id: nextId() };
      deck.push(copy);
      added.push(copy);
    } else if (id === 'destroy') {
      const i = deck.findIndex(c => c.id === card.id);
      if (i >= 0) { deck.splice(i, 1); removed.push(card.id); }
    }
  }
  return { added, removed };
}
