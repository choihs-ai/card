// 업보 곡선·한 풀림 배율 조정: 장부 없는 첫 판(잠긴 귀신 빼고)을 여러 시드로 돌린다.
// 사용: npx tsx tools/bot/tune.ts 시드수 grow "300,650,..."
import { playRun, type PlayInfo } from './strategy';
import { ANTE_BASE, GHOST_LV } from '../../src/core/balance';
import { modsFor, newMeta } from '../../src/core/meta';

const n = Number(process.argv[2] ?? 200);
const [g, mx] = (process.argv[3] ?? '').split('/');
if (g) GHOST_LV.grow = Number(g);
if (mx) GHOST_LV.max = Number(mx);
if (process.argv[4]) process.argv[4].split(',').map(Number).forEach((v, i) => { ANTE_BASE[i] = v; });
const full = process.argv[5] === 'full';
const used: number[][] = Array.from({ length: 8 }, () => []);
const usedAll: number[][] = Array.from({ length: 24 }, () => []);
let wins = 0;
const cleared = Array(8).fill(0);
for (let i = 0; i < n; i++) {
  const res = playRun('T' + i, 'smart', undefined, {
    mods: full ? modsFor({ ...newMeta(), ups: { purse: 2, regular: 2, sleeve: 1, companion: 1, shelf: 1, discard: 1, slot: 1 }, unlocked: ['tal', 'yangban', 'yunhoe', 'ureong', 'changgwi', 'samsin', 'shadow', 'mimic', 'crow', 'bari'] }) : modsFor(newMeta()),
    onPlay: (p: PlayInfo) => {
      if (p.handsUsed === undefined) return;
      usedAll[(p.ante - 1) * 3 + p.blind].push(p.handsUsed);
      if (p.blind === 2) used[p.ante - 1].push(p.handsUsed);
    },
  });
  if (res.won) wins++;
  for (let a = 0; a < 8; a++) if (res.won || res.ante > a + 1) cleared[a]++;
}
const avg = (v: number[]) => (v.length ? (v.reduce((s, x) => s + x, 0) / v.length).toFixed(2) : '-');
console.log(`grow ${GHOST_LV.grow} 최대 ${GHOST_LV.max} 곡선 ${ANTE_BASE.join(',')} ${full ? '(장부 다 채움)' : '(첫 판)'}`);
console.log(`환생 ${((wins / n) * 100).toFixed(1)}%  재별 통과 ${cleared.map(c => ((c / n) * 100).toFixed(0)).join(' ')}`);
console.log(`대왕 심판 내기 ${used.map(avg).join(' ')}`);
console.log(`명부 대조 내기 ${Array.from({ length: 8 }, (_, a) => avg(usedAll[a * 3])).join(' ')}`);
