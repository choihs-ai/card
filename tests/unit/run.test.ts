import { describe, expect, it } from 'vitest';
import {
  newRun, startBlind, play, discard, leaveShop, buyItem, reroll, interestCap, handCards, useConsumable, buyPack, pickPack, upcomingBoss, cardById, canPeek, peekTop,
} from '../../src/core/run';
import { newJoker } from '../../src/core/jokers';
import { roundTarget, targetFor } from '../../src/core/balance';
import { bestPlay, currentReview, notePlay } from '../../src/core/review';
import { adviceLine, iga } from '../../src/ui/advice';
import type { Card, HandType } from '../../src/core/types';
import { OATH_BREAK, OATH_BY_TYPE, oathOffers } from '../../src/core/oath';
import { dailySeed, kstDate, normalizeSeed } from '../../src/core/rng';
import { kingMemory } from '../../src/story/memory';

describe('판 흐름', () => {
  it('새 판은 52장, 4냥, 손패 8장', () => {
    const r = newRun('TESTSEED');
    expect(r.deck.length).toBe(52);
    expect(r.money).toBe(4);
    startBlind(r);
    expect(r.hand.length).toBe(8);
    expect(r.draw.length).toBe(44);
    expect(r.target).toBe(300);
  });

  it('같은 시드는 같은 손패, 다른 시드는 다른 손패', () => {
    const a = newRun('SAMESEED'); startBlind(a);
    const b = newRun('SAMESEED'); startBlind(b);
    const d = newRun('OTHERSED'); startBlind(d);
    expect(a.hand).toEqual(b.hand);
    expect(a.hand).not.toEqual(d.hand);
  });

  it('상을 다시 차려도 다음 라운드 덱 순서는 같다', () => {
    const mk = (rerolls: number) => {
      const r = newRun('REROLLSD');
      startBlind(r);
      r.roundScore = r.target; // 바로 통과시키기
      r.target = 0;
      play(r, [r.hand[0]]);
      r.money = 100;
      for (let i = 0; i < rerolls; i++) reroll(r);
      leaveShop(r);
      startBlind(r);
      return r.draw.slice();
    };
    expect(mk(0)).toEqual(mk(5));
  });

  it('버리기는 3회, 버린 만큼 새로 받는다', () => {
    const r = newRun('DISCARDS'); startBlind(r);
    discard(r, r.hand.slice(0, 5));
    expect(r.hand.length).toBe(8);
    expect(r.discardsLeft).toBe(2);
    expect(r.draw.length).toBe(39);
  });

  it('내기를 다 쓰고 업보에 못 미치면 지옥행', () => {
    const r = newRun('LOSERUN1'); startBlind(r);
    r.target = 1e9;
    for (let i = 0; i < 4; i++) play(r, [r.hand[0]]);
    expect(r.phase).toBe('lost');
  });

  it('정산: 보상 + 남은 내기 + 이자(상한 5)', () => {
    const r = newRun('SETTLE01'); startBlind(r);
    r.money = 40;
    r.target = 1;
    play(r, [r.hand[0]]);
    expect(r.phase).toBe('shop');
    // 3(명부 대조) + 3(남은 내기) + 5(이자 상한)
    expect(r.money).toBe(40 + 3 + 3 + 5);
  });

  it('저승 전당포는 이자 상한을 10으로', () => {
    const r = newRun('PAWNSHOP');
    r.jokers.push(newJoker('pawn', 1));
    expect(interestCap(r)).toBe(10);
  });

  it('상 다시 차리기는 4냥부터 1냥씩 오른다', () => {
    const r = newRun('REROLLPR'); startBlind(r);
    r.target = 1;
    play(r, [r.hand[0]]);
    r.money = 20;
    reroll(r); reroll(r);
    expect(r.money).toBe(20 - 4 - 5);
    expect(r.shop!.reroll).toBe(6);
  });

  it('업보 표: 명부 대조 ×1, 업경 심사 ×1.5, 대왕 심판 ×2', () => {
    expect(targetFor(1, 0)).toBe(300);
    expect(targetFor(1, 1)).toBe(450);
    expect(targetFor(1, 2)).toBe(600);
    expect(targetFor(8, 2)).toBe(30000);
  });

  it('진광대왕은 손패 7장, 초강대왕은 버리기 1회', () => {
    const r = newRun('BOSSRULE');
    r.blind = 2;
    startBlind(r);
    expect(r.boss!.id).toBe('jingwang');
    expect(r.hand.length).toBe(7);
    const r2 = newRun('BOSSRULE');
    r2.ante = 2; r2.blind = 2;
    startBlind(r2);
    expect(r2.discardsLeft).toBe(1);
  });

  it('전륜대왕은 뒷면 규칙에 앞선 대왕 규칙 하나를 더 건다', () => {
    const r = newRun('LASTBOSS');
    r.ante = 8;
    const b = upcomingBoss(r);
    expect(b.id).toBe('jeonryun');
    expect(b.rules[0]).toBe('facedown');
    expect(b.rules.length).toBe(2);
  });

  it('주막에서 귀신을 사면 칸에 들어간다', () => {
    const r = newRun('BUYGHOST'); startBlind(r);
    r.target = 1;
    play(r, [r.hand[0]]);
    r.money = 50;
    const i = r.shop!.items.findIndex(it => it.kind === 'joker');
    if (i >= 0) {
      expect(buyItem(r, i)).toBe(true);
      expect(r.jokers.length).toBe(1);
      expect(buyItem(r, i)).toBe(false);
    }
  });

  it('제물은 족보 레벨을 올리고, 부적은 손패 카드를 바꾼다', () => {
    const r = newRun('CONSUMES'); startBlind(r);
    r.consumables.push({ kind: 'planet', hand: 'pair' }, { kind: 'tarot', id: 'suitH' });
    expect(useConsumable(r, 0, [])).toBeNull();
    expect(r.levels.pair).toBe(2);
    const ids = r.hand.slice(0, 3);
    expect(useConsumable(r, 0, ids)).toBeNull();
    expect(handCards(r).filter(c => ids.includes(c.id)).every(c => c.suit === 'H')).toBe(true);
  });

  it('소멸 부적은 덱에서 지우고 저승까마귀를 키운다', () => {
    const r = newRun('DESTROYS'); startBlind(r);
    r.jokers.push(newJoker('crow', 9));
    r.consumables.push({ kind: 'tarot', id: 'destroy' });
    useConsumable(r, 0, r.hand.slice(0, 2));
    expect(r.deck.length).toBe(50);
    expect(r.hand.length).toBe(6);
    expect(r.jokers[0].v).toBe(1.5);
  });

  it('꾸러미: 유품 보따리는 덱에 카드를 더한다', () => {
    const r = newRun('PACKCARD'); startBlind(r);
    r.target = 1;
    play(r, [r.hand[0]]);
    r.money = 50;
    r.shop!.packs[0] = { kind: 'cards', price: 4 };
    expect(buyPack(r, 0)).toBe(true);
    expect(r.pack!.options.length).toBe(3);
    expect(pickPack(r, 0)).toBeNull();
    expect(r.deck.length).toBe(53);
  });

  it('JSON으로 저장하고 복원해도 같은 상태로 이어진다', () => {
    const a = newRun('SAVELOAD'); startBlind(a);
    discard(a, a.hand.slice(0, 2));
    const b = JSON.parse(JSON.stringify(a));
    const ra = play(a, a.hand.slice(0, 2));
    const rb = play(b, b.hand.slice(0, 2));
    expect(rb.result.score).toBe(ra.result.score);
    expect(b.hand).toEqual(a.hand);
  });

  it('성장 귀신: 아귀는 버린 장수만큼, 윤회 귀신은 스트레이트를 낼 때만', () => {
    const r = newRun('GROWTHS1'); startBlind(r);
    r.jokers.push(newJoker('yunhoe', 1), newJoker('hungry', 2));
    r.target = 1e9;
    discard(r, r.hand.slice(0, 4));
    expect(r.jokers[1].v).toBe(8);
    play(r, [r.hand[0]]);
    expect(r.jokers[0].v).toBe(0);
  });

  it('우렁각시: 내고 나면 가장 낮은 카드를 덱 밑으로 보내고 새로 뽑는다', () => {
    const r = newRun('UREONG01'); startBlind(r);
    r.jokers.push(newJoker('ureong', 1));
    r.target = 1e9;
    const top = r.hand[r.hand.length - 1];
    const lowRank = Math.min(...r.hand.filter(id => id !== top).map(id => cardById(r, id).rank));
    const out = play(r, [top]);
    expect(out.cycled.length).toBe(1);
    expect(cardById(r, out.cycled[0]).rank).toBe(lowRank);
    expect(r.draw[r.draw.length - 1]).toBe(out.cycled[0]);
    expect(r.hand.includes(out.cycled[0])).toBe(false);
    expect(r.hand.length).toBe(8);
  });

  it('바리데기: 마지막 내기에서 못 갚으면 내기 2번을 얻어 오고 떠난다', () => {
    const r = newRun('BARIDEGI'); startBlind(r);
    r.jokers.push(newJoker('bari', 1));
    r.target = 1e9;
    r.handsLeft = 1;
    const out = play(r, [r.hand[0]]);
    expect(out.saved).toBe(true);
    expect(out.lost).toBe(false);
    expect(r.phase).toBe('round');
    expect(r.handsLeft).toBe(2);
    expect(r.jokers.length).toBe(0);
    play(r, [r.hand[0]]);
    const last = play(r, [r.hand[0]]);
    expect(last.lost).toBe(true);
  });

  it('삼신할미: 통과하면 가장 많이 계산된 카드의 분신이 덱에 생긴다', () => {
    const r = newRun('SAMSIN01'); startBlind(r);
    r.jokers.push(newJoker('samsin', 1));
    const first = r.hand[0];
    r.target = 1e9;
    play(r, [first]);
    r.target = 1;
    const second = r.hand.find(id => id !== first)!;
    const before = r.deck.length;
    const out = play(r, [second]);
    expect(out.cleared).toBe(true);
    expect(r.deck.length).toBe(before + 1);
    const born = r.deck[r.deck.length - 1];
    // 두 카드 모두 1번씩 계산됐으면 숫자가 높은 쪽
    const a = cardById(r, first), b = cardById(r, second);
    const pick = b.rank > a.rank ? b : a.rank > b.rank ? a : (a.id < b.id ? a : b);
    expect(born.rank).toBe(pick.rank);
    expect(born.suit).toBe(pick.suit);
    expect(r.lastSettle.some(l => l.note && l.label.includes('삼신할미'))).toBe(true);
    expect(r.lastSettle.reduce((s, l) => s + l.amount, 0)).toBe(r.lastSettle.filter(l => !l.note).reduce((s, l) => s + l.amount, 0));
  });

  it('향불은 낼 때마다 줄고 다 타면 사라진다', () => {
    const r = newRun('INCENSE1'); startBlind(r);
    const j = newJoker('incense', 1);
    j.v = 1;
    r.jokers.push(j);
    r.target = 1e9;
    const out = play(r, [r.hand[0]]);
    expect(out.destroyedJokers).toEqual([1]);
    expect(r.jokers.length).toBe(0);
  });
});

