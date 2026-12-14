# 노잣돈

죽은 뒤 49일 동안 저승 대왕들에게 카드로 심판받는 덱빌딩 로그라이크. 포커 족보로 공덕을 쌓아 업보를 갚고 환생을 따낸다. 아이폰 사파리 세로 화면용 웹게임. 서버 없이 돌아가고 진행은 브라우저(localStorage)에 저장된다.

- 플레이: https://choihs-ai.github.io/card/ (main에 올라가면 GitHub Actions가 시험 → 빌드 → 배포)
- 아이폰에서는 사파리 공유 → 홈 화면에 추가하면 주소창 없이 전체 화면으로 열린다.
- 규칙, 수치, 화면 배치: [SPEC.md](SPEC.md)
- 이야기와 대사: [STORY.md](STORY.md)
- 흐름 시험(e2e)은 push마다 따로 도는 워크플로(`.github/workflows/e2e.yml`)가 돌린다. 배포를 막지는 않는다.

## 실행

```bash
npm install
npm run dev        # 개발 서버
npm test           # 단위 테스트 (족보, 공덕 계산, 판 흐름, 봇 연기 시험)
npm run build      # 타입 검사 + dist/ 빌드
npm run bot -- 1000 simple,smart,oath   # 자동 플레이 봇 1000판씩 (oath = 맹세를 쓰는 전략 봇)
npx tsx tools/bot/meta.ts 50 20         # 봇 50명이 20판씩 이어서 하며 향을 모으고 쓴다 (판 순서별 환생률)
npx tsx tools/bot/tune.ts 200 0.15/7    # 업보 곡선·한 배율 조정 (첫 판, 뒤에 full을 붙이면 장부를 다 채운 판)
npm run build && npm run e2e            # 아이폰 화면 크기로 흐름 시험 (Playwright 1.63 필요)
```

## 구조

```
src/core/     규칙. DOM 없이 돌아간다 (봇과 테스트가 그대로 쓴다)
  rng.ts        시드 난수. 덱·주막·꾸러미·대왕이 각자 다른 흐름을 쓴다
  hands.ts      족보 판정
  scoring.ts    공덕 계산. 화면이 그대로 재생하는 단계 목록을 돌려준다
  jokers.ts     귀신 30종
  bosses.ts     대왕 8명
  oath.ts       업경 앞 맹세 (족보 맹세, 깨면 업보 1.25배)
  meta.ts       저승 장부 (판이 끝나도 남는 향, 단골 혜택, 잠긴 귀신)
  review.ts     주막 주인 훈수 (낸 손과 그때 낼 수 있었던 가장 센 손 비교)
  run.ts        한 판의 상태와 행동 (내기, 버리기, 정산, 주막, 꾸러미)
  balance.ts    수치 표
src/art/      손으로 짠 SVG (카드, 귀신, 대왕, 인물, 배경)
src/audio/    효과음. public/sounds의 녹음 파일을 먼저 쓰고, 없으면 잡음 기반 합성음
src/story/    장면 대사
src/ui/       화면
tests/unit/   vitest
tests/e2e/    Playwright 흐름 시험
tools/bot/    자동 플레이 봇
```

## 효과음 파일 넣기

`public/sounds/README.md` 참고. 파일을 넣고 `manifest.json`에 이름을 적으면 합성음 대신 그 파일이 나온다. 매번 음높이가 ±5% 흔들린다.
