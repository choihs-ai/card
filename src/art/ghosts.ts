import type { JokerId } from '../core/types';
import { INK, PAPER, RED } from './palette';

// 귀신 그림. 60x64 상자. 먹 실루엣 + 주사 포인트 하나.
const I = INK, P = PAPER, R = RED;
const eyes = (x1: number, x2: number, y: number, r = 1.6, c = P) => `<circle cx="${x1}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x2}" cy="${y}" r="${r}" fill="${c}"/>`;
const sheet = (d: string) => `<path d="${d}" fill="${I}"/>`;
// 흰 소복 귀신 몸통 (종이색 + 먹 외곽선)
const ghostBody = (x: number, y: number, w: number, h: number) =>
  `<path d="M${x} ${y + h}C${x} ${y + h * 0.3} ${x + w * 0.2} ${y} ${x + w / 2} ${y}S${x + w} ${y + h * 0.3} ${x + w} ${y + h}L${x + w * 0.8} ${y + h - 4} ${x + w * 0.62} ${y + h} ${x + w * 0.45} ${y + h - 4} ${x + w * 0.28} ${y + h} ${x + w * 0.12} ${y + h - 4}Z" fill="${P}" stroke="${I}" stroke-width="1.8"/>`;

const ART: Record<JokerId, string> = {
  reaper: // 갓 쓴 견습 저승사자, 서류 뭉치
    sheet('M16 58C17 42 22 34 30 34S43 42 44 58Z') +
    `<ellipse cx="30" cy="27" rx="7.5" ry="8.5" fill="${P}" stroke="${I}" stroke-width="1.6"/>` +
    sheet('M12 20.5C18 18 42 18 48 20.5 44 23 16 23 12 20.5Z') + sheet('M23 20C23 12 37 12 37 20Z') +
    `<path d="M26 27.5h2.6M31.4 27.5H34" stroke="${I}" stroke-width="1.4" stroke-linecap="round"/><path d="M27.5 32.4c1.6-.9 3.4-.9 5 0" stroke="${I}" stroke-width="1.1" fill="none"/>` +
    `<rect x="33" y="40" width="13" height="16" fill="${P}" stroke="${I}" stroke-width="1.2" transform="rotate(-8 39 48)"/><path d="M36 45h7M36 48.5h7M36 52h5" stroke="${R}" stroke-width="1" transform="rotate(-8 39 48)"/>`,
  mongdal: // 풀어 헤친 머리 총각 귀신, 한숨
    ghostBody(16, 26, 28, 34) +
    sheet('M17 30C15 18 22 10 30 10S45 18 43 30C41 24 37 21 30 21S19 24 17 30Z') +
    sheet('M17 30C16 38 18 45 15 52 21 46 21 38 20 31ZM43 30C44 38 42 45 45 52 39 46 39 38 40 31Z') +
    `<path d="M24 32c1.5 1 3 1 4.4 0M31.6 32c1.5 1 3 1 4.4 0" stroke="${I}" stroke-width="1.4" fill="none" stroke-linecap="round"/><path d="M28 39h4" stroke="${I}" stroke-width="1.4"/>` +
    `<path d="M45 22c3-1 5 0 6 2M47 17c3 0 5 1 6 4" stroke="${R}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`,
  water: // 물결 위로 뻗은 손
    sheet('M24 56C24 44 25 32 27 22 27.5 19 28.5 16 30 16.5 31.2 17 31 20 30.6 22L31.7 12.8C32 10.5 34.6 10.6 34.6 13L34.4 22 36.6 14.5C37.3 12.4 39.7 13 39.4 15.2L37.6 23.6 40.3 18.6C41.3 16.8 43.5 17.8 42.8 19.8L38 32C37 40 36 48 36 56Z') +
    `<path d="M4 50c5-4 9-4 14 0s9 4 14 0 9-4 14 0 9 4 12 1" stroke="${I}" stroke-width="2.2" fill="none"/>` +
    `<path d="M4 57c5-4 9-4 14 0s9 4 14 0 9-4 14 0 9 4 12 1" stroke="${R}" stroke-width="1.6" fill="none"/>`,
  tall: // 길쭉하게 늘어나는 그슨대
    sheet('M26 64C27 40 27 22 28 12 28.5 8 31.5 8 32 12 33 22 33 40 34 64Z') +
    `<ellipse cx="30" cy="8" rx="4" ry="4.6" fill="${I}"/>` + eyes(28.6, 31.4, 7.6, 0.9) +
    sheet('M28 18C22 24 19 32 18 40 20.5 33 24 27 28.2 23ZM32 18C38 24 41 32 42 40 39.5 33 36 27 31.8 23Z') +
    `<path d="M10 62V54M50 62V50M44 62V57M16 62v-4" stroke="${R}" stroke-width="1.6" stroke-linecap="round"/>`,
  oneeye: // 외눈 도깨비
    sheet('M14 60C14 46 20 38 30 38S46 46 46 60Z') +
    `<circle cx="30" cy="26" r="13" fill="${I}"/>` +
    sheet('M20 16 17 6 24.5 14.5ZM40 16 43 6 35.5 14.5Z') +
    `<circle cx="30" cy="24" r="6.4" fill="${P}"/><circle cx="31" cy="24.5" r="3" fill="${R}"/><circle cx="31.6" cy="23.6" r=".9" fill="${P}"/>` +
    `<path d="M24 32.5 26 34.5 28 32.5 30 34.5 32 32.5 34 34.5 36 32.5" stroke="${P}" stroke-width="1.2" fill="none"/>`,
  child: // 쌍상투 동자, 사탕
    sheet('M18 60C18 48 23 42 30 42S42 48 42 60Z') +
    `<circle cx="30" cy="30" r="10" fill="${P}" stroke="${I}" stroke-width="1.6"/>` +
    `<circle cx="21.5" cy="18.5" r="4.4" fill="${I}"/><circle cx="38.5" cy="18.5" r="4.4" fill="${I}"/>` + sheet('M20.5 27C21 20 39 20 39.5 27 35 23.5 25 23.5 20.5 27Z') +
    eyes(26.4, 33.6, 30.5, 1.3, I) + `<circle cx="24.5" cy="34" r="1.6" fill="${R}" opacity=".7"/><circle cx="35.5" cy="34" r="1.6" fill="${R}" opacity=".7"/>` +
    `<path d="M44 38V54" stroke="${I}" stroke-width="1.6"/><circle cx="44" cy="35" r="5" fill="${R}"/><path d="M41 33.5c2 2 4 2 6 0" stroke="${P}" stroke-width="1" fill="none"/>`,
  twins: // 똑같이 생긴 둘
    ghostBody(8, 22, 20, 30) + ghostBody(32, 22, 20, 30) +
    eyes(14.5, 21.5, 33, 1.7, I) + eyes(38.5, 45.5, 33, 1.7, I) +
    `<path d="M15 39c2 1.5 4 1.5 6 0M39 39c2 1.5 4 1.5 6 0" stroke="${I}" stroke-width="1.2" fill="none"/>` +
    `<path d="M24 47c4 2.4 8 2.4 12 0" stroke="${R}" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  widower: // 수염 긴 홀아비, 혼자 든 술잔
    sheet('M15 60C16 46 22 40 30 40S44 46 45 60Z') +
    `<ellipse cx="30" cy="26" rx="9" ry="10" fill="${P}" stroke="${I}" stroke-width="1.6"/>` +
    sheet('M21 18C22 12 38 12 39 18 36 16 24 16 21 18Z') + `<rect x="27" y="8" width="6" height="6" rx="1" fill="${I}"/>` +
    sheet('M23 31C24 40 27 50 30 54 33 50 36 40 37 31 34 33.6 26 33.6 23 31Z') +
    `<path d="M25.5 25.5h3M31.5 25.5h3" stroke="${I}" stroke-width="1.4" stroke-linecap="round"/>` +
    `<path d="M44 47h8l-1.5 5h-5Z" fill="${R}"/>`,
  rooster: // 새벽닭
    sheet('M14 48C12 38 18 28 28 28 30 22 34 18 38 18 42 18 44 21 44 24L48 26 44 28C44 34 42 38 40 40 46 40 50 34 52 28 54 38 50 50 38 52 30 54 18 54 14 48Z') +
    `<path d="M36 18C35 14 37 12 38.5 14 39 11 41.5 11 41.5 14.5 43.5 13 45 15 43 18.5Z" fill="${R}"/>` +
    `<path d="M43 29C44 32 43 34 41 34 41 32 42 30 43 29Z" fill="${R}"/>` + `<circle cx="39.6" cy="22.6" r="1.3" fill="${P}"/>` +
    `<path d="M24 54v6M32 54v6M21 60h6M29 60h6" stroke="${I}" stroke-width="1.6"/>`,
  incense: // 향로와 향불, 연기
    `<path d="M16 50h28l-3 10H19Z" fill="${I}"/><path d="M14 48h32v3H14Z" fill="${I}"/>` +
    `<path d="M24 48V22M30 48V16M36 48V24" stroke="${I}" stroke-width="1.6"/>` +
    `<circle cx="24" cy="21.5" r="1.6" fill="${R}"/><circle cx="30" cy="15.5" r="1.6" fill="${R}"/><circle cx="36" cy="23.5" r="1.6" fill="${R}"/>` +
    `<path d="M30 13c-3-3 3-5 0-8M24 19c-3-3 2-4-1-7M36 21c3-3-2-4 1-7" stroke="${I}" stroke-width="1" fill="none" opacity=".6"/>`,
  ducks: // 마주 보는 원앙 한 쌍
    sheet('M6 44C6 36 12 32 18 34 19 28 23 25 27 27 29 28 29 31 28 33L31 34 28 35.5C28 42 22 48 14 48 9 48 6 46 6 44Z') +
    sheet('M54 44C54 36 48 32 42 34 41 28 37 25 33 27 31 28 31 31 32 33L29 34 32 35.5C32 42 38 48 46 48 51 48 54 46 54 44Z') +
    `<circle cx="24.5" cy="29.6" r="1.1" fill="${P}"/><circle cx="35.5" cy="29.6" r="1.1" fill="${P}"/>` +
    `<path d="M12 37c3 3 8 3 10 0M48 37c-3 3-8 3-10 0" stroke="${R}" stroke-width="2" fill="none"/>` +
    `<path d="M4 54c6-3 12-3 18 0s12 3 18 0 12-3 16 0" stroke="${I}" stroke-width="1.6" fill="none"/>`,
  egg: // 얼굴 없는 달걀귀신
    sheet('M12 60C13 40 14 26 19 18 22 14 26 12 30 12S38 14 41 18C46 26 47 40 48 60Z') +
    `<ellipse cx="30" cy="30" rx="10" ry="13" fill="${P}" stroke="${I}" stroke-width="1.2"/>` +
    sheet('M20 22C22 15 38 15 40 22 36 19 24 19 20 22Z') +
    `<path d="M25 52h10" stroke="${R}" stroke-width="2" stroke-linecap="round"/>`,
  fox: // 꼬리 아홉 구미호
    Array.from({ length: 9 }, (_, i) => {
      const a = -150 + i * 15;
      return `<path d="M30 46C${30 + Math.cos(a * Math.PI / 180) * 14} ${46 + Math.sin(a * Math.PI / 180) * 14} ${30 + Math.cos(a * Math.PI / 180) * 26} ${46 + Math.sin(a * Math.PI / 180) * 26} ${30 + Math.cos(a * Math.PI / 180) * 27} ${46 + Math.sin(a * Math.PI / 180) * 30}" stroke="${i === 4 ? R : I}" stroke-width="4.4" fill="none" stroke-linecap="round"/>`;
    }).join('') +
    sheet('M20 60C20 50 24 44 30 44S40 50 40 60Z') + sheet('M23 46 21 36 27 42ZM37 46 39 36 33 42Z') +
    `<circle cx="30" cy="48" r="7" fill="${I}"/>` + `<path d="M26 47.5l2.4 1M34 47.5l-2.4 1" stroke="${R}" stroke-width="1.4" stroke-linecap="round"/>`,
  maiden: // 소복 입은 처녀귀신, 얼굴을 덮은 머리
    `<path d="M14 64C15 46 19 36 30 36S45 46 46 64Z" fill="${P}" stroke="${I}" stroke-width="1.8"/>` +
    sheet('M17 50C16 30 19 10 30 10S44 30 43 50C41 42 40 34 39 28 37 34 36 40 35 46 34 38 33 30 30 26 27 30 26 38 25 46 24 40 23 34 21 28 20 34 19 42 17 50Z') +
    `<path d="M28.4 33.6c1 .6 2.2.6 3.2 0" stroke="${R}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`,
  king: // 익선관 쓴 임금 귀신
    `<path d="M14 60C15 46 21 40 30 40S45 46 46 60Z" fill="${R}"/>` +
    `<circle cx="30" cy="48" r="4" fill="none" stroke="${P}" stroke-width="1"/>` +
    `<ellipse cx="30" cy="29" rx="8" ry="9" fill="${P}" stroke="${I}" stroke-width="1.6"/>` +
    sheet('M21 23C21 14 39 14 39 23Z') + sheet('M24 15C24 10 36 10 36 15Z') +
    `<ellipse cx="22" cy="13" rx="2.6" ry="3.6" fill="${I}" transform="rotate(-30 22 13)"/><ellipse cx="38" cy="13" rx="2.6" ry="3.6" fill="${I}" transform="rotate(30 38 13)"/>` +
    `<path d="M26 29h2.6M31.4 29H34" stroke="${I}" stroke-width="1.4" stroke-linecap="round"/><path d="M27 34.5c2 1 4 1 6 0" stroke="${I}" stroke-width="1" fill="none"/>`,
  lovesick: // 하트를 품은 귀신, 볼 빨감
    ghostBody(14, 14, 32, 44) +
    `<path d="M24.5 28c1.2-1.4 3-1.4 4.2 0M31.3 28c1.2-1.4 3-1.4 4.2 0" stroke="${I}" stroke-width="1.4" fill="none" stroke-linecap="round"/>` +
    `<circle cx="22.5" cy="32.5" r="2" fill="${R}" opacity=".6"/><circle cx="37.5" cy="32.5" r="2" fill="${R}" opacity=".6"/>` +
    `<path d="M30 52C26.5 49 21.5 45.8 22 41.8 22.4 39 25.8 38 28 40 28.8 40.7 29.5 41.6 30 42.6 30.5 41.6 31.2 40.7 32 40 34.2 38 37.6 39 38 41.8 38.5 45.8 33.5 49 30 52Z" fill="${R}"/>`,
  ribbon: // 붉은 댕기를 맨 땋은 머리
    sheet('M30 6C38 6 42 12 42 20 42 26 38 30 34 32H26C22 30 18 26 18 20 18 12 22 6 30 6Z') +
    Array.from({ length: 6 }, (_, i) => `<ellipse cx="30" cy="${36 + i * 4.2}" rx="${4.6 - i * 0.35}" ry="2.6" fill="${I}"/>`).join('') +
    `<path d="M30 60C26 62 22 64 18 63 22 61 26 60 28.6 58ZM30 60C34 62 38 64 42 63 38 61 34 60 31.4 58Z" fill="${R}"/><rect x="27" y="57" width="6" height="4" fill="${R}"/>`,
  dark: // 커다란 어둠 덩어리, 눈 둘
    sheet('M6 62C4 46 8 30 18 22 24 17 28 16 32 16 44 16 54 28 55 44 56 52 55 58 54 62Z') +
    sheet('M14 26C10 20 12 12 18 10 16 16 18 20 20 22ZM46 26C50 20 48 12 42 10 44 16 42 20 40 22Z') +
    `<ellipse cx="24" cy="36" rx="4" ry="2.4" fill="${R}"/><ellipse cx="38" cy="36" rx="4" ry="2.4" fill="${R}"/>` +
    `<circle cx="24.5" cy="36" r="1" fill="${I}"/><circle cx="38.5" cy="36" r="1" fill="${I}"/>`,
  scholar: // 갓 쓴 선비, 책
    sheet('M15 60C16 46 22 40 30 40S44 46 45 60Z') +
    `<ellipse cx="30" cy="27" rx="7.5" ry="8.5" fill="${P}" stroke="${I}" stroke-width="1.6"/>` +
    `<path d="M10 20c6-2.6 34-2.6 40 0" stroke="${I}" stroke-width="2.4" fill="none"/>` + `<path d="M23.5 19.5C23.5 11 36.5 11 36.5 19.5" fill="none" stroke="${I}" stroke-width="2"/>` +
    `<path d="M26 27.5c1 .7 2 .7 3 0M31 27.5c1 .7 2 .7 3 0" stroke="${I}" stroke-width="1.2" fill="none"/>` +
    `<path d="M18 48l12 4 12-4v10l-12 4-12-4Z" fill="${P}" stroke="${I}" stroke-width="1.3"/><path d="M30 52v10" stroke="${I}" stroke-width="1"/><path d="M21 51.5l6 2M33 53.5l6-2" stroke="${R}" stroke-width="1"/>`,
  hungry: // 아귀: 바늘 목, 큰 입, 불룩한 배
    `<circle cx="30" cy="16" r="10" fill="${I}"/>` +
    `<path d="M22 19C25 25 35 25 38 19 34 21 26 21 22 19Z" fill="${R}"/>` + `<path d="M23 19.5 25 22 27 20 29 22.6 31 20 33 22.4 35 20 37 19.5" stroke="${P}" stroke-width="1" fill="none"/>` +
    eyes(26, 34, 13, 1.6) +
    `<path d="M29 26h2v6h-2Z" fill="${I}"/>` + `<ellipse cx="30" cy="46" rx="15" ry="13" fill="${I}"/>` +
    `<path d="M20 58 18 64M40 58 42 64" stroke="${I}" stroke-width="2"/>`,
  totem: // 장승
    `<path d="M19 64V16C19 8 41 8 41 16V64Z" fill="${P}" stroke="${I}" stroke-width="1.8"/>` +
    sheet('M17 16C18 6 42 6 43 16 38 12 22 12 17 16Z') +
    `<circle cx="25" cy="25" r="4.2" fill="none" stroke="${I}" stroke-width="2"/><circle cx="35" cy="25" r="4.2" fill="none" stroke="${I}" stroke-width="2"/>` +
    eyes(25, 35, 25, 1.4, I) + `<path d="M28 29h4l-2 6Z" fill="${I}"/>` +
    `<path d="M23 40h14v5H23Z" fill="${R}"/><path d="M25.5 40v5M28.5 40v5M31.5 40v5M34.5 40v5" stroke="${P}" stroke-width=".9"/>` +
    `<path d="M24 50h12M24 55h12M24 60h12" stroke="${I}" stroke-width="1.6"/>`,
  bead: // 빛나는 여우 구슬
    `<circle cx="30" cy="32" r="13" fill="${R}"/>` + `<circle cx="30" cy="32" r="18" fill="none" stroke="${I}" stroke-width="1.4" stroke-dasharray="3 3"/>` +
    `<circle cx="30" cy="32" r="23" fill="none" stroke="${I}" stroke-width=".8" stroke-dasharray="1 4"/>` +
    `<path d="M24 26c2-3 5-4 8-3.6" stroke="${P}" stroke-width="2" fill="none" stroke-linecap="round"/>` +
    sheet('M10 60C16 52 24 52 30 56 36 52 44 52 50 60Z'),
  crow: // 종이를 문 저승까마귀
    sheet('M8 40C14 30 24 26 34 28 38 22 44 20 48 23L54 24 48 27C48 34 44 40 38 42 32 44 26 44 20 48 18 50 14 52 10 52 13 48 14 46 14 44 12 44 10 42 8 40Z') +
    `<circle cx="45.4" cy="24.6" r="1.2" fill="${R}"/>` +
    `<path d="M50 25l9 4-3 7-8-3Z" fill="${P}" stroke="${I}" stroke-width="1"/><path d="M51 28.5l5 2M50.4 31l4 1.6" stroke="${R}" stroke-width=".8"/>` +
    `<path d="M28 44l-2 10M34 43l1 10" stroke="${I}" stroke-width="1.6"/>`,
  goblin: // 방망이 든 도깨비
    sheet('M14 60C14 46 20 40 28 40S42 46 42 60Z') +
    `<circle cx="28" cy="28" r="11" fill="${I}"/>` + sheet('M20 20 17 10 24 17ZM36 20 39 10 32 17Z') +
    eyes(24, 32, 27, 1.8) + `<path d="M22 33c4 3 8 3 12 0" stroke="${P}" stroke-width="1.6" fill="none"/>` +
    `<path d="M40 50 52 20" stroke="${I}" stroke-width="3.4" stroke-linecap="round"/><path d="M49 28 55 30M47.6 32 53.6 34M50.4 24 56.4 26" stroke="${I}" stroke-width="2.2" stroke-linecap="round"/>` +
    `<circle cx="52" cy="14" r="3" fill="${R}"/><circle cx="56" cy="20" r="2" fill="${R}"/>`,
  toad: // 업두꺼비, 등에 엽전
    sheet('M8 52C8 40 18 32 30 32S52 40 52 52C52 56 48 58 44 58H16C12 58 8 56 8 52Z') +
    `<circle cx="20" cy="32" r="5" fill="${I}"/><circle cx="40" cy="32" r="5" fill="${I}"/>` + eyes(20, 40, 31.5, 2.2) + `<circle cx="20" cy="31.5" r="1" fill="${I}"/><circle cx="40" cy="31.5" r="1" fill="${I}"/>` +
    `<path d="M18 46c8 4 16 4 24 0" stroke="${P}" stroke-width="1.4" fill="none"/>` +
    `<circle cx="30" cy="20" r="7" fill="${R}"/><rect x="27.6" y="17.6" width="4.8" height="4.8" fill="${P}"/>`,
  pawn: // 주판
    `<rect x="8" y="16" width="44" height="34" rx="2" fill="none" stroke="${I}" stroke-width="2.4"/>` +
    `<path d="M8 26h44" stroke="${I}" stroke-width="2"/>` +
    [14, 22, 30, 38, 46].map((x, i) => `<path d="M${x} 16v34" stroke="${I}" stroke-width="1"/>` +
      `<ellipse cx="${x}" cy="${i % 2 ? 20 : 23}" rx="3.4" ry="2.2" fill="${i === 2 ? R : I}"/>` +
      [0, 1, 2].map(k => `<ellipse cx="${x}" cy="${(i % 2 ? 31 : 36) + k * 4.5}" rx="3.4" ry="2.2" fill="${I}"/>`).join('')).join('') +
    `<path d="M18 56h24" stroke="${R}" stroke-width="2"/>`,
  money: // 엽전 눈 돈귀신
    ghostBody(13, 12, 34, 46) +
    [23, 37].map(x => `<circle cx="${x}" cy="28" r="5" fill="${R}"/><rect x="${x - 1.8}" y="26.2" width="3.6" height="3.6" fill="${P}"/>`).join('') +
    `<path d="M24 40c4 3 8 3 12 0" stroke="${I}" stroke-width="1.4" fill="none"/><path d="M28 41.5v3M32 41.5v3" stroke="${I}" stroke-width="1"/>`,
  rag: // 자루를 멘 넝마주이
    `<path d="M30 30C38 18 52 22 52 36 52 46 46 52 38 52Z" fill="${P}" stroke="${I}" stroke-width="1.6"/>` +
    `<path d="M38 26c4 0 8 2 9 6" stroke="${R}" stroke-width="1.6" fill="none"/>` +
    ghostBody(10, 22, 28, 36) + eyes(19, 27, 35, 1.5, I) +
    `<path d="M20 42h6" stroke="${I}" stroke-width="1.3"/><path d="M33 34 40 28" stroke="${I}" stroke-width="2"/>`,
  empty: // 빈집 창 안의 눈
    `<path d="M8 30 30 12 52 30" fill="none" stroke="${I}" stroke-width="3"/>` +
    `<path d="M13 28V58H47V28" fill="${P}" stroke="${I}" stroke-width="2"/>` +
    `<rect x="19" y="34" width="12" height="11" fill="${I}"/><rect x="36" y="42" width="7" height="16" fill="${I}"/>` +
    eyes(22.6, 27.4, 39.5, 1.2, R) +
    `<path d="M13 58h34" stroke="${I}" stroke-width="2"/><path d="M40 20v-6h4v9" fill="none" stroke="${I}" stroke-width="2"/>`,
  mimic: // 흰 털 장산범, 벌린 입
    `<path d="M6 54C6 40 14 30 26 28 32 20 44 18 50 24 56 30 54 40 48 44 46 50 44 54 40 56H34L32 50 26 52 22 58H16L16 50C12 52 8 54 6 54Z" fill="${P}" stroke="${I}" stroke-width="1.8"/>` +
    Array.from({ length: 7 }, (_, i) => `<path d="M${12 + i * 4} ${36 - (i % 3)}c-1 4 0 7 2 9" stroke="${I}" stroke-width=".9" fill="none"/>`).join('') +
    `<path d="M44 34C48 36 52 36 54 33 52 40 46 42 42 40Z" fill="${R}"/>` +
    `<path d="M45 35l1 2 1-1.8 1 2 1-1.8" stroke="${P}" stroke-width=".8" fill="none"/>` +
    `<ellipse cx="45" cy="27" rx="2.2" ry="1.4" fill="${I}"/>`,
};