describe('주막 주인 훈수', () => {
  // 손패를 원하는 카드로 바꾼다 (id는 그대로)
  const setHand = (r: ReturnType<typeof newRun>, want: [Card['suit'], Card['rank']][]) => {
    r.hand.forEach((id, i) => { const c = cardById(r, id); c.suit = want[i][0]; c.rank = want[i][1]; delete c.enh; });
  };

  it('가장 센 손을 찾고, 상태는 바꾸지 않는다', () => {
    const r = newRun('ADVICE01'); startBlind(r);
    setHand(r, [['S', 13], ['H', 13], ['D', 13], ['C', 9], ['S', 7], ['H', 5], ['D', 4], ['C', 2]]);
    const before = JSON.stringify(r);
    const best = bestPlay(r)!;
    expect(best.type).toBe('three');
    expect(best.cards.filter(c => c.rank === 13).length).toBe(3);
    expect(JSON.stringify(r)).toBe(before);
  });

  it('맹세를 지키는 중이면 지키는 손 중에서 훈수한다', () => {
    // 첫 심판에 원페어 맹세가 나오는 시드를 찾는다
    let seed = '';
    for (let i = 0; i < 200 && !seed; i++) if (oathOffers('ADV' + i, 1, 0).includes('pair')) seed = 'ADV' + i;
    const r = newRun(seed); startBlind(r, 'pair');
    // 하트 다섯 장(플러시)과 K 한 쌍: 플러시가 더 세지만 맹세(원페어)를 깬다
    setHand(r, [['H', 14], ['H', 12], ['H', 9], ['H', 6], ['H', 3], ['S', 13], ['D', 13], ['C', 2]]);
    const best = bestPlay(r)!;
    expect(best.type).not.toBe('flush');
    expect(best.cards.filter(c => c.rank === 13).length).toBe(2);
  });

  it('뒷면 카드는 셈에서 뺀다', () => {
    const r = newRun('ADVICE02'); startBlind(r);
    setHand(r, [['S', 13], ['H', 13], ['D', 13], ['C', 9], ['S', 7], ['H', 5], ['D', 4], ['C', 2]]);
    r.faceDown = [r.hand[2]];
    expect(bestPlay(r)!.type).toBe('pair');
  });

  it('트리플을 두고 낱장을 내면 아까운 한 수로 남고, 갚은 손은 남기지 않는다', () => {
    const r = newRun('ADVICE03'); startBlind(r);
    setHand(r, [['S', 13], ['H', 13], ['D', 13], ['C', 9], ['S', 7], ['H', 5], ['D', 4], ['C', 2]]);
    r.target = 1e9;
    const best = bestPlay(r);
    const id = r.hand[7];
    const card = { ...cardById(r, id) };
    const out = play(r, [id]);
    notePlay(r, best, [card], out.result.type, out.result.score, out.cleared);
    const rv = currentReview(r)!;
    expect(rv.hands).toBe(1);
    expect(rv.miss?.bestType).toBe('three');
    expect(rv.miss?.handNo).toBe(1);
    // 다음 손으로 갚았으면 그 손은 훈수 대상이 아니다
    r.target = 1;
    const best2 = bestPlay(r);
    const id2 = r.hand[r.hand.length - 1];
    const card2 = { ...cardById(r, id2) };
    const out2 = play(r, [id2]);
    notePlay(r, best2, [card2], out2.result.type, out2.result.score, out2.cleared);
    expect(currentReview(r)!.hands).toBe(2);
    expect(currentReview(r)!.miss?.handNo).toBe(1);
  });

  it('훈수 문구: 받침에 맞는 조사와 구체적인 카드·점수', () => {
    expect(iga('트리플')).toBe('트리플이');
    expect(iga('원페어')).toBe('원페어가');
    const line = adviceLine({ ante: 1, blind: 0, hands: 2, miss: {
      handNo: 2, played: [{ id: 1, suit: 'C', rank: 2 }], type: 'high', score: 7,
      best: [{ id: 2, suit: 'S', rank: 13 }, { id: 3, suit: 'H', rank: 13 }, { id: 4, suit: 'D', rank: 13 }], bestType: 'three', bestScore: 180,
    } }, false, 3)!;
    expect(line).toContain('두 번째 손');
    expect(line).toContain('트리플이 있었는데');
    expect(line).toContain('♠K\u00a0♥K\u00a0♦K');
    expect(line).toContain('180');
    expect(adviceLine(null, false, 0)).toBeNull();
  });
});

