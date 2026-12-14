import type { Card, Consumable, JokerInst } from '../core/types';
import { SUITS, RANKS } from '../core/types';
import { cardFaceSvg, cardBackSvg, suitIcon } from '../art/cards';
import { ghostSvg, oldManSvg } from '../art/ghosts';
import { consumableSvg } from '../art/figures';
import { JOKER_BY_ID } from '../core/jokers';
import { rankLabel } from '../core/cards';
import { ENH_DESC, ENH_NAME } from '../core/consumables';
import { h, sleep } from './dom';
import { sound } from '../audio/sound';

export function cardEl(card: Card, opts: { faceDown?: boolean; debuffed?: boolean } = {}): HTMLDivElement {
  const el = h('div', { class: 'card', 'data-id': card.id });
  updateCardEl(el, card, opts);
  return el;
}

export function updateCardEl(el: HTMLElement, card: Card, opts: { faceDown?: boolean; debuffed?: boolean } = {}) {
  const key = `${card.suit}${card.rank}${card.enh ?? ''}${opts.faceDown ? 'b' : ''}${opts.debuffed ? 'x' : ''}`;
  if (el.dataset.key === key) return;
  el.dataset.key = key;
  el.innerHTML = opts.faceDown ? cardBackSvg() : cardFaceSvg(card);
  if (opts.debuffed && !opts.faceDown) el.append(h('div', { class: 'seal' }));
  el.append(h('i', { class: 'hit' })); // 손패에서만 쓰는 넓힌 터치 자리
  el.setAttribute('aria-label', opts.faceDown ? '뒷면 카드' : `${{ S: '스페이드', H: '하트', D: '다이아', C: '클로버' }[card.suit]} ${rankLabel(card.rank)}${card.enh ? ' ' + ENH_NAME[card.enh] : ''}`);
}

export function ghostEl(j: JokerInst): HTMLDivElement {
  const def = JOKER_BY_ID[j.id];
  const el = h('div', { class: `ghost r-${def.rarity}`, 'data-uid': j.uid, role: 'button', 'aria-label': def.name });
  el.innerHTML = ghostSvg(j.id);
  if (def.status && (j.id === 'incense' || j.v !== (def.initV ?? 0))) el.append(h('div', { class: 'badge' }, badgeText(j)));
  el.append(h('div', { class: 'gname' }, def.tag ?? def.name));
  // 한이 풀린 단계
  if (j.lv) el.append(h('div', { class: 'glv', 'aria-label': `한 ${j.lv}단계` }, `한${j.lv}`));
  return el;
}

export function badgeText(j: JokerInst): string {
  if (j.id === 'bead' || j.id === 'crow') return '×' + (Math.round(j.v * 100) / 100);
  return '+' + j.v;
}

export function oldManEl(): HTMLDivElement {
  const el = h('div', { class: 'ghost oldman', role: 'button', 'aria-label': '영감' });
  el.innerHTML = oldManSvg();
  el.append(h('div', { class: 'gname' }, '영감'));
  return el;
}

export function itemEl(c: Consumable): HTMLDivElement {
  const el = h('div', { class: 'item', role: 'button' });
  el.innerHTML = consumableSvg(c);
  return el;
}

// ---------- 아래에서 올라오는 설명 패널 ----------
export interface SheetAction { label: string; onClick: () => void; primary?: boolean; disabled?: boolean | string }

let sheetRoot: HTMLElement | null = null;

export function closeSheet() {
  if (!sheetRoot) return;
  const r = sheetRoot;
  sheetRoot = null;
  r.classList.add('out');
  setTimeout(() => r.remove(), 180);
}

export function openSheet(opts: { title: string; sub?: string; body?: (Node | string)[]; art?: string; actions?: SheetAction[] }) {
  closeSheet();
  const actions = (opts.actions ?? []).map(a => {
    const reason = typeof a.disabled === 'string' ? a.disabled : '';
    return h('button', {
      class: 'btn' + (a.primary ? ' primary' : ''),
      disabled: !!a.disabled,
      onclick: () => { sound.play('ui-tap'); a.onClick(); },
    }, a.label, reason ? h('small', {}, reason) : null);
  });
  const panel = h('div', { class: 'sheet-panel', onclick: (e: Event) => e.stopPropagation() },
    h('div', { class: 'sheet-head' },
      opts.art ? h('div', { class: 'sheet-art', html: opts.art }) : null,
      h('div', {}, h('h3', {}, opts.title), opts.sub ? h('div', { class: 'sheet-sub' }, opts.sub) : null),
    ),
    ...(opts.body ?? []).map(b => (typeof b === 'string' ? h('p', {}, b) : b)),
    h('div', { class: 'sheet-actions' }, ...actions, h('button', { class: 'btn ghost-btn', onclick: closeSheet }, '닫기')),
  );
  sheetRoot = h('div', { class: 'sheet', onclick: closeSheet }, panel);
  document.getElementById('app')!.append(sheetRoot);
}

export function enhLine(card: Card): string | null {
  return card.enh ? `${ENH_NAME[card.enh]}: ${ENH_DESC[card.enh]}` : null;
}

