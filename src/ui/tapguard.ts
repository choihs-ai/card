// 두 번 탭 막이.
// 1) 같은 단추를 빠르게 두 번 누르면 두 번째는 버린다 (돈 두 번 내기, 대사 건너뛰기 방지).
// 2) 탭으로 화면·시트·덮개가 바뀌었을 때, 같은 자리에 바로 이어 떨어진 탭은 버린다. 앞 화면에서 두 번 누른 손가락이
//    새 화면의 단추를 대신 눌러 버리는 일을 막는다.
// 3) iOS 사파리에서 두 번 탭 확대를 막는다. CSS touch-action 이 먹지 않는 판도 있어서
//    빠른 두 번째 터치는 기본 동작을 막고 클릭만 직접 보낸다.

const SAME_MS = 320;
const LAYER_MS = 380; // 첫 탭을 누른 때부터 잰다

let lastEl: Element | null = null;
let lastAt = 0;
let layerAt = -1e9;
// 화면이 바뀌기 직전에 눌린 자리. 두 번 탭은 같은 자리에 떨어진다.
let downX = -999, downY = -999, downAt = -1e9;
let layerX = -999, layerY = -999;
const NEAR = 48;

const LAYER = /(^|\s)(screen|sheet|pack-overlay|scene|result-wrap|overlay)(\s|$)/;

function isLayer(n: Node, parent: Node): boolean {
  if (!(n instanceof Element)) return false;
  const cls = n.getAttribute('class') ?? '';
  if (/(^|\s)toast(\s|$)/.test(cls)) return false; // 알림은 탭을 가리지 않는다
  if (parent instanceof Element && (parent.id === 'app' || parent.classList.contains('screen'))) return true;
  return LAYER.test(cls);
}

function target(e: Event): Element | null {
  const t = e.target;
  if (!(t instanceof Element)) return null;
  return t.closest('button, [role=button], .card, .ghost, .item, .shop-item, .pack, label, input, select') ?? t;
}

export function installTapGuard(root: HTMLElement, now: () => number = () => performance.now()) {
  // 손가락이 막 누른 자리에서 화면이 바뀌었을 때만 따진다
  const markLayer = () => {
    if (now() - downAt > 1000) return;
    layerAt = downAt; layerX = downX; layerY = downY;
  };
  const nearLayer = (x: number, y: number) => now() - layerAt < LAYER_MS && Math.hypot(x - layerX, y - layerY) < NEAR;
  let swallowNextClick = false;

  new MutationObserver(list => {
    for (const m of list) {
      for (const n of [...m.addedNodes, ...m.removedNodes]) if (isLayer(n, m.target)) { markLayer(); return; }
    }
  }).observe(root, { childList: true, subtree: true });

  const swallow = (e: Event) => { e.stopImmediatePropagation(); e.preventDefault(); };

  document.addEventListener('click', e => {
    const t = now();
    const el = target(e);
    if (swallowNextClick) { swallowNextClick = false; return swallow(e); }
    if (el && el === lastEl && t - lastAt < SAME_MS) return swallow(e);
    lastEl = el; lastAt = t;
  }, true);

  // 카드는 click 이 아니라 pointer 로 움직인다: 새 화면이 막 떴을 때 눌린 것은 버린다
  document.addEventListener('pointerdown', e => {
    swallowNextClick = false;
    if (nearLayer(e.clientX, e.clientY)) { swallowNextClick = true; swallow(e); return; }
    downX = e.clientX; downY = e.clientY; downAt = now();
  }, true);

  document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });

  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!ios) return;
  let lastTouch = 0;
  document.addEventListener('touchend', e => {
    const t = now();
    const quick = t - lastTouch < 350;
    lastTouch = t;
    if (!quick || e.touches.length > 0 || e.changedTouches.length !== 1) return;
    const el = e.target instanceof Element ? e.target : null;
    // 카드·귀신은 touch-action:none 이라 확대가 없고, 끌기도 쓰므로 그대로 둔다
    if (!el || el.closest('input, textarea, select, .card, .ghost')) return;
    // 기본 동작(확대)을 막으면 클릭도 사라지므로 직접 보낸다
    e.preventDefault();
    const p = e.changedTouches[0];
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: p.clientX, clientY: p.clientY }));
  }, { passive: false });
}
