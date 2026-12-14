import type { RunState } from '../core/run';
import { newRun, startBlind, upcomingBoss, suitName } from '../core/run';
import { modsFor, recordRun, type HyangLine, type MetaState } from '../core/meta';
import { BOSS_BY_ID } from '../core/bosses';
import { randomSeed } from '../core/rng';
import type { JokerId } from '../core/types';
import { ENDING, INN, KING_CLEAR, KING_INTRO, OPENING, REVEAL_FULL, REVEAL_SHORT, hellLines, type Line } from '../story/script';
import type { Backdrop } from '../art/figures';
import { playScene } from './story';
import { clearRun, loadMeta, loadRun, loadSettings, loadStats, saveMeta, saveRun, saveSettings, saveStats, type Settings, type Stats } from './storage';
import { closeSheet } from './widgets';
import { sound } from '../audio/sound';
import { renderMenu, renderBlind, renderResult, renderSettings, renderRecords } from './screens';
import { renderLedger } from './ledger';
import { renderGame, showLedger } from './game';
import { kingMemory } from '../story/memory';
import type { HandType } from '../core/types';
import { renderShop } from './shop';

export class App {
  root: HTMLElement;
  screen: HTMLElement;
  run: RunState | null = null;
  stats: Stats = loadStats();
  settings: Settings = loadSettings();
  lastResult: { won: boolean; run: RunState; hyang: HyangLine[] } | null = null;
  meta: MetaState = loadMeta();

  constructor(root: HTMLElement) {
    this.root = root;
    this.screen = document.createElement('div');
    this.screen.className = 'screen';
    root.append(this.screen);
    sound.setVolume(this.settings.volume);
    const unlock = () => sound.unlock();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchend', unlock, { passive: true });
  }

  mount(el: HTMLElement, cls = '') {
    closeSheet();
    this.screen.className = 'screen ' + cls;
    this.screen.replaceChildren(el);
    this.screen.scrollTop = 0;
  }

  save() {
    if (this.run) saveRun(this.run);
  }
  saveStats() { saveStats(this.stats); }
  saveMeta() { saveMeta(this.meta); }
  saveSettings() { saveSettings(this.settings); sound.setVolume(this.settings.volume); }

  hasSaved(): boolean { return loadRun() !== null; }

  seeGhosts(ids: JokerId[]) {
    let changed = false;
    for (const id of ids) if (!this.stats.seenGhosts.includes(id)) { this.stats.seenGhosts.push(id); changed = true; }
    if (changed) this.saveStats();
  }

  async scene(lines: Line[], bg: Backdrop, id?: string, vars?: Record<string, string>) {
    const seen = id ? this.stats.seenScenes.includes(id) : false;
    await playScene(lines, { bg, seen, vars });
    if (id && !seen) { this.stats.seenScenes.push(id); this.saveStats(); }
  }

  // ---------- 흐름 ----------
  goMenu() { this.run = null; renderMenu(this); }

  continueRun() {
    const r = loadRun();
    if (!r) return this.goMenu();
    this.run = r;
    if (r.phase === 'round') renderGame(this);
    else if (r.phase === 'shop' && r.uiPending === 'clear') void this.resumeClear();
    else if (r.phase === 'shop') renderShop(this);
    else if (r.phase === 'blind') renderBlind(this);
    // 엔딩·지옥행 장면 도중에 닫혔던 판: 장면을 다시 보여 주고 판결문으로
    else if (r.phase === 'won') void this.resumeEnd();
    else void this.afterLose();
  }

  // 통과 직후(대왕 대사, 정산, 주막 장면) 도중에 닫혔던 판
  async resumeClear() {
    this.screen.replaceChildren();
    const go = await this.afterClear();
    if (!go) return;
    await showLedger(this.run!.lastSettle, this.settings.speed);
    await this.toShop();
  }

  async resumeEnd() {
    this.screen.replaceChildren();
    await this.scene(ENDING.lines, ENDING.bg, 'ending');
    this.finishRun(true);
  }

