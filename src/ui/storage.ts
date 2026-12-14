import type { JokerId } from '../core/types';
import type { RunState } from '../core/run';
import { JOKER_BY_ID } from '../core/jokers';
import { newMeta, type MetaState } from '../core/meta';

export interface Stats {
  runs: number;
  wins: number;
  bestAnte: number;
  bestHand: number;
  seenGhosts: JokerId[];
  seenScenes: string[];
  revealSeen: boolean;
  // 오늘의 심판 기록: 가장 멀리 간 재 (9 = 환생)
  daily?: { date: string; seed: string; best: number; tries: number };
}

export interface Settings {
  volume: number;
  speed: 1 | 2 | 3;
  shake: boolean;
  sort: 'rank' | 'suit';
}

const K = { run: 'nojat.v1.run', stats: 'nojat.v1.stats', settings: 'nojat.v1.settings', meta: 'nojat.v1.meta' };

function read<T>(key: string): T | null {
  try {
    const s = localStorage.getItem(key);
    return s ? (JSON.parse(s) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch { /* 저장 공간이 없으면 조용히 넘어간다 */ }
}

export function loadStats(): Stats {
  const st: Stats = { runs: 0, wins: 0, bestAnte: 0, bestHand: 0, seenGhosts: [], seenScenes: [], revealSeen: false, ...(read<Stats>(K.stats) ?? {}) };
  // 개편으로 사라진 귀신은 도감에서 뺀다
  st.seenGhosts = st.seenGhosts.filter(id => JOKER_BY_ID[id]);
  return st;
}
export const saveStats = (s: Stats) => write(K.stats, s);

export function loadSettings(): Settings {
  return { volume: 0.8, speed: 1, shake: true, sort: 'rank', ...(read<Settings>(K.settings) ?? {}) };
}
export const saveSettings = (s: Settings) => write(K.settings, s);

// 규칙이 바뀐 이전 버전 판은 이어 할 수 없다. 지우고 한 번 알려 준다.
export let droppedOldRun = false;
export const markOldRunNoticed = () => { droppedOldRun = false; };
export function loadRun(): RunState | null {
  const r = read<RunState>(K.run);
  if (!r) return null;
  if (r.version !== 2) {
    droppedOldRun = true;
    clearRun();
    return null;
  }
  return r;
}
export const saveRun = (r: RunState) => write(K.run, r);
export const clearRun = () => { try { localStorage.removeItem(K.run); } catch { /* 무시 */ } };
export const clearStats = () => { try { localStorage.removeItem(K.stats); } catch { /* 무시 */ } };

// 저승 장부 (판이 끝나도 남는 것)
export function loadMeta(): MetaState {
  const m = read<MetaState>(K.meta);
  if (!m || m.v !== 1) return newMeta();
  const base = newMeta();
  return { ...base, ...m, ups: { ...m.ups }, unlocked: (m.unlocked ?? []).filter(id => JOKER_BY_ID[id]), fellAt: { ...(m.fellAt ?? {}) } };
}
export const saveMeta = (m: MetaState) => write(K.meta, m);
export const clearMeta = () => { try { localStorage.removeItem(K.meta); } catch { /* 무시 */ } };
