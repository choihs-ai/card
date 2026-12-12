import { describe, expect, it } from 'vitest';
import { evaluateHand } from '../../src/core/hands';
import { c, cards } from './helpers';

const t = (s: string) => evaluateHand(cards(s)).type;

describe('족보 판정', () => {
  it('9개 족보', () => {
    expect(t('S2 H7 DK')).toBe('high');
    expect(t('S2 H2 DK')).toBe('pair');
    expect(t('S2 H2 DK CK')).toBe('twopair');
    expect(t('S9 H9 D9 C2')).toBe('three');
    expect(t('S5 H6 D7 C8 S9')).toBe('straight');
    expect(t('S2 S7 S9 SJ SK')).toBe('flush');
    expect(t('S3 H3 D3 CQ SQ')).toBe('full');
    expect(t('S8 H8 D8 C8 SK')).toBe('four');
    expect(t('H9 H10 HJ HQ HK')).toBe('sflush');
  });

  it('A는 양 끝 스트레이트만 된다', () => {
    expect(t('SA H2 D3 C4 S5')).toBe('straight');
    expect(t('S10 HJ DQ CK SA')).toBe('straight');
    expect(t('SQ HK DA C2 S3')).toBe('high');
  });

  it('스트레이트와 플러시는 5장이어야 한다', () => {
    expect(t('S5 H6 D7 C8')).toBe('high');
    expect(t('S2 S7 S9 SJ')).toBe('high');
  });

  it('둔갑 카드는 플러시에서 모든 무늬로 친다', () => {
    const hand = [c('S2'), c('S7'), c('S9'), c('H4', 'wild'), c('SK')];
    expect(evaluateHand(hand).type).toBe('flush');
  });

  it('계산되는 카드는 족보를 이루는 카드만', () => {
    expect(evaluateHand(cards('SK H5 DK C2 S9')).scoring).toEqual([0, 2]);
    expect(evaluateHand(cards('S2 H9 D4')).scoring).toEqual([1]);
    expect(evaluateHand(cards('S8 H8 D8 C8 SK')).scoring).toEqual([0, 1, 2, 3]);
    expect(evaluateHand(cards('S5 H6 D7 C8 S9')).scoring).toEqual([0, 1, 2, 3, 4]);
  });

  it('하이카드는 가장 높은 1장', () => {
    expect(evaluateHand(cards('S2 HA D4')).scoring).toEqual([1]);
  });
});
