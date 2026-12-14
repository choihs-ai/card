import { describe, expect, it } from 'vitest';
import { newRun, startBlind, play, leaveShop, buyItem, pickCompanion, slotsOf, type RunState } from '../../src/core/run';
import { newJoker, ghostScale, scaleEmit, type Emit } from '../../src/core/jokers';
import { GHOST_LV } from '../../src/core/balance';
import { scoreHand } from '../../src/core/scoring';
import {
  BASE_MODS, START_LOCKED, UPGRADES, buyUpgrade, companionOffer, hyangFor, isLocked, modsFor, newMeta, recordRun, unlockGhost, upLevel,
} from '../../src/core/meta';
import { kingMemory } from '../../src/story/memory';
import type { Card, HandType } from '../../src/core/types';
import { HAND_TYPES } from '../../src/core/types';

const pair: Card[] = [{ id: 1, suit: 'S', rank: 9 }, { id: 2, suit: 'H', rank: 9 }];
const baseInput = { held: [], levels: Object.fromEntries(HAND_TYPES.map(t => [t, 1])) as Record<HandType, number>, boss: null, playedTypes: [], handsLeftAfter: 2, discardsLeft: 2, deckSize: 52, oldMan: false, rand: () => 0.99 };

// 대왕 심판까지 업보를 낮춰서 바로 통과시킨다
function clearBlind(r: RunState) {
  startBlind(r);
  r.target = 1;
  play(r, [r.hand[0]]);
}

describe('한이 풀린다', () => {
  it('단계 배율: 0단계 ×1, 단계마다 grow만큼', () => {
    expect(ghostScale(0)).toBe(1);
    expect(ghostScale(undefined)).toBe(1);
    expect(ghostScale(2)).toBeCloseTo(1 + 2 * GHOST_LV.grow);
  });

  it('덕 곱하기는 1을 넘는 부분만 커진다, 노잣돈은 그대로', () => {
    const got: [string, number][] = [];
    const e: Emit = { chips: n => got.push(['c', n]), mult: n => got.push(['m', n]), xmult: n => got.push(['x', n]), coin: n => got.push(['$', n]) };
    const s = scaleEmit(e, 4); // 0.15 × 4 = ×1.6
    s.chips(40); s.mult(10); s.xmult(1.5); s.coin(3);
    expect(got).toEqual([['c', 64], ['m', 16], ['x', 1.8], ['$', 3]]);
  });

  it('공덕 계산에 단계가 들어간다 (견습 저승사자 공 +40)', () => {
    const j0 = newJoker('reaper', 1);
    const j3 = { ...newJoker('reaper', 1), lv: 3 };
    const a = scoreHand({ ...baseInput, played: pair, jokers: [j0], levels: { ...baseInput.levels } });
    const b = scoreHand({ ...baseInput, played: pair, jokers: [j3], levels: { ...baseInput.levels } });
    expect(b.chips - a.chips).toBe(Math.round(40 * ghostScale(3)) - 40);
  });

  it('대왕 심판을 넘으면 귀신이 한 단계 오르고, 명부 대조·업경 심사로는 안 오른다', () => {
    const r = newRun('LVUP');
    r.jokers.push(newJoker('reaper', r.nextUid++));
    clearBlind(r); leaveShop(r);
    expect(r.jokers[0].lv ?? 0).toBe(0);
    clearBlind(r); leaveShop(r);
    clearBlind(r);
    expect(r.jokers[0].lv).toBe(1);
    expect(r.lastSettle.some(l => l.note && l.label.includes('한이'))).toBe(true);
  });

  it('최대 단계를 넘지 않는다', () => {
    const r = newRun('LVMAX');
    r.jokers.push({ ...newJoker('reaper', r.nextUid++), lv: GHOST_LV.max });
    r.blind = 2;
    clearBlind(r);
    expect(r.jokers[0].lv).toBe(GHOST_LV.max);
  });
});