export function ghostArt(id: JokerId): string {
  return ART[id];
}

export function ghostSvg(id: JokerId): string {
  return `<svg viewBox="0 0 60 64" xmlns="http://www.w3.org/2000/svg" class="ghost-svg">${ART[id]}</svg>`;
}

export function oldManSvg(): string {
  // 영감: 귀신 칸에 앉는 특별 칸
  return `<svg viewBox="0 0 60 64" xmlns="http://www.w3.org/2000/svg" class="ghost-svg">
    <path d="M15 62C16 48 22 42 30 42S44 48 45 62Z" fill="${I}"/>
    <ellipse cx="30" cy="31" rx="9" ry="10" fill="${P}" stroke="${I}" stroke-width="1.6"/>
    <path d="M21 24C23 16 37 16 39 24 35 21 25 21 21 24Z" fill="${I}" opacity=".35"/>
    <circle cx="26" cy="30.5" r="3" fill="none" stroke="${I}" stroke-width="1.2"/><circle cx="34" cy="30.5" r="3" fill="none" stroke="${I}" stroke-width="1.2"/>
    <path d="M29 30.5h2" stroke="${I}" stroke-width="1.2"/>
    <path d="M26 37c2.6 2 5.4 2 8 0" stroke="${I}" stroke-width="1.3" fill="none"/>
    <path d="M44 50h10v12H44Z" fill="${R}"/><path d="M46 54h6" stroke="${P}" stroke-width="1"/>
  </svg>`;
}
