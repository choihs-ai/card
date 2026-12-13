import type { BossId, Consumable, HandType, Suit } from '../core/types';
import type { PackKind } from '../core/run';
import { TAROT_BY_ID } from '../core/consumables';
import { INK as I, PAPER as P, RED as R } from './palette';
import { suitSvg } from './cards';

// ---------- 대왕 (80x90 반신) ----------
// 표정: normal(근엄), shock(놀람: 큰 공덕), smug(비웃음: 약한 손)
export type KingExpr = 'normal' | 'shock' | 'smug';
type BeardKind = 'long' | 'short' | 'none';

const BEARD: Record<BeardKind, string> = {
  long: `<path d="M31 44C32 56 36 64 40 68 44 64 48 56 49 44 45 47 35 47 31 44Z" fill="${I}"/>`,
  short: `<path d="M33 46C35 52 45 52 47 46 43 48 37 48 33 46Z" fill="${I}"/><path d="M34 43c2-1 4-1 6 0 2-1 4-1 6 0" stroke="${I}" stroke-width="1.6" fill="none"/>`,
  none: '',
};

function kingFace(beard: BeardKind, expr: KingExpr): string {
  // 수염 위에 그리는 입은 종이색 선, 맨얼굴이면 먹색 선
  const onBeard = beard !== 'none';
  const line = onBeard ? P : I;
  if (expr === 'shock') {
    return `<circle cx="33" cy="35" r="2.8" fill="${P}" stroke="${I}" stroke-width="1.6"/><circle cx="47" cy="35" r="2.8" fill="${P}" stroke="${I}" stroke-width="1.6"/>
      <circle cx="33" cy="35" r="1" fill="${I}"/><circle cx="47" cy="35" r="1" fill="${I}"/>
      <path d="M29 28c2-2.4 6-2.4 8-.6M43 27.4c2-1.8 6-1.8 8 .6" stroke="${I}" stroke-width="2" fill="none" stroke-linecap="round"/>
      ${BEARD[beard]}
      <ellipse cx="40" cy="48" rx="3" ry="3.8" fill="${R}" stroke="${onBeard ? P : I}" stroke-width="1.4"/>
      <path d="M55 31c2.4 2.4 2.4 6 0 8.4" stroke="${R}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
  }
  if (expr === 'smug') {
    return `<path d="M29.6 34.4h6.8M43.6 34.4h6.8" stroke="${I}" stroke-width="2" stroke-linecap="round"/>
      <circle cx="33.4" cy="36" r="1.1" fill="${I}"/><circle cx="47.4" cy="36" r="1.1" fill="${I}"/>
      <path d="M29 29.6c2-1.8 5-2 7.4-.8M44 31.4l6-.4" stroke="${I}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      ${BEARD[beard]}
      <path d="M35 47.4c3 1.8 7 1.6 10.4-1.8" stroke="${line}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
  }
  return `<path d="M30 34.5c2-1.6 4.4-1.6 6 0M44 34.5c2-1.6 4.4-1.6 6 0" stroke="${I}" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M30 30l6 1.6M50 30l-6 1.6" stroke="${I}" stroke-width="2.4" stroke-linecap="round"/>
    ${BEARD[beard]}${beard === 'none' ? `<path d="M35 46h10" stroke="${I}" stroke-width="2"/>` : ''}`;
}

function kingBase(robe: string, beard: BeardKind, item: string, expr: KingExpr): string {
  return `<svg viewBox="0 0 80 90" xmlns="http://www.w3.org/2000/svg" class="fig-svg">
    <path d="M10 90C12 66 24 56 40 56S68 66 70 90Z" fill="${robe}"/>
    <path d="M32 57 40 70 48 57" fill="none" stroke="${P}" stroke-width="2.4"/>
    <rect x="22" y="70" width="36" height="5" fill="${I}" opacity=".5"/>
    <ellipse cx="40" cy="38" rx="13" ry="15" fill="${P}" stroke="${I}" stroke-width="2"/>
    ${kingFace(beard, expr)}
    <path d="M24 22h32v-5H24Z" fill="${I}"/><path d="M19 17h42v-3H19Z" fill="${I}"/>
    ${[22, 27, 32, 37, 42, 47, 52, 57].map(x => `<path d="M${x} 17v8" stroke="${I}" stroke-width="1"/><circle cx="${x}" cy="26" r="1.4" fill="${R}"/>`).join('')}
    ${item}
  </svg>`;
}

