// 대왕이 기억한다: 대왕 등장 대사 사이에, 이번 판에서 할머니가 한 일을 짚는 한 줄을 끼운다.
// 같은 말은 한 판에 한 번만 (r.said에 적어 둔다).
import type { BossId, JokerId } from '../core/types';
import type { RunState } from '../core/run';
import { HAND_TYPES } from '../core/types';
import { HAND_NAME } from '../core/consumables';
import type { Line } from './script';
import type { MetaState } from '../core/meta';

const fmt = (n: number) => Math.floor(n).toLocaleString('ko-KR');

const GHOST_LINES: [JokerId, string][] = [
  ['tal', '탈 쓴 귀신을 달고 왔구나. 내 앞에서도 둔갑이 통하나 보자.'],
  ['king', '임금 귀신을 데려왔다고? 여기서 임금은 나 하나다.'],
  ['bari', '바리데기가 따라다니는구나. 저승길은 그 아이가 더 잘 알지.'],
  ['changgwi', '창귀를 앞세웠구나. 호랑이는 어디 두고.'],
  ['samsin', '삼신할미까지 모셨구나. 저승에서 점지라니, 별일이다.'],
  ['mimic', '남 흉내 내는 귀신을 달고 다니는구나. 너는 누굴 흉내 내느냐.'],
  ['shadow', '그림자를 달고 다니는구나. 그림자는 주인을 닮는다.'],
];

// 지난 판들: 대왕은 다시 온 할머니를 알아본다
function pastLines(r: RunState, m: Pick<MetaState, 'runs' | 'last' | 'fellAt'>): [string, string][] {
  const out: [string, string][] = [];
  const last = m.last;
  const fell = m.fellAt[r.ante] ?? 0;
  if (last && !last.won && last.ante === r.ante) {
    out.push(['past-last', last.blind === 2 ? '또 왔나. 지난번엔 내 앞에서 지옥행이었지. 이번엔 어디 보자.' : '지난번엔 내 앞에 서 보지도 못하고 떨어졌다지. 이번엔 왔구나.']);
  } else if (fell >= 2) {
    out.push(['past-fell', `내 심판에서만 ${fell}번 떨어졌다. 명부에 다 적혀 있다.`]);
  }
  if (r.ante === 1 && last?.won) out.push(['past-won', '환생했다던 그 할멈이 왜 또 여기 있나. 이승에서 또 쓰러졌나.']);
  else if (r.ante === 1 && m.runs >= 2) out.push(['past-runs', `또 왔구나. 이번이 ${m.runs + 1}번째 49재다. 저승 문턱이 닳겠다.`]);
  return out;
}

// 우선순위대로 후보를 만들고, 아직 안 한 말 중 첫 번째를 고른다
export function kingMemory(r: RunState, boss: BossId, meta?: Pick<MetaState, 'runs' | 'last' | 'fellAt'> | null): Line | null {
  const said = r.said ?? [];
  const cands: [string, string][] = meta ? pastLines(r, meta) : [];
  const broken = r.stats.oathsBroken ?? 0;
  if (broken > 0) cands.push([`oath-broken-${broken}`, broken === 1 ? '업경 앞에서 한 맹세를 깼다지. 그것도 다 적혀 있다.' : `업경 앞에서 맹세를 ${broken}번이나 깼더구나. 다 적혀 있다.`]);
  for (const [id, text] of GHOST_LINES) if (r.jokers.some(j => j.id === id)) cands.push([`ghost-${id}`, text]);
  if (broken === 0 && (r.stats.oathsKept ?? 0) >= 2) cands.push(['oath-kept', '업경 앞 맹세를 한 번도 안 깼더구나. 드문 사람이다.']);
  const hands = r.stats.hands;
  if (hands >= 6) {
    const top = HAND_TYPES.reduce((a, b) => (r.stats.handCounts[b] > r.stats.handCounts[a] ? b : a));
    if (r.stats.handCounts[top] / hands >= 0.5) cands.push([`habit-${top}`, `${HAND_NAME[top]}만 내던 그 할멈이구나.`]);
  }
  if (r.stats.bestHand >= 1000) cands.push([`best-${Math.floor(Math.log10(r.stats.bestHand))}`, `한 손에 ${fmt(r.stats.bestHand)}까지 냈다지. 여기선 그런 운 안 통한다.`]);
  const pick = cands.find(([key]) => !said.includes(key));
  if (!pick) return null;
  r.said = [...said, pick[0]];
  return { who: boss, text: pick[1] };
}
