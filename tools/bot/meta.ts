// 저승 장부 시험: 봇 "사람" 여럿이 판을 이어서 하며 향을 모으고 쓴다.
// 판 순서별 환생률과, 판 안에서 심판별로 내기를 몇 번 쓰는지(세지는 맛)를 본다.
// 사용: npx tsx tools/bot/meta.ts [사람 수] [판 수]
import { playRun, type PlayInfo } from './strategy';
import { JOKER_BY_ID } from '../../src/core/jokers';
import {
  UPGRADES, START_LOCKED, buyUpgrade, isLocked, modsFor, newMeta, recordRun, unlockCost, unlockGhost, upCost,
  type MetaState, type UpId,
} from '../../src/core/meta';

const people = Number(process.argv[2] ?? 60);
const runs = Number(process.argv[3] ?? 25);

// 가장 싼 것부터 산다 (사람도 대개 그렇게 한다)
function spend(m: MetaState) {
  for (let guard = 0; guard < 50; guard++) {
    const opts: { cost: number; buy: () => boolean }[] = [];
    for (const u of UPGRADES) { const c = upCost(m, u.id as UpId); if (c !== null) opts.push({ cost: c, buy: () => buyUpgrade(m, u.id) }); }
    for (const id of START_LOCKED) if (isLocked(m, id)) opts.push({ cost: unlockCost(id) + 1, buy: () => unlockGhost(m, id) });
    opts.sort((a, b) => a.cost - b.cost);
    const o = opts.find(x => x.cost <= m.hyang);
    if (!o || !o.buy()) return;
  }
}

const winsAt: number[] = Array(runs).fill(0);
const hyangAt: number[] = Array(runs).fill(0);
const used: Record<string, number[]> = {};
const t0 = Date.now();
let errors = 0;
for (let p = 0; p < people; p++) {
  const m = newMeta();
  for (let k = 0; k < runs; k++) {
    const seed = `P${p}R${k}`;
    const trace = (k === 0 || k >= runs - 5) ? (i: PlayInfo) => {
      if (i.handsUsed === undefined || i.blind !== 2) return;
      const key = `${k === 0 ? '첫판' : '후반'} ${i.ante}`;
      (used[key] ??= []).push(i.handsUsed);
    } : undefined;
    const res = playRun(seed, 'smart', undefined, { mods: modsFor(m), onPlay: trace });
    if (res.error) errors++;
    if (res.won) winsAt[k]++;
    recordRun(m, { won: res.won, ante: res.ante, blind: res.blind, oathsKept: res.oathsKept });
    hyangAt[k] += m.total;
    spend(m);
  }
}
console.log(`사람 ${people}명 × ${runs}판, ${((Date.now() - t0) / 1000).toFixed(0)}초, 오류 ${errors}`);
const bucket = (a: number, b: number) => {
  let w = 0, n = 0;
  for (let k = a; k < Math.min(b, runs); k++) { w += winsAt[k]; n += people; }
  return n ? `${((w / n) * 100).toFixed(1)}%` : '-';
};
console.log(`환생률  1판 ${bucket(0, 1)} | 2~5판 ${bucket(1, 5)} | 6~10판 ${bucket(5, 10)} | 11~15판 ${bucket(10, 15)} | 16판~ ${bucket(15, runs)}`);
console.log(`모은 향 (평균)  5판 ${(hyangAt[4] / people).toFixed(0)} | 10판 ${(hyangAt[9] / people).toFixed(0)} | ${runs}판 ${(hyangAt[runs - 1] / people).toFixed(0)}`);
console.log('대왕 심판에 쓴 내기 (평균, 통과·실패 포함):');
for (const tag of ['첫판', '후반']) {
  const row = [];
  for (let a = 1; a <= 8; a++) {
    const v = used[`${tag} ${a}`];
    row.push(v?.length ? (v.reduce((s, x) => s + x, 0) / v.length).toFixed(2) : '-');
  }
  console.log(`  ${tag}: ${row.join('  ')}`);
}
void JOKER_BY_ID;
