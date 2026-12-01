# 이벤트 붙이고 떼기

이벤트 하나 = 파일 하나 (`src/events/list/<id>.ts`). 게임 로직과 이어지는 곳은 `src/events/runtime.ts` 의 함수 넷뿐이다.

| 훅 | 게임에서 쓰는 곳 | 예 |
| --- | --- | --- |
| `bonus(kind, cfg)` | 모든 보너스 합(`progress.ts bonus`) | 주말 EXP +50% |
| `rateUp(cfg)` | 팬카드 · 꾸미기 뽑기 (등급이 정해진 뒤 같은 등급 후보 중) | 픽업 팬 등장 확률 UP |
| `dailyMail(cfg, n)` | 하루 한 번(실제 날짜) 우편 (`timeflow.ts`) | 오픈 기념 7일 출석 |
| `days(cfg)` | 요일 제한 | 토 · 일만 |

## 붙이기
1. `src/events/list/` 에 파일을 만든다 (`weekend_xp.ts` 를 본보기로). `id` 는 영소문자 · 숫자 · `_` `-`.
2. `src/events/registry.ts` 의 `EVENTS` 에 한 줄 더한다.
3. 기본은 꺼 둔다 (`defaults.enabled: false`). 운영은 서버 `events` 표에서 켜고 기간 · 수치를 정한다 (docs/SERVER.md).
   서버 수치는 `config` 기본값과 같은 종류(숫자 · 글자 · 글자 목록)일 때만 받는다.

## 떼기
`registry.ts` 에서 그 줄을 지우고 파일을 지운다. 세이브에 남은 기록(`eventDays`)은 무시되니 그대로 둬도 된다.

## 홈 표시
켜진 이벤트는 홈 위쪽 띠에 아이콘 · 이름 · 설명 · 남은 시간으로 보인다.
