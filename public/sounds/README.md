# 효과음 파일

여기에 녹음 파일을 넣고 `manifest.json`에 파일 이름을 적으면, 게임이 합성음 대신 그 파일을 쓴다.

- 파일 이름은 소리 이름과 같게: `card-draw.m4a`, `tick.ogg` 처럼
- 아이폰 사파리에서 확실히 재생되도록 `.m4a`(AAC)를 권장. `.ogg`는 사파리 버전에 따라 안 될 수 있다.
- manifest 예: `["card-draw.m4a", "card-pick.m4a", "shuffle.m4a"]`
- 목록에 없는 소리는 계속 노이즈 합성음으로 나온다.

소리 이름: card-draw, card-pick, card-unpick, card-play, card-discard, shuffle, tick, mult-add, mult-x, flame-out, coin, buy, stamp, gong, hell, ui-tap

추천 출처: Kenney Casino Audio (CC0). 카드 넘김·셔플·칩 소리가 들어 있다. 매핑은 SPEC.md 16장 표 참고.