describe('업경 앞 맹세', () => {
  const setHand = (r: ReturnType<typeof newRun>, want: [Card['suit'], Card['rank']][]) => {
    r.hand.forEach((id, i) => { const c = cardById(r, id); c.suit = want[i][0]; c.rank = want[i][1]; delete c.enh; });
  };
  // 첫 심판에 원페어 맹세가 나오는 시드
  const seedWith = (t: HandType) => {
    for (let i = 0; i < 200; i++) if (oathOffers('OATH' + i, 1, 0).includes(t)) return 'OATH' + i;
    throw new Error('no seed');
  };
  const PAIRY: [Card['suit'], Card['rank']][] = [['S', 13], ['H', 13], ['D', 9], ['C', 8], ['S', 7], ['H', 5], ['D', 4], ['C', 2]];

  it('맹세 후보는 시드로 정해진 서로 다른 족보 3개', () => {
    const a = oathOffers('SEEDAAAA', 3, 1);
    expect(a).toEqual(oathOffers('SEEDAAAA', 3, 1));
    expect(new Set(a).size).toBe(3);
    for (const t of a) expect(OATH_BY_TYPE[t]).toBeTruthy();
  });

  it('후보에 없는 족보로는 맹세할 수 없다', () => {
    const seed = seedWith('pair');
    const missing = (['pair', 'twopair', 'three', 'straight', 'flush', 'full'] as HandType[]).find(t => !oathOffers(seed, 1, 0).includes(t))!;
    const r = newRun(seed); startBlind(r, missing);
    expect(r.oath).toBeNull();
  });

  it('맹세한 족보가 들어간 손은 덕이 곱해진다', () => {
    const seed = seedWith('pair');
    const plain = newRun(seed); startBlind(plain); setHand(plain, PAIRY); plain.target = 1e9;
    const sworn = newRun(seed); startBlind(sworn, 'pair'); setHand(sworn, PAIRY); sworn.target = 1e9;
    const a = play(plain, plain.hand.slice(0, 2));
    const b = play(sworn, sworn.hand.slice(0, 2));
    expect(a.result.type).toBe('pair');
    expect(b.result.score).toBe(Math.floor(a.result.score * 1.5));
    expect(b.result.steps[b.result.steps.length - 1]).toMatchObject({ source: 'oath', kind: 'multx', value: 1.5 });
    expect(b.oathBroken).toBe(false);
    expect(sworn.oath?.kept).toBe(true);
  });

  it('다른 손을 내면 맹세가 깨지고 업보가 1.25배, 그 뒤로는 곱하지 않는다', () => {
    const seed = seedWith('pair');
    const r = newRun(seed); startBlind(r, 'pair'); setHand(r, PAIRY);
    const t0 = r.target;
    const out = play(r, [r.hand[7]]);
    expect(out.result.type).toBe('high');
    expect(out.oathBroken).toBe(true);
    expect(r.oath?.kept).toBe(false);
    expect(r.target).toBe(roundTarget(t0 * OATH_BREAK));
    const out2 = play(r, r.hand.slice(0, 2));
    expect(out2.oathBroken).toBe(false);
    expect(out2.result.steps.some(s => s.source === 'oath')).toBe(false);
  });

  it('맹세를 지킨 채 통과하면 정산에 노잣돈이 붙는다', () => {
    const seed = seedWith('pair');
    const r = newRun(seed); startBlind(r, 'pair'); setHand(r, PAIRY);
    r.target = 1;
    const out = play(r, r.hand.slice(0, 2));
    expect(out.cleared).toBe(true);
    const line = r.lastSettle.find(l => l.label.startsWith('맹세를 지켰다'));
    expect(line?.amount).toBe(1);
  });
});

