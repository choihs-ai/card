import type { Card, Enh, Suit } from '../core/types';
import { rankLabel } from '../core/cards';
import { INK, PAPER, RED } from './palette';

// 무늬 기호. 20x20 상자 기준, 붓으로 그은 듯 약간 비대칭.
export const SUIT_PATH: Record<Suit, string> = {
  H: 'M10 18.4C6.6 15.6 1.2 11.9 1.6 7.2 1.9 3.9 4.6 2.2 7 2.6 8.5 2.9 9.5 3.9 10.1 5.3 10.8 3.8 12 2.7 13.6 2.5 16.2 2.2 18.6 4.3 18.4 7.6 18.1 12 13.3 15.7 10 18.4Z',
  D: 'M10 1.2C11.6 4.6 14.6 7.6 18.6 10 14.7 12.3 11.7 15.3 10 18.8 8.3 15.4 5.3 12.4 1.4 10.1 5.3 7.7 8.2 4.7 10 1.2Z',
  S: 'M10 1.2C12.4 5.2 18.8 8.4 18.4 12.6 18.1 15.6 15 16.6 12.6 15.4 11.8 15 11.2 14.4 10.9 13.9 11 16 11.9 17.6 14.2 19H5.8C8.1 17.6 9 16 9.1 13.9 8.8 14.4 8.2 15 7.4 15.4 5 16.6 1.9 15.6 1.6 12.6 1.2 8.4 7.6 5.2 10 1.2Z',
  C: 'M10 1.6C12.4 1.6 14.1 3.4 14.1 5.6 14.1 6.6 13.7 7.5 13.1 8.2 13.6 8 14.2 7.9 14.8 7.9 17.1 7.9 18.8 9.7 18.8 11.9 18.8 14.2 17 15.9 14.8 15.9 13.2 15.9 11.8 15 11.2 13.7 11.3 16 12.2 17.7 14.2 19H5.8C7.8 17.7 8.7 16 8.8 13.7 8.2 15 6.8 15.9 5.2 15.9 3 15.9 1.2 14.2 1.2 11.9 1.2 9.7 2.9 7.9 5.2 7.9 5.8 7.9 6.4 8 6.9 8.2 6.3 7.5 5.9 6.6 5.9 5.6 5.9 3.4 7.6 1.6 10 1.6Z',
};

export const suitColor = (s: Suit) => (s === 'H' || s === 'D' ? RED : INK);

export function suitSvg(s: Suit, x: number, y: number, size: number, color = suitColor(s)): string {
  const k = size / 20;
  return `<path d="${SUIT_PATH[s]}" fill="${color}" transform="translate(${x} ${y}) scale(${k})"/>`;
}

export function suitIcon(s: Suit, size = 16): string {
  return `<svg viewBox="0 0 20 20" width="${size}" height="${size}" aria-hidden="true"><path d="${SUIT_PATH[s]}" fill="${suitColor(s)}"/></svg>`;
}

// 그림 카드: 나졸(J), 판관(Q), 대왕(K)
function faceFigure(rank: number, color: string): string {
  const robe = `<path d="M30 44C22 44 17 50 15 62H45C43 50 38 44 30 44Z" fill="${color}"/>`;
  const collar = `<path d="M25.5 45.5 30 52 34.5 45.5" fill="none" stroke="${PAPER}" stroke-width="1.6"/>`;
  const face = `<ellipse cx="30" cy="36" rx="7" ry="8" fill="${PAPER}" stroke="${INK}" stroke-width="1.4"/>
    <path d="M26.6 35.4h2M31.4 35.4h2" stroke="${INK}" stroke-width="1.3" stroke-linecap="round"/>
    <path d="M28 40.2c1.3.7 2.7.7 4 0" stroke="${INK}" stroke-width="1" fill="none" stroke-linecap="round"/>`;
  let hat = '';
  if (rank === 11) {
    // 전립: 테가 넓은 군모, 깃털
    hat = `<path d="M19 30.5C22 29 38 29 41 30.5 39 32 21 32 19 30.5Z" fill="${INK}"/>
      <path d="M24.5 30C25 25 35 25 35.5 30Z" fill="${INK}"/>
      <path d="M33 26C36 22 39 21 41 21.5 38.5 23 36.5 25 34.5 27.5Z" fill="${RED}"/>`;
  } else if (rank === 12) {
    // 사모: 양옆 날개
    hat = `<path d="M24 31C24 25.5 36 25.5 36 31Z" fill="${INK}"/>
      <ellipse cx="20.5" cy="28.6" rx="4.2" ry="2.1" fill="${INK}"/>
      <ellipse cx="39.5" cy="28.6" rx="4.2" ry="2.1" fill="${INK}"/>
      <path d="M41 50 46 41" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>`;
  } else {
    // 면류관: 판과 구슬 줄
    hat = `<path d="M23 29.5h14v-2.6H23Z" fill="${INK}"/>
      <path d="M20.5 26.9h19v-1.8h-19Z" fill="${INK}"/>
      ${[22, 25, 28, 31, 34, 37].map(x => `<path d="M${x + 0.5} 27v5" stroke="${INK}" stroke-width=".7"/><circle cx="${x + 0.5}" cy="${32.6}" r=".9" fill="${RED}"/>`).join('')}
      <path d="M24 36.5c1.6 5 10.4 5 12 0" fill="none" stroke="${INK}" stroke-width="1.2"/>`;
  }
  return robe + collar + face + hat;
}