describe('저승 장부', () => {
  it('처음엔 잠긴 귀신 10종, 주막에 안 나온다', () => {
    const m = newMeta();
    expect(START_LOCKED.length).toBe(10);
    const mods = modsFor(m);
    for (const id of START_LOCKED) expect(mods.pool).not.toContain(id);
    for (let i = 0; i < 40; i++) {
      const r = newRun('POOL' + i, false, mods);
      clearBlind(r);
      for (const it of r.shop!.items) if (it.kind === 'joker') expect(START_LOCKED).not.toContain(it.id);
    }
  });

  it('향이 모자라면 못 사고, 있으면 단계가 오른다', () => {
    const m = newMeta();
    expect(buyUpgrade(m, 'purse')).toBe(false);
    m.hyang = 3;
    expect(buyUpgrade(m, 'purse')).toBe(true);
    expect(m.hyang).toBe(0);
    expect(upLevel(m, 'purse')).toBe(1);
    m.hyang = 100;
    for (const u of UPGRADES) while (buyUpgrade(m, u.id)) { /* 다 산다 */ }
    for (const u of UPGRADES) expect(upLevel(m, u.id)).toBe(u.costs.length);
    expect(m.hyang).toBe(100 - UPGRADES.reduce((s, u) => s + u.costs.reduce((a, b) => a + b, 0), 0) + 3);
  });

  it('귀신 풀기', () => {
    const m = newMeta();
    m.hyang = 10;
    expect(unlockGhost(m, 'tal')).toBe(true);
    expect(isLocked(m, 'tal')).toBe(false);
    expect(modsFor(m).pool).toContain('tal');
    expect(unlockGhost(m, 'tal')).toBe(false);
    expect(unlockGhost(m, 'reaper')).toBe(false); // 처음부터 풀려 있다
  });

  it('혜택이 판에 실린다: 노잣돈, 진열대, 다시 뽑기 값, 귀신 칸, 제물', () => {
    const m = newMeta();
    m.ups = { purse: 2, regular: 1, shelf: 1, slot: 1, sleeve: 1 };
    const r = newRun('MODS', false, modsFor(m));
    expect(r.money).toBe(BASE_MODS.money + 6);
    expect(slotsOf(r)).toBe(6);
    expect(r.consumables.length).toBe(1);
    clearBlind(r);
    expect(r.shop!.items.length).toBe(4);
    expect(r.shop!.reroll).toBe(BASE_MODS.rerollStart - 1);
  });

  it('넉넉한 소매: 명부 대조·업경 심사만 버리기 +1, 대왕 앞에서는 그대로', () => {
    const m = newMeta();
    m.ups = { discard: 1 };
    const r = newRun('SLEEVE', false, modsFor(m));
    startBlind(r);
    expect(r.discardsLeft).toBe(4);
    r.target = 1; play(r, [r.hand[0]]); leaveShop(r);
    clearBlind(r); leaveShop(r);
    startBlind(r);
    expect(r.discardsLeft).toBe(3);
  });

  it('길동무: 후보 3마리는 시드로 정해지고, 하나를 고르면 귀신 칸에 들어간다', () => {
    const m = newMeta();
    m.ups = { companion: 1 };
    const mods = modsFor(m);
    const r = newRun('COMP', false, mods);
    expect(r.offer).toEqual(companionOffer('COMP', mods.pool!));
    expect(r.offer!.length).toBe(3);
    const id = r.offer![1];
    expect(pickCompanion(r, 'tal')).toBe(false);
    expect(pickCompanion(r, id)).toBe(true);
    expect(r.jokers.map(j => j.id)).toEqual([id]);
    expect(r.offer).toBeNull();
  });

  it('장부를 안 쓰는 판(시드·오늘의 심판)은 기본값, 잠긴 귀신도 나온다', () => {
    const r = newRun('PLAIN', true);
    expect(r.mods).toBeUndefined();
    expect(slotsOf(r)).toBe(5);
    let sawLocked = false;
    for (let i = 0; i < 60 && !sawLocked; i++) {
      const x = newRun('PLAIN' + i, true);
      clearBlind(x);
      sawLocked = x.shop!.items.some(it => it.kind === 'joker' && START_LOCKED.includes(it.id));
    }
    expect(sawLocked).toBe(true);
  });

  it('향: 지옥행이어도 간 만큼 받는다', () => {
    const sum = (l: { amount: number }[]) => l.reduce((s, x) => s + x.amount, 0);
    expect(sum(hyangFor({ won: false, ante: 1, oathsKept: 0 }))).toBe(1);
    expect(sum(hyangFor({ won: false, ante: 4, oathsKept: 0 }))).toBe(4);
    expect(sum(hyangFor({ won: true, ante: 8, oathsKept: 6 }))).toBe(1 + 8 + 4 + 2);
    const m = newMeta();
    recordRun(m, { won: false, ante: 3, blind: 2, oathsKept: 0 });
    expect(m.hyang).toBe(3);
    expect(m.runs).toBe(1);
    expect(m.fellAt[3]).toBe(1);
    expect(m.last).toEqual({ won: false, ante: 3, blind: 2 });
  });

  it('대왕은 지난 판을 기억한다', () => {
    const m = newMeta();
    recordRun(m, { won: false, ante: 2, blind: 2, oathsKept: 0 });
    const r = newRun('PAST');
    r.ante = 2;
    expect(kingMemory(r, 'chogang', m)?.text).toContain('지난번엔 내 앞에서');
    const r1 = newRun('PAST1');
    recordRun(m, { won: false, ante: 1, blind: 0, oathsKept: 0 });
    recordRun(m, { won: true, ante: 8, blind: 2, oathsKept: 0 });
    expect(kingMemory(r1, 'jingwang', m)?.text).toContain('환생했다던');
    expect(kingMemory(r1, 'jingwang', null)).toBeNull();
  });

  it('6칸이면 귀신을 여섯 마리까지 산다', () => {
    const m = newMeta();
    m.ups = { slot: 1 };
    const r = newRun('SIX', false, modsFor(m));
    for (let i = 0; i < 5; i++) r.jokers.push(newJoker('reaper', r.nextUid++));
    clearBlind(r);
    r.money = 99;
    r.shop!.items[0] = { kind: 'joker', id: 'goblin', price: 5 };
    expect(buyItem(r, 0)).toBe(true);
    expect(r.jokers.length).toBe(6);
  });
});
