import '@fontsource/song-myung/400.css';
import '@fontsource/gowun-dodum/400.css';
import './style.css';
import { App } from './ui/app';

const root = document.getElementById('app')!;
const app = new App(root);
app.goMenu();

// iOS 사파리: 핀치 확대 막기 (두 번 탭 확대는 CSS touch-action으로 막는다)
document.addEventListener('gesturestart', e => e.preventDefault());

// 자동 시험에서만 상태를 들여다보는 손잡이 (주소에 ?e2e 를 붙였을 때)
if (import.meta.env.DEV || new URLSearchParams(location.search).has('e2e')) (window as unknown as { __app: App }).__app = app;
