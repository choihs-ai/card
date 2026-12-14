import type { App } from './app';
import type { Card, JokerInst } from '../core/types';
import {
  canDiscard, canPlay, cardById, discard, oldManActive, play, reorderHand, reorderJokers,
  setSort, sellJoker, useConsumable, canUseConsumable, canPeek, peekTop, PEEK_COST, type PlayOutcome, type SettleLine, slotsOf,
} from '../core/run';
import { baseFor, handTypeFor, type ScoreStep } from '../core/scoring';
import { bestPlay, notePlay } from '../core/review';
import { OATH_BREAK, containsType } from '../core/oath';
import { isDebuffed, BOSS_BY_ID, RULE_TEXT } from '../core/bosses';
import { JOKER_BY_ID, ghostScale, sellPrice } from '../core/jokers';
import { HAND_NAME, consumableDesc, consumableName } from '../core/consumables';
import { GHOST_LV, MAX_SELECT, OLD_MAN_X } from '../core/balance';
import { ghostSvg, oldManSvg } from '../art/ghosts';
import { consumableSvg, kingSvg, speakerSvg, type KingExpr } from '../art/figures';
import { h, fmt, fmtMult, sleep, nextFrame } from './dom';
import { cardEl, updateCardEl, ghostEl, oldManEl, itemEl, openSheet, closeSheet, popup, openDeckView, toast } from './widgets';
import { sound } from '../audio/sound';
import { ANTE_NAME, BLIND_NAME } from './screens';
import { renderSettings } from './screens';

interface Pos { x: number; y: number; r: number; z: number }