const KING_ART: Record<BossId, (e: KingExpr) => string> = {
  jingwang: e => kingBase(I, 'short', `<rect x="58" y="58" width="14" height="22" fill="${P}" stroke="${I}" stroke-width="1.4"/><path d="M61 63h8M61 67h8M61 71h6" stroke="${R}" stroke-width="1.2"/>`, e),
  chogang: e => kingBase(R, 'long', `<path d="M4 82c5-3 9-3 14 0s9 3 14 0M48 82c5-3 9-3 14 0s9 3 14 0" stroke="${I}" stroke-width="2.4" fill="none"/>`, e),
  songje: e => kingBase(I, 'none', `<rect x="56" y="62" width="16" height="16" fill="${R}"/><path d="M58 64l12 12" stroke="${P}" stroke-width="2"/>`, e),
  ogwan: e => kingBase(R, 'short', `<path d="M62 54v26M52 60h20" stroke="${I}" stroke-width="2"/><path d="M50 60l-3 8h10Z M74 60l-3 8h10Z" fill="${I}"/>`, e),
  yeomra: e => kingBase(R, 'long', `<circle cx="64" cy="70" r="10" fill="${P}" stroke="${I}" stroke-width="2.4"/><path d="M58 66c3-3 7-3 10 0" stroke="${R}" stroke-width="1.6" fill="none"/>`, e),
  byeonseong: e => kingBase(I, 'short', `<g transform="translate(55 62)">${suitSvg('C', 0, 0, 16, R)}</g>`, e),
  taesan: e => kingBase(R, 'none', `<path d="M50 84 62 60 74 84Z" fill="${I}"/><path d="M58 68 62 60 66 68" fill="${P}"/>`, e),
  jeonryun: e => kingBase(I, 'long', `<circle cx="64" cy="72" r="11" fill="none" stroke="${R}" stroke-width="2.4"/>${[0, 45, 90, 135].map(a => `<path d="M64 72l${Math.cos(a * Math.PI / 180) * 11} ${Math.sin(a * Math.PI / 180) * 11}M64 72l${-Math.cos(a * Math.PI / 180) * 11} ${-Math.sin(a * Math.PI / 180) * 11}" stroke="${R}" stroke-width="1.4"/>`).join('')}`, e),
};

export function kingSvg(id: BossId, expr: KingExpr = 'normal'): string {
  return KING_ART[id](expr);
}

// ---------- 이야기 인물 (80x90) ----------
export type Speaker = 'geumrye' | 'saja' | 'owner' | 'oldman' | 'sunja' | 'narr' | BossId;
export type Expr = 'normal' | 'smug' | 'grumpy' | 'panic';

