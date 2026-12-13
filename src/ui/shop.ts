import type { App } from './app';
import type { Card } from '../core/types';
import {
  buyItem, buyPack, canBuyItem, canBuyPack, leaveShop, pickPack, reroll, skipPack, useConsumable, canUseConsumable,
  sellConsumable, type PackKind, type PackOption,
} from '../core/run';
import { JOKER_BY_ID } from '../core/jokers';
import { consumableDesc, consumableName, TAROT_BY_ID } from '../core/consumables';
import { ghostSvg } from '../art/ghosts';
import { consumableSvg, packSvg, speakerSvg } from '../art/figures';
import { h, sleep } from './dom';
import { cardEl, itemEl, openSheet, closeSheet, toast, enhLine, openDeckView } from './widgets';
import { ghostRow } from './game';
import { renderBlind, ANTE_NAME, BLIND_NAME, renderSettings } from './screens';
import { sound } from '../audio/sound';
import { adviceLine } from './advice';
import { currentReview } from '../core/review';

export const PACK_NAME: Record<PackKind, string> = { cards: '유품 보따리', planets: '제사상', tarots: '부적첩', jokers: '귀신 들린 항아리' };
const PACK_DESC: Record<PackKind, string> = {
  cards: '카드 3장 중 1장을 덱에 넣는다.',
  planets: '제물 3개 중 1개를 바로 올린다.',
  tarots: '부적 3장 중 1장을 덱의 카드 8장 중 골라 바로 쓴다.',
  jokers: '귀신 2명 중 1명을 데려간다.',
};

const OWNER_LINES = [
  '골라 봐요. 저승은 외상이 안 돼.',
  '그 귀신은 손 탄 놈이라 싸게 줄게.',
  '돈 아끼면 이자 붙어요. 저승도 은행은 있거든.',
  '패는 왼쪽부터 세. 귀신도 왼쪽부터 일하고.',
  '할머니 패 보는 눈이 낯이 익네.',
];
const OWNER_LINES_POST = [
  '금례야, 그 귀신 말고 옆에 거.',
  '아껴 둬. 환생 판은 비싸다.',
  '내가 옆에 앉으면 덕이 반은 더 붙어.',
  '49년 동안 패만 섞었어. 믿어 봐.',
];