// ---------- 짧은 알림 ----------
export async function toast(text: string) {
  const el = h('div', { class: 'toast' }, text);
  document.getElementById('app')!.append(el);
  await sleep(1600);
  el.classList.add('out');
  await sleep(250);
  el.remove();
}

// ---------- 떠오르는 숫자 ----------
export function popup(root: HTMLElement, x: number, y: number, text: string, cls = '') {
  const el = h('div', { class: 'pop ' + cls }, text);
  el.style.left = x + 'px';
  el.style.top = y + 'px';
  root.append(el);
  setTimeout(() => el.remove(), 900);
}

// ---------- 덱 보기 ----------
// 업경 들여다보기: 덱 보기 창 맨 위에 붙는다 (심판 중에만)
export interface PeekOpt { cost: number; seen: Card[] | null; error: string | null; buy: () => Card[] | null }

function peekBox(p: PeekOpt): HTMLElement {
  const box = h('div', { class: 'peek-box' });
  const show = (cards: Card[]) => box.replaceChildren(
    h('div', { class: 'peek-head' }, '업경에 비친 덱 위 카드 (받을 순서대로)'),
    h('div', { class: 'peek-cards' }, ...cards.map(c => h('div', { class: 'mini-card', html: cardFaceSvg(c) }))),
  );
  if (p.seen) show(p.seen);
  else box.replaceChildren(h('button', { class: 'btn peek-btn', disabled: !!p.error, onclick: () => {
    const cards = p.buy();
    if (cards) show(cards);
  } }, `업경 들여다보기 · ${p.cost}냥`, h('small', {}, p.error ?? '다음에 받을 카드 3장을 미리 본다')));
  return box;
}

export function openDeckView(deck: Card[], remainingIds: number[] | null, peek?: PeekOpt) {
  const remaining = remainingIds ? new Set(remainingIds) : null;
  let showAll = remaining === null;
  const grid = h('div', { class: 'deck-grid' });
  const draw = () => {
    grid.innerHTML = '';
    for (const s of SUITS) {
      const row = h('div', { class: 'deck-row' }, h('div', { class: 'deck-suit', html: suitIcon(s, 14) }));
      for (const r of [...RANKS].reverse()) {
        const cs = deck.filter(c => c.suit === s && c.rank === r);
        const live = showAll ? cs : cs.filter(c => remaining!.has(c.id));
        const cell = h('div', { class: 'deck-cell' + (live.length === 0 ? ' gone' : '') + (s === 'H' || s === 'D' ? ' red' : '') }, rankLabel(r));
        if (live.length > 1) cell.append(h('sup', {}, String(live.length)));
        if (live.some(c => c.enh)) cell.classList.add('enh');
        row.append(cell);
      }
      grid.append(row);
    }
  };
  draw();
  const total = deck.length;
  const left = remaining ? deck.filter(c => remaining.has(c.id)).length : total;
  const tabs = remaining ? h('div', { class: 'tabs' },
    h('button', { class: 'tab on', onclick: (e: Event) => { showAll = false; draw(); setTab(e); } }, `남은 카드 ${left}`),
    h('button', { class: 'tab', onclick: (e: Event) => { showAll = true; draw(); setTab(e); } }, `전체 ${total}`),
  ) : h('div', { class: 'tabs' }, h('span', {}, `덱 ${total}장`));
  function setTab(e: Event) {
    tabs.querySelectorAll('.tab').forEach(t => t.classList.remove('on'));
    (e.currentTarget as HTMLElement).classList.add('on');
  }
  const enhCount = deck.filter(c => c.enh).length;
  openSheet({
    title: '덱 보기',
    body: [peek ? peekBox(peek) : '', tabs, grid, enhCount ? h('p', { class: 'muted' }, `붉은 밑줄은 강화가 붙은 카드 (${enhCount}장)`) : ''],
  });
}

// ---------- 확인 / 입력 ----------
export function confirmDialog(text: string, yes: string): Promise<boolean> {
  return new Promise(resolve => {
    openSheet({
      title: text,
      actions: [{ label: yes, primary: true, onClick: () => { closeSheet(); resolve(true); } }],
    });
    const root = document.querySelector('.sheet');
    root?.addEventListener('click', () => resolve(false), { once: true });
  });
}

export function promptSeed(): Promise<string | null> {
  return new Promise(resolve => {
    const input = h('input', { class: 'seed-input', maxlength: 8, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: '예: GEUMRYE7' }) as HTMLInputElement;
    const err = h('div', { class: 'err' });
    openSheet({
      title: '시드로 시작',
      sub: '같은 시드면 같은 덱 순서와 같은 주막이 나온다. 영문 대문자와 숫자 8자까지 (0, O, 1, I 제외).',
      body: [input, err],
      actions: [{
        label: '시작', primary: true, onClick: () => {
          const v = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
          if (!v || v.length > 8 || /[01OI]/.test(v)) { err.textContent = '쓸 수 없는 글자가 있다 (0, O, 1, I)'; return; }
          closeSheet();
          resolve(v);
        },
      }],
    });
    document.querySelector('.sheet')?.addEventListener('click', () => resolve(null), { once: true });
    setTimeout(() => input.focus(), 50);
  });
}