// 귀신 줄. 게임판과 주막에서 같이 쓴다. 끌어서 순서를 바꾼다.
export function ghostRow(app: App, interactive: boolean, opts: { onChange?: () => void; showOldMan?: boolean } = {}): HTMLElement {
  const r = app.run!;
  const row = h('div', { class: 'ghost-row' });
  const slots = slotsOf(r);
  const draw = () => {
    row.replaceChildren();
    r.jokers.forEach(j => row.append(wireGhost(j)));
    for (let i = r.jokers.length; i < slots; i++) row.append(h('div', { class: 'ghost empty' }));
    if (opts.showOldMan) {
      const om = oldManEl();
      om.addEventListener('click', () => openSheet({ title: '영감', sub: '“패 좀 보여 줘 봐.”', art: oldManSvg(), body: [`환생 심판 동안 옆에 앉는다. 늘 맨 마지막에 덕 ×${OLD_MAN_X}.`] }));
      row.append(om);
    }
  };
  const wireGhost = (j: JokerInst) => {
    const el = ghostEl(j);
    let sx = 0, sy = 0, dragging = false, pid = -1;
    el.addEventListener('pointerdown', e => {
      if (!interactive || row.classList.contains('locked')) return;
      sx = e.clientX; sy = e.clientY; pid = e.pointerId; dragging = false;
      el.setPointerCapture(pid);
    });
    el.addEventListener('pointermove', e => {
      if (e.pointerId !== pid) return;
      const dx = e.clientX - sx;
      if (!dragging && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(e.clientY - sy)) { dragging = true; el.classList.add('dragging'); }
      if (dragging) el.style.transform = `translateX(${dx}px) scale(1.06)`;
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== pid) return;
      pid = -1;
      if (!dragging) return;
      dragging = false;
      el.classList.remove('dragging');
      el.style.transform = '';
      const els = [...row.querySelectorAll<HTMLElement>('.ghost[data-uid]')];
      const w = el.getBoundingClientRect().width + 6;
      const from = els.indexOf(el);
      const to = Math.max(0, Math.min(els.length - 1, from + Math.round((e.clientX - sx) / w)));
      if (to !== from) {
        const uids = r.jokers.map(x => x.uid);
        uids.splice(to, 0, uids.splice(from, 1)[0]);
        reorderJokers(r, uids);
        app.save();
        sound.play('card-pick');
        draw();
        opts.onChange?.();
      }
      el.dataset.dragged = '1';
      setTimeout(() => delete el.dataset.dragged, 50);
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('click', () => {
      if (el.dataset.dragged) return;
      sound.play('ui-tap');
      const def = JOKER_BY_ID[j.id];
      const mimicNote = j.id === 'mimic' ? (() => {
        const i = r.jokers.findIndex(x => x.uid === j.uid);
        const next = r.jokers[i + 1];
        return next && next.id !== 'mimic' ? `지금 흉내 내는 귀신: ${JOKER_BY_ID[next.id].name}` : '오른쪽에 흉내 낼 귀신이 없다';
      })() : null;
      openSheet({
        title: def.name,
        sub: `“${def.line}”`,
        art: ghostSvg(j.id),
        body: [def.desc, def.status ? h('p', { class: 'status' }, def.status(j.v)) : '', mimicNote ?? '',
          h('p', { class: 'status' }, j.lv ? `한 ${j.lv}단계: 점수 효과 ×${ghostScale(j.lv).toFixed(2).replace(/0$/, '')}` : '한이 아직 그대로다'),
          h('p', { class: 'muted' }, `대왕 심판을 함께 넘을 때마다 한이 한 단계 풀려 점수 효과가 커진다 (최대 ${GHOST_LV.max}단계). 보내면 처음부터.`), h('p', { class: 'muted' }, `${{ common: '흔함', uncommon: '드묾', rare: '전설' }[def.rarity]} · 끌어서 순서를 바꿀 수 있다`)],
        actions: interactive ? [{
          label: `보내기 +${sellPrice(j.id)}냥`, onClick: () => {
            sellJoker(r, j.uid);
            app.save();
            sound.play('coin');
            closeSheet();
            draw();
            opts.onChange?.();
          },
        }] : [],
      });
    });
    return el;
  };
  draw();
  (row as HTMLElement & { redraw?: () => void }).redraw = draw;
  return row;
}

export function renderGame(app: App) {
  const r = app.run!;
  const speed = () => app.settings.speed;
  let selected: number[] = [];
  let busy = false;

  // ----- 화면 뼈대 -----
  const roundScoreEl = h('b', { class: 'round-score' }, fmt(r.roundScore));
  const moneyEl = h('span', { class: 'money' }, `${r.money}냥`);
  const top = h('div', { class: 'topbar' },
    h('div', { class: 'tb-left' },
      h('div', { class: 'tb-where' }, `${ANTE_NAME[r.ante - 1]} · ${r.boss ? BOSS_BY_ID[r.boss.id].name : BLIND_NAME[r.blind]}`),
      h('div', { class: 'tb-score' }, h('span', {}, '공덕 '), roundScoreEl),
    ),
    h('div', { class: 'tb-right' }, moneyEl, h('button', { class: 'icon-btn', 'aria-label': '메뉴', onclick: () => openMenu() }, '≡')),
  );
  // 업보 장부: 공덕이 쌓이는 만큼 왼쪽부터 타 들어간다
  const slipInk = h('div', { class: 'slip-text ink' });
  const slipLight = h('div', { class: 'slip-text light' });
  const slipBurn = h('div', { class: 'slip-burn' }, slipLight);
  const slipEdge = h('div', { class: 'slip-edge' });
  const slip = h('div', { class: 'slip' }, slipInk, slipBurn, slipEdge);
  const judge = h('div', { class: 'judge', 'aria-hidden': 'true' });
  // 업경 앞 맹세: 지키는 중 / 이 손이면 깨짐 / 깨짐
  const oathTag = h('div', { class: 'oath-tag' });
  const ghosts = ghostRow(app, true, { showOldMan: oldManActive(r), onChange: () => refreshPreview() });
  const handName = h('div', { class: 'hand-name' }, '');
  const chipsEl = h('div', { class: 'chips' }, '0');
  const multEl = h('div', { class: 'mult' }, '0');
  const itemsEl = h('div', { class: 'items' });
  const board = h('div', { class: 'scoreboard' },
    h('div', { class: 'sb-main' }, handName, h('div', { class: 'sb-calc' }, h('span', { class: 'lbl' }, '공'), chipsEl, h('span', { class: 'x' }, '×'), h('span', { class: 'lbl' }, '덕'), multEl)),
    itemsEl,
  );
  const firstTime = r.ante === 1 && r.blind === 0 && r.stats.hands === 0 && r.handsLeft === 4;
  const playzone = h('div', { class: 'playzone' }, judge, oathTag, h('div', { class: 'pz-result' }), h('div', { class: 'pz-ratio' }),
    firstTime ? h('div', { class: 'pz-hint' }, '카드를 눌러 5장까지 고른다.\n옆으로 끌면 순서가 바뀐다.\n공덕은 왼쪽 카드부터, 귀신도 왼쪽부터 센다.') : null);
  const bossbar = r.boss ? h('div', { class: 'bossbar' }, `${BOSS_BY_ID[r.boss.id].name} · ${r.boss.rules.map(x => x === 'byeonseong' && r.boss!.suit ? `${{ S: '♠', H: '♥', D: '♦', C: '♣' }[r.boss!.suit]} 무효` : RULE_TEXT[x]).join(' + ')}`) : null;
  const deckBtn = h('button', { class: 'deck-btn', 'aria-label': '덱 보기', onclick: () => { sound.play('ui-tap'); showDeck(); } });
  function showDeck() {
    openDeckView(r.deck, r.draw, {
      cost: PEEK_COST,
      seen: r.peek?.map(id => cardById(r, id)) ?? null,
      error: busy ? '셈하는 중' : canPeek(r),
      buy: () => {
        if (busy || canPeek(r)) return null;
        const ids = peekTop(r);
        app.save();
        sound.play('coin');
        refreshPreview();
        return ids.map(id => cardById(r, id));
      },
    });
  }
  const handzone = h('div', { class: 'handzone' });
  const sortRank = h('button', { class: 'btn small', onclick: () => doSort('rank') }, '숫자순');
  const sortSuit = h('button', { class: 'btn small', onclick: () => doSort('suit') }, '무늬순');
  const discardBtn = h('button', { class: 'btn discard', onclick: () => void doDiscard() });
  const playBtn = h('button', { class: 'btn primary play', onclick: () => void doPlay() });
  const controls = h('div', { class: 'controls' },
    h('div', { class: 'ctl-row' }, deckBtn, sortRank, sortSuit),
    h('div', { class: 'ctl-row main' }, discardBtn, playBtn),
  );
  const table = h('div', { class: 'table' });
  const root = h('div', { class: 'game' }, top, slip, ghosts, board, playzone, bossbar, handzone, controls, table);
  app.mount(root, 'game-wrap');

  // ----- 카드 배치 -----
  const els = new Map<number, HTMLDivElement>();
  let cw = 56, ch = 78;

  function measure() {
    const W = root.clientWidth;
    cw = Math.round(Math.min(62, W * 0.14));
    ch = Math.round(cw * 1.4);
    root.style.setProperty('--cw', cw + 'px');
    root.style.setProperty('--ch', ch + 'px');
  }

  function rel(el: HTMLElement) {
    const a = el.getBoundingClientRect();
    const b = root.getBoundingClientRect();
    return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height };
  }

  function handPositions(ids: number[]): Map<number, Pos> {
    const z = rel(handzone);
    const W = root.clientWidth;
    const n = ids.length;
    // 손패는 화면 가장자리까지 써서 카드마다 손가락 폭(44px 이상)을 확보한다
    const step = n > 1 ? Math.min(cw + 4, (W - 12 - cw) / (n - 1)) : 0;
    const total = step * (n - 1) + cw;
    const x0 = (W - total) / 2;
    const mid = (n - 1) / 2;
    const map = new Map<number, Pos>();
    ids.forEach((id, i) => {
      const off = i - mid;
      const sel = selected.includes(id);
      map.set(id, {
        x: x0 + i * step,
        y: z.y + z.h - ch - 16 + Math.abs(off) * Math.abs(off) * 0.6 - (sel ? 16 : 0),
        r: off * 1.2 + (sel ? Math.sign(off || 1) * 2 : 0),
        z: 10 + i,
      });
    });
    return map;
  }

  function playPositions(ids: number[]): Map<number, Pos> {
    const z = rel(playzone);
    const step = Math.min(cw + 6, (z.w - 16 - cw) / Math.max(1, ids.length - 1));
    const total = step * (ids.length - 1) + cw;
    const x0 = z.x + (z.w - total) / 2;
    const map = new Map<number, Pos>();
    ids.forEach((id, i) => map.set(id, { x: x0 + i * step, y: z.y + (z.h - ch) / 2 + 6, r: 0, z: 40 + i }));
    return map;
  }

  function deckPos(): Pos {
    const d = rel(deckBtn);
    return { x: d.x + d.w / 2 - cw / 2, y: d.y - ch * 0.3, r: -8, z: 5 };
  }

  function place(el: HTMLElement, p: Pos) {
    el.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) rotate(${p.r}deg)`;
    el.style.zIndex = String(p.z);
  }

  function ensureEl(card: Card): HTMLDivElement {
    let el = els.get(card.id);
    const opts = { faceDown: r.faceDown.includes(card.id), debuffed: isDebuffed(card, r.boss) };
    if (!el) {
      el = cardEl(card, opts);
      wireCard(el, card.id);
      els.set(card.id, el);
      table.append(el);
    } else updateCardEl(el, card, opts);
    el.classList.toggle('selected', selected.includes(card.id));
    return el;
  }

  async function layoutHand(newIds: number[] = []) {
    const pos = handPositions(r.hand);
    const fresh: HTMLDivElement[] = [];
    for (const id of r.hand) {
      const card = cardById(r, id);
      const isNew = newIds.includes(id) || !els.has(id);
      const el = ensureEl(card);
      if (isNew) {
        el.classList.add('no-anim');
        place(el, deckPos());
        fresh.push(el);
      } else place(el, pos.get(id)!);
    }
    if (fresh.length) {
      await nextFrame();
      let k = 0;
      for (const id of r.hand) {
        const el = els.get(id)!;
        if (!fresh.includes(el)) continue;
        el.classList.remove('no-anim');
        place(el, pos.get(id)!);
        sound.play('card-draw', { gain: 0.7 });
        k++;
        await sleep(55 / speed());
      }
      void k;
    }
  }

  // ----- 카드 탭과 드래그 -----
  function wireCard(el: HTMLDivElement, id: number) {
    let sx = 0, sy = 0, dragging = false, pid = -1, startX = 0;
    el.addEventListener('pointerdown', e => {
      if (busy || !r.hand.includes(id)) return;
      sx = e.clientX; sy = e.clientY; pid = e.pointerId; dragging = false;
      const m = /translate3d\(([-\d.]+)px/.exec(el.style.transform);
      startX = m ? Number(m[1]) : 0;
      el.setPointerCapture(pid);
    });
    el.addEventListener('pointermove', e => {
      if (e.pointerId !== pid) return;
      const dx = e.clientX - sx;
      if (!dragging && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(e.clientY - sy) * 0.8) {
        dragging = true;
        el.classList.add('dragging', 'no-anim');
      }
      if (!dragging) return;
      const z = rel(handzone);
      el.style.transform = `translate3d(${startX + dx}px, ${z.y + z.h - ch - 32}px, 0) rotate(0deg)`;
      el.style.zIndex = '60';
      // 다른 카드는 들어갈 자리를 비켜 준다
      const order = previewOrder(startX + dx);
      const pos = handPositions(order);
      order.forEach(oid => { if (oid !== id) place(els.get(oid)!, pos.get(oid)!); });
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== pid) return;
      pid = -1;
      if (dragging) {
        dragging = false;
        el.classList.remove('dragging', 'no-anim');
        const m = /translate3d\(([-\d.]+)px/.exec(el.style.transform);
        const order = previewOrder(m ? Number(m[1]) : startX);
        reorderHand(r, order);
        app.save();
        sound.play('card-pick', { gain: 0.6 });
        void layoutHand();
        refreshPreview();
        return;
      }
      if (e.type === 'pointercancel') return;
      toggle(id);
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);

    function previewOrder(x: number): number[] {
      const others = r.hand.filter(o => o !== id);
      const pos = handPositions(r.hand);
      let idx = others.length;
      for (let i = 0; i < others.length; i++) {
        if (x < pos.get(others[i])!.x) { idx = i; break; }
      }
      // 원래 순서 기준으로 보정: 자기 자리 기준 상대 위치
      const order = [...others];
      order.splice(idx, 0, id);
      return order;
    }
  }

  function toggle(id: number) {
    if (busy) return;
    if (selected.includes(id)) {
      selected = selected.filter(x => x !== id);
      sound.play('card-unpick');
    } else {
      if (selected.length >= MAX_SELECT) { void toast('최대 5장까지'); return; }
      selected.push(id);
      sound.play('card-pick');
    }
    void layoutHand();
    refreshPreview();
  }

  function doSort(mode: 'rank' | 'suit') {
    if (busy) return;
    sound.play('ui-tap');
    setSort(r, mode);
    app.settings.sort = mode;
    app.saveSettings();
    app.save();
    void layoutHand();
  }

  // ----- 업보 장부 -----
  function setSlip(score: number) {
    const p = Math.max(0, Math.min(1, score / r.target));
    slip.style.setProperty('--slip-w', slip.clientWidth + 'px');
    slipBurn.style.width = p * 100 + '%';
    slipEdge.style.left = p * 100 + '%';
    slipEdge.style.display = p > 0 && p < 1 ? '' : 'none';
    const paid = p >= 1;
    slip.classList.toggle('paid', paid);
    const text = paid ? `업보 갚음 · ${fmt(score)} / ${fmt(r.target)}` : `업보 ${fmt(r.target)} · 남은 ${fmt(r.target - score)}`;
    slipInk.textContent = text;
    slipLight.textContent = text;
  }

  function embers(n: number, at?: number) {
    const s = rel(slip);
    for (let i = 0; i < n; i++) {
      const e = h('div', { class: 'ember' + (Math.random() < 0.45 ? ' red' : '') });
      const x = at !== undefined ? s.x + at * s.w + (Math.random() - 0.5) * 14 : s.x + Math.random() * s.w;
      e.style.left = x + 'px';
      e.style.top = s.y + s.h * (0.2 + Math.random() * 0.6) + 'px';
      e.style.setProperty('--dx', (Math.random() - 0.5) * 50 + 'px');
      e.style.setProperty('--dy', -(18 + Math.random() * 46) + 'px');
      e.style.animationDuration = 0.6 + Math.random() * 0.8 + 's';
      root.append(e);
      setTimeout(() => e.remove(), 1600);
    }
  }

  // ----- 판관 표정 -----
  let judgeTimer = 0;
  function setJudge(mood: KingExpr, hold = 1800) {
    judge.innerHTML = r.boss ? kingSvg(r.boss.id, mood) : speakerSvg('saja', mood === 'shock' ? 'panic' : mood === 'smug' ? 'smug' : 'normal');
    judge.classList.remove('react');
    void judge.offsetWidth;
    if (mood !== 'normal') judge.classList.add('react');
    clearTimeout(judgeTimer);
    if (mood !== 'normal') judgeTimer = window.setTimeout(() => { if (judge.isConnected) setJudge('normal'); }, hold);
  }

  // ----- 상태 표시 -----
  function drawOath(warn = false) {
    const o = r.oath;
    oathTag.hidden = !o;
    if (!o) return;
    oathTag.classList.toggle('warn', o.kept && warn);
    oathTag.classList.toggle('broken', !o.kept);
    oathTag.replaceChildren(
      h('span', { class: 'oath-k' }, '맹세'),
      h('b', {}, HAND_NAME[o.type]),
      h('span', { class: 'oath-v' }, !o.kept ? '깨짐' : warn ? '이 손이면 깨진다' : `덕 ×${o.mult}`),
    );
  }

  function refreshPreview() {
    const ids = r.hand.filter(id => selected.includes(id));
    if (ids.length === 0) {
      handName.textContent = '';
      chipsEl.textContent = '0';
      multEl.textContent = '0';
      drawOath();
    } else {
      const type = handTypeFor(ids.map(id => cardById(r, id)), r.jokers);
      drawOath(!!r.oath?.kept && !containsType(type, r.oath.type));
      const lv = r.levels[type];
      const base = baseFor(type, lv, r.boss);
      handName.textContent = `${HAND_NAME[type]} Lv.${lv}`;
      chipsEl.textContent = String(base.chips);
      multEl.textContent = String(base.mult);
    }
    const perr = canPlay(r, ids);
    const derr = canDiscard(r, ids);
    playBtn.replaceChildren('내기 ', h('small', {}, String(r.handsLeft)));
    discardBtn.replaceChildren('버리기 ', h('small', {}, String(r.discardsLeft)));
    playBtn.disabled = busy || !!perr;
    discardBtn.disabled = busy || !!derr;
    deckBtn.replaceChildren(h('span', { class: 'deck-stack' }), `${r.draw.length}/${r.deck.length}`);
    moneyEl.textContent = `${r.money}냥`;
    if (!busy) setSlip(r.roundScore);
    if (r.boss?.rules.includes('taesan')) playBtn.title = '반드시 5장';
    drawItems();
  }

  function drawItems() {
    itemsEl.replaceChildren();
    r.consumables.forEach((c, i) => {
      const el = itemEl(c);
      el.addEventListener('click', () => {
        if (busy) return;
        sound.play('ui-tap');
        const ids = r.hand.filter(id => selected.includes(id));
        const err = canUseConsumable(r, i, ids);
        openSheet({
          title: consumableName(c),
          art: consumableSvg(c),
          body: [consumableDesc(c), c.kind === 'tarot' ? h('p', { class: 'muted' }, ids.length ? `고른 카드 ${ids.length}장에 쓴다` : '손패에서 카드를 먼저 고른다') : ''],
          actions: [
            { label: '사용', primary: true, disabled: err ?? false, onClick: () => {
              const e = useConsumable(r, i, ids);
              if (e) { void toast(e); return; }
              closeSheet();
              sound.play(c.kind === 'planet' ? 'stamp' : 'card-play');
              selected = selected.filter(id => r.hand.includes(id));
              for (const [id, el] of els) if (!r.hand.includes(id)) { el.remove(); els.delete(id); }
              app.save();
              void layoutHand();
              refreshPreview();
            } },
            { label: '보내기 +1냥', onClick: () => {
              r.consumables.splice(i, 1);
              r.money += 1;
              app.save();
              closeSheet();
              sound.play('coin');
              refreshPreview();
            } },
          ],
        });
      });
      itemsEl.append(el);
    });
    for (let i = r.consumables.length; i < 2; i++) itemsEl.append(h('div', { class: 'item empty' }));
  }

  function setBusy(b: boolean) {
    busy = b;
    root.classList.toggle('busy', b);
    ghosts.classList.toggle('locked', b);
    refreshPreview();
  }

  // ----- 메뉴 -----
  function openMenu() {
    sound.play('ui-tap');
    openSheet({
      title: '잠깐',
      sub: `${ANTE_NAME[r.ante - 1]} · 시드 ${r.seed}`,
      body: [h('p', { class: 'muted' }, '진행은 행동할 때마다 저장된다.')],
      actions: [
        { label: '덱 보기', onClick: () => showDeck() },
        { label: '족보 표', onClick: () => openHandTable() },
        { label: '설정', onClick: () => renderSettings(app, () => renderGame(app)) },
        { label: '메인으로', onClick: () => app.goMenu() },
      ],
    });
  }

  function openHandTable() {
    const rows = (Object.keys(HAND_NAME) as (keyof typeof HAND_NAME)[]).reverse().map(t => {
      const b = baseFor(t, r.levels[t], null);
      return h('tr', {}, h('td', {}, HAND_NAME[t]), h('td', {}, `Lv.${r.levels[t]}`), h('td', {}, `${b.chips} × ${b.mult}`));
    });
    openSheet({ title: '족보 표', body: [h('table', { class: 'hand-table' }, ...rows)] });
  }

  // ----- 내기 -----
  async function doPlay() {
    const ids = r.hand.filter(id => selected.includes(id));
    if (busy || canPlay(r, ids)) return;
    setBusy(true);
    playzone.querySelector('.pz-hint')?.remove();
    const scoreBefore = r.roundScore;
    const heldBefore = r.hand.filter(id => !ids.includes(id));
    const snap = new Map(ids.map(id => [id, { ...cardById(r, id) }]));
    // 주막 주인 훈수용: 내기 전에, 이 손패로 낼 수 있었던 가장 센 손을 셈해 둔다
    const best = bestPlay(r);
    const out = play(r, ids);
    notePlay(r, best, out.playedIds.map(id => snap.get(id)!), out.result.type, out.result.score, out.cleared);
    if (out.cleared) r.uiPending = 'clear';
    app.save();
    selected = [];
    sound.play('card-play');
    const pp = playPositions(out.playedIds);
    out.playedIds.forEach(id => {
      const el = els.get(id)!;
      const card = snap.get(id)!;
      el.classList.remove('selected');
      // 뒷면이었던 카드는 낼 때 앞면으로
      updateCardEl(el, card, { debuffed: isDebuffed(card, r.boss) });
      place(el, pp.get(id)!);
    });
    const pos = handPositions(heldBefore);
    heldBefore.forEach(id => { const el = els.get(id); if (el) place(el, pos.get(id)!); });
    await sleep(320 / speed());
    await animateScore(out, heldBefore, scoreBefore);
    await finishPlay(out);
  }

  async function animateScore(out: PlayOutcome, heldIds: number[], scoreBefore: number) {
    const res = out.result;
    handName.textContent = `${HAND_NAME[res.type]} Lv.${res.level}`;
    if (out.oathBroken) {
      // 맹세를 어긴 손: 셈하기 전에 업보부터 늘어난다
      drawOath();
      oathTag.classList.remove('crack');
      void oathTag.offsetWidth;
      oathTag.classList.add('crack');
      sound.play('flame-out');
      sound.play('stamp', { semitone: -9, gain: 0.9 });
      const t = rel(slip);
      popup(root, t.x + t.w / 2, t.y + t.h + 2, `맹세 깨짐 · 업보 ×${OATH_BREAK}`, 'red down');
      setSlip(scoreBefore);
      setJudge('smug');
      await sleep(900 / speed());
    }
    let semis = 0;
    const steps = res.steps;
    const ghostEls = [...ghosts.querySelectorAll<HTMLElement>('.ghost:not(.empty)')];
    // 곱하기는 뒤로 갈수록 느리고 크게. 마지막 곱하기 앞에서는 반 박자 쉰다.
    const xSteps = steps.map((s, i) => (s.kind === 'multx' ? i : -1)).filter(i => i >= 0);
    const lastX = xSteps.length >= 2 ? xSteps[xSteps.length - 1] : -1;
    let xk = 0;
    for (let i = 0; i < steps.length; i++) {
      const s = steps[i];
      let d = Math.max(90, 230 - i * 12) / speed();
      if (s.kind === 'blocked') {
        handName.textContent = `${HAND_NAME[res.type]} · 같은 변명`;
        sound.play('stamp');
        popupAt(playzone, '같은 변명은 안 통한다', 'big red');
        await sleep(900 / speed());
        break;
      }
      if (s.kind === 'disguise' && res.disguised) {
        // 탈 귀신: 맨 오른쪽 카드가 왼쪽 카드로 둔갑
        const el = els.get(out.playedIds[s.index]);
        if (el) {
          updateCardEl(el, res.disguised, { debuffed: isDebuffed(res.disguised, r.boss) });
          el.classList.remove('bump');
          void el.offsetWidth;
          el.classList.add('bump', 'masked');
          const t = rel(el);
          popup(root, t.x + t.w / 2, t.y - 4, '둔갑', 'mult');
        }
        sound.play('whoosh', { gain: 0.6, semitone: 5 });
        await sleep(420 / speed());
        continue;
      }
      if (s.kind === 'again') {
        const el = els.get(out.playedIds[s.index]);
        if (el) {
          const t = rel(el);
          popup(root, t.x + t.w / 2, t.y - 22, '한 번 더', 'again');
        }
        sound.play('card-pick', { semitone: 7 });
        await sleep(200 / speed());
        continue;
      }
      if (s.kind === 'base') {
        chipsEl.textContent = String(s.chips);
        multEl.textContent = fmtMult(s.mult);
        board.classList.add('flash');
        sound.play('card-pick');
        await sleep(260 / speed());
        board.classList.remove('flash');
        continue;
      }
      let xLevel = 0;
      if (s.kind === 'multx') {
        xLevel = xk++;
        d *= 1 + 0.35 * Math.min(xLevel, 4);
        if (i === lastX) {
          board.classList.add('hold');
          await sleep(420 / speed());
          board.classList.remove('hold');
        }
      }
      const target = stepTarget(s, out.playedIds, heldIds, ghostEls);
      if (target) {
        target.classList.remove('bump');
        void target.offsetWidth;
        target.classList.add('bump');
      }
      const label = s.kind === 'chips+' ? `+${s.value}` : s.kind === 'mult+' ? `+${s.value} 덕` : s.kind === 'multx' ? `${s.source === 'oath' ? '맹세 ' : ''}×${fmtMult(s.value)}` : s.kind === 'coin' ? `+${s.value}냥` : '무효';
      const cls = s.kind === 'chips+' ? 'chips' : s.kind === 'coin' ? 'coin' : s.kind === 'debuffed' ? 'dead' : s.kind === 'multx' ? `mult x${Math.min(xLevel, 4)}` : 'mult';
      if (target) {
        const t = rel(target);
        const below = s.source === 'ghost' || s.source === 'oldman' || s.source === 'oath';
        popup(root, t.x + t.w / 2, below ? t.y + t.h + 2 : t.y - 4, label, cls + (below ? ' down' : ''));
      }
      chipsEl.textContent = String(s.chips);
      multEl.textContent = fmtMult(s.mult);
      if (s.kind === 'chips+') { sound.play('tick', { semitone: Math.min(12, semis++) }); chipsEl.classList.add('kick'); }
      else if (s.kind === 'mult+') { sound.play('mult-add', { semitone: Math.min(12, semis++) }); multEl.classList.add('kick'); }
      else if (s.kind === 'multx') {
        sound.play('mult-x', { semitone: Math.min(12, xLevel * 2) });
        if (xLevel >= 2) sound.play('stamp', { semitone: -7, gain: Math.min(1, 0.4 + 0.15 * xLevel) });
        multEl.classList.add('kick', 'heavy');
      }
      else if (s.kind === 'coin') sound.play('coin');
      else sound.play('card-unpick');
      await sleep(d);
      chipsEl.classList.remove('kick');
      multEl.classList.remove('kick', 'heavy');
    }
    // 합계: 이번 손이 업보에 비해 얼마나 컸는지에 따라 연출이 달라진다
    const result = playzone.querySelector('.pz-result') as HTMLElement;
    const ratioEl = playzone.querySelector('.pz-ratio') as HTMLElement;
    const ratio = res.score / r.target;
    const tier = res.blocked ? 'blocked' : ratio >= 3 ? 'huge' : ratio >= 1 ? 'big' : ratio < 0.12 ? 'weak' : 'normal';
    if (tier === 'huge') {
      board.classList.add('hold');
      sound.play('whoosh');
      await sleep(450 / speed());
      board.classList.remove('hold');
    }
    result.textContent = fmt(res.score);
    result.className = 'pz-result show ' + tier;
    ratioEl.textContent = ratio >= 1 ? `업보의 ${ratio >= 10 ? Math.floor(ratio) : ratio.toFixed(1)}배` : '';
    ratioEl.classList.toggle('show', ratio >= 1);
    if (tier === 'weak') {
      sound.play('stamp', { gain: 0.5 });
      setJudge('smug');
    } else if (tier === 'big' || tier === 'huge') {
      board.classList.add('big');
      sound.play('stamp', { semitone: -3, gain: 1.1 });
      if (tier === 'huge') sound.play('gong', { semitone: 2, gain: 0.9 });
      else sound.play('mult-x', { semitone: -5, gain: 1.1 });
      if (app.settings.shake) {
        const cls = tier === 'huge' ? 'shake-big' : 'shake';
        root.classList.add(cls);
        setTimeout(() => root.classList.remove(cls), tier === 'huge' ? 520 : 320);
      }
      setJudge('shock', tier === 'huge' ? 2600 : 1800);
    } else {
      sound.play('stamp');
    }
    // 공덕이 올라가는 동안 장부가 타 들어간다
    const crossed = scoreBefore < r.target && r.roundScore >= r.target;
    let burned = false;
    let lastEmber = 0;
    await countUp(roundScoreEl, scoreBefore, r.roundScore, (420 + 130 * Math.log10(Math.max(10, res.score))) / speed(), v => {
      setSlip(v);
      const now = performance.now();
      if (v > scoreBefore && v < r.target && now - lastEmber > 60) {
        lastEmber = now;
        embers(2, Math.min(1, v / r.target));
      }
      if (crossed && !burned && v >= r.target) {
        burned = true;
        sound.play('burn');
        embers(tier === 'huge' ? 46 : 26);
      }
    });
    setSlip(r.roundScore);
    if (res.coins) moneyEl.textContent = `${r.money}냥`;
    await sleep((tier === 'huge' ? 700 : 350) / speed());
    result.classList.remove('show');
    ratioEl.classList.remove('show');
    board.classList.remove('big');
    // 도깨비불 꺼짐
    for (const id of res.broken) {
      const el = els.get(id);
      if (!el) continue;
      el.classList.add('burn');
      sound.play('flame-out');
      await sleep(260 / speed());
    }
  }

  function stepTarget(s: ScoreStep, playedIds: number[], heldIds: number[], ghostEls: HTMLElement[]): HTMLElement | null {
    if (s.source === 'card') return els.get(playedIds[s.index]) ?? null;
    if (s.source === 'held') return els.get(heldIds[s.index]) ?? null;
    if (s.source === 'ghost') return ghostEls[s.index] ?? null;
    if (s.source === 'oldman') return ghosts.querySelector('.oldman');
    if (s.source === 'oath') return oathTag;
    return null;
  }

  function popupAt(zone: HTMLElement, text: string, cls: string) {
    const z = rel(zone);
    popup(root, z.x + z.w / 2, z.y + z.h / 2, text, cls);
  }

  async function countUp(el: HTMLElement, from: number, to: number, ms: number, onTick?: (v: number) => void) {
    const t0 = performance.now();
    return new Promise<void>(res => {
      const tick = () => {
        const k = Math.min(1, (performance.now() - t0) / ms);
        const e = 1 - Math.pow(1 - k, 3);
        const v = from + (to - from) * e;
        el.textContent = fmt(v);
        onTick?.(v);
        if (k < 1) requestAnimationFrame(tick); else res();
      };
      tick();
    });
  }

  async function finishPlay(out: PlayOutcome) {
    // 낸 카드 치우기
    const z = rel(playzone);
    for (const id of out.playedIds) {
      const el = els.get(id);
      if (!el) continue;
      place(el, { x: z.x + z.w + 20, y: z.y + 10, r: 25, z: 30 });
      el.classList.add('gone');
    }
    sound.play('card-discard', { gain: 0.6 });
    await sleep(260 / speed());
    for (const id of out.playedIds) { els.get(id)?.remove(); els.delete(id); }
    for (const id of out.result.broken) { els.get(id)?.remove(); els.delete(id); }
    if (out.destroyedJokers.length) void toast('향불이 다 탔다');
    (ghosts as HTMLElement & { redraw?: () => void }).redraw?.();

    if (out.cleared) {
      chipsEl.textContent = '0';
      multEl.textContent = '0';
      await clearSequence();
      return;
    }
    // 우렁각시: 가장 낮은 카드를 덱 밑으로
    for (const id of out.cycled) {
      const el = els.get(id);
      if (!el) continue;
      const t = rel(el);
      popup(root, t.x + t.w / 2, t.y - 4, '우렁각시', 'coin');
      el.classList.add('gone');
      place(el, { ...deckPos(), r: 10 });
      sound.play('card-discard', { gain: 0.5 });
      await sleep(260 / speed());
      el.remove();
      els.delete(id);
    }
    await layoutHand(out.drawn);
    chipsEl.textContent = '0';
    multEl.textContent = '0';
    handName.textContent = '';
    if (out.saved) {
      (ghosts as HTMLElement & { redraw?: () => void }).redraw?.();
      sound.play('gong', { semitone: 5, gain: 0.8 });
      void toast('바리데기가 내기 2번을 얻어 왔다');
      setJudge('shock', 2500);
    }
    if (out.lost) {
      setJudge('smug', 5000);
      await sleep(400);
      root.classList.add('sink');
      sound.play('hell');
      await sleep(700);
      void app.afterLose();
      return;
    }
    setBusy(false);
  }

  async function clearSequence() {
    setJudge('shock', 5000);
    const stamp = h('div', { class: 'big-stamp' }, '통과');
    root.append(stamp);
    sound.play(r.blind === 2 ? 'gong' : 'stamp');
    await sleep(900 / speed());
    // 남은 손패 치우기
    for (const [, el] of els) { el.classList.add('gone'); place(el, { ...deckPos(), y: deckPos().y + 200 }); }
    await sleep(300 / speed());
    const go = await app.afterClear();
    if (!go) return;
    await showLedger(r.lastSettle, speed());
    await app.toShop();
  }

  // ----- 버리기 -----
  async function doDiscard() {
    const ids = r.hand.filter(id => selected.includes(id));
    if (busy || canDiscard(r, ids)) return;
    setBusy(true);
    const { drawn, coins } = discard(r, ids);
    app.save();
    selected = [];
    sound.play('card-discard');
    const z = rel(handzone);
    ids.forEach((id, k) => {
      const el = els.get(id);
      if (!el) return;
      el.classList.add('gone');
      place(el, { x: -cw - 20, y: z.y - 40 - k * 6, r: -30, z: 50 });
    });
    if (coins) { moneyEl.textContent = `${r.money}냥`; sound.play('coin'); void toast(`넝마주이 +${coins}냥`); }
    (ghosts as HTMLElement & { redraw?: () => void }).redraw?.();
    await sleep(240 / speed());
    for (const id of ids) { els.get(id)?.remove(); els.delete(id); }
    await layoutHand(drawn);
    if (r.phase === 'lost') {
      await sleep(400);
      void app.afterLose();
      return;
    }
    setBusy(false);
  }

  // ----- 시작 -----
  measure();
  setJudge('normal');
  refreshPreview();
  requestAnimationFrame(() => {
    measure();
    sound.play('shuffle');
    void layoutHand(r.hand);
  });
  const onResize = () => { if (!root.isConnected) { window.removeEventListener('resize', onResize); return; } measure(); setSlip(r.roundScore); void layoutHand(); };
  window.addEventListener('resize', onResize);
}

// 노잣돈 정산 장부. 게임판 위에 띄우고, 닫으면 끝난다.
export function showLedger(lines: SettleLine[], speed = 1): Promise<void> {
  return new Promise(resolve => {
    const total = lines.reduce((s, l) => s + l.amount, 0);
    const list = h('div', { class: 'ledger-lines' });
    const wrap = h('div', { class: 'ledger-wrap' });
    const panel = h('div', { class: 'ledger' },
      h('h3', {}, '노잣돈 정산'),
      list,
      h('div', { class: 'ledger-total' }, h('span', {}, '합계'), h('b', {}, `+${total}냥`)),
      h('button', { class: 'btn primary', onclick: () => { sound.play('ui-tap'); wrap.remove(); resolve(); } }, '저승 주막으로'),
    );
    wrap.append(panel);
    document.getElementById('app')!.append(wrap);
    void (async () => {
      for (const l of lines) {
        list.append(l.note
          ? h('div', { class: 'ledger-note' }, l.label)
          : h('div', { class: 'ledger-line' }, h('span', {}, l.label), h('b', {}, `+${l.amount}`)));
        sound.play('coin', { gain: 0.6 });
        await sleep(180 / speed);
      }
    })();
  });
}
