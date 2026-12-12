import type { App } from './app';
import type { Card, JokerInst } from '../core/types';
import {
  canDiscard, canPlay, cardById, discard, oldManActive, play, reorderHand, reorderJokers,
  setSort, sellJoker, useConsumable, canUseConsumable, type PlayOutcome,
} from '../core/run';
import { evaluateHand } from '../core/hands';
import { baseFor, type ScoreStep } from '../core/scoring';
import { isDebuffed, BOSS_BY_ID, RULE_TEXT } from '../core/bosses';
import { JOKER_BY_ID, sellPrice } from '../core/jokers';
import { HAND_NAME, consumableDesc, consumableName } from '../core/consumables';
import { MAX_SELECT, OLD_MAN_X } from '../core/balance';
import { ghostSvg, oldManSvg } from '../art/ghosts';
import { consumableSvg } from '../art/figures';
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
  const slots = 5;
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
        body: [def.desc, def.status ? h('p', { class: 'status' }, def.status(j.v)) : '', mimicNote ?? '', h('p', { class: 'muted' }, `${{ common: '흔함', uncommon: '드묾', rare: '전설' }[def.rarity]} · 끌어서 순서를 바꿀 수 있다`)],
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
      h('div', { class: 'tb-score' }, h('span', {}, '공덕 '), roundScoreEl, h('span', { class: 'tb-target' }, ` / 업보 ${fmt(r.target)}`)),
    ),
    h('div', { class: 'tb-right' }, moneyEl, h('button', { class: 'icon-btn', 'aria-label': '메뉴', onclick: () => openMenu() }, '≡')),
  );
  const progress = h('div', { class: 'progress' }, h('div', { class: 'bar' }));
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
  const playzone = h('div', { class: 'playzone' }, h('div', { class: 'pz-result' }),
    firstTime ? h('div', { class: 'pz-hint' }, '카드를 눌러 5장까지 고른다.\n옆으로 끌면 순서가 바뀐다.\n공덕은 왼쪽 카드부터, 귀신도 왼쪽부터 센다.') : null);
  const bossbar = r.boss ? h('div', { class: 'bossbar' }, `${BOSS_BY_ID[r.boss.id].name} · ${r.boss.rules.map(x => x === 'byeonseong' && r.boss!.suit ? `${{ S: '♠', H: '♥', D: '♦', C: '♣' }[r.boss!.suit]} 무효` : RULE_TEXT[x]).join(' + ')}`) : null;
  const deckBtn = h('button', { class: 'deck-btn', onclick: () => { sound.play('ui-tap'); openDeckView(r.deck, r.draw); } });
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
  const root = h('div', { class: 'game' }, top, progress, ghosts, board, playzone, bossbar, handzone, controls, table);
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
        y: z.y + z.h - ch - 10 + Math.abs(off) * Math.abs(off) * 0.9 - (sel ? 16 : 0),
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
      el.style.transform = `translate3d(${startX + dx}px, ${z.y + z.h - ch - 26}px, 0) rotate(0deg)`;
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

  // ----- 상태 표시 -----
  function refreshPreview() {
    const ids = r.hand.filter(id => selected.includes(id));
    if (ids.length === 0) {
      handName.textContent = '';
      chipsEl.textContent = '0';
      multEl.textContent = '0';
    } else {
      const ev = evaluateHand(ids.map(id => cardById(r, id)));
      const lv = r.levels[ev.type];
      const base = baseFor(ev.type, lv, r.boss);
      handName.textContent = `${HAND_NAME[ev.type]} Lv.${lv}`;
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
    (progress.firstChild as HTMLElement).style.width = Math.min(100, (r.roundScore / r.target) * 100) + '%';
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
        { label: '덱 보기', onClick: () => openDeckView(r.deck, r.draw) },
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
    const snap = new Map(ids.map(id => [id, cardById(r, id)]));
    const out = play(r, ids);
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
    let semis = 0;
    const steps = res.steps;
    const ghostEls = [...ghosts.querySelectorAll<HTMLElement>('.ghost:not(.empty)')];
    for (let i = 0; i < steps.length; i++) {
      const s = steps[i];
      const d = Math.max(90, 230 - i * 12) / speed();
      if (s.kind === 'blocked') {
        handName.textContent = `${HAND_NAME[res.type]} · 같은 변명`;
        sound.play('stamp');
        popupAt(playzone, '같은 변명은 안 통한다', 'big red');
        await sleep(900 / speed());
        break;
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
      const target = stepTarget(s, out.playedIds, heldIds, ghostEls);
      if (target) {
        target.classList.remove('bump');
        void target.offsetWidth;
        target.classList.add('bump');
      }
      const label = s.kind === 'chips+' ? `+${s.value}` : s.kind === 'mult+' ? `+${s.value} 덕` : s.kind === 'multx' ? `×${fmtMult(s.value)}` : s.kind === 'coin' ? `+${s.value}냥` : '무효';
      const cls = s.kind === 'chips+' ? 'chips' : s.kind === 'coin' ? 'coin' : s.kind === 'debuffed' ? 'dead' : 'mult';
      if (target) {
        const t = rel(target);
        const below = s.source === 'ghost' || s.source === 'oldman';
        popup(root, t.x + t.w / 2, below ? t.y + t.h + 2 : t.y - 4, label, cls + (below ? ' down' : ''));
      }
      chipsEl.textContent = String(s.chips);
      multEl.textContent = fmtMult(s.mult);
      if (s.kind === 'chips+') { sound.play('tick', { semitone: Math.min(12, semis++) }); chipsEl.classList.add('kick'); }
      else if (s.kind === 'mult+') { sound.play('mult-add', { semitone: Math.min(12, semis++) }); multEl.classList.add('kick'); }
      else if (s.kind === 'multx') { sound.play('mult-x', { semitone: Math.min(12, semis++) * 0.5 }); multEl.classList.add('kick', 'heavy'); }
      else if (s.kind === 'coin') sound.play('coin');
      else sound.play('card-unpick');
      await sleep(d);
      chipsEl.classList.remove('kick');
      multEl.classList.remove('kick', 'heavy');
    }
    // 합계
    const result = playzone.querySelector('.pz-result') as HTMLElement;
    result.textContent = fmt(res.score);
    result.classList.add('show');
    sound.play('stamp');
    const big = res.score >= r.target;
    if (big) {
      board.classList.add('big');
      if (app.settings.shake) {
        root.classList.add('shake');
        setTimeout(() => root.classList.remove('shake'), 320);
      }
      sound.play('mult-x', { semitone: -5, gain: 1.2 });
    }
    await countUp(roundScoreEl, scoreBefore, r.roundScore, 500 / speed());
    (progress.firstChild as HTMLElement).style.width = Math.min(100, (r.roundScore / r.target) * 100) + '%';
    if (res.coins) moneyEl.textContent = `${r.money}냥`;
    await sleep(350 / speed());
    result.classList.remove('show');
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
    return null;
  }

  function popupAt(zone: HTMLElement, text: string, cls: string) {
    const z = rel(zone);
    popup(root, z.x + z.w / 2, z.y + z.h / 2, text, cls);
  }

  async function countUp(el: HTMLElement, from: number, to: number, ms: number) {
    const t0 = performance.now();
    return new Promise<void>(res => {
      const tick = () => {
        const k = Math.min(1, (performance.now() - t0) / ms);
        const e = 1 - Math.pow(1 - k, 3);
        el.textContent = fmt(from + (to - from) * e);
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
    await layoutHand(out.drawn);
    chipsEl.textContent = '0';
    multEl.textContent = '0';
    handName.textContent = '';
    if (out.lost) {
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
    const stamp = h('div', { class: 'big-stamp' }, '통과');
    root.append(stamp);
    sound.play(r.blind === 2 ? 'gong' : 'stamp');
    await sleep(900);
    // 남은 손패 치우기
    for (const [, el] of els) { el.classList.add('gone'); place(el, { ...deckPos(), y: deckPos().y + 200 }); }
    await sleep(300);
    const go = await app.afterClear();
    if (!go) return;
    showLedger();
  }

  function showLedger() {
    const lines = r.lastSettle;
    const total = lines.reduce((s, l) => s + l.amount, 0);
    const list = h('div', { class: 'ledger-lines' });
    const panel = h('div', { class: 'ledger' },
      h('h3', {}, '노잣돈 정산'),
      list,
      h('div', { class: 'ledger-total' }, h('span', {}, '합계'), h('b', {}, `+${total}냥`)),
      h('button', { class: 'btn primary', onclick: () => { sound.play('ui-tap'); wrap.remove(); void app.toShop(); } }, '저승 주막으로'),
    );
    const wrap = h('div', { class: 'ledger-wrap' }, panel);
    root.append(wrap);
    void (async () => {
      for (const l of lines) {
        list.append(h('div', { class: 'ledger-line' }, h('span', {}, l.label), h('b', {}, `+${l.amount}`)));
        sound.play('coin', { gain: 0.6 });
        await sleep(180);
      }
    })();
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
  refreshPreview();
  requestAnimationFrame(() => {
    measure();
    sound.play('shuffle');
    void layoutHand(r.hand);
  });
  const onResize = () => { if (!root.isConnected) { window.removeEventListener('resize', onResize); return; } measure(); void layoutHand(); };
  window.addEventListener('resize', onResize);
}