function grandma(expr: Expr, visor = false): string {
  const mouth = expr === 'smug'
    ? `<path d="M34 50c3 3 9 3 12 0" stroke="${I}" stroke-width="2" fill="none" stroke-linecap="round"/>`
    : expr === 'grumpy'
      ? `<path d="M34 52c3-2.4 9-2.4 12 0" stroke="${I}" stroke-width="2" fill="none" stroke-linecap="round"/>`
      : `<path d="M35 50h10" stroke="${I}" stroke-width="2" stroke-linecap="round"/>`;
  const brows = expr === 'grumpy'
    ? `<path d="M30 36l7 2M50 36l-7 2" stroke="${I}" stroke-width="2.2" stroke-linecap="round"/>`
    : expr === 'smug'
      ? `<path d="M30 37c2-2 5-2 7-1M43 36c2-1 5-1 7 1" stroke="${I}" stroke-width="1.8" fill="none"/>`
      : `<path d="M30 37h7M43 37h7" stroke="${I}" stroke-width="1.6"/>`;
  const eyes = expr === 'smug'
    ? `<path d="M31 41c2 1.4 4 1.4 6 0M43 41c2 1.4 4 1.4 6 0" stroke="${I}" stroke-width="1.8" fill="none"/>`
    : `<circle cx="34" cy="41.5" r="1.6" fill="${I}"/><circle cx="46" cy="41.5" r="1.6" fill="${I}"/>`;
  const perm = visor ? '' : Array.from({ length: 11 }, (_, i) => {
    const a = Math.PI * (1.05 + (i / 10) * 0.9);
    return `<circle cx="${40 + Math.cos(a) * 15}" cy="${36 + Math.sin(a) * 15}" r="5.4" fill="${I}"/>`;
  }).join('');
  const visorSvg = visor ? `<path d="M24 32C28 22 52 22 56 32Z" fill="${I}"/><path d="M22 32h36l-4 4H26Z" fill="${R}"/>` : '';
  return `<svg viewBox="0 0 80 90" xmlns="http://www.w3.org/2000/svg" class="fig-svg">
    <path d="M12 90C14 70 24 62 40 62S66 70 68 90Z" fill="${visor ? I : R}"/>
    <path d="M30 64c4 6 16 6 20 0" fill="none" stroke="${P}" stroke-width="2"/>
    ${perm}
    <ellipse cx="40" cy="44" rx="14" ry="15" fill="${P}" stroke="${I}" stroke-width="2"/>
    <path d="M29 46c1 2 2 3 3 3.6M51 46c-1 2-2 3-3 3.6" stroke="${I}" stroke-width="1" fill="none" opacity=".6"/>
    ${visorSvg}${brows}${eyes}${mouth}
  </svg>`;
}

