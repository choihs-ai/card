import { describe, expect, it } from 'vitest';
import {
  newRun, startBlind, play, discard, leaveShop, buyItem, reroll, interestCap,
  handCards, useConsumable, buyPack, pickPack, upcomingBoss,
} from '../../src/core/run';
import { newJoker } from '../../src/core/jokers';
import { targetFor } from '../../src/core/balance';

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

  it('성장 귀신: 서생 귀신은 이번 손 포함 +3, 아귀는 버린 장수만큼', () => {
    const r = newRun('GROWTHS1'); startBlind(r);
    r.jokers.push(newJoker('scholar', 1), newJoker('hungry', 2));
    r.target = 1e9;
    discard(r, r.hand.slice(0, 4));
    expect(r.jokers[1].v).toBe(8);
    play(r, [r.hand[0]]);
    expect(r.jokers[0].v).toBe(3);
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
