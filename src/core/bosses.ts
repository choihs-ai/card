import type { BossId, BossRule, Card, Suit } from './types';
import { isFace } from './cards';

export interface BossDef {
  id: BossId;
  name: string;
  rule: string;
  quote: string;
}

export const BOSSES: BossDef[] = [
  { id: 'jingwang', name: '진광대왕', rule: '손패 7장', quote: '첫 심판이라 손이 모자란다' },
  { id: 'chogang', name: '초강대왕', rule: '버리기 1회', quote: '건넌 강은 되돌아갈 수 없다' },
  { id: 'songje', name: '송제대왕', rule: '그림 카드(J·Q·K) 무효', quote: '저승에 벼슬은 없다' },
  { id: 'ogwan', name: '오관대왕', rule: '족보 기본 공과 덕이 절반', quote: '업을 저울에 단다' },
  { id: 'yeomra', name: '염라대왕', rule: '이미 낸 족보를 또 내면 공덕 0', quote: '같은 변명은 두 번 안 통한다' },
  { id: 'byeonseong', name: '변성대왕', rule: '정해진 무늬 하나가 무효', quote: '오늘은 이 무늬가 싫다' },
  { id: 'taesan', name: '태산대왕', rule: '반드시 5장을 내야 한다', quote: '쌓으려면 태산만큼' },
  { id: 'jeonryun', name: '전륜대왕', rule: '카드 4장 중 1장꼴로 뒷면 + 앞선 대왕 규칙 하나', quote: '다음 생은 아무도 모른다' },
];

export const BOSS_BY_ANTE: BossId[] = ['jingwang', 'chogang', 'songje', 'ogwan', 'yeomra', 'byeonseong', 'taesan', 'jeonryun'];
export const BOSS_BY_ID = Object.fromEntries(BOSSES.map(b => [b.id, b])) as Record<BossId, BossDef>;

export interface ActiveBoss {
  id: BossId;
  rules: BossRule[];
  suit?: Suit;
}

export const RULE_TEXT: Record<BossRule, string> = {
  jingwang: '손패 7장',
  chogang: '버리기 1회',
  songje: '그림 카드 무효',
  ogwan: '족보 기본값 절반',
  yeomra: '같은 족보 두 번이면 0',
  byeonseong: '무늬 하나 무효',
  taesan: '반드시 5장',
  facedown: '카드 일부 뒷면',
};

export function isDebuffed(card: Card, boss: ActiveBoss | null): boolean {
  if (!boss) return false;
  if (boss.rules.includes('songje') && isFace(card.rank)) return true;
  if (boss.rules.includes('byeonseong') && boss.suit && card.suit === boss.suit && card.enh !== 'wild') return true;
  return false;
}
