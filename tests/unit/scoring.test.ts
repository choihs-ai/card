import { describe, expect, it } from 'vitest';
import { c, cards, jokers, levels, score } from './helpers';
import type { ActiveBoss } from '../../src/core/bosses';

describe('공덕 계산', () => {
  it('SPEC 9장 손계산 예시: 900', () => {
    const r = score(cards('HK SK H5 C5 D2'), { jokers: jokers('child', 'lovesick', 'maiden') });
    expect(r.type).toBe('twopair');
    expect(r.chips).toBe(50);
    expect(r.mult).toBe(18);
    expect(r.score).toBe(900);
  });

  it('귀신 순서만 바꿔도 결과가 바뀐다: 800', () => {
    const r = score(cards('HK SK H5 C5 D2'), { jokers: jokers('maiden', 'child', 'lovesick') });
    expect(r.score).toBe(800);
  });

  it('족보 기본값과 레벨', () => {
    expect(score(cards('S2 H2')).score).toBe((10 + 2 + 2) * 2);
    const lv = levels();
    lv.pair = 3;
    expect(score(cards('S2 H2'), { levels: lv }).score).toBe((10 + 30 + 4) * 4);
  });

  it('A는 11, 그림 카드는 10', () => {
    expect(score(cards('SA')).score).toBe(16);
    expect(score(cards('SK')).score).toBe(15);
  });

  it('카드 강화: 염주, 연꽃, 도깨비불, 돌부처', () => {
    expect(score([c('S2', 'bonus')]).score).toBe((5 + 2 + 30) * 1);
    expect(score([c('S2', 'mult')]).score).toBe((5 + 2) * 5);
    expect(score([c('S2', 'glass')]).score).toBe((5 + 2) * 2);
    expect(score(cards('S2'), { held: [c('H9', 'steel'), c('D9', 'steel')] }).score).toBe(Math.floor(7 * 2.25));
  });

  it('도깨비불은 1/4 확률로 꺼진다', () => {
    const card = c('S2', 'glass');
    expect(score([card], { rand: () => 0.1 }).broken).toEqual([card.id]);
    expect(score([card], { rand: () => 0.5 }).broken).toEqual([]);
  });

  it('카드별 반응 귀신은 그 카드 차례에, 덕 +는 × 앞에', () => {
    const r = score(cards('H5 H5'), { jokers: jokers('lovesick', 'maiden') });
    // 원페어 10x2, 5+3, 5+3 => 20 x 8, x1.5 => 12
    expect(r.chips).toBe(20);
    expect(r.mult).toBe(12);
    const kinds = r.steps.map(s => s.source + ':' + s.kind);
    expect(kinds).toEqual(['hand:base', 'card:chips+', 'ghost:mult+', 'card:chips+', 'ghost:mult+', 'ghost:multx']);
  });

  it('장산범은 오른쪽 귀신을 흉내 낸다', () => {
    const base = score(cards('S2'), { jokers: jokers('child') }).score;
    const r = score(cards('S2'), { jokers: jokers('mimic', 'child') });
    expect(base).toBe(7 * 5);
    expect(r.score).toBe(7 * 9);
    expect(score(cards('S2'), { jokers: jokers('child', 'mimic') }).score).toBe(7 * 5);
  });

  it('임금 귀신은 손패의 K마다 ×1.5', () => {
    const r = score(cards('S2'), { jokers: jokers('king'), held: cards('HK DK S3') });
    expect(r.mult).toBeCloseTo(2.25);
    expect(r.score).toBe(Math.floor(7 * 2.25));
  });

  it('조건 귀신: 빨간 댕기, 어둑시니, 새벽닭, 몽달귀신, 빈집 귀신', () => {
    expect(score(cards('H2 D2'), { jokers: jokers('ribbon') }).mult).toBe(14);
    expect(score(cards('H2 S2'), { jokers: jokers('ribbon') }).mult).toBe(2);
    expect(score(cards('S2 C2'), { jokers: jokers('dark') }).chips).toBe(94);
    expect(score(cards('S2'), { jokers: jokers('rooster'), handsLeftAfter: 0 }).mult).toBe(16);
    expect(score(cards('S2'), { jokers: jokers('rooster'), handsLeftAfter: 1 }).mult).toBe(1);
    expect(score(cards('S2'), { jokers: jokers('mongdal'), discardsLeft: 2 }).chips).toBe(57);
    expect(score(cards('S2'), { jokers: jokers('empty'), deckSize: 47 }).chips).toBe(27);
  });

  it('족보 조건 귀신: 쌍둥이, 원앙, 구미호, 그슨대, 달걀귀신', () => {
    expect(score(cards('S2 H2 D2'), { jokers: jokers('twins') }).mult).toBe(11);
    expect(score(cards('S3 H3 D3 CQ SQ'), { jokers: jokers('ducks') }).mult).toBe(8);
    expect(score(cards('S2 S7 S9 SJ SK'), { jokers: jokers('fox') }).mult).toBe(8);
    expect(score(cards('S5 H6 D7 C8 S9'), { jokers: jokers('tall') }).chips).toBe(35 + 35 + 100);
    expect(score(cards('S2 H2 D9'), { jokers: jokers('egg') }).mult).toBe(4);
    expect(score(cards('S2 H2 D9 C4'), { jokers: jokers('egg') }).mult).toBe(2);
  });

  it('돈귀신은 다이아 카드에 1/2 확률로 노잣돈', () => {
    expect(score(cards('D2 C2'), { jokers: jokers('money'), rand: () => 0.1 }).coins).toBe(1);
    expect(score(cards('D2 C2'), { jokers: jokers('money'), rand: () => 0.9 }).coins).toBe(0);
  });

  it('영감은 맨 마지막에 ×1.5', () => {
    expect(score(cards('S2'), { jokers: jokers('child'), oldMan: true }).mult).toBe(7.5);
  });
});

describe('대왕 규칙', () => {
  it('송제대왕: 그림 카드 무효(족보는 인정)', () => {
    const boss: ActiveBoss = { id: 'songje', rules: ['songje'] };
    const r = score(cards('SK HK'), { boss });
    expect(r.type).toBe('pair');
    expect(r.chips).toBe(10);
    expect(r.debuffed.length).toBe(2);
  });

  it('변성대왕: 정해진 무늬 무효, 둔갑은 피한다', () => {
    const boss: ActiveBoss = { id: 'byeonseong', rules: ['byeonseong'], suit: 'H' };
    expect(score([c('H9'), c('S9')], { boss }).chips).toBe(19);
    expect(score([c('H9', 'wild'), c('S9')], { boss }).chips).toBe(28);
  });

  it('오관대왕: 기본값 절반(올림)', () => {
    const boss: ActiveBoss = { id: 'ogwan', rules: ['ogwan'] };
    const r = score(cards('S2 H2 D2'), { boss });
    expect(r.steps[0].chips).toBe(15);
    expect(r.steps[0].mult).toBe(2);
  });

  it('염라대왕: 같은 족보를 또 내면 0', () => {
    const boss: ActiveBoss = { id: 'yeomra', rules: ['yeomra'] };
    expect(score(cards('S2 H2'), { boss, playedTypes: ['pair'] }).score).toBe(0);
    expect(score(cards('S2 H2'), { boss, playedTypes: ['high'] }).score).toBeGreaterThan(0);
  });
});
