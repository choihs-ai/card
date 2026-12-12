import { describe, expect, it } from 'vitest';
import { playRun } from '../../tools/bot/strategy';

// 자동 플레이 봇으로 몇 판을 끝까지 돌려 본다. 1000판 검사는 npm run bot 으로.
describe('자동 플레이 (연기 시험)', () => {
  for (const kind of ['simple', 'smart'] as const) {
    it(`${kind} 봇 6판이 오류 없이 끝난다`, () => {
      for (let i = 0; i < 6; i++) {
        const res = playRun(`TEST${i}`, kind);
        expect(res.error, `${kind} TEST${i}`).toBeUndefined();
        expect(res.ante).toBeGreaterThanOrEqual(1);
        expect(res.ante).toBeLessThanOrEqual(8);
      }
    }, 120_000);
  }

  it('같은 시드, 같은 봇이면 결과가 같다', () => {
    const a = playRun('SAMESEED', 'smart');
    const b = playRun('SAMESEED', 'smart');
    expect(a).toEqual(b);
  }, 60_000);
});