describe('업경 들여다보기', () => {
  it('1냥을 내고 덱 위 3장을 받을 순서대로 본다. 다음에 뽑으면 지워진다', () => {
    const r = newRun('PEEKSEED'); startBlind(r);
    r.money = 5;
    expect(canPeek(r)).toBeNull();
    const top = r.draw.slice(0, 3);
    expect(peekTop(r)).toEqual(top);
    expect(r.money).toBe(4);
    expect(canPeek(r)).toBe('이미 비춰 봤다');
    discard(r, r.hand.slice(0, 2));
    expect(r.hand.includes(top[0]) && r.hand.includes(top[1])).toBe(true);
    expect(r.peek).toBeNull();
    expect(canPeek(r)).toBeNull();
  });

  it('노잣돈이 없으면 못 본다', () => {
    const r = newRun('PEEKSEED'); startBlind(r);
    r.money = 0;
    expect(canPeek(r)).toBe('노잣돈이 모자란다');
    expect(() => peekTop(r)).toThrow();
  });
});

describe('오늘의 심판', () => {
  it('한국 시간 날짜로 시드가 정해진다', () => {
    // 2026-12-13 15:30 UTC = 12-14 00:30 KST
    expect(kstDate(Date.UTC(2026, 11, 13, 15, 30))).toBe('2026-12-14');
    expect(kstDate(Date.UTC(2026, 11, 13, 14, 59))).toBe('2026-12-13');
    const a = dailySeed('2026-12-14');
    expect(a).toBe(dailySeed('2026-12-14'));
    expect(a).not.toBe(dailySeed('2026-12-15'));
    expect(normalizeSeed(a)).toBe(a);
    expect(a.length).toBe(8);
  });
});

describe('대왕이 기억한다', () => {
  it('맹세를 깬 일, 데려온 귀신, 버릇을 순서대로 한 번씩만 짚는다', () => {
    const r = newRun('MEMORY01');
    r.stats.oathsBroken = 2;
    r.jokers.push(newJoker('tal', 1));
    r.stats.hands = 8;
    r.stats.handCounts.pair = 5;
    const a = kingMemory(r, 'chogang')!;
    expect(a.who).toBe('chogang');
    expect(a.text).toContain('2번이나');
    expect(kingMemory(r, 'songje')!.text).toContain('탈 쓴 귀신');
    expect(kingMemory(r, 'ogwan')!.text).toBe('원페어만 내던 그 할멈이구나.');
    expect(kingMemory(r, 'yeomra')).toBeNull();
  });

  it('처음 보는 판에는 할 말이 없다', () => {
    expect(kingMemory(newRun('MEMORY02'), 'jingwang')).toBeNull();
  });
});
