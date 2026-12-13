// 주막 주인의 훈수 문구. 기록(core/review)을 말로 바꾼다.
import type { Card } from '../core/types';
import type { Miss, Review } from '../core/review';
import { cardLabel } from '../core/cards';
import { HAND_NAME } from '../core/consumables';

const ORD = ['첫', '두 번째', '세 번째', '네 번째', '다섯 번째', '여섯 번째', '일곱 번째', '여덟 번째'];
const ord = (n: number) => ORD[n - 1] ?? `${n}번째`;
const fmt = (n: number) => Math.floor(n).toLocaleString('ko-KR');
// 카드 묶음은 줄이 바뀌어도 쪼개지지 않게 붙임 공백으로 잇는다
const cards = (cs: Card[]) => cs.map(cardLabel).join('\u00a0');

// 받침이 있으면 '이', 없으면 '가'
export function iga(word: string): string {
  const ch = word.charCodeAt(word.length - 1);
  const batchim = ch >= 0xac00 && ch <= 0xd7a3 && (ch - 0xac00) % 28 !== 0;
  return word + (batchim ? '이' : '가');
}

// 주막에 들어설 때 주인이 하는 말. 훈수할 게 없으면 null (평소 대사를 쓴다).
// post: 주인이 영감인 걸 알게 된 뒤
export function adviceLine(rv: Review | null, post: boolean, turn: number): string | null {
  if (!rv) return null;
  const m = rv.miss;
  if (!m) {
    // 잘 낸 판에는 가끔만 한마디
    if (turn % 3 !== 0) return null;
    return post ? '오늘은 내가 할 말이 없네. 옛날 솜씨 그대로다.' : '오늘은 훈수 둘 데가 없네. 재미없게.';
  }
  const other = m.bestType !== m.type;
  const kind = iga(HAND_NAME[m.bestType]);
  if (post) {
    return other
      ? `금례야, ${ord(m.handNo)} 손. ${kind} 있었잖아. ${cards(m.best)} 이렇게 냈으면 ${fmt(m.bestScore)}까지 나왔어. 넌 ${fmt(m.score)}.`
      : `${ord(m.handNo)} 손, ${cards(m.best)} 이렇게 냈으면 ${fmt(m.bestScore)}까지 나왔다. 넌 ${fmt(m.score)}.`;
  }
  return other
    ? `${ord(m.handNo)} 손 말이에요. ${kind} 있었는데. ${cards(m.best)} 이렇게 냈으면 ${fmt(m.bestScore)}까지 나왔어요. 할머니는 ${fmt(m.score)}.`
    : `${ord(m.handNo)} 손, ${cards(m.best)} 이렇게 냈으면 ${fmt(m.bestScore)}까지 나왔어요. 할머니는 ${fmt(m.score)}.`;
}

// 판결문의 '아까운 한 수' 한 줄
export function missSummary(m: Miss): string {
  return `${ord(m.handNo)} 손 ${cards(m.played)} ${fmt(m.score)} → ${cards(m.best)} ${fmt(m.bestScore)}`;
}