export function renderShop(app: App) {
  const r = app.run!;
  if (!r.shop) { renderBlind(app); return; }
  const seenIds = r.shop.items.flatMap(it => (it.kind === 'joker' ? [it.id] : []));
  app.seeGhosts(seenIds);

  const moneyEl = h('span', { class: 'money' }, `${r.money}냥`);
  const lines = app.stats.revealSeen ? OWNER_LINES_POST : OWNER_LINES;
  const turn = r.ante * 3 + r.blind;
  const advice = adviceLine(currentReview(r), app.stats.revealSeen, turn);
  const bubble = h('div', { class: 'bubble' + (advice ? ' advice' : '') }, advice ?? lines[turn % lines.length]);
  const top = h('div', { class: 'topbar' },
    h('div', { class: 'tb-left' },
      h('div', { class: 'tb-where' }, '저승 주막'),
      h('div', { class: 'tb-score' }, `${ANTE_NAME[r.ante - 1]} ${BLIND_NAME[r.blind]} 지나고`),
    ),
    h('div', { class: 'tb-right' },
      h('button', { class: 'deck-chip', 'aria-label': '덱 보기', onclick: () => { sound.play('ui-tap'); openDeckView(r.deck, null); } }, `덱 ${r.deck.length}`),
      moneyEl,
      h('button', { class: 'icon-btn', 'aria-label': '메뉴', onclick: () => openMenu() }, '≡')),
  );
  const owner = h('div', { class: 'owner' }, h('div', { class: 'owner-fig', html: speakerSvg('owner') }), bubble);
  const ghosts = ghostRow(app, true, { onChange: () => refresh() });
  const itemsRow = h('div', { class: 'shop-items' });
  const packsRow = h('div', { class: 'shop-packs' });
  const rerollBtn = h('button', { class: 'btn reroll', onclick: () => doReroll() });
  const mine = h('div', { class: 'mine' });
  const nextBtn = h('button', { class: 'btn primary next', onclick: () => goNext() }, '다음 심판으로');
  const root = h('div', { class: 'shop' },
    top,
    h('div', { class: 'section-label' }, '내 귀신'),
    ghosts,
    owner,
    h('div', { class: 'section-label' }, '오늘의 상'),
    itemsRow,
    h('div', { class: 'shop-row2' }, packsRow, h('div', { class: 'side' }, rerollBtn, h('div', { class: 'section-label small' }, '소모품'), mine)),
    nextBtn,
  );
  app.mount(root, 'shop-wrap');

  function say(text: string) {
    bubble.textContent = text;
    bubble.classList.remove('pop-in');
    void bubble.offsetWidth;
    bubble.classList.add('pop-in');
  }

  function refresh() {
    const shop = r.shop!;
    moneyEl.textContent = `${r.money}냥`;
    itemsRow.replaceChildren(...shop.items.map((it, i) => {
      const art = it.kind === 'joker' ? ghostSvg(it.id) : consumableSvg(it.item);
      const name = it.kind === 'joker' ? JOKER_BY_ID[it.id].name : consumableName(it.item);
      const rarity = it.kind === 'joker' ? ' r-' + JOKER_BY_ID[it.id].rarity : ' cons';
      const el = h('div', { class: 'ware' + rarity + (it.sold ? ' sold' : ''), role: 'button' },
        h('div', { class: 'ware-art', html: art }),
        h('div', { class: 'ware-name' }, name),
        h('div', { class: 'price' + (r.money < it.price ? ' short' : '') }, it.sold ? '팔림' : `${it.price}냥`),
      );
      if (!it.sold) el.addEventListener('click', () => itemSheet(i));
      return el;
    }));
    packsRow.replaceChildren(...shop.packs.map((p, i) => {
      const el = h('div', { class: 'pack' + (p.sold ? ' sold' : ''), role: 'button' },
        h('div', { class: 'pack-art', html: packSvg(p.kind) }),
        h('div', { class: 'ware-name' }, PACK_NAME[p.kind]),
        h('div', { class: 'price' + (r.money < p.price ? ' short' : '') }, p.sold ? '열었음' : `${p.price}냥`),
      );
      if (!p.sold) el.addEventListener('click', () => packSheet(i));
      return el;
    }));
    rerollBtn.replaceChildren('상 다시 차리기', h('small', {}, `${shop.reroll}냥`));
    rerollBtn.disabled = r.money < shop.reroll;
    mine.replaceChildren(...r.consumables.map((c, i) => {
      const el = itemEl(c);
      el.addEventListener('click', () => mineSheet(i));
      return el;
    }));
    for (let i = r.consumables.length; i < 2; i++) mine.append(h('div', { class: 'item empty' }));
    (ghosts as HTMLElement & { redraw?: () => void }).redraw?.();
  }

  function itemSheet(i: number) {
    sound.play('ui-tap');
    const it = r.shop!.items[i];
    const err = canBuyItem(r, i);
    if (it.kind === 'joker') {
      const def = JOKER_BY_ID[it.id];
      openSheet({
        title: def.name, sub: `“${def.line}”`, art: ghostSvg(it.id),
        body: [def.desc, h('p', { class: 'muted' }, `${{ common: '흔함', uncommon: '드묾', rare: '전설' }[def.rarity]} · 되팔면 ${Math.max(1, Math.floor(def.price / 2))}냥`)],
        actions: [{ label: `데려가기 ${it.price}냥`, primary: true, disabled: err ?? false, onClick: () => buy(i) }],
      });
    } else {
      openSheet({
        title: consumableName(it.item), art: consumableSvg(it.item),
        body: [consumableDesc(it.item), it.item.kind === 'tarot' ? h('p', { class: 'muted' }, '부적은 심판 중에 손패에 붙인다.') : ''],
        actions: [{ label: `사기 ${it.price}냥`, primary: true, disabled: err ?? false, onClick: () => buy(i) }],
      });
    }
  }

  function buy(i: number) {
    const it = r.shop!.items[i];
    if (!buyItem(r, i)) return;
    app.save();
    sound.play('buy');
    closeSheet();
    if (it.kind === 'joker') say(`${JOKER_BY_ID[it.id].name}, 잘 따라가라.`);
    refresh();
  }

  function packSheet(i: number) {
    sound.play('ui-tap');
    const p = r.shop!.packs[i];
    const err = canBuyPack(r, i);
    openSheet({
      title: PACK_NAME[p.kind], art: packSvg(p.kind), body: [PACK_DESC[p.kind]],
      actions: [{ label: `열기 ${p.price}냥`, primary: true, disabled: err ?? false, onClick: () => {
        if (!buyPack(r, i)) return;
        app.save();
        sound.play('buy');
        closeSheet();
        refresh();
        openPack();
      } }],
    });
  }

  function mineSheet(i: number) {
    sound.play('ui-tap');
    const c = r.consumables[i];
    const err = canUseConsumable(r, i, []);
    openSheet({
      title: consumableName(c), art: consumableSvg(c),
      body: [consumableDesc(c), c.kind === 'tarot' ? h('p', { class: 'muted' }, '부적은 심판 중에 손패에서 카드를 골라 붙인다. 주막에서는 못 쓴다.') : ''],
      actions: [
        ...(c.kind === 'planet' ? [{ label: '올리기', primary: true, disabled: err ?? false, onClick: () => {
          useConsumable(r, i, []);
          app.save();
          sound.play('stamp');
          closeSheet();
          refresh();
        } }] : []),
        { label: '팔기 +1냥', onClick: () => { sellConsumable(r, i); app.save(); sound.play('coin'); closeSheet(); refresh(); } },
      ],
    });
  }

  function doReroll() {
    if (!reroll(r)) return;
    app.save();
    sound.play('shuffle');
    app.seeGhosts(r.shop!.items.flatMap(it => (it.kind === 'joker' ? [it.id] : [])));
    itemsRow.classList.remove('deal');
    void itemsRow.offsetWidth;
    itemsRow.classList.add('deal');
    refresh();
  }

  // ----- 꾸러미 열기 -----
  function openPack() {
    const pack = r.pack;
    if (!pack) return;
    if (pack.kind === 'jokers') app.seeGhosts(pack.options.flatMap(o => (o.kind === 'joker' ? [o.id] : [])));
    let chosen = -1;
    let targets: number[] = [];
    const optsRow = h('div', { class: 'pack-options' });
    const targetRow = h('div', { class: 'pack-targets' });
    const hint = h('div', { class: 'pack-hint' });
    const takeBtn = h('button', { class: 'btn primary', onclick: () => take() }, '고르기');
    const skipBtn = h('button', { class: 'btn', onclick: () => { skipPack(r); app.save(); close(); } }, '그냥 닫기');
    const overlay = h('div', { class: 'pack-overlay' },
      h('h3', {}, PACK_NAME[pack.kind]),
      hint,
      optsRow,
      pack.kind === 'tarots' ? targetRow : '',
      h('div', { class: 'pack-actions' }, skipBtn, takeBtn),
    );
    root.append(overlay);

    const optEl = (o: PackOption, k: number) => {
      let el: HTMLElement;
      let label = '';
      if (o.kind === 'card') { el = cardEl(o.card); label = enhLine(o.card) ?? ''; }
      else if (o.kind === 'joker') { el = h('div', { class: 'ware r-' + JOKER_BY_ID[o.id].rarity, html: ghostSvg(o.id) }); label = JOKER_BY_ID[o.id].name; }
      else { el = h('div', { class: 'ware cons', html: consumableSvg(o.item) }); label = consumableName(o.item); }
      const wrap = h('div', { class: 'opt' + (k === chosen ? ' on' : ''), role: 'button' }, el, h('div', { class: 'opt-name' }, label));
      wrap.addEventListener('click', () => { chosen = k; targets = []; sound.play('card-pick'); draw(); });
      return wrap;
    };

    function draw() {
      optsRow.replaceChildren(...pack!.options.map(optEl));
      const o = pack!.options[chosen];
      let desc = '하나를 고른다.';
      if (o?.kind === 'joker') desc = JOKER_BY_ID[o.id].desc + (r.jokers.length >= 5 ? ' (귀신 칸이 꽉 찼다. 먼저 하나를 보내야 한다)' : '');
      else if (o?.kind === 'consumable') desc = consumableDesc(o.item);
      else if (o?.kind === 'card') desc = '이 카드를 덱에 넣는다.' + (enhLine(o.card) ? ' ' + enhLine(o.card) : '');
      hint.textContent = desc;
      if (pack!.kind === 'tarots') {
        const max = o?.kind === 'consumable' && o.item.kind === 'tarot' ? TAROT_BY_ID[o.item.id].max : 0;
        targetRow.replaceChildren(...pack!.targets.map((c: Card) => {
          const el = cardEl(c);
          el.classList.toggle('selected', targets.includes(c.id));
          el.addEventListener('click', () => {
            if (!max) { void toast('부적부터 고른다'); return; }
            if (targets.includes(c.id)) targets = targets.filter(x => x !== c.id);
            else if (targets.length < max) targets.push(c.id);
            else if (max === 1) targets = [c.id];
            else { void toast(`최대 ${max}장`); return; }
            sound.play('card-pick');
            draw();
          });
          return el;
        }));
        if (max) hint.textContent = desc + ` 아래 카드에서 ${max === 1 ? '1장' : `최대 ${max}장`} 고른다.`;
      }
      takeBtn.disabled = chosen < 0 || (pack!.kind === 'tarots' && targets.length === 0) || (o?.kind === 'joker' && r.jokers.length >= 5);
    }

    function take() {
      const err = pickPack(r, chosen, targets);
      if (err) { void toast(err); return; }
      app.save();
      sound.play(pack!.kind === 'planets' ? 'stamp' : 'buy');
      close();
    }

    async function close() {
      overlay.classList.add('out');
      await sleep(180);
      overlay.remove();
      refresh();
    }
    draw();
  }

  function goNext() {
    sound.play('ui-tap');
    if (r.pack) skipPack(r);
    leaveShop(r);
    app.save();
    renderBlind(app);
  }

  function openMenu() {
    sound.play('ui-tap');
    openSheet({
      title: '잠깐', sub: `시드 ${r.seed}`,
      actions: [
        { label: '설정', onClick: () => renderSettings(app, () => renderShop(app)) },
        { label: '메인으로', onClick: () => app.goMenu() },
      ],
    });
  }

  refresh();
  if (r.pack) openPack();
}
