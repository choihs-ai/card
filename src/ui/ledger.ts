// 단골 주막: 판이 끝날 때 받은 향을 써서 다음 판을 넉넉하게 시작한다 (저승 장부).
import type { App } from './app';
import { h } from './dom';
import { sound } from '../audio/sound';
import { JOKER_BY_ID } from '../core/jokers';
import { START_LOCKED, UPGRADES, buyUpgrade, isLocked, unlockCost, unlockGhost, upCost, upLevel } from '../core/meta';
import { ghostSvg } from '../art/ghosts';
import { closeSheet, openSheet, toast } from './widgets';
import { iga } from './advice';

export function renderLedger(app: App) {
  const m = app.meta;
  const hyangEl = h('b', { class: 'lg-hyang' });
  const ups = h('div', { class: 'lg-ups' });
  const locked = h('div', { class: 'dex lg-locked' });

  const draw = () => {
    hyangEl.textContent = `향 ${m.hyang}`;
    ups.replaceChildren(...UPGRADES.map(u => {
      const lv = upLevel(m, u.id);
      const cost = upCost(m, u.id);
      const max = u.costs.length;
      const buy = h('button', {
        class: 'btn small lg-buy' + (cost !== null && m.hyang >= cost ? ' primary' : ''),
        disabled: cost === null || m.hyang < cost,
        onclick: () => {
          if (!buyUpgrade(m, u.id)) return;
          app.saveMeta();
          sound.play('stamp');
          void toast(`${u.name}${max > 1 ? ` ${upLevel(m, u.id)}단계` : ''}`);
          draw();
        },
      }, cost === null ? '다 갖춤' : `향 ${cost}`);
      return h('div', { class: 'lg-up' + (lv > 0 ? ' has' : '') },
        h('div', { class: 'lg-up-text' },
          h('div', { class: 'lg-up-name' }, u.name, h('span', { class: 'lg-pips' }, ...Array.from({ length: max }, (_, i) => h('i', { class: i < lv ? 'on' : '' })))),
          h('div', { class: 'lg-up-desc' }, u.desc),
        ),
        buy,
      );
    }));
    const still = START_LOCKED.filter(id => isLocked(m, id));
    locked.replaceChildren(...(still.length ? still.map(id => {
      const def = JOKER_BY_ID[id];
      const cost = unlockCost(id);
      const cell = h('div', { class: 'dex-cell lg-ghost', role: 'button', 'aria-label': `${def.name} 풀기`, html: ghostSvg(id) });
      cell.append(h('div', { class: 'gname' }, def.tag ?? def.name), h('div', { class: 'lg-cost' }, `향 ${cost}`));
      cell.addEventListener('click', () => {
        sound.play('ui-tap');
        openSheet({
          title: def.name, sub: `“${def.line}”`, art: ghostSvg(id),
          body: [def.desc, h('p', { class: 'muted' }, '풀면 그다음 판부터 주막과 꾸러미에 나온다.')],
          actions: [{
            label: `풀기 (향 ${cost})`, primary: true, disabled: m.hyang < cost ? '향이 모자란다' : false,
            onClick: () => {
              if (!unlockGhost(m, id)) return;
              app.saveMeta();
              sound.play('gong', { gain: 0.6 });
              closeSheet();
              void toast(`${iga(def.name)} 주막에 드나든다`);
              draw();
            },
          }],
        });
      });
      return cell;
    }) : [h('p', { class: 'muted' }, '잠긴 귀신이 없다. 다 풀었다.')]));
  };
  draw();

  const el = h('div', { class: 'ledger-screen records' },
    h('div', { class: 'lg-head' }, h('h2', {}, '단골 주막'), hyangEl),
    h('p', { class: 'lg-line' }, m.runs === 0
      ? '“처음 왔수? 판이 끝나면 향을 받아 와요. 그걸로 다음 길을 덜 고되게 해 줄게.”'
      : '“또 왔수. 향 가져왔으면 앉아요.”'),
    h('h3', {}, '단골 혜택'),
    ups,
    h('h3', {}, '아직 안 드나드는 귀신'),
    locked,
    h('p', { class: 'muted' }, `지금까지 받은 향 ${m.total}. 오늘의 심판과 시드 판에는 단골 혜택이 안 통하고, 잠긴 귀신도 다 나온다.`),
    h('button', { class: 'btn primary', onclick: () => { sound.play('ui-tap'); app.goMenu(); } }, '돌아가기'),
  );
  app.mount(el, 'records-wrap');
}