  async startRun(seed?: string, daily?: string) {
    const s = seed ?? randomSeed();
    this.stats.runs += 1;
    this.saveStats();
    // 저승 장부는 아무 시드 없이 시작한 판에만 실어 보낸다 (오늘의 심판·시드 판은 누구나 같은 조건)
    this.run = newRun(s, !!seed, seed ? null : modsFor(this.meta));
    if (daily) this.run.daily = daily;
    this.run.sortMode = this.settings.sort;
    this.save();
    this.screen.replaceChildren();
    await this.scene(OPENING.lines, OPENING.bg, 'opening');
    renderBlind(this);
  }

  async beginBlind(oath: HandType | null = null) {
    const r = this.run!;
    if (r.blind === 2) {
      const boss = upcomingBoss(r);
      const vars = {
        suit: boss.suit ? suitName(boss.suit) : '',
        borrowed: BOSS_BY_ID[boss.rules[1] as keyof typeof BOSS_BY_ID]?.name ?? '',
      };
      // 대왕이 기억한다: 첫 대사 다음에 이번 판 이야기 한 줄
      const lines = [...KING_INTRO[boss.id]];
      const mem = kingMemory(r, boss.id, this.meta);
      if (mem) lines.splice(1, 0, mem);
      await this.scene(lines, 'court', 'king-' + boss.id, vars);
    }
    startBlind(r, oath);
    this.save();
    renderGame(this);
  }

  // 대왕 심판 통과 대사와 엔딩. 정산 장부를 보기 전에 부른다.
  async afterClear() {
    const r = this.run!;
    if (r.blind === 2) {
      const boss = BOSS_BY_ID[['jingwang', 'chogang', 'songje', 'ogwan', 'yeomra', 'byeonseong', 'taesan', 'jeonryun'][r.ante - 1] as keyof typeof BOSS_BY_ID];
      await this.scene(KING_CLEAR[boss.id], 'court');
    }
    if (r.phase === 'won') {
      await this.scene(ENDING.lines, ENDING.bg, 'ending');
      this.finishRun(true);
      return false;
    }
    return true;
  }

  // 정산 장부를 닫은 뒤: 주막 장면 → 주막
  async toShop() {
    const r = this.run!;
    if (r.blind === 2) {
      if (r.ante <= 6) {
        const [pre, post] = INN[r.ante];
        await this.scene(this.stats.revealSeen ? post : pre, 'inn');
      } else if (r.ante === 7) {
        const first = !this.stats.revealSeen;
        await this.scene(first ? REVEAL_FULL : REVEAL_SHORT, 'inn', first ? 'reveal' : undefined);
        if (first) { this.stats.revealSeen = true; this.saveStats(); }
      }
    }
    r.uiPending = null;
    this.save();
    renderShop(this);
  }

  async afterLose() {
    const r = this.run!;
    await this.scene(hellLines(r.ante, this.stats.runs), 'road');
    this.finishRun(false);
  }

  finishRun(won: boolean) {
    const r = this.run!;
    if (won) this.stats.wins += 1;
    const reached = won ? 9 : r.ante;
    if (r.daily) {
      const d = this.stats.daily;
      if (d && d.date === r.daily) { d.best = Math.max(d.best, reached); d.tries += 1; }
      else this.stats.daily = { date: r.daily, seed: r.seed, best: reached, tries: 1 };
    }
    const hyang = recordRun(this.meta, { won, ante: r.ante, blind: r.blind, oathsKept: r.stats.oathsKept ?? 0 });
    this.saveMeta();
    this.stats.bestAnte = Math.max(this.stats.bestAnte, reached);
    this.stats.bestHand = Math.max(this.stats.bestHand, r.stats.bestHand);
    this.saveStats();
    clearRun();
    sound.play(won ? 'gong' : 'hell');
    this.lastResult = { won, run: r, hyang };
    this.run = null;
    renderResult(this);
  }

  abandonRun() {
    clearRun();
    this.run = null;
    this.goMenu();
  }

  openSettings(back: () => void) { renderSettings(this, back); }
  openRecords() { renderRecords(this); }
  openLedger() { renderLedger(this); }
}
