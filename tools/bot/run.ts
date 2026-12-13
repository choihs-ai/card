import { playRun, type BotKind, type BotResult } from './strategy';
import { HAND_TYPES } from '../../src/core/types';
import { HAND_NAME } from '../../src/core/consumables';

const n = Number(process.argv[2] ?? 300);
const kinds: BotKind[] = (process.argv[3]?.split(',') as BotKind[]) ?? ['simple', 'smart'];

for (const kind of kinds.length ? kinds : ['simple', 'smart'] as BotKind[]) {
  const t0 = Date.now();
  const results: BotResult[] = [];
  for (let i = 0; i < n; i++) results.push(playRun('BOT' + i.toString(36).toUpperCase().padStart(5, '2'), kind));
  const errors = results.filter(r => r.error);
  const wins = results.filter(r => r.won).length;
  const reach = Array.from({ length: 8 }, (_, a) => results.filter(r => r.won || r.ante > a + 1 || (r.ante === a + 1)).length);
  const clearedAnte = Array.from({ length: 8 }, (_, a) => results.filter(r => r.won || r.ante > a + 1).length);
  console.log(`\n== ${kind} 봇, 시드 ${n}개, ${((Date.now() - t0) / 1000).toFixed(1)}초 ==`);
  console.log(`환생(승리) ${wins} (${((wins / n) * 100).toFixed(1)}%), 오류 ${errors.length}`);
  console.log('심판별 도달 / 통과:');
  for (let a = 0; a < 8; a++) console.log(`  ${a + 1}앤티  도달 ${((reach[a] / n) * 100).toFixed(1).padStart(5)}%  통과 ${((clearedAnte[a] / n) * 100).toFixed(1).padStart(5)}%`);
  const lostAt: Record<string, number> = {};
  for (const r of results) if (!r.won && !r.error) lostAt[`${r.ante}-${r.blind}`] = (lostAt[`${r.ante}-${r.blind}`] ?? 0) + 1;
  console.log('떨어진 곳(앤티-블라인드):', Object.entries(lostAt).sort().map(([k, v]) => `${k}:${v}`).join(' '));
  const totals = Object.fromEntries(HAND_TYPES.map(h => [h, results.reduce((s, r) => s + r.handCounts[h], 0)]));
  const all = Object.values(totals).reduce((a, b) => a + b, 0);
  console.log('낸 족보 비율:', HAND_TYPES.map(h => `${HAND_NAME[h]} ${((totals[h] / all) * 100).toFixed(1)}%`).join(', '));
  const bests = results.map(r => r.bestHand).sort((a, b) => a - b);
  console.log(`최고 한 손 중앙값 ${bests[Math.floor(n / 2)]}, 최대 ${bests[n - 1]}`);
  const oaths = results.reduce((a, x) => a + x.oaths, 0);
  if (oaths) console.log(`맹세 ${oaths}번, 지키고 통과 ${results.reduce((a, x) => a + x.oathsKept, 0)}번 (판당 ${(oaths / n).toFixed(1)}번)`);
  if (errors.length) console.log('오류 예시:', errors.slice(0, 5).map(e => `${e.seed}: ${e.error}`).join('\n  '));
}
