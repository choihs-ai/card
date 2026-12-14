import type { App } from './app';
import { h, fmt } from './dom';
import { sound } from '../audio/sound';
import { BLIND_REWARD, targetFor } from '../core/balance';
import { BOSS_BY_ID, RULE_TEXT } from '../core/bosses';
import { upcomingBoss, suitName, pickCompanion } from '../core/run';
import { JOKERS, JOKER_BY_ID } from '../core/jokers';
import { HAND_NAME } from '../core/consumables';
import { currentReview } from '../core/review';
import { OATH_BREAK, OATH_BY_TYPE, oathOffers } from '../core/oath';
import type { HandType } from '../core/types';
import { iga, missSummary } from './advice';
import { HAND_TYPES } from '../core/types';
import { dailySeed, kstDate } from '../core/rng';
import { kingSvg } from '../art/figures';
import { ghostSvg } from '../art/ghosts';
import { cardFaceSvg } from '../art/cards';
import { confirmDialog, promptSeed, toast, openSheet, closeSheet } from './widgets';
import { ENDING, OPENING, REVEAL_FULL } from '../story/script';
import { clearMeta, clearStats, droppedOldRun, loadMeta, loadStats, markOldRunNoticed } from './storage';
import { ghostRow } from './game';

const tap = () => sound.play('ui-tap');
export const ANTE_NAME = ['초재', '2재', '3재', '4재', '5재', '6재', '7재', '환생'];
export const ANTE_DAY = ['7일째', '14일째', '21일째', '28일째', '35일째', '42일째', '49일째', '마지막'];
export const BLIND_NAME = ['명부 대조', '업경 심사', '대왕 심판'];

function btn(label: string, onClick: () => void, cls = 'btn'): HTMLButtonElement {
  return h('button', { class: cls, onclick: () => { tap(); onClick(); } }, label);
}

// ---------- 메인 메뉴 ----------
export function renderMenu(app: App) {
  const saved = app.hasSaved();
  const el = h('div', { class: 'menu' },
    h('div', { class: 'lantern', html: `<svg viewBox="0 0 40 70"><path d="M20 0v14" stroke="#E8CF8A" stroke-width="1.4"/><ellipse cx="20" cy="38" rx="15" ry="20" fill="#B8321F"/><path d="M8 22h24M8 54h24" stroke="#1C1A17" stroke-width="3"/><path d="M20 58v8" stroke="#B8321F" stroke-width="2"/></svg>` }),
    h('h1', { class: 'title' }, '노잣돈'),
    h('p', { class: 'tagline' }, '죽었다. 저승 심판은 요즘 카드로 한다.'),
    h('div', { class: 'menu-btns' },
      saved ? btn('이어하기', () => app.continueRun(), 'btn primary big') : null,
      btn('새 판', async () => {
        if (saved && !(await confirmDialog('진행 중인 판을 버리고 새로 시작할까?', '새로 시작'))) return;
        void app.startRun();
      }, 'btn' + (saved ? '' : ' primary big')),
      dailyBtn(app, saved),
      btn('시드로 시작', async () => {
        const seed = await promptSeed();
        if (seed) void app.startRun(seed);
      }),
      h('button', { class: 'btn', onclick: () => { tap(); app.openLedger(); } }, '단골 주막', h('span', { class: 'hyang-chip' }, `향 ${app.meta.hyang}`)),
      h('div', { class: 'row2' }, btn('기록', () => app.openRecords()), btn('설정', () => app.openSettings(() => app.goMenu()))),
    ),
    h('p', { class: 'foot' }, app.stats.runs > 0 ? `${app.stats.runs}번 죽었고 ${app.stats.wins}번 살아났다` : '아이폰은 공유 → 홈 화면에 추가하면 전체 화면'),
  );
  app.mount(el, 'menu-screen');
  if (droppedOldRun) {
    void toast('귀신 개편으로 진행 중이던 판은 정리했다');
    markOldRunNoticed();
  }
}

// 오늘의 심판: 같은 날이면 누구나 같은 패. 오늘 가장 멀리 간 곳을 보여 준다.
function dailyBtn(app: App, saved: boolean): HTMLButtonElement {
  const today = kstDate();
  const seed = dailySeed(today);
  const d = app.stats.daily?.date === today ? app.stats.daily : null;
  const [, m, dd] = today.split('-').map(Number);
  const sub = d ? `오늘 ${d.tries}번 · 최고 ${d.best >= 9 ? '환생' : ANTE_NAME[d.best - 1]}` : `${m}월 ${dd}일 · 누구나 같은 패`;
  return h('button', { class: 'btn daily', onclick: async () => {
    tap();
    if (saved && !(await confirmDialog('진행 중인 판을 버리고 오늘의 심판을 받을까?', '받기'))) return;
    void app.startRun(seed, today);
  } }, '오늘의 심판', h('small', {}, sub));
}