function saja(expr: Expr): string {
  const panic = expr === 'panic';
  const smug = expr === 'smug';
  return `<svg viewBox="0 0 80 90" xmlns="http://www.w3.org/2000/svg" class="fig-svg">
    <path d="M14 90C16 70 26 60 40 60S64 70 66 90Z" fill="${I}"/>
    <ellipse cx="40" cy="42" rx="12" ry="14" fill="${P}" stroke="${I}" stroke-width="2"/>
    <path d="M14 29c8-4 44-4 52 0-6 4-46 4-52 0Z" fill="${I}"/><path d="M29 28c0-12 22-12 22 0Z" fill="${I}"/>
    ${panic
      ? `<circle cx="35" cy="41" r="2.4" fill="none" stroke="${I}" stroke-width="1.6"/><circle cx="45" cy="41" r="2.4" fill="none" stroke="${I}" stroke-width="1.6"/><ellipse cx="40" cy="50" rx="3" ry="2.4" fill="${I}"/><path d="M53 36c2 2 2 5 0 7" stroke="${R}" stroke-width="1.6" fill="none"/><path d="M31 36l6-1.6M49 36l-6-1.6" stroke="${I}" stroke-width="1.6"/>`
      : smug
        ? `<path d="M32.6 40.6h5M42.6 40.6h5" stroke="${I}" stroke-width="2" stroke-linecap="round"/><circle cx="35" cy="42.2" r="1" fill="${I}"/><circle cx="45" cy="42.2" r="1" fill="${I}"/><path d="M35 49c3 1.6 6.4 1.2 9-1.6" stroke="${I}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`
        : `<path d="M33 41.5h4M43 41.5h4" stroke="${I}" stroke-width="2" stroke-linecap="round"/><path d="M36 49c2.6 1.4 5.4 1.4 8 0" stroke="${I}" stroke-width="1.6" fill="none"/>`}
    <rect x="50" y="64" width="16" height="20" fill="${P}" stroke="${I}" stroke-width="1.4" transform="rotate(-8 58 74)"/>
    <path d="M53 69h10M53 73h10M53 77h7" stroke="${R}" stroke-width="1.2" transform="rotate(-8 58 74)"/>
  </svg>`;
}

function oldman(hat: boolean): string {
  return `<svg viewBox="0 0 80 90" xmlns="http://www.w3.org/2000/svg" class="fig-svg">
    <path d="M12 90C14 70 24 62 40 62S66 70 68 90Z" fill="${I}"/>
    <path d="M30 63c4 6 16 6 20 0" fill="none" stroke="${P}" stroke-width="2"/>
    <ellipse cx="40" cy="44" rx="13" ry="15" fill="${P}" stroke="${I}" stroke-width="2"/>
    ${hat
      ? `<path d="M6 46 40 14 74 46C64 50 16 50 6 46Z" fill="${P}" stroke="${I}" stroke-width="2"/>${[14, 22, 30, 50, 58, 66].map(x => `<path d="M40 16 ${x} 46" stroke="${I}" stroke-width=".8" opacity=".5"/>`).join('')}<path d="M34 54h12" stroke="${I}" stroke-width="2"/>`
      : `<circle cx="34" cy="43" r="4.4" fill="none" stroke="${I}" stroke-width="1.6"/><circle cx="46" cy="43" r="4.4" fill="none" stroke="${I}" stroke-width="1.6"/><path d="M38.4 43h3.2" stroke="${I}" stroke-width="1.6"/>
         <path d="M34 52c3 2.6 9 2.6 12 0" stroke="${I}" stroke-width="2" fill="none" stroke-linecap="round"/>
         <path d="M28 32c4-5 20-5 24 0" stroke="${I}" stroke-width="2" fill="none" opacity=".5"/>`}
  </svg>`;
}

export function speakerSvg(who: Speaker, expr: Expr = 'normal'): string {
  switch (who) {
    case 'geumrye': return grandma(expr);
    case 'sunja': return grandma('normal', true);
    case 'saja': return saja(expr);
    case 'owner': return oldman(true);
    case 'oldman': return oldman(false);
    case 'narr': return '';
    default: return kingSvg(who);
  }
}

// ---------- 제물, 부적, 꾸러미 (48x60) ----------
const PLANET_ICON: Record<HandType, string> = {
  high: `<path d="M12 34h24l-3 10H15Z" fill="${I}"/><path d="M14 34c2-4 18-4 20 0" fill="${P}" stroke="${I}" stroke-width="1"/><path d="M18 32c3-1 9-1 12 0" stroke="${R}" stroke-width="1"/>`,
  pair: `<path d="M8 26c6-4 26-4 32 0-6 3-26 3-32 0Z" fill="${I}"/><path d="M8 36c6-4 26-4 32 0-6 3-26 3-32 0Z" fill="${I}"/><path d="M38 24l4-3v14l-4-3M38 34l4-3v14" fill="${I}"/><path d="M14 20v24" stroke="${R}" stroke-width="2"/>`,
  twopair: `<path d="M16 14v34M32 14v34" stroke="${I}" stroke-width="1.4"/>${[0, 1, 2].map(k => `<circle cx="16" cy="${22 + k * 9}" r="3.6" fill="${R}"/><circle cx="32" cy="${22 + k * 9}" r="3.6" fill="${R}"/>`).join('')}`,
  three: `<path d="M8 40h32l-4 6H12Z" fill="${I}"/><path d="M12 38c0-6 6-8 8-2M20 38c0-7 8-8 8-1M28 38c0-6 6-8 8-2" fill="none" stroke="${I}" stroke-width="2"/><path d="M20 36c1-4 6-5 8 0" fill="${R}"/>`,
  straight: [10, 19, 28, 37].map((x, i) => `<circle cx="${x}" cy="32" r="4" fill="${i % 2 ? R : I}"/>`).join('') + `<path d="M6 40h36" stroke="${I}" stroke-width="2"/>`,
  flush: `<rect x="10" y="22" width="28" height="18" fill="${P}" stroke="${I}" stroke-width="1.6"/><path d="M10 31h28M24 22v18" stroke="${I}" stroke-width=".8"/>`,
  full: `<path d="M8 26h32v18H8Z" fill="${P}" stroke="${I}" stroke-width="1.6"/><path d="M8 32h32M8 38h32" stroke="${R}" stroke-width="2"/><path d="M6 24h36" stroke="${I}" stroke-width="2"/>`,
  four: `<path d="M14 18h20v4c4 2 6 6 6 12 0 8-6 12-16 12S8 42 8 34c0-6 2-10 6-12Z" fill="${I}"/><path d="M14 30h20" stroke="${R}" stroke-width="2"/>`,
  sflush: `<path d="M8 40C8 26 16 18 24 18S40 26 40 40Z" fill="${I}"/><path d="M12 22l-2-6 6 3M36 22l2-6-6 3" fill="${I}"/><circle cx="19" cy="30" r="1.6" fill="${P}"/><circle cx="29" cy="30" r="1.6" fill="${P}"/><ellipse cx="24" cy="37" rx="6" ry="4" fill="${R}"/>`,
};

export function consumableSvg(c: Consumable): string {
  if (c.kind === 'planet') {
    return `<svg viewBox="0 0 48 60" xmlns="http://www.w3.org/2000/svg" class="item-svg">
      <rect x="1" y="1" width="46" height="58" rx="3" fill="${P}" stroke="${I}" stroke-width="1.4"/>
      <path d="M4 50h40" stroke="${I}" stroke-width="1"/>
      ${PLANET_ICON[c.hand]}
      <path d="M6 54h36" stroke="${R}" stroke-width="1" opacity=".6"/>
    </svg>`;
  }
  const t = TAROT_BY_ID[c.id];
  let mark = '';
  if (t.suit) mark = suitSvg(t.suit as Suit, 16, 26, 16);
  else if (t.enh) {
    const m: Record<string, string> = {
      bonus: Array.from({ length: 7 }, (_, i) => `<circle cx="${24 + Math.cos(i * 0.9) * 8}" cy="${34 + Math.sin(i * 0.9) * 8}" r="2" fill="${I}"/>`).join(''),
      mult: `<path d="M24 26c3 4 3 9 0 12-3-3-3-8 0-12ZM23 38c-5-1-8-5-8-9 4 1 7 4 8 9ZM25 38c5-1 8-5 8-9-4 1-7 4-8 9Z" fill="${R}"/>`,
      glass: `<path d="M24 24c6 6 8 11 4 16-2 2-7 2-9-1-2-4 1-7 2-10 1 2 2 3 3 3 1-3 1-6 0-8Z" fill="${R}"/>`,
      gold: `<circle cx="24" cy="34" r="8" fill="${I}"/><rect x="21" y="31" width="6" height="6" fill="${P}"/>`,
      steel: `<circle cx="24" cy="28" r="3.6" fill="${I}"/><path d="M16 44c0-8 4-11 8-11s8 3 8 11Z" fill="${I}"/>`,
      wild: `${suitSvg('S', 14, 24, 9)}${suitSvg('H', 25, 24, 9)}${suitSvg('C', 14, 35, 9)}${suitSvg('D', 25, 35, 9)}`,
    };
    mark = m[t.enh];
  } else if (c.id === 'clone') mark = `<rect x="14" y="24" width="12" height="16" fill="none" stroke="${I}" stroke-width="1.6"/><rect x="21" y="29" width="12" height="16" fill="${P}" stroke="${R}" stroke-width="1.6"/>`;
  else mark = `<path d="M14 26l20 18M34 26 14 44" stroke="${R}" stroke-width="3" stroke-linecap="round"/>`;
  return `<svg viewBox="0 0 48 60" xmlns="http://www.w3.org/2000/svg" class="item-svg">
    <rect x="8" y="1" width="32" height="58" fill="${P}" stroke="${I}" stroke-width="1.4"/>
    <path d="M12 8h24M24 4v12M14 16c3-3 17-3 20 0" stroke="${R}" stroke-width="1.4" fill="none"/>
    ${mark}
    <path d="M14 50h20M18 54h12" stroke="${R}" stroke-width="1.4"/>
  </svg>`;
}

export function packSvg(kind: PackKind): string {
  const art: Record<PackKind, string> = {
    cards: `<path d="M8 50C6 36 14 26 24 26S42 36 40 50Z" fill="${P}" stroke="${I}" stroke-width="1.8"/><path d="M16 26c2-8 14-8 16 0" fill="none" stroke="${I}" stroke-width="2"/><path d="M20 22l8 0" stroke="${R}" stroke-width="4" stroke-linecap="round"/>`,
    planets: `<path d="M4 34h40v4H4Z" fill="${I}"/><path d="M8 38v14M40 38v14" stroke="${I}" stroke-width="2.4"/><circle cx="14" cy="29" r="4" fill="${R}"/><circle cx="24" cy="28" r="5" fill="${I}"/><circle cx="34" cy="29" r="4" fill="${R}"/>`,
    tarots: `<path d="M10 14h28v38H10Z" fill="${P}" stroke="${I}" stroke-width="1.8"/><path d="M10 14l-3 3v38l3-3" fill="${I}"/><path d="M16 22h16M24 18v14M17 30c3-3 11-3 14 0" stroke="${R}" stroke-width="1.6" fill="none"/>`,
    jokers: `<path d="M12 22h24c4 4 6 10 6 16 0 10-6 16-18 16S6 48 6 38c0-6 2-12 6-16Z" fill="${I}"/><path d="M14 18h20v5H14Z" fill="${I}"/><circle cx="19" cy="38" r="2" fill="${R}"/><circle cx="29" cy="38" r="2" fill="${R}"/><path d="M20 10c-2 3 2 5 0 8M28 9c2 3-2 5 0 8" stroke="${I}" stroke-width="1.2" fill="none" opacity=".6"/>`,
  };
  return `<svg viewBox="0 0 48 60" xmlns="http://www.w3.org/2000/svg" class="item-svg">${art[kind]}</svg>`;
}

// ---------- 대화 배경 (390x300) ----------
export type Backdrop = 'hall' | 'road' | 'inn' | 'court' | 'black' | 'white';

export function backdropSvg(b: Backdrop): string {
  const svg = (inner: string, bg = I) => `<svg viewBox="0 0 390 300" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" class="bg-svg"><rect width="390" height="300" fill="${bg}"/>${inner}</svg>`;
  switch (b) {
    case 'hall':
      return svg(`<rect x="0" y="0" width="390" height="300" fill="${P}" opacity=".9"/>
        <rect x="120" y="30" width="150" height="10" rx="5" fill="#fff" opacity=".7" stroke="${I}" stroke-width="1.4"/>
        <path d="M0 210h390" stroke="${I}" stroke-width="2"/><path d="M0 210h390v90H0Z" fill="${R}" opacity=".18"/>
        <rect x="30" y="70" width="90" height="70" fill="none" stroke="${I}" stroke-width="2"/><path d="M75 70v70M30 105h90" stroke="${I}" stroke-width="1.4"/>
        <rect x="270" y="90" width="80" height="50" fill="none" stroke="${I}" stroke-width="1.6"/><path d="M280 104h60M280 116h50M280 128h40" stroke="${I}" stroke-width="1" opacity=".5"/>`, P);
    case 'road':
      return svg(`${Array.from({ length: 7 }, (_, i) => `<path d="M${-40 + (i % 2) * 60} ${50 + i * 34}c80-12 160 12 240 0s160-12 240 0" stroke="${P}" stroke-width="${2 + (i % 3)}" fill="none" opacity="${0.08 + (i % 3) * 0.04}"/>`).join('')}
        <path d="M150 300 185 120h20L240 300Z" fill="${P}" opacity=".12"/>`);
    case 'inn':
      return svg(`<path d="M-10 70 195 30 400 70V90H-10Z" fill="${P}" opacity=".18"/>
        <path d="M60 90v200M330 90v200" stroke="${P}" stroke-width="6" opacity=".15"/>
        <path d="M300 92v24" stroke="${P}" stroke-width="1.4" opacity=".5"/><ellipse cx="300" cy="134" rx="16" ry="20" fill="${R}"/><path d="M290 120h20M290 148h20" stroke="${I}" stroke-width="2"/>
        <path d="M0 240h390" stroke="${P}" stroke-width="2" opacity=".25"/>`);
    case 'court':
      return svg(`<rect x="40" y="0" width="22" height="300" fill="${R}"/><rect x="328" y="0" width="22" height="300" fill="${R}"/>
        <path d="M0 230h390v70H0Z" fill="${P}" opacity=".12"/><path d="M110 230h170v-30H110Z" fill="${R}" opacity=".5"/>
        <path d="M0 20h390" stroke="${P}" stroke-width="3" opacity=".2"/>`);
    case 'white':
      return svg('', P);
    default:
      return svg('');
  }
}