function enhMark(e: Enh): string {
  switch (e) {
    case 'bonus':
      return Array.from({ length: 9 }, (_, i) => {
        const a = Math.PI * (0.15 + 0.7 * (i / 8));
        return `<circle cx="${30 - Math.cos(a) * 20}" cy="${66 + Math.sin(a) * 9}" r="2.1" fill="${INK}"/>`;
      }).join('') + `<circle cx="30" cy="76.6" r="2.6" fill="${RED}"/>`;
    case 'mult':
      return `<g transform="translate(30 70)" fill="${RED}">
        <path d="M0-8C3-4 3 1 0 4-3 1-3-4 0-8Z"/>
        <path d="M-1 4C-6 3-9-1-9-5-5-4-2-1-1 4Z"/><path d="M1 4C6 3 9-1 9-5 5-4 2-1 1 4Z"/>
        <path d="M-10 5H10" stroke="${INK}" stroke-width="1.4"/></g>`;
    case 'glass':
      return `<path d="M48 4C53 9 55 13 52 17.5 50.5 19.7 46 19.8 44.5 17.4 42.6 14.4 45 11.5 46 9.5 46.5 11.5 47.6 12.4 48.4 12.1 49.4 9.6 49 6.8 48 4Z" fill="${RED}"/>
        <path d="M48.3 12.6C50 14.3 49.9 16.5 48.3 17.3 46.8 17 46.4 15.3 48.3 12.6Z" fill="${PAPER}"/>`;
    case 'gold':
      return `<circle cx="48" cy="11" r="7" fill="${INK}"/><circle cx="48" cy="11" r="5.4" fill="none" stroke="${PAPER}" stroke-width=".7"/>
        <rect x="45.6" y="8.6" width="4.8" height="4.8" fill="${PAPER}"/>`;
    case 'steel':
      return `<rect x="2" y="2" width="56" height="80" rx="3" fill="${INK}" opacity=".16"/>
        <g transform="translate(48 13)" fill="${INK}"><circle cx="0" cy="-4.6" r="2.6"/><path d="M-6 6C-6 0-3-2 0-2 3-2 6 0 6 6Z"/></g>`;
    case 'wild':
      return `<g transform="translate(41 3)">${suitSvg('S', 0, 0, 7)}${suitSvg('H', 8, 0, 7)}${suitSvg('C', 0, 8, 7)}${suitSvg('D', 8, 8, 7)}</g>`;
  }
}

const faceCache = new Map<string, string>();

export function cardFaceSvg(card: Pick<Card, 'suit' | 'rank' | 'enh'>): string {
  const key = `${card.suit}${card.rank}${card.enh ?? ''}`;
  const hit = faceCache.get(key);
  if (hit) return hit;
  const color = suitColor(card.suit);
  const label = rankLabel(card.rank);
  const center = card.rank >= 11 && card.rank <= 13
    ? faceFigure(card.rank, color)
    : suitSvg(card.suit, 14, 26, 32);
  const svg = `<svg viewBox="0 0 60 84" xmlns="http://www.w3.org/2000/svg" class="card-svg">
    <rect x="1" y="1" width="58" height="82" rx="4" fill="${PAPER}" stroke="${INK}" stroke-width="1.6"/>
    <rect x="4" y="4" width="52" height="76" rx="2" fill="none" stroke="${RED}" stroke-width=".6" opacity=".55"/>
    <path d="M6 70 Q30 73 54 70" stroke="${INK}" stroke-width=".35" opacity=".25" fill="none"/>
    <path d="M6 75 Q30 77 54 75" stroke="${INK}" stroke-width=".35" opacity=".25" fill="none"/>
    <text x="7" y="21" class="rank" fill="${color}" font-size="${label.length > 1 ? 16 : 19}">${label}</text>
    ${suitSvg(card.suit, 7.5, 24, 11)}
    ${center}
    ${card.enh ? enhMark(card.enh) : ''}
  </svg>`;
  faceCache.set(key, svg);
  return svg;
}

export function cardBackSvg(): string {
  return `<svg viewBox="0 0 60 84" xmlns="http://www.w3.org/2000/svg" class="card-svg">
    <rect x="1" y="1" width="58" height="82" rx="4" fill="${INK}" stroke="${INK}" stroke-width="1.6"/>
    <rect x="5" y="5" width="50" height="74" rx="2" fill="none" stroke="${RED}" stroke-width="1.2"/>
    <rect x="8" y="8" width="44" height="68" rx="1" fill="none" stroke="${RED}" stroke-width=".5"/>
    <g stroke="${RED}" stroke-width="1.6" fill="none" stroke-linecap="round">
      <path d="M30 14V70"/><path d="M20 22H40"/><path d="M22 30C26 27 34 27 38 30"/>
      <circle cx="30" cy="42" r="7"/><path d="M18 52H42"/><path d="M21 60C25 64 35 64 39 60"/>
      <path d="M24 36 18 46M36 36 42 46"/>
    </g>
  </svg>`;
}