// ---------- 심판 선택 ----------
export function renderBlind(app: App) {
  const r = app.run!;
  const boss = upcomingBoss(r);
  const bossDef = BOSS_BY_ID[boss.id];
  const rows = [0, 1, 2].map(b => {
    const state = b < r.blind ? 'done' : b === r.blind ? 'now' : 'later';
    const isBoss = b === 2;
    const rules = isBoss ? boss.rules.map(x => x === 'byeonseong' && boss.suit ? `${suitName(boss.suit)} 무효` : RULE_TEXT[x]).join(' + ') : '';
    return h('div', { class: `blind ${state}${isBoss ? ' boss' : ''}` },
      isBoss ? h('div', { class: 'blind-king', html: kingSvg(boss.id) }) : null,
      h('div', { class: 'blind-info' },
        h('div', { class: 'blind-name' }, isBoss ? `${bossDef.name}` : BLIND_NAME[b]),
        isBoss ? h('div', { class: 'blind-rule' }, rules) : null,
        isBoss ? h('div', { class: 'blind-quote' }, `“${bossDef.quote}”`) : null,
        h('div', { class: 'blind-target' }, h('span', {}, '업보 '), h('b', {}, fmt(targetFor(r.ante, b)))),
        h('div', { class: 'blind-reward' }, `통과하면 노잣돈 ${BLIND_REWARD[b]}냥`),
      ),
      state === 'done' ? h('div', { class: 'stamp' }, '통과') : null,
      state === 'now' ? btn('심판 받기', () => { if (r.offer) { pickCompanion(r, null); app.save(); } void app.beginBlind(oath); }, 'btn primary') : null,
    );
  });
  // 업경 앞 맹세: 지금 받을 심판 바로 밑에 붙인다
  let oath: HandType | null = null;
  const offers = oathOffers(r.seed, r.ante, r.blind);
  const oathNote = h('p', { class: 'oath-rule' });
  const oathBtns = offers.map(t => {
    const d = OATH_BY_TYPE[t]!;
    const b = h('button', { class: 'oath-opt', 'aria-pressed': 'false', onclick: () => {
      oath = oath === t ? null : t;
      sound.play(oath ? 'stamp' : 'ui-tap', { gain: 0.6 });
      drawOath();
    } }, h('b', {}, HAND_NAME[t]), h('span', {}, `덕 ×${d.mult} · +${d.coins}냥`));
    return { t, b };
  });
  const drawOath = () => {
    for (const { t, b } of oathBtns) {
      b.classList.toggle('on', oath === t);
      b.setAttribute('aria-pressed', String(oath === t));
    }
    oathNote.textContent = oath
      ? `${iga(HAND_NAME[oath])} 들어간 손만 낸다. 다른 손을 한 번이라도 내면 맹세가 깨지고 업보가 ${OATH_BREAK}배가 된다.`
      : '맹세한 족보가 들어간 손은 덕이 곱해지고, 지킨 채로 통과하면 노잣돈을 더 받는다. 안 해도 된다.';
  };
  drawOath();
  const oathBox = h('div', { class: 'oath-box' },
    h('div', { class: 'oath-head' }, '업경 앞 맹세'),
    h('div', { class: 'oath-opts' }, ...oathBtns.map(x => x.b)),
    oathNote,
  );
  rows.splice(r.blind + 1, 0, oathBox);
  // 길동무 (단골 혜택): 첫 심판 전에 귀신 하나를 데리고 간다
  if (r.offer?.length) rows.splice(r.blind + 1, 0, companionBox(app));
  const el = h('div', { class: 'blind-screen' },
    h('div', { class: 'bs-head' },
      h('div', {}, h('div', { class: 'ante' }, ANTE_NAME[r.ante - 1]), h('div', { class: 'day' }, r.ante < 8 ? `저승 ${ANTE_DAY[r.ante - 1]}` : '환생 심판')),
      h('div', { class: 'money' }, `${r.money}냥`),
    ),
    ghostRow(app, false),
    h('div', { class: 'blinds' }, ...rows),
    h('div', { class: 'bs-foot' }, btn('메인으로', () => app.goMenu(), 'btn small ghost-btn'), h('span', { class: 'seed' }, `시드 ${r.seed}`)),
  );
  app.mount(el, 'blind-wrap');
}

