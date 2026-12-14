// 아이폰 크기 화면에서 한 판의 흐름을 따라가 본다.
// 사용: npm run build && node tests/e2e/flow.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const PORT = 4179;
const BASE = `http://localhost:${PORT}/card/?e2e`;
const SHOTS = new URL('./shots/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((res, rej) => {
  server.stdout.on('data', d => { if (String(d).includes('localhost')) res(); });
  server.on('exit', c => rej(new Error('preview exited ' + c)));
  setTimeout(() => rej(new Error('preview timeout')), 15000);
});

const results = [];
const check = (name, ok, info = '') => { results.push({ name, ok, info }); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info ? ' — ' + info : ''}`); };

// 보이는 글자 중 11px보다 작은 것 (SVG 안 글자는 그림이라 뺀다)
const tinyText = page => page.$$eval('body *', els => els.filter(e => {
  if (e.closest('svg')) return false;
  if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return false;
  const r = e.getBoundingClientRect();
  if (!r.width || !r.height) return false;
  return parseFloat(getComputedStyle(e).fontSize) < 11;
}).map(e => `${e.className || e.tagName}:${getComputedStyle(e).fontSize}`));


// 누를 수 있는 것의 가운데를 누르면 그것이 눌리는가 (다른 것에 가려지지 않았나)
const covered = page => page.$$eval('button, .ghost:not(.empty), .item:not(.empty), .ware, .pack, .deck-btn, .deck-chip', els => els.filter(e => {
  const r = e.getBoundingClientRect();
  if (!r.width || !r.height || getComputedStyle(e).visibility === 'hidden' || e.closest('.sold')) return false;
  const x = r.x + r.width / 2, y = r.y + r.height / 2;
  if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false;
  const hit = document.elementFromPoint(x, y);
  return !(hit && (e === hit || e.contains(hit)));
}).map(e => `${e.className}(${(e.textContent || '').trim().slice(0, 8)}) ← ${document.elementFromPoint(e.getBoundingClientRect().x + e.getBoundingClientRect().width / 2, e.getBoundingClientRect().y + e.getBoundingClientRect().height / 2)?.className}`));

const sizes = [
  ['iPhone SE 2·3세대 (375×667)', { ...devices['iPhone 8'] }],
  ['iPhone 13', { ...devices['iPhone 13'] }],
  ['iPhone 14 Pro Max', { ...devices['iPhone 14 Pro Max'] }],
];

const browser = await chromium.launch();
try {
  for (const [label, dev] of sizes) {
    const ctx = await browser.newContext({ ...dev, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const tag = label.replace(/ /g, '');
    await page.goto(BASE);
    await page.waitForTimeout(300);
    await page.getByRole('button', { name: '시드로 시작' }).tap();
    await page.waitForTimeout(400);
    await page.locator('.seed-input').fill('GEUMRYE7');
    await page.getByRole('button', { name: '시작', exact: true }).tap();
    await page.waitForSelector('.scene');
    await page.screenshot({ path: SHOTS + tag + '-1-opening.png' });
    await page.locator('.scene-skip').tap();
    await page.waitForSelector('.blind-screen');
    await page.screenshot({ path: SHOTS + tag + '-2-blind.png' });
    await page.getByRole('button', { name: '심판 받기' }).tap();
    await page.waitForSelector('.game');
    await page.waitForTimeout(1200);
    await page.screenshot({ path: SHOTS + tag + '-3-game.png' });

    const vw = page.viewportSize().width;
    const vh = page.viewportSize().height;
    const boxes = await page.$$eval('.table .card', els => els.map(e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, r: r.right, b: r.bottom }; }));
    check(`${label}: 손패 8장`, boxes.length === 8, String(boxes.length));
    check(`${label}: 손패가 화면 안`, boxes.every(b => b.x >= 0 && b.r <= vw && b.b <= vh), JSON.stringify(boxes.map(b => [Math.round(b.x), Math.round(b.r)])));
    // 회전 때문에 왼쪽 끝보다 중심 간격이 실제 손가락이 닿는 폭에 가깝다
    const xs = boxes.map(b => b.x + b.w / 2).sort((a, b) => a - b);
    const minStep = Math.min(...xs.slice(1).map((x, i) => x - xs[i]));
    check(`${label}: 카드 간격(터치 폭) ≥ 44px`, minStep >= 44, `${minStep.toFixed(1)}px, 카드 폭 ${boxes[0].w.toFixed(0)}px`);
    const smallButtons = await page.$$eval('.game button', els => els.filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.height < 44 || r.width < 44); }).map(e => e.textContent));
    check(`${label}: 버튼 44px 이상`, smallButtons.length === 0, smallButtons.join(','));
    const overflow = await page.$eval('.game', g => { const c = g.querySelector('.controls').getBoundingClientRect(); return c.bottom <= window.innerHeight + 0.5; });
    check(`${label}: 조작 버튼이 화면 안`, overflow);
    const tinyGame = await tinyText(page);
    check(`${label}: 게임판 글자 11px 이상`, tinyGame.length === 0, tinyGame.slice(0, 5).join(', '));
    const covG = await covered(page);
    check(`${label}: 게임판 단추가 가려지지 않음`, covG.length === 0, covG.slice(0, 4).join(', '));
    // 손패 카드: 들린 카드도 원래 자리를 다시 누르면 내려온다, 카드 바로 아래 틈을 눌러도 카드
    {
      const c = page.locator('.table .card').nth(3);
      const b0 = await c.boundingBox();
      const px = b0.x + 10, py = b0.y + b0.height - 6;
      await page.touchscreen.tap(px, py);
      await page.waitForTimeout(450);
      const up = await c.evaluate(e => e.classList.contains('selected'));
      await page.touchscreen.tap(px, py);
      await page.waitForTimeout(450);
      const down = await c.evaluate(e => !e.classList.contains('selected'));
      await page.touchscreen.tap(px, b0.y + b0.height + 4);
      await page.waitForTimeout(450);
      const gap = await c.evaluate(e => e.classList.contains('selected'));
      await page.touchscreen.tap(px, b0.y + b0.height - 6);
      await page.waitForTimeout(450);
      const sortGap = await page.evaluate(() => { const s = document.querySelector('.controls .btn.small').getBoundingClientRect(); const cs = [...document.querySelectorAll('.table .card .hit')].map(h => h.getBoundingClientRect().bottom); return Math.round(s.top - Math.max(...cs)); });
      check(`${label}: 들린 카드 같은 자리 다시 누르면 내려옴`, up && down, `${up}/${down}`);
      check(`${label}: 카드 바로 아래 틈도 그 카드`, gap);
      check(`${label}: 카드 터치 자리와 정렬 단추 사이 틈`, sortGap >= 0, `${sortGap}px`);
    }

    // 카드 5장 고르기 → 들림 확인
    const cards = page.locator('.table .card');
    const y0 = (await cards.nth(0).boundingBox()).y;
    for (let i = 0; i < 5; i++) await cards.nth(i).tap();
    await page.waitForTimeout(350);
    const y1 = (await cards.nth(0).boundingBox()).y;
    check(`${label}: 고른 카드가 들린다`, y1 < y0 - 8, `${y0.toFixed(0)} → ${y1.toFixed(0)}`);
    await cards.nth(5).tap();
    await page.waitForTimeout(200);
    const sel = await page.$$eval('.table .card.selected', e => e.length);
    check(`${label}: 6장째는 안 골라진다`, sel === 5, String(sel));
    // 끌어서 순서 바꾸기
    await cards.nth(0).tap(); // 하나 풀기
    const before = await page.evaluate(() => window.__app.run.hand.join(','));
    const b7 = await cards.nth(7).boundingBox();
    const b2 = await cards.nth(2).boundingBox();
    await page.mouse.move(b7.x + b7.width / 2, b7.y + 20);
    await page.mouse.down();
    for (let k = 1; k <= 10; k++) await page.mouse.move(b7.x + b7.width / 2 + (b2.x - b7.x) * k / 10, b7.y + 20);
    await page.mouse.up();
    await page.waitForTimeout(400);
    const after = await page.evaluate(() => window.__app.run.hand.join(','));
    check(`${label}: 끌어서 손패 순서 바꾸기`, before !== after);

    // 내기
    const score0 = await page.evaluate(() => window.__app.run.roundScore);
    await page.locator('.btn.play').tap();
    await page.waitForTimeout(500);
    await page.screenshot({ path: SHOTS + tag + '-4-scoring.png' });
    await page.waitForFunction(() => !document.querySelector('.game.busy'), null, { timeout: 15000 });
    const score1 = await page.evaluate(() => window.__app.run.roundScore);
    check(`${label}: 내면 공덕이 오른다`, score1 > score0, `${score0} → ${score1}`);
    const handLen = await page.$$eval('.table .card', e => e.length);
    check(`${label}: 낸 만큼 다시 뽑아 8장`, handLen === 8, String(handLen));

    // 버리기
    await cards.nth(0).tap();
    await cards.nth(1).tap();
    await page.locator('.btn.discard').tap();
    await page.waitForFunction(() => !document.querySelector('.game.busy'), null, { timeout: 8000 });
    const dl = await page.evaluate(() => window.__app.run.discardsLeft);
    check(`${label}: 버리기 횟수 줄어듦`, dl === 2, String(dl));

    // 통과시키기: 업보를 낮춰서 다음 내기로 통과
    await page.evaluate(() => { window.__app.run.target = window.__app.run.roundScore + 1; });
    for (let i = 0; i < 2; i++) await cards.nth(i).tap();
    await page.locator('.btn.play').tap();
    await page.waitForSelector('.ledger', { timeout: 20000 });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: SHOTS + tag + '-5-ledger.png' });
    const money = await page.evaluate(() => window.__app.run.money);
    check(`${label}: 정산 후 노잣돈`, money > 4, String(money));
    await page.getByRole('button', { name: '저승 주막으로' }).tap();
    await page.waitForSelector('.shop');
    await page.waitForTimeout(300);
    await page.screenshot({ path: SHOTS + tag + '-6-shop.png' });
    const covS = await covered(page);
    check(`${label}: 주막 단추가 가려지지 않음`, covS.length === 0, covS.slice(0, 4).join(', '));
    const tinyShop = await tinyText(page);
    check(`${label}: 주막 글자 11px 이상`, tinyShop.length === 0, tinyShop.slice(0, 5).join(', '));
    await page.locator('.deck-chip').tap();
    await page.waitForSelector('.deck-grid');
    const deckCells = await page.$$eval('.deck-cell', e => e.length);
    check(`${label}: 주막에서 덱 보기`, deckCells === 52, String(deckCells));
    await page.getByRole('button', { name: '닫기' }).tap();
    await page.waitForTimeout(300);

    // 살 수 있는 것 하나 사기
    await page.evaluate(() => { window.__app.run.money = 30; });
    await page.locator('.ware').first().tap();
    await page.waitForSelector('.sheet');
    await page.screenshot({ path: SHOTS + tag + '-7-sheet.png' });
    const buyBtn = page.locator('.sheet .btn.primary');
    if (await buyBtn.isEnabled()) await buyBtn.tap();
    await page.waitForTimeout(300);
    // 꾸러미 열기
    await page.locator('.pack').first().tap();
    await page.locator('.sheet .btn.primary').tap();
    await page.waitForSelector('.pack-overlay');
    await page.screenshot({ path: SHOTS + tag + '-8-pack.png' });
    await page.getByRole('button', { name: '그냥 닫기' }).tap();
    await page.waitForTimeout(300);

    // 저장/복원
    const snap = await page.evaluate(() => JSON.stringify({ m: window.__app.run.money, j: window.__app.run.jokers.length, s: window.__app.run.seed }));
    await page.reload();
    await page.getByRole('button', { name: '이어하기' }).tap();
    await page.waitForSelector('.shop');
    const snap2 = await page.evaluate(() => JSON.stringify({ m: window.__app.run.money, j: window.__app.run.jokers.length, s: window.__app.run.seed }));
    check(`${label}: 새로고침 후 이어하기`, snap === snap2, snap2);
    await page.getByRole('button', { name: '다음 심판으로' }).tap();
    await page.waitForSelector('.blind-screen');
    await page.screenshot({ path: SHOTS + tag + '-9-blind2.png' });

    // 지는 흐름: 남은 내기를 1로 줄이고 업보를 높게
    await page.getByRole('button', { name: '심판 받기' }).tap();
    await page.waitForSelector('.game');
    await page.waitForTimeout(900);
    await page.evaluate(() => { window.__app.run.handsLeft = 1; window.__app.run.target = 1e9; });
    await page.locator('.table .card').first().tap();
    await page.locator('.btn.play').tap();
    await page.waitForSelector('.scene', { timeout: 20000 });
    await page.locator('.scene-skip').tap();
    await page.waitForSelector('.verdict');
    await page.waitForTimeout(600);
    await page.screenshot({ path: SHOTS + tag + '-10-verdict.png' });
    check(`${label}: 지면 판결문`, true);
    const saved = await page.evaluate(() => localStorage.getItem('nojat.v1.run'));
    check(`${label}: 진 뒤 저장 지움`, saved === null);

    check(`${label}: 콘솔 오류 없음`, errors.length === 0, errors.slice(0, 3).join(' | '));
    await ctx.close();
  }

  // 이야기 흐름: 7재 대왕 심판 통과 → 반전 장면 → 주막, 환생 심판 통과 → 엔딩 → 환생 판결문
  {
    const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(BASE);
    await page.waitForTimeout(300);
    await page.getByRole('button', { name: '새 판' }).tap();
    await page.waitForSelector('.scene');
    await page.locator('.scene-skip').tap();
    await page.waitForSelector('.blind-screen');
    const skipScenes = async () => {
      for (let k = 0; k < 6; k++) {
        await page.waitForTimeout(400);
        const sk = page.locator('.scene-skip');
        if (await sk.count()) await sk.first().tap().catch(() => {});
      }
    };
    const clearBoss = async () => {
      await page.getByRole('button', { name: '심판 받기' }).tap();
      await page.waitForSelector('.scene'); // 대왕 등장
      await page.screenshot({ path: SHOTS + 'story-king.png' });
      await page.locator('.scene-skip').tap();
      await page.waitForSelector('.game');
      await page.waitForTimeout(900);
      await page.evaluate(() => { window.__app.run.target = 1; });
      for (let i = 0; i < 5; i++) await page.locator('.table .card').nth(i).tap();
      await page.locator('.btn.play').tap();
    };
    await page.evaluate(() => { const r = window.__app.run; r.ante = 7; r.blind = 2; window.__app.save(); });
    await page.getByRole('button', { name: '메인으로' }).tap();
    await page.getByRole('button', { name: '이어하기' }).tap();
    await page.waitForSelector('.blind-screen');
    await clearBoss();
    await page.waitForSelector('.scene', { timeout: 20000 }); // 대왕 통과 대사
    await page.locator('.scene-skip').tap();
    await page.waitForSelector('.ledger');
    await page.getByRole('button', { name: '저승 주막으로' }).tap();
    await page.waitForSelector('.scene');
    await page.waitForTimeout(500);
    await page.screenshot({ path: SHOTS + 'story-reveal.png' });
    const revealBg = await page.$eval('.scene', e => e.dataset.bg);
    check('반전 장면이 주막에서 나온다', revealBg === 'inn', revealBg);
    await page.locator('.scene-skip').tap();
    await page.waitForSelector('.shop');
    const revealSeen = await page.evaluate(() => window.__app.stats.revealSeen);
    check('반전을 봤다고 기록', revealSeen === true);
    await page.getByRole('button', { name: '다음 심판으로' }).tap();
    await page.waitForSelector('.blind-screen');
    await page.evaluate(() => { const r = window.__app.run; r.blind = 2; window.__app.save(); });
    await page.getByRole('button', { name: '메인으로' }).tap();
    await page.getByRole('button', { name: '이어하기' }).tap();
    await page.waitForSelector('.blind-screen');
    await clearBoss();
    const oldman = await page.$$eval('.ghost.oldman', e => e.length);
    check('환생 심판에 영감 칸', oldman === 1, String(oldman));
    await page.waitForSelector('.scene', { timeout: 20000 });
    await skipScenes();
    await page.waitForSelector('.verdict.won', { timeout: 20000 });
    await page.screenshot({ path: SHOTS + 'story-won.png' });
    const wins = await page.evaluate(() => window.__app.stats.wins);
    check('환생하면 판결문과 승리 기록', wins === 1, String(wins));
    check('이야기 흐름 콘솔 오류 없음', errors.length === 0, errors.slice(0, 3).join(' | '));
    await ctx.close();
  }

  // 이어하기: 정산 장부·지옥행 장면·엔딩 도중에 앱을 닫았다가 다시 열기
  {
    const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    const reopen = async () => {
      await page.reload();
      await page.getByRole('button', { name: '이어하기' }).tap();
    };
    const playOne = async (n = 1) => {
      await page.waitForSelector('.game');
      await page.waitForTimeout(900);
      for (let i = 0; i < n; i++) await page.locator('.table .card').nth(i).tap();
      await page.locator('.btn.play').tap();
    };
    await page.goto(BASE);
    await page.waitForTimeout(300);
    await page.getByRole('button', { name: '새 판' }).tap();
    await page.waitForSelector('.scene');
    await page.locator('.scene-skip').tap();
    await page.getByRole('button', { name: '심판 받기' }).tap();
    await page.waitForSelector('.game');
    await page.evaluate(() => { window.__app.run.target = 1; });
    await playOne();
    await page.waitForSelector('.ledger', { timeout: 20000 });
    const m1 = await page.evaluate(() => window.__app.run.money);
    await reopen();
    await page.waitForSelector('.ledger', { timeout: 8000 }).catch(() => {});
    check('정산 도중 닫아도 장부가 다시 나온다', await page.locator('.ledger').count() === 1);
    await page.getByRole('button', { name: '저승 주막으로' }).tap();
    await page.waitForSelector('.shop');
    const m2 = await page.evaluate(() => window.__app.run.money);
    check('다시 열어도 노잣돈을 두 번 받지 않는다', m1 === m2, `${m1} → ${m2}`);
    const pend = await page.evaluate(() => JSON.parse(localStorage.getItem('nojat.v1.run')).uiPending ?? null);
    check('주막에 들어가면 미뤄 둔 연출 표시가 지워진다', pend === null, String(pend));

    // 지옥행 장면 도중에 닫기
    await page.getByRole('button', { name: '다음 심판으로' }).tap();
    await page.getByRole('button', { name: '심판 받기' }).tap();
    await page.waitForSelector('.game');
    await page.evaluate(() => { window.__app.run.handsLeft = 1; window.__app.run.target = 1e9; });
    await playOne();
    await page.waitForSelector('.scene', { timeout: 20000 });
    await reopen();
    await page.waitForSelector('.scene', { timeout: 8000 }).catch(() => {});
    check('지옥행 장면 도중 닫아도 장면부터 다시', await page.locator('.scene').count() === 1);
    await page.locator('.scene-skip').tap();
    await page.waitForSelector('.verdict', { timeout: 8000 });
    const lostSaved = await page.evaluate(() => localStorage.getItem('nojat.v1.run'));
    check('판결문이 나오면 진행 저장이 지워진다', lostSaved === null);

    // 엔딩 도중에 닫기
    await page.getByRole('button', { name: '메인으로' }).tap().catch(() => {});
    await page.goto(BASE);
    await page.getByRole('button', { name: '새 판' }).tap();
    await page.waitForSelector('.scene');
    await page.locator('.scene-skip').tap();
    await page.waitForSelector('.blind-screen');
    await page.evaluate(() => { const r = window.__app.run; r.ante = 8; r.blind = 2; window.__app.save(); });
    await reopen();
    await page.getByRole('button', { name: '심판 받기' }).tap();
    await page.waitForSelector('.scene');
    await page.locator('.scene-skip').tap();
    await page.waitForSelector('.game');
    await page.evaluate(() => { window.__app.run.target = 1; });
    await playOne(5);
    await page.waitForSelector('.scene', { timeout: 20000 });
    const wins0 = await page.evaluate(() => window.__app.stats.wins);
    await reopen();
    await page.waitForSelector('.scene', { timeout: 8000 }).catch(() => {});
    const endBg = await page.$eval('.scene', e => e.dataset.bg).catch(() => '');
    check('엔딩 도중 닫아도 엔딩부터 다시', !!endBg, endBg);
    for (let k = 0; k < 4; k++) {
      await page.waitForTimeout(400);
      const sk = page.locator('.scene-skip');
      if (await sk.count()) await sk.first().tap().catch(() => {});
    }
    await page.waitForSelector('.verdict.won', { timeout: 10000 });
    const wins1 = await page.evaluate(() => window.__app.stats.wins);
    check('환생은 한 번만 기록된다', wins1 === wins0 + 1, `${wins0} → ${wins1}`);

    // 이전 버전 저장은 지우고 알려 준다
    await page.evaluate(() => localStorage.setItem('nojat.v1.run', JSON.stringify({ version: 1, phase: 'round' })));
    await page.reload();
    await page.waitForTimeout(500);
    const oldGone = await page.evaluate(() => localStorage.getItem('nojat.v1.run'));
    const contBtn = await page.getByRole('button', { name: '이어하기' }).count();
    check('이전 버전 판은 지우고 이어하기를 숨긴다', oldGone === null && contBtn === 0, `${oldGone} / ${contBtn}`);
    check('이어하기 흐름 콘솔 오류 없음', errors.length === 0, errors.slice(0, 3).join(' | '));
    await ctx.close();
  }

  // 업경 앞 맹세: 고르기 → 경고 → 깨면 업보 1.25배
  {
    const ctx = await browser.newContext({ ...devices['iPhone 8'], deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(BASE);
    await page.getByRole('button', { name: '시드로 시작' }).tap();
    await page.locator('.seed-input').fill('MAENGSED');
    await page.getByRole('button', { name: '시작', exact: true }).tap();
    await page.waitForSelector('.scene');
    await page.locator('.scene-skip').tap();
    await page.waitForSelector('.oath-box');
    const opts = await page.$$eval('.oath-opt b', e => e.map(x => x.textContent).join(','));
    check('맹세 후보 3개 (시드로 정해짐)', opts === '원페어,플러시,풀하우스', opts);
    const optSmall = await page.$$eval('.oath-opt', e => e.filter(x => x.getBoundingClientRect().height < 44).length);
    check('맹세 단추 44px 이상', optSmall === 0, String(optSmall));
    await page.locator('.oath-opt', { hasText: '원페어' }).tap();
    await page.getByRole('button', { name: '심판 받기' }).tap();
    await page.waitForSelector('.game');
    const oath = await page.evaluate(() => window.__app.run.oath);
    check('맹세하고 심판에 들어간다', oath?.type === 'pair' && oath.kept === true, JSON.stringify(oath));
    await page.evaluate(() => {
      const r = window.__app.run;
      const want = [['S', 13], ['H', 13], ['D', 9], ['C', 8], ['S', 7], ['H', 5], ['D', 4], ['C', 2]];
      r.hand.forEach((id, i) => { const c = r.deck.find(c => c.id === id); c.suit = want[i][0]; c.rank = want[i][1]; delete c.enh; });
      r.target = 5000;
      window.__app.save();
    });
    await page.reload();
    await page.getByRole('button', { name: '이어하기' }).tap();
    await page.waitForSelector('.game');
    await page.waitForTimeout(900);
    await page.locator('.table .card').nth(7).tap();
    await page.waitForTimeout(200);
    const warn = await page.$eval('.oath-tag', e => e.classList.contains('warn'));
    check('맹세를 깨는 카드를 고르면 미리 경고', warn);
    await page.locator('.btn.play').tap();
    await page.waitForFunction(() => !document.querySelector('.game.busy'), null, { timeout: 15000 });
    const after = await page.evaluate(() => ({ t: window.__app.run.target, kept: window.__app.run.oath.kept }));
    check('맹세를 깨면 업보 1.25배', after.t === 6300 && after.kept === false, JSON.stringify(after));
    const broken = await page.$eval('.oath-tag', e => e.classList.contains('broken'));
    check('깨진 맹세 표시', broken);
    // 업경 들여다보기: 덱 보기 창에서 1냥 내고 덱 위 3장
    const m0 = await page.evaluate(() => window.__app.run.money);
    const top = await page.evaluate(() => window.__app.run.draw.slice(0, 3).join(','));
    await page.locator('.deck-btn').tap();
    await page.locator('.peek-btn').tap();
    await page.waitForSelector('.peek-cards');
    const peek = await page.evaluate(() => ({ m: window.__app.run.money, p: (window.__app.run.peek ?? []).join(',') }));
    const shown = await page.$$eval('.peek-cards .mini-card', e => e.length);
    check('업경 들여다보기: 1냥에 덱 위 3장', peek.m === m0 - 1 && peek.p === top && shown === 3, `${m0}→${peek.m}, ${shown}장`);
    await page.getByRole('button', { name: '닫기' }).tap();
    // 오늘의 심판: 메뉴에서 시작 → 지면 오늘 기록이 남는다
    await page.goto(BASE);
    await page.locator('.btn.daily').tap();
    await page.getByRole('button', { name: '받기' }).tap();
    await page.waitForSelector('.scene');
    const daily = await page.evaluate(() => ({ seed: window.__app.run.seed, daily: window.__app.run.daily }));
    check('오늘의 심판은 날짜 시드로 시작', /^[A-Z2-9]{8}$/.test(daily.seed) && /^\d{4}-\d{2}-\d{2}$/.test(daily.daily ?? ''), JSON.stringify(daily));
    await page.locator('.scene-skip').tap();
    await page.getByRole('button', { name: '심판 받기' }).tap();
    await page.waitForSelector('.game');
    await page.waitForTimeout(900);
    await page.evaluate(() => { window.__app.run.handsLeft = 1; window.__app.run.target = 1e9; });
    await page.locator('.table .card').first().tap();
    await page.locator('.btn.play').tap();
    await page.waitForSelector('.scene', { timeout: 20000 });
    await page.locator('.scene-skip').tap();
    await page.waitForSelector('.verdict');
    await page.getByRole('button', { name: '메인으로' }).tap();
    const sub = await page.$eval('.btn.daily small', e => e.textContent);
    check('오늘의 심판 기록이 메뉴에 남는다', sub.includes('오늘 1번') && sub.includes('초재'), sub);
    check('맹세 흐름 콘솔 오류 없음', errors.length === 0, errors.slice(0, 3).join(' | '));
    await ctx.close();
  }

  // 두 번 탭: 같은 자리를 빠르게 두 번 눌러도 한 번만 먹고, 새 화면으로 새지 않는다
  {
    const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    const dbl = async loc => {
      const b = await loc.boundingBox();
      const x = b.x + b.width / 2, y = b.y + b.height / 2;
      await page.touchscreen.tap(x, y);
      await page.waitForTimeout(90);
      await page.touchscreen.tap(x, y);
      return { x, y };
    };
    await page.goto(BASE);
    await page.waitForTimeout(300);
    await page.getByRole('button', { name: '새 판' }).tap();
    await page.waitForSelector('.scene');
    await page.locator('.scene-skip').tap();
    await page.waitForSelector('.blind-screen');
    await page.waitForTimeout(400);
    await page.getByRole('button', { name: '심판 받기' }).tap();
    await page.waitForSelector('.game');
    await page.waitForTimeout(1200);

    // 같은 단추 두 번 탭: 다시 뽑기는 한 번만
    await page.evaluate(() => { window.__app.run.target = 1; });
    await page.locator('.table .card').first().tap();
    await page.locator('.btn.play').tap();
    await page.waitForSelector('.ledger', { timeout: 20000 });
    await page.waitForTimeout(1500);
    await page.getByRole('button', { name: '저승 주막으로' }).tap();
    await page.waitForSelector('.shop');
    await page.waitForTimeout(500);
    await page.evaluate(() => { window.__app.run.money = 30; });
    const m0 = await page.evaluate(() => window.__app.run.money);
    await dbl(page.locator('.btn.reroll'));
    await page.waitForTimeout(500);
    const m1 = await page.evaluate(() => ({ money: window.__app.run.money, cost: window.__app.run.shop.reroll }));
    check('다시 뽑기 두 번 탭은 한 번만 낸다', m0 - m1.money === m1.cost - 1, `${m0} → ${m1.money}`);

    // 물건 두 번 탭: 시트가 열렸다 바로 닫히지 않는다
    await dbl(page.locator('.ware').first());
    await page.waitForTimeout(600);
    check('물건 두 번 탭에 설명 시트가 열린 채로', await page.locator('.sheet').count() === 1);
    await page.getByRole('button', { name: '닫기' }).tap();
    await page.waitForTimeout(500);

    // 주막을 나서는 단추 두 번 탭: 다음 화면의 같은 자리 단추가 눌리지 않는다
    const pt = await dbl(page.locator('.btn.next'));
    await page.waitForTimeout(1200);
    const where = await page.evaluate(({ x, y }) => ({
      blind: !!document.querySelector('.blind-screen'), game: !!document.querySelector('.game'),
      under: document.elementFromPoint(x, y)?.closest('button')?.textContent ?? '-',
    }), pt);
    check('다음 심판으로 두 번 탭이 심판 화면 단추로 새지 않음', where.blind && !where.game, JSON.stringify(where));
    check('두 번 탭 콘솔 오류 없음', errors.length === 0, errors.slice(0, 3).join(' | '));
    await ctx.close();
  }

  // 저승 장부: 향으로 단골 혜택을 사고, 길동무를 데리고 가고, 지면 향을 받는다
  {
    const ctx = await browser.newContext({ ...devices['iPhone 8'], deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(BASE);
    await page.evaluate(() => localStorage.setItem('nojat.v1.meta', JSON.stringify({ v: 1, hyang: 40, total: 40, ups: {}, unlocked: [], runs: 3, last: { won: false, ante: 1, blind: 2 }, fellAt: { 1: 2 } })));
    await page.reload();
    await page.waitForTimeout(300);
    const chip = await page.locator('.hyang-chip').textContent();
    check('메뉴에 단골 주막과 향', chip === '향 40', chip);
    await page.getByRole('button', { name: /단골 주막/ }).tap();
    await page.waitForSelector('.ledger-screen');
    await page.waitForTimeout(300);
    await page.screenshot({ path: SHOTS + 'ledger.png', fullPage: true });
    const tinyL = await tinyText(page);
    check('단골 주막 글자 11px 이상', tinyL.length === 0, tinyL.slice(0, 4).join(', '));
    const covL = await covered(page);
    check('단골 주막 단추가 가려지지 않음', covL.length === 0, covL.slice(0, 4).join(', '));
    const buy = async name => { await page.locator('.lg-up', { hasText: name }).locator('.lg-buy').tap(); await page.waitForTimeout(350); };
    await buy('길동무');
    await buy('귀신 자리');
    await page.locator('.lg-ghost').first().tap();
    await page.locator('.sheet .btn.primary').tap();
    await page.waitForTimeout(400);
    const meta = await page.evaluate(() => JSON.parse(localStorage.getItem('nojat.v1.meta')));
    check('혜택과 귀신 풀기에 향이 든다 (40 - 길동무 8 - 귀신 자리 22 - 탈 귀신 4)', meta.hyang === 6 && meta.ups.companion === 1 && meta.ups.slot === 1 && meta.unlocked.join() === 'tal', JSON.stringify({ h: meta.hyang, ups: meta.ups, un: meta.unlocked }));
    const hy = await page.locator('.lg-hyang').textContent();
    check('단골 주막의 향 표시가 줄어든다', hy === `향 ${meta.hyang}`, hy);
    await page.getByRole('button', { name: '돌아가기' }).tap();
    await page.getByRole('button', { name: '새 판' }).tap();
    await page.waitForSelector('.scene');
    await page.locator('.scene-skip').tap();
    await page.waitForSelector('.blind-screen');
    await page.waitForTimeout(400);
    const opts = await page.locator('.comp-opt').count();
    check('길동무 후보 3마리', opts === 3, String(opts));
    const compH = await page.locator('.comp-opt').first().evaluate(e => e.getBoundingClientRect().height);
    check('길동무 단추 44px 이상', compH >= 44, String(compH));
    await page.screenshot({ path: SHOTS + 'companion.png' });
    await page.locator('.comp-opt').nth(1).tap();
    await page.locator('.sheet .btn.primary').tap();
    await page.waitForTimeout(500);
    const row = await page.evaluate(() => ({ ghosts: document.querySelectorAll('.ghost-row .ghost[data-uid]').length, slots: document.querySelectorAll('.ghost-row .ghost').length, offer: window.__app.run.offer, money: window.__app.run.money }));
    check('길동무가 귀신 줄에, 칸은 6개', row.ghosts === 1 && row.slots === 6 && row.offer === null, JSON.stringify(row));
    await page.getByRole('button', { name: '심판 받기' }).tap();
    await page.waitForSelector('.game');
    await page.waitForTimeout(900);
    await page.screenshot({ path: SHOTS + 'game-6slots.png' });
    const tinyG = await tinyText(page);
    check('귀신 6칸 게임판 글자 11px 이상', tinyG.length === 0, tinyG.slice(0, 4).join(', '));
    // 일부러 진다
    await page.evaluate(() => { window.__app.run.handsLeft = 1; window.__app.run.target = 1e9; });
    await page.locator('.table .card').first().tap();
    await page.locator('.btn.play').tap();
    await page.waitForSelector('.scene', { timeout: 20000 });
    await page.locator('.scene-skip').tap();
    await page.waitForSelector('.verdict');
    await page.waitForTimeout(900);
    const vh = await page.locator('.v-hyang').innerText();
    const after = await page.evaluate(() => JSON.parse(localStorage.getItem('nojat.v1.meta')));
    check('판결문에 받은 향', vh.includes('향 +1') && after.hyang === meta.hyang + 1 && after.runs === 4, `${vh.replace(/\n/g, ' ')} / ${after.hyang}`);
    await page.screenshot({ path: SHOTS + 'verdict-hyang.png', fullPage: true });
    const ov = await page.evaluate(() => { const a = document.querySelector('.v-seal').getBoundingClientRect(), b = document.querySelector('.v-hyang').getBoundingClientRect(); return a.top < b.bottom && b.top < a.bottom && a.left < b.right && b.left < a.right; });
    check('판결문 도장이 향 줄을 가리지 않음', !ov);
    check('저승 장부 콘솔 오류 없음', errors.length === 0, errors.slice(0, 3).join(' | '));
    await ctx.close();
  }
} catch (e) {
  check('흐름 끝까지', false, String(e).slice(0, 400));
  for (const c of browser.contexts()) for (const p of c.pages()) await p.screenshot({ path: SHOTS + 'fail.png' }).catch(() => {});
} finally {
  await browser.close();
  server.kill();
}
const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} 통과`);
process.exit(failed.length ? 1 : 0);
