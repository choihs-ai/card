import type { Line } from '../story/script';
import { NAMES } from '../story/script';
import { backdropSvg, speakerSvg, type Backdrop } from '../art/figures';
import { h, sleep } from './dom';
import { sound } from '../audio/sound';

export interface PlayOpts {
  bg: Backdrop;
  seen: boolean;
  vars?: Record<string, string>;
}

// 대화 장면 재생. 끝나거나 건너뛰면 resolve.
export function playScene(lines: Line[], opts: PlayOpts): Promise<void> {
  if (lines.length === 0) return Promise.resolve();
  return new Promise(resolve => {
    const app = document.getElementById('app')!;
    const bg = h('div', { class: 'scene-bg' });
    const fig = h('div', { class: 'scene-fig' });
    const name = h('div', { class: 'scene-name' });
    const text = h('div', { class: 'scene-text' });
    const stage = h('div', { class: 'scene-stage' });
    const box = h('div', { class: 'scene-box' }, name, text, h('div', { class: 'scene-next' }, '▼'));
    const skip = h('button', { class: 'scene-skip' + (opts.seen ? ' big' : '') }, '건너뛰기');
    const root = h('div', { class: 'scene' }, bg, fig, stage, box, skip);
    app.append(root);

    let i = -1;
    let typing = false;
    let full = '';
    let timer = 0;
    let curBg: Backdrop | null = null;
    let done = false;

    const finish = () => {
      if (done) return;
      done = true;
      clearInterval(timer);
      root.classList.add('out');
      setTimeout(() => { root.remove(); resolve(); }, 220);
    };

    const sub = (s: string) => s.replace(/\{(\w+)\}/g, (_, k) => opts.vars?.[k] ?? '');

    const setBg = (b: Backdrop) => {
      if (b === curBg) return;
      curBg = b;
      bg.innerHTML = backdropSvg(b);
      root.dataset.bg = b;
    };

    const next = () => {
      if (typing) {
        clearInterval(timer);
        typing = false;
        text.textContent = full;
        return;
      }
      i++;
      if (i >= lines.length) { finish(); return; }
      const ln = lines[i];
      if (ln.bg) setBg(ln.bg);
      full = sub(ln.text);
      if (ln.stage) {
        box.classList.add('hidden');
        fig.classList.add('dim');
        stage.textContent = full;
        stage.classList.remove('show');
        void stage.offsetWidth;
        stage.classList.add('show');
        if (ln.bg === 'black') fig.innerHTML = '';
        clearTimeout(timer);
        timer = window.setTimeout(() => { if (!done && i < lines.length && lines[i] === ln) next(); }, 1700);
        return;
      }
      stage.classList.remove('show');
      box.classList.remove('hidden');
      fig.classList.remove('dim');
      const who = ln.who;
      fig.innerHTML = speakerSvg(who, ln.expr ?? 'normal');
      fig.className = 'scene-fig ' + (who === 'geumrye' || who === 'sunja' ? 'left' : 'right');
      name.textContent = NAMES[who] ?? '';
      text.textContent = '';
      typing = true;
      let k = 0;
      clearInterval(timer);
      timer = window.setInterval(() => {
        k++;
        text.textContent = full.slice(0, k);
        if (k % 3 === 0) sound.play('ui-tap', { gain: 0.25 });
        if (k >= full.length) { clearInterval(timer); typing = false; }
      }, 25);
    };

    setBg(opts.bg);
    root.addEventListener('click', e => {
      if (e.target === skip) return;
      next();
    });
    skip.addEventListener('click', e => { e.stopPropagation(); sound.play('ui-tap'); finish(); });
    void sleep(30).then(next);
  });
}