function companionBox(app: App): HTMLDivElement {
  const r = app.run!;
  const box = h('div', { class: 'oath-box comp-box' },
    h('div', { class: 'oath-head' }, '길동무 · 하나만 데리고 간다'),
    h('div', { class: 'comp-opts' }, ...r.offer!.map(id => {
      const def = JOKER_BY_ID[id];
      return h('button', { class: 'comp-opt', 'aria-label': `${def.name} 데리고 가기`, onclick: () => {
        openSheet({
          title: def.name, sub: `“${def.line}”`, art: ghostSvg(id), body: [def.desc],
          actions: [{ label: '데리고 간다', primary: true, onClick: () => {
            if (!pickCompanion(r, id)) return;
            app.save();
            sound.play('gong', { gain: 0.5 });
            closeSheet();
            renderBlind(app);
          } }],
        });
      } }, h('span', { html: ghostSvg(id) }), h('b', {}, def.tag ?? def.name));
    })),
    h('p', { class: 'oath-rule' }, '눌러서 설명을 보고 고른다. 안 고르고 심판을 받으면 혼자 간다.'),
  );
  return box;
}

// ---------- 판결문 ----------
export function renderResult(app: App) {
  const res = app.lastResult!;
  const r = res.run;
  const mostHand = HAND_TYPES.reduce((a, b) => (r.stats.handCounts[b] > r.stats.handCounts[a] ? b : a), 'high');
  const best = r.stats.bestHandCards;
  // 진 판이면, 떨어진 심판에서 가장 아까웠던 손
  const miss = res.won ? null : currentReview(r)?.miss ?? null;
  const el = h('div', { class: 'verdict' + (res.won ? ' won' : ' lost') },
    h('div', { class: 'scroll' + (res.hyang.length ? ' has-hyang' : '') },
      h('div', { class: 'v-kind' }, '판 결 문'),
      h('h1', {}, res.won ? '환생' : '지옥행'),
      h('p', { class: 'v-sub' }, res.won ? '윤금례, 노인정에서 깨어남' : `${ANTE_NAME[r.ante - 1]} ${BLIND_NAME[r.blind]}에서 떨어짐`),
      r.daily ? h('p', { class: 'v-daily' }, `오늘의 심판 · ${r.daily}`) : null,
      h('dl', {},
        h('dt', {}, '최고 한 손'), h('dd', {}, r.stats.bestHandType ? `${fmt(r.stats.bestHand)} · ${HAND_NAME[r.stats.bestHandType]}` : '없음'),
        h('dt', {}, '많이 낸 족보'), h('dd', {}, r.stats.hands ? `${HAND_NAME[mostHand]} ${r.stats.handCounts[mostHand]}번` : '없음'),
        ...(miss ? [h('dt', {}, '아까운 한 수'), h('dd', { class: 'v-miss' }, missSummary(miss))] : []),
        h('dt', {}, '데리고 다닌 귀신'), h('dd', {}, r.stats.boughtJokers.length ? [...new Set(r.stats.boughtJokers)].map(id => JOKER_BY_ID[id].name).join(', ') : '없음'),
        h('dt', {}, '시드'), h('dd', {}, r.seed, ' ', h('button', { class: 'btn tiny', onclick: async () => { try { await navigator.clipboard.writeText(r.seed); void toast('시드를 복사했다'); } catch { void toast(r.seed); } } }, '복사')),
      ),
      best.length ? h('div', { class: 'v-cards' }, ...best.map(c => h('div', { class: 'mini-card', html: cardFaceSvg(c) }))) : null,
      res.hyang.length ? h('div', { class: 'v-hyang' },
        ...res.hyang.map(l => h('div', {}, h('span', {}, l.label), h('b', {}, `향 +${l.amount}`))),
        h('div', {}, h('span', {}, '단골 주막에 쌓인 향'), h('b', {}, `${app.meta.hyang}`)),
      ) : null,
      h('div', { class: 'v-seal' }, res.won ? '轉' : '獄'),
    ),
    h('div', { class: 'v-btns' },
      btn('서류 다시 접수', () => void app.startRun(), 'btn primary big'),
      btn('메인으로', () => app.goMenu()),
    ),
  );
  app.mount(el, 'verdict-wrap');
}

