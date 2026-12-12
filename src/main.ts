import '@fontsource/song-myung/400.css';
import '@fontsource/gowun-dodum/400.css';
import './style.css';
import { App } from './ui/app';

const root = document.getElementById('app')!;
const app = new App(root);
app.goMenu();

// iOS 사파리: 핀치 확대 막기 (두 번 탭 확대는 CSS touch-action으로 막는다)
document.addEventListener('gesturestart', e => e.preventDefault());

// 테스트에서 상태를 들여다보기 위한 손잡이
(window as unknown as { __app: App }).__app = app;
