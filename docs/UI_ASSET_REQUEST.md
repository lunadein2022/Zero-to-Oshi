# Zero to Oshi — UI 에셋 제작 요청서

캐릭터·시청자 카드·동료·배경 일러스트는 제가 만들어 둘게요. 이 문서는 **직접 만들어 주실 UI(버튼·아이콘·프레임)** 목록이에요.

## 0. 공통 규칙 (꼭 지켜 주세요)

| 항목 | 규칙 |
| --- | --- |
| 넣는 위치 | 레포의 `public/ui/` 폴더 (없으면 만들기) |
| 파일 형식 | **PNG(투명 배경)** 또는 WebP. 사진처럼 꽉 찬 이미지만 JPG 가능 |
| 크기 | 아래 표의 크기는 **@3x 기준(아이폰 실제 픽셀)** 이에요. 화면에선 1/3 크기로 보여요 |
| 파일 이름 | 표의 이름을 **그대로** 써 주세요 (영문 소문자, `_`). 이름만 맞으면 게임이 **자동으로 교체**해요 |
| 눌림 상태 | 버튼은 `이름.png`(기본) + `이름_p.png`(눌림)를 권장해요. `_p`가 없으면 코드로 살짝 눌림 처리 |
| 비활성 상태 | `이름_d.png`(선택). 없으면 코드로 회색 처리 |
| 늘어나는 버튼 | **9-slice** 표시된 것은 가로로 늘어나요. 모서리 장식은 **바깥 48px 안쪽**에만, 가운데는 단색/단순 그라데이션으로 |
| 글자 | 버튼 이미지 안에 **글자는 넣지 말아 주세요** (글자는 코드로 올려요). 예외: 로고, LEVEL UP 같은 연출 글자 |
| 톤 | 밝은 파스텔(라벤더 #9B7FE0, 핑크 #FF6FA8, 민트 #2EC4A6, 크림 #FFF8E6), 두꺼운 흰 외곽선 + 아래쪽 진한 그림자(입체감), 반짝임 하이라이트 |

> 우선순위: ★ = 먼저 있으면 체감이 큰 것 / ☆ = 나중에 있어도 됨. 일부만 넣어도 돼요. 없는 건 지금처럼 코드 스타일로 보여요.

---

## 1. 메인 버튼 (9-slice) ★

| 파일명 | 크기(px) | 쓰는 곳 | 설명 |
| --- | --- | --- | --- |
| `btn_primary.png` / `_p` | 720×168 | 데뷔하기·확인·저녁으로·잠자기 | 메인 보라 버튼 |
| `btn_secondary.png` / `_p` | 720×168 | 취소·나중에·타이틀로 | 흰색/연보라 보조 버튼 |
| `btn_live.png` / `_p` | 960×200 | ● ON AIR (방송 시작) | 가장 화려하게. 핑크~빨강, 반짝 |
| `btn_finale.png` / `_p` | 960×200 | 대형 기념 라이브 | 골드+핑크 |
| `btn_danger.png` | 720×168 | 데이터 지우기 | 빨강 계열 |
| `btn_small.png` / `_p` | 360×132 | 1x·2x·AUTO 같은 작은 칩 버튼 | 둥근 알약 |
| `btn_close.png` | 132×132 | 창 닫기 X | 원형, 아이콘 포함 |
| `btn_back.png` | 132×132 | 뒤로 ← | 원형, 아이콘 포함 |
| `btn_arrow_l.png` / `btn_arrow_r.png` | 144×144 | 캐릭터 선택 ‹ › | 아이콘 포함 |

## 2. 하단 탭바 ★

| 파일명 | 크기(px) | 설명 |
| --- | --- | --- |
| `tabbar_bg.png` | 1170×330 | 하단 바 배경 (가운데 홈 버튼 자리 위로 볼록) |
| `tab_upgrade.png` | 216×216 | 강화 탭 아이콘 (마이크+망치 느낌) |
| `tab_cards.png` | 216×216 | 팬카드(뽑기) 탭 아이콘 |
| `tab_home.png` | 288×288 | 가운데 큰 홈 버튼 (집/방송 부스) |
| `tab_crew.png` | 216×216 | 동료 탭 아이콘 |
| `tab_menu.png` | 216×216 | 메뉴(도감·기록·설정) 탭 아이콘 |
| `tab_glow.png` | 288×288 | 선택된 탭 뒤에 깔리는 빛 (☆) |

## 3. 홈 화면 오른쪽 둥둥 아이콘 ★ (168×168, 아이콘+테두리 포함)

| 파일명 | 설명 |
| --- | --- |
| `side_mission.png` | 일일 미션 (체크리스트) |
| `side_dice.png` | 오늘의 주사위 |
| `side_gacha.png` | 팬레터 뽑기 |
| `side_gift.png` | 선물 상자 이벤트 |
| `side_letter.png` | 팬레터함 |
| `side_badge.png` | 빨간 알림 점 (48×48) |

## 4. 상단 HUD ★

| 파일명 | 크기(px) | 설명 |
| --- | --- | --- |
| `hud_profile_frame.png` | 288×288 | 왼쪽 위 캐릭터 얼굴 원형 프레임 (가운데 투명) |
| `hud_level_badge.png` | 132×132 | 레벨 숫자가 올라갈 방패/별 배지 |
| `hud_nameplate.png` | 600×144 (9-slice) | 이름·방송력 들어가는 판 |
| `hud_pill.png` | 420×96 (9-slice) | 재화 칸 (하트, 티켓, 돈) |
| `hud_plus.png` | 72×72 | 재화 칸 오른쪽 + 버튼 (☆) |
| `gauge_frame.png` | 600×60 (9-slice) | 게이지 틀 |
| `gauge_fill_stamina.png` / `_mental` / `_life` / `_xp` / `_hype` | 600×60 (9-slice) | 게이지 채움 (체력 노랑, 멘탈 보라, 현생 민트, 경험치 핑크, 텐션 무지개) |

### 재화·스탯 아이콘 (96×96) ★

`ic_heart`(하트=탭 재화), `ic_ticket`(팬레터 티켓=뽑기), `ic_money`(돈), `ic_p`(방송 포인트), `ic_follower`(팔로워), `ic_power`(방송력), `ic_stamina`(체력), `ic_mental`(멘탈), `ic_life`(현생), `ic_contro`(논란), `ic_xp`(경험치), `ic_view`(시청자 눈), `ic_star`(등급 별)

## 5. 퀘스트 스테이지 바 (상단 "1-3 ▶ ▶ ? 🎁") ★

| 파일명 | 크기(px) | 설명 |
| --- | --- | --- |
| `quest_bar.png` | 900×120 (9-slice) | 바 배경 |
| `quest_node_done.png` | 96×96 | 깬 칸 |
| `quest_node_now.png` | 96×96 | 지금 칸 (반짝) |
| `quest_node_lock.png` | 96×96 | 잠긴 칸 (?) |
| `quest_node_boss.png` | 120×120 | 장 목표 칸 (왕관/보스) |
| `quest_chest.png` / `_open` | 132×132 | 보상 상자 닫힘/열림 |

## 6. 방송(라이브) 화면 ★

| 파일명 | 크기(px) | 설명 |
| --- | --- | --- |
| `react_lol.png` / `_p` | 168×168 | 😂 ㅋㅋ 반응 버튼 (노랑) |
| `react_love.png` / `_p` | 168×168 | 💖 고마워 (핑크) |
| `react_wow.png` / `_p` | 168×168 | 😲 헐! (하늘) |
| `react_ask.png` / `_p` | 168×168 | 💬 대답 (보라) |
| `react_troll.png` / `_p` | 168×168 | 🚫 차단 (빨강) |
| `react_skill.png` / `_ready` | 216×216 | 필살기 버튼 (충전 중/준비 완료) |
| `live_badge.png` | 240×84 | ● LIVE 배지 |
| `grade_S.png` `grade_A.png` `grade_B.png` `grade_C.png` | 360×360 | 방송 등급 도장 (글자 포함) |
| `alert_follow.png` / `alert_tip.png` / `alert_raid.png` | 900×150 (9-slice) | 팔로우·후원·레이드 알림 배너 |
| `combo_digits.png` | 1000×140 | 콤보 숫자 0~9 가로 한 줄 (각 100×140) (☆) |
| `fx_perfect.png` | 720×240 | PERFECT 글자 연출 |
| `fx_good.png` | 600×200 | GOOD 글자 연출 (☆) |
| `fx_levelup.png` | 900×300 | LEVEL UP 글자 연출 |
| `fx_raid.png` | 900×300 | RAID! 글자 연출 (☆) |
| `ctrl_pause.png` `ctrl_play.png` `ctrl_skip.png` `ctrl_auto.png` | 120×120 | 방송 조작 아이콘 |

## 7. 팬카드(가챠) ★

| 파일명 | 크기(px) | 설명 |
| --- | --- | --- |
| `card_frame_N.png` / `_R` / `_SR` / `_SSR` | 600×840 | 카드 테두리 (가운데 일러스트 자리 투명). SSR은 금빛·무지개 |
| `card_back.png` | 600×840 | 카드 뒷면 (뽑기 연출에서 뒤집힘) |
| `card_slot_empty.png` | 600×840 | 응원단 빈 슬롯 |
| `rarity_N.png` `rarity_R.png` `rarity_SR.png` `rarity_SSR.png` | 180×90 | 등급 딱지 (글자 포함) |
| `gacha_btn1.png` / `gacha_btn10.png` | 600×168 | 1회/10회 뽑기 버튼 (☆, 없으면 btn_primary 사용) |

## 8. 패널·창·타일 ★

| 파일명 | 크기(px) | 설명 |
| --- | --- | --- |
| `panel.png` | 900×900 (9-slice, 모서리 72px) | 아래쪽 행동 패널·창 바탕 |
| `modal_ribbon.png` | 900×180 | 창 제목 리본 |
| `tile.png` / `tile_on.png` | 330×330 (9-slice) | 행동 타일 바탕 (기본/선택됨) |
| `tab_chip.png` / `tab_chip_on.png` | 360×120 (9-slice) | 화면 안 소분류 탭 (도감: 팬카드/클립/굿즈) |
| `toggle_on.png` / `toggle_off.png` | 156×90 | 설정 스위치 |
| `bubble.png` | 600×240 (9-slice) | 캐릭터 말풍선 (꼬리 아래쪽) |
| `guide_finger.png` | 144×144 | 튜토리얼 손가락 포인터 |
| `cutin_band.png` | 1170×300 (9-slice) | 장 승급·레벨업 컷인 띠 |

## 9. 행동·장비 아이콘 (192×192, 일러스트 아이콘) ☆

**낮 행동:** `act_work`(알바), `act_study`(공부), `act_friend`(친구), `act_chores`(장보기·집안일), `act_walk`(산책·운동), `act_sleep`(푹 자기), `act_manage`(채널 운영 회의)

**저녁 행동:** `eve_clip`(클립 편집), `eve_practice`(연습), `eve_setup`(세팅), `eve_rest`(휴식), `eve_sns`(SNS 홍보), `eve_ego`(에고서핑), `eve_allnight`(밤샘)

**방송 주제:** `topic_talk`(잡담), `topic_game`(게임), `topic_song`(노래)

**장비 강화:** `eq_mic`(마이크), `eq_cam`(웹캠·페이스트래킹), `eq_light`(조명), `eq_chair`(의자), `eq_pc`(PC)

**미션:** `ms_stream`(방송 완주), `ms_combo`(콤보), `ms_block`(차단), `ms_thanks`(감사), `ms_perfect`(퍼펙트), `ms_grade`(등급), `ms_evening`(저녁 활동), `ms_score`(리액션 점수)

## 10. 로고·앱 아이콘 ★

| 파일명 | 크기(px) | 설명 |
| --- | --- | --- |
| `logo_title.png` | 1080×540 | "Zero to Oshi / 하꼬에서 최애까지" 로고 (글자 포함, 투명 배경) |
| `../icons/icon-512.png` | 512×512 | 앱 아이콘 (홈 화면에 보이는 것) |
| `../icons/icon-192.png` | 192×192 | 앱 아이콘 작은 것 |
| `../icons/icon-maskable-512.png` | 512×512 | 안드로이드용, 가운데 70% 안에만 그림 |
| `../icons/apple-touch-icon.png` | 180×180 | 아이폰용 (투명 X, 배경 꽉 채우기) |

---

## 제가 만드는 것 (참고, 바꾸고 싶으면 같은 이름으로 덮어쓰면 돼요)

`public/assets/` — 캐릭터 3명 × 표정·포즈(`avatar_{luna,momo,mint}_{neutral,happy,panic,sad,blink,talk,wink,pout,shy,laugh,sing,aegyo,cheer}.webp`), 시청자 카드 12명(`fan_*.webp`), 동료 4명(`comp_*.webp`), 배경(`bg_*`, `life_*`, `end_*`), 소품(`prop_gacha`, `prop_gift`, `prop_letter`)

## 넣는 방법

1. 만든 파일을 `public/ui/`에 넣기 (이름 그대로)
2. GitHub에 올리기 (커밋·푸시) → 자동으로 빌드될 때 목록에 잡혀서 적용돼요
3. 바로 적용이 안 보이면 앱을 한 번 껐다 켜 주세요 (캐시)

## v3.1 추가 요청 에셋
- 하단 탭 아이콘 5종 (tab_upgrade, tab_cards, tab_home, tab_crew, tab_menu): 현재 AI 생성본 적용. 직접 제작 시 public/assets/tab_*.webp 256x256 투명 배경으로 교체.
- 꾸미기 아이템 일러스트: 마이크 4, 헤어 4, 의상 4 (현재는 이모지 아이콘 + 헤어 색상 필터/의상 오라 대체). id: mic0-3, hair0-3, fit0-3, 각 256x256 아이콘 + 전신 레이어(720x960 투명).
- 후원 컷인 배경, 미니게임 아이콘, SNS 플랫폼 로고(팬카페/X/YouTube/Instagram/TikTok) 각 128x128.
- 남캐 3종 표정 8종씩은 public/assets/avatar_{duke,butler,undine}_*.webp (제작 완료).