// ---------- 설정 ----------
export function renderSettings(app: App, back: () => void) {
  const s = app.settings;
  const vol = h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: s.volume, 'aria-label': '효과음 크기' }) as HTMLInputElement;
  vol.addEventListener('input', () => { s.volume = Number(vol.value); app.saveSettings(); });
  vol.addEventListener('change', () => sound.play('tick'));
  const seg = <T extends string | number | boolean>(label: string, opts: [T, string][], get: () => T, set: (v: T) => void) => {
    const wrap = h('div', { class: 'seg' });
    const draw = () => {
      wrap.replaceChildren(...opts.map(([v, t]) => h('button', { class: 'seg-btn' + (get() === v ? ' on' : ''), onclick: () => { tap(); set(v); app.saveSettings(); draw(); } }, t)));
    };
    draw();
    return h('div', { class: 'set-row' }, h('label', {}, label), wrap);
  };
  const el = h('div', { class: 'settings' },
    h('h2', {}, '설정'),
    h('div', { class: 'set-row' }, h('label', {}, '효과음'), vol),
    seg('계산 속도', [[1, '보통'], [2, '빠르게'], [3, '아주 빠르게']], () => s.speed, v => { s.speed = v as 1 | 2 | 3; }),
    seg('화면 흔들림', [[true, '켬'], [false, '끔']], () => s.shake, v => { s.shake = v as boolean; }),
    seg('손패 정렬', [['rank', '숫자순'], ['suit', '무늬순']], () => s.sort, v => { s.sort = v as 'rank' | 'suit'; }),
    h('div', { class: 'danger' },
      btn('기록 지우기', async () => {
        if (await confirmDialog('판 수, 도감, 본 장면, 단골 주막의 향과 혜택을 모두 지울까?', '지우기')) {
          clearStats();
          clearMeta();
          app.stats = loadStats();
          app.meta = loadMeta();
          void toast('기록을 지웠다');
        }
      }, 'btn small'),
      app.run ? btn('이번 판 포기', async () => {
        if (await confirmDialog('이번 판을 포기하고 메인으로 갈까?', '포기')) app.abandonRun();
      }, 'btn small') : null,
    ),
    btn('돌아가기', back, 'btn primary'),
    h('p', { class: 'muted' }, '효과음은 녹음 파일이 없으면 합성음으로 나온다.'),
  );
  app.mount(el, 'settings-wrap');
}

// ---------- 기록 ----------
export function renderRecords(app: App) {
  const st = app.stats;
  const grid = h('div', { class: 'dex' }, ...JOKERS.map(j => {
    const seen = st.seenGhosts.includes(j.id);
    const cell = h('div', { class: 'dex-cell' + (seen ? '' : ' unseen'), html: ghostSvg(j.id) });
    cell.append(h('div', { class: 'gname' }, seen ? j.name : '?'));
    if (seen) cell.addEventListener('click', () => {
      tap();
      openSheet({ title: j.name, sub: `“${j.line}”`, art: ghostSvg(j.id), body: [j.desc, h('p', { class: 'muted' }, `${{ common: '흔함', uncommon: '드묾', rare: '전설' }[j.rarity]} · ${j.price}냥`)] });
    });
    return cell;
  }));
  const scenes: [string, string, () => void][] = [
    ['opening', '오프닝', () => void app.scene(OPENING.lines, OPENING.bg)],
    ['reveal', '주막 주인', () => void app.scene(REVEAL_FULL, 'inn')],
    ['ending', '환생', () => void app.scene(ENDING.lines, ENDING.bg)],
  ];
  const el = h('div', { class: 'records' },
    h('h2', {}, '기록'),
    h('dl', { class: 'rec-stats' },
      h('dt', {}, '죽은 횟수'), h('dd', {}, String(st.runs)),
      h('dt', {}, '환생'), h('dd', {}, String(st.wins)),
      h('dt', {}, '가장 멀리 간 곳'), h('dd', {}, st.bestAnte === 0 ? '없음' : st.bestAnte > 8 ? '환생' : ANTE_NAME[st.bestAnte - 1]),
      h('dt', {}, '최고 한 손 공덕'), h('dd', {}, fmt(st.bestHand)),
    ),
    h('h3', {}, `귀신 도감 ${st.seenGhosts.length}/30`),
    grid,
    h('h3', {}, '장면 다시 보기'),
    h('div', { class: 'scene-list' }, ...scenes.map(([id, label, fn]) =>
      st.seenScenes.includes(id) ? btn(label, () => { closeSheet(); fn(); }, 'btn small') : h('button', { class: 'btn small', disabled: true }, '???'))),
    btn('돌아가기', () => app.goMenu(), 'btn primary'),
  );
  app.mount(el, 'records-wrap');
}
