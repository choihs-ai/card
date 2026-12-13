import { describe, expect, it } from 'vitest';
import { c, cards, jokers, levels, score } from './helpers';
import type { ActiveBoss } from '../../src/core/bosses';

describe('공덕 계산', () => {
  it('SPEC 9장 손계산 예시: 1,500', () => {
    const r = score(cards('HK SK H5 C5 D2'), { jokers: jokers('twins', 'ducks', 'maiden') });
    expect(r.type).toBe('twopair');
    expect(r.chips).toBe(50);
    expect(r.mult).toBe(30);
    expect(r.score).toBe(1500);
  });

  it('귀신 순서만 바꿔도 결과가 바뀐다: 700', () => {
    const r = score(cards('HK SK H5 C5 D2'), { jokers: jokers('maiden', 'ducks', 'twins') });
    expect(r.score).toBe(700);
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
    const r = score(cards('HA SA'), { jokers: jokers('oneeye', 'maiden') });
    // 원페어 10x2, A 11+20(+4덕), A 11+20(+4덕) => 72 x 10, x1.5 => 15
    expect(r.chips).toBe(72);
    expect(r.mult).toBe(15);
    const kinds = r.steps.map(s => s.source + ':' + s.kind);
    expect(kinds).toEqual(['hand:base', 'card:chips+', 'ghost:chips+', 'ghost:mult+', 'card:chips+', 'ghost:chips+', 'ghost:mult+', 'ghost:multx']);
  });

  it('장산범은 오른쪽 귀신을 흉내 낸다', () => {
    const base = score(cards('S2'), { jokers: jokers('reaper') }).score;
    const r = score(cards('S2'), { jokers: jokers('mimic', 'reaper') });
    expect(base).toBe(47);
    expect(r.score).toBe(87);
    expect(score(cards('S2'), { jokers: jokers('reaper', 'mimic') }).score).toBe(47);
  });

  it('그림자 귀신은 왼쪽 귀신을 흉내 낸다', () => {
    expect(score(cards('S2'), { jokers: jokers('reaper', 'shadow') }).score).toBe(87);
    expect(score(cards('S2'), { jokers: jokers('shadow', 'reaper') }).score).toBe(47);
    // 흉내 내는 귀신끼리는 서로 흉내 내지 못한다
    expect(score(cards('S2'), { jokers: jokers('mimic', 'shadow') }).score).toBe(7);
    // 처녀귀신 ×1.5를 그림자가 한 번 더 => ×2.25
    expect(score(cards('S2'), { jokers: jokers('maiden', 'shadow') }).mult).toBeCloseTo(2.25);
  });

  it('임금 귀신은 손패의 K마다 ×1.5', () => {
    const r = score(cards('S2'), { jokers: jokers('king'), held: cards('HK DK S3') });
    expect(r.mult).toBeCloseTo(2.25);
    expect(r.score).toBe(Math.floor(7 * 2.25));
  });

  it('조건 귀신: 새벽닭, 몽달귀신, 빈집 귀신', () => {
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
    expect(score(cards('S2'), { jokers: jokers('rooster'), handsLeftAfter: 0, oldMan: true }).mult).toBe(24);
  });
});

describe('규칙을 비트는 귀신', () => {
  it('탈 귀신: 맨 오른쪽 카드가 왼쪽 카드로 둔갑한다', () => {
    // K K K 3 => 3이 K로 둔갑 => 포카드
    const r = score(cards('SK HK DK C3'), { jokers: jokers('tal') });
    expect(r.type).toBe('four');
    expect(r.disguised?.rank).toBe(13);
    expect(r.disguised?.suit).toBe('D');
    expect(r.steps[0].kind).toBe('disguise');
    // 계산되는 공도 둔갑한 숫자로 (60 + 10x4)
    expect(r.chips).toBe(100);
    // 순서가 중요하다: 3이 맨 왼쪽이면 둔갑해도 그대로 K라 트리플,
    // 3 바로 오른쪽에 K를 두면 K가 3으로 둔갑해 투페어
    expect(score(cards('C3 SK HK DK'), { jokers: jokers('tal') }).type).toBe('three');
    expect(score(cards('SK HK C3 DK'), { jokers: jokers('tal') }).type).toBe('twopair');
    // 강화는 원래 카드 것을 지킨다
    const bonus = c('C3', 'bonus');
    expect(score([c('SK'), c('HK'), bonus], { jokers: jokers('tal') }).chips).toBe(30 + 30 + 30);
    // 한 장이면 둔갑할 상대가 없다
    expect(score(cards('S2'), { jokers: jokers('tal') }).disguised).toBeNull();
  });

  it('양반 귀신: J·Q·K는 같은 숫자로 친다', () => {
    expect(score(cards('SJ HQ'), { jokers: jokers('yangban') }).type).toBe('pair');
    expect(score(cards('SJ HQ DK'), { jokers: jokers('yangban') }).type).toBe('three');
    expect(score(cards('SJ HQ DK C5 S5'), { jokers: jokers('yangban') }).type).toBe('full');
    expect(score(cards('SJ HQ DK CK'), { jokers: jokers('yangban') }).type).toBe('four');
    // 스트레이트는 원래 숫자로 본다
    expect(score(cards('S10 HJ DQ CK SA'), { jokers: jokers('yangban') }).type).toBe('straight');
    expect(score(cards('SJ HQ')).type).toBe('high');
  });

  it('윤회 귀신: 돌아가는 스트레이트, 낼 때마다 덕 +4가 쌓인다', () => {
    expect(score(cards('SQ HK DA C2 S3'), { jokers: jokers('yunhoe') }).type).toBe('straight');
    expect(score(cards('SQ HK DA C2 S3')).type).toBe('high');
    expect(score(cards('SJ HQ DK CA S2'), { jokers: jokers('yunhoe') }).type).toBe('straight');
    expect(score(cards('S9 HJ DQ CK SA'), { jokers: jokers('yunhoe') }).type).toBe('high');
    const j = jokers('yunhoe');
    j[0].v = 8;
    expect(score(cards('S2'), { jokers: j }).mult).toBe(9);
  });

  it('창귀: 맨 왼쪽 카드는 족보 밖이어도 계산되고 한 번 더', () => {
    // 9 + 원페어(2,2). 9는 원래 계산 안 됨 => 창귀로 9가 두 번
    const r = score(cards('S9 H2 D2'), { jokers: jokers('changgwi') });
    expect(r.scoring).toEqual([0, 1, 2]);
    expect(r.chips).toBe(10 + 9 + 9 + 2 + 2);
    expect(r.steps.filter(s => s.kind === 'again').length).toBe(1);
    // 장산범이 흉내 내면 세 번
    expect(score(cards('S9 H2 D2'), { jokers: jokers('mimic', 'changgwi') }).chips).toBe(10 + 27 + 4);
    // 맨 왼쪽 카드가 원래 계산되는 카드면 두 번만
    expect(score(cards('S2 H2'), { jokers: jokers('changgwi') }).chips).toBe(10 + 2 + 2 + 2);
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
