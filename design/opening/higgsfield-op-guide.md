# Zero to Oshi 오프닝 애니메이션 · Higgsfield 제작 가이드

- 길이: **1:45.3** (곡 0:00 ~ 1:45.3). 1절 후렴 마지막 "Zero to Oshi! 나의 세계가 시작돼!"가 끝나고 밴드가 멈추는 지점이 1:45.3이라 여기서 자르면 자연스럽게 끝난다. 정확히 1:40에서 자르면 후렴 마지막 줄 도중에 끊긴다.
- 잘라 둔 음원: `design/opening/op-audio-0000-0145.mp3` (끝 0.2초 페이드)
- 화면비: 16:9 가로 (게임 UI와 동일), 1080p 이상

> 아래 구간 시각은 음원 파형과 주파수 대역을 분석해 **추정**한 값이다. 가사 위치는 편집 프로그램에서 귀로 한 번 확인하고 맞춘다.
> 템포는 약 **178 BPM**으로 측정됐다(1박 0.337초, 1마디 1.348초). 컷은 마디 단위로 바꾸면 박자에 맞는다.

---

## 0. 30초 블록 방식 (Kling 4.0) — 4번 생성으로 초안 완성

Higgsfield의 Kling 4.0은 한 번에 **최대 30초**를 만들고, 프롬프트에 따라 컷을 **자동으로** 나눈다(멀티샷). 레퍼런스는 **최대 15개**(이미지 최대 10장, 영상 최대 5개)이고, 저장한 피사체(subject)는 **최대 7개**까지 넣을 수 있으며 이것도 15개에 포함된다. 시작·끝 프레임 또는 키프레임 최대 10장을 쓰는 Frames 모드도 있다. 7인 캐릭터를 피사체 7개로 저장하면 정확히 들어간다.

### 블록 나누기 (곡 구간 경계에 맞춤, 모두 30초 이하)

| 블록 | 곡 구간 | 길이 | 내용 | 음원 조각 |
|---|---|---|---|---|
| A | 0:00 – 0:27.2 | 27.2초 | 카운트다운 · ON AIR · 7인 실루엣 · 로고 자리 · 시청자 0 | `block-A.mp3` |
| B | 0:27.2 – 0:47.2 | 20.0초 | 1절: 7명 귀가 (얼굴 안 보임) | `block-B.mp3` |
| C1 | 0:47.2 – 1:01.3 | 14.1초 | 프리코러스: ON AIR · 아바타 등장 · 0→1 | `block-C.mp3` 앞 14.1초 |
| C2 | 1:01.3 – 1:15.4 | 14.1초 | 후렴 앞부분: 루나 · 모모 · 밍트 | `block-C.mp3` 뒤 14.1초 |
| D | 1:15.4 – 1:45.3 | 29.9초 | 후렴 뒷부분: 세라 · 이안 · 유하 · 태오 / 피날레 콘서트 | `block-D.mp3` |

### 준비

1. 2-3번 항목에서 만든 캐릭터 시트 7장을 Kling 4.0의 **피사체(subject) 7개**로 저장한다.
2. 블록마다 아래 첨부물을 넣는다. 음원 조각은 UI에서 오디오 레퍼런스가 받아지면 넣고(Kling 공식 발표상 Omni Reference가 오디오를 포함), 안 받아지면 빼고 편집에서 맞춘다. 생성된 소리는 쓰지 않는다.
3. 프롬프트 안의 초 표시는 **블록 시작 기준**이다.

### 블록 A (27.2초)
첨부: 피사체 7개, `bg_room0.webp`, `stage_live.webp`, (가능하면) `block-A.mp3`
```
27-second hopeful Japanese idol anime TV opening sequence, multiple shots with hard cuts on the beat.
0-2s: dark small streaming room at night, a computer monitor in standby, its red power LED blinks three times.
2-6s: fast drone fly-through over a Korean city at dusk, seven apartment windows light up one after another.
6-9s: extreme close-up, a fingertip presses a glowing stream-start key, a red ON AIR lamp switches on.
9-11.5s: monitor light floods the room, sparkling particles burst toward the camera, fade to white.
11.5-15s: the seven characters stand in a row as backlit silhouettes on a dark stage, stage lights slam on one by one from left to right.
15-22.5s: camera rushes upward through a night sky full of stars and radio waves, a burst of purple and pink light opens in the center, leaving empty space in the middle.
22.5-27s: seven small glowing monitors in a grid in darkness, each showing an empty chat window, slow pull-back, lonely blue mood.
```
+ 3번 항목의 스타일 문구

### 블록 B (20초)
첨부: `bg_room0~3.webp` (피사체는 넣지 않는다. 넣으면 실제 모습 대신 버튜버 모습이 나올 수 있다), (가능하면) `block-B.mp3`
```
20-second anime montage of seven people coming home in the evening, one shot each, hard cuts, faces never visible (shown from behind, hands, feet, silhouettes only).
0-2.7s: a young woman opens the door to a dark room full of canvases and paint tubes, drops her bag, turns on a small lamp.
2.7-5.4s: close-up of a school backpack with a star keychain dropped onto a desk next to a microphone and idol posters on the wall, a hand switches on a ring light.
5.4-8.1s: sneakers kicked off at a front door, camera tilts up to a gaming PC booting with mint RGB lights.
8.1-10.8s: an office ID badge and a laptop bag are set down on a tidy shelf, a hand switches on a soft desk lamp, city lights through the window.
10.8-13.5s: a tall slim man seen from behind sets down a worn guitar case and plugs a cable into a small amp, the amp light turns on.
13.5-16.2s: a young man's sneakers slide into a room with a dance step, he lands sitting on a spinning chair.
16.2-20s: late night desk under a warm lamp, a broad-shouldered man's hands put on headphones and pull a broadcast microphone arm closer, an ON lamp lights up.
```
+ 스타일 문구

### 블록 C (28.2초) — 필터에 자주 걸려서 두 개로 나눔

블록 C에는 필터가 싫어하는 요소가 몰려 있다: 변신(`transformation`, `silhouette`, `dressed`), 모모가 두 번 나오고 윙크를 함, 피사체 7개 동시 첨부. 그래서 **C1(14.1초)과 C2(14.1초)로 나눠** 생성한다. 어느 쪽이 걸리는지도 바로 알 수 있다.

**피사체 교체 먼저:** 모모 피사체가 저장소 그림(배가 드러난 상의)으로 저장돼 있으면 소매와 무릎 길이 치마가 있는 새 시트로 바꾼다. 이게 제일 흔한 원인이다.

#### C1 (0:47.2 – 1:01.3, 14.1초)
첨부: 피사체 7개, `bg_room0.webp`
변신 대신 **방송 화면이 아바타 화면으로 바뀌는** 연출로 바꿨다.
```
14-second anime sequence, multiple shots with hard cuts on the beat.
0-2.7s: seven red ON AIR lamps switch on one after another in split panels, lines of light connect them.
2.7-10.8s: quick montage of seven streaming monitors, about one second each: the screen flickers with colorful static, then switches on to show each character from the reference waving hello in their stream outfit: Luna, Momo, Mint, Sera, Ian, Yuha, Teo.
10.8-14.1s: Momo waves shyly at her streaming camera, then smiles brightly in surprise as a soft glow appears on the screen and a single star floats up.
```
+ 스타일 문구

#### C2 (1:01.3 – 1:15.4, 14.1초)
첨부: 피사체 중 루나 · 모모 · 밍트 3개만, `bg_room1.webp`
```
14-second anime sequence, three shots with hard cuts on the beat, starting with a white flash.
0-4.7s: Luna paints on a large drawing tablet, colorful paint drops fly out of the screen and turn into stars, she tilts her head with a dreamy smile, small floating hearts appear.
4.7-9.4s: Momo sings into a handheld microphone on a sparkling stage set, heart-shaped lights pop on each beat, camera circles around her.
9.4-14.1s: Mint in her mint hoodie plays a video game with a controller, wins, jumps up laughing and raises her fist, mint light streaks fill the room.
```
+ 스타일 문구

#### 그래도 걸리면
- C1이 걸리면: 피사체를 빼고 2.7–10.8초 줄을 `seven streaming monitors switch on one by one with colorful light` 로만 줄인다. 캐릭터는 편집에서 각자의 캐릭터 시트 이미지를 모니터에 얹는다.
- C2가 걸리면: 모모 줄을 빼고 돌려 본다. 그때 통과하면 모모 피사체 이미지가 원인이다.
- 스타일 문구의 `soft bloom`, `lens flares` 는 문제없지만, 그래도 안 되면 스타일 문구를 `Japanese anime TV opening, cel-shaded 2D, bright colors, no text` 로 짧게 줄인다.

### 블록 D (29.9초)
첨부: 피사체 7개, `stage_live.webp`, `bg_stage.webp`, (가능하면) `block-D.mp3`
```
30-second anime sequence, multiple shots with hard cuts on the beat, building to a triumphant finale.
0-4.6s: Sera in her blazer sits upright in an elegant chair, sips from a teacup and gives a calm confident smile, falling petals of light.
4.6-9.3s: Ian sits on an amp playing a fast electric guitar riff without looking up, floating hearts appear around him, he immediately looks down and starts tuning his guitar.
9.3-14s: Yuha in his cobalt varsity jacket finishes a dance combo and points at the camera begging for praise, then one warm glowing message appears and his ears turn red, he covers his face.
14-18.7s: Teo reads a letter at a radio microphone under a warm lamp, a buzzer flash shows a wrong answer, he lifts one finger asking for one more try with a calm serious face.
18.7-22.1s: crane shot rising from behind all seven on a huge dome concert stage, revealing an endless sea of glowing light sticks, confetti cannons fire.
22.1-27.5s: front hero shot, all seven perform together: Momo sings in the center, Ian plays guitar, Yuha dances, Luna, Mint, Sera and Teo sing and wave, fireworks, fast push-in.
27.5-30s: all seven jump together and freeze in mid-air, a giant burst of white light fills the frame.
```
+ 스타일 문구

### 이 방식의 주의점

- **컷 타이밍은 모델이 정한다.** 멀티샷이 자동이라 프롬프트의 초 표시가 정확히 지켜진다는 보장은 없다. 편집에서 컷 경계를 박자(1마디 1.348초)에 맞춰 조금씩 당기거나 속도를 조절한다.
- **한 컷이 망가지면 블록 전체를 다시 뽑게 된다.** 특히 블록 C의 변신 7연속(약 8초)은 밀도가 높아 몇 명이 빠질 수 있다. 블록 전체를 다시 뽑기보다 망가진 부분만 짧은 클립(Kling 3.0 또는 4.0 짧은 길이, 4번 항목의 컷 단위 방식)으로 다시 만들어 끼우는 게 크레딧이 덜 든다.
- 블록 경계(0:27.2, 0:47.2, 1:15.4)는 곡 구간 경계나 캐릭터가 바뀌는 지점이라 이어 붙여도 어색하지 않다. 블록 C 끝과 D 시작이 캐릭터 교체 지점이다.
- 레퍼런스와 키프레임(Frames 모드)을 한 번에 같이 쓸 수 있는지는 자료에서 확인하지 못했다. UI에서 확인한다.
- 출처: [Kling 4.0 on Higgsfield](https://higgsfield.ai/blog/kling-4-0-on-higgsfield), [Kling 4.0 소개](https://higgsfield.ai/kling-4-0-intro), [Kling 공식 X: Higgsfield 출시](https://x.com/Kling_ai/status/2112928202880401556), [Runware: Kling 4.0 롱테이크·멀티샷](https://runware.ai/docs/models/klingai-video-4-0/guides/long-takes-and-multi-shot)

---

## 0-1. NSFW 필터에 걸릴 때

Higgsfield 필터는 단어와 첨부 이미지를 함께 본다. 이 가이드에서 걸리기 쉬운 것은 다음과 같고, 위 프롬프트는 모두 고쳐 두었다.

- **미성년 표현 + 신체·침대·치마**: `teenage`, `school uniform`, `bed`, `skirt sways`, `shoulders down` 같은 조합. 모모 귀가 장면은 사람 없이 소품(책가방·마이크·링라이트)만 나오게 바꿨다.
- **옷이 생기는 변신 연출**: `outfit forms piece by piece`는 옷을 입기 전 상태를 연상시킨다. 빛 폭발로 가렸다가 **옷을 다 입은 상태로 등장**하게 바꿨다.
- **노출·관능 단어**: `sexy`, `corset`, `sleeveless`, `heels slipping off`, `lets her hair down`, `crosses her legs`를 빼고 단정한 표현으로 바꿨다.
- **첨부 이미지**: 저장소의 `avatar_sera_*`(가슴이 드러난 드레스), `avatar_momo_*`(배가 드러난 상의)는 그 자체로 걸릴 수 있다. 새 시트를 만들 때 첨부하지 말고, 피사체로 저장한 이미지도 노출이 적은 시트로 교체한다.
- 그래도 걸리면 그 블록만 반으로 나눠 돌려 어느 줄이 원인인지 좁힌다.

---

## 1. 모델 조합 (요약)

| 단계 | Higgsfield 모델 | 쓰는 이유 (출처 기준) |
|---|---|---|
| 캐릭터 시트 · 샷별 키프레임 이미지 | **Nano Banana Pro** | 4K까지 출력. 같은 레퍼런스 이미지를 매번 첨부하는 방식으로 캐릭터를 유지 |
| 여러 명 단체 이미지 | **Nano Banana 2** | 도움말 기준 최대 5인까지 처리. 7인은 한 번에 안 되므로 나눠서 만들거나 라인업 이미지 1장을 레퍼런스로 사용 |
| 대부분의 영상 샷 | **Kling 3.0** | 시작·끝 프레임, Elements(캐릭터 고정), 멀티샷 최대 15초 |
| 피날레 콘서트 (음악 맞춤) | **Seedance 2.0** | 이미지 최대 9장 + 오디오 클립 참조 가능, 4~15초 |

- Kling 4.0이 계정에 보이면 같은 방식으로 써도 된다(Higgsfield 가이드상 멀티샷 최대 30초). 다만 아래 프롬프트는 3.0 기준이다.
- **애니메이션 화풍 품질을 비교한 객관적 자료는 찾지 못했다.** 첫 샷은 Kling 3.0과 Seedance 2.0으로 같은 키프레임을 한 번씩 돌려 보고 화풍이 덜 무너지는 쪽을 주력으로 정한다.
- 글자(로고, 시청자 수, 채팅)는 AI 영상에서 깨지므로 **영상에는 글자를 넣지 않고 편집에서 얹는다.** 모든 영상 프롬프트에 `no text` 를 넣는다.

---

## 2. 사전 준비 — 캐릭터 시트

### 2-1. 저장소에 있는 그림과 설정 대조

| 캐릭터 | 저장소 그림 | 새 설정과 일치? | 조치 |
|---|---|---|---|
| 루나 | `public/assets/avatar_luna_*.webp` (라벤더 머리·안경·파스텔 프릴) | 의상 불일치 (설정은 고스룩) | 얼굴·머리색 유지 여부를 정한 뒤 고스룩으로 새 시트 |
| 모모 | `public/assets/avatar_momo_*.webp` (분홍 트윈테일·아이돌 의상) | 일치 | 그대로 레퍼런스 |
| 밍트 | `public/assets/avatar_mint_*.webp` (민트 머리·민트 후드) | 일치 | 그대로 레퍼런스 |
| 세라 | `public/assets/avatar_sera_*.webp` (붉은 머리·뿔·드레스) | 의상 불일치 (설정은 오피스룩) | 머리색 유지 여부 결정 후 새 시트 |
| 이안 | `public/assets/avatar_ian_*.webp` (갈색 머리·안경·카디건) | 불일치 (설정은 흑발·가죽 재킷) | 새 시트 |
| 유하 | 없음 | — | 새 시트 |
| 태오 | 없음 | — | 새 시트 |

### 2-2. 실제 모습(퇴근·하교 장면)

설정에는 방송 의상(버튜버 모습)만 있고 실제 모습은 없다. 실제 모습을 만들어 넣지 않기 위해 귀가 장면은 **손·뒷모습·실루엣·발밑만 보여 주고 얼굴은 화면 밖에 둔다.** 버튜버의 실제 얼굴을 숨기는 연출과도 맞는다. 실제 얼굴을 보여 주고 싶다면 실제 외형을 먼저 정해 달라.
단서로는 설정에 있는 것만 쓴다: 모모 = 10대라 하교(교복), 나머지 6명 = 퇴근.

### 2-3. 캐릭터 시트 생성 (Nano Banana Pro, 16:9, 7장)

**첨부:** 저장소 그림이 있으면 해당 캐릭터의 `_neutral`, `_happy` 2장. 없으면 첨부 없음.

**공통 프롬프트 틀**
```
Anime character reference sheet for a VTuber avatar, Japanese idol anime TV style,
clean cel-shaded 2D, crisp line art, vivid saturated colors.
Layout: full-body front view, 3/4 view, side view, back view, plus 4 head close-ups
(smile, surprised, shy blush, determined). Plain white background, even lighting,
same character in every view, no text, no labels.
Character: {CHARACTER}
```

**{CHARACTER} 칸 (설정 문장만 옮겼다. 대괄호는 직접 정할 부분)**

- 루나: `woman in her 20s, artistic and whimsical eccentric aura, gothic look outfit (long black lace dress with high collar, ribbon choker, long sleeves), [hair color / eye color]`
- 모모: `cheerful young idol type who loves singing, cute and a little childish, flashy cute Korean idol stage outfit with long sleeves and a knee-length frilled skirt` + 저장소 그림 첨부("keep hair, face and outfit exactly as the reference")
- 밍트: `woman in her 20s, skilled gamer, easygoing friendly tomboy vibe, mint-colored hoodie and track suit` + 저장소 그림 첨부
- 세라: `woman in her 30s, confident relaxed big-sister type, elegant mature aura, chic elegant office look (tailored blazer buttoned up, blouse, knee-length skirt), [hair color]`
- 이안: `man in his 20s, prickly and quiet band guitarist, tall and slim, black hair, washed black top under a worn leather jacket, silver ear cuff on one ear, [eye color]`
- 유하: `man in his early 20s, playful dancer and improv host, apricot-brown hair, short cobalt varsity jacket, white T-shirt, star-shaped zipper decorations`
- 태오: `man in his 30s, broad shoulders, calm late-night radio host, dark brown hair, thin metal-frame glasses, cream shirt with rolled-up sleeves, chestnut-brown knit vest`

→ 마음에 드는 결과가 나오면 **같은 캐릭터로 2~3장 더 뽑아 일관성을 확인**하고, 가장 좋은 시트 1장을 확정한다. 이 7장을 Kling **Elements**에 캐릭터로 하나씩 등록한다.

### 2-4. 배경 레퍼런스

저장소의 `public/assets/bg_room0~3.webp`(방), `bg_stage.webp`, `stage_live.webp`(무대)를 방·무대 키프레임 생성 시 첨부한다. 캐릭터별 방은 아래 프롬프트에서 소품만 바꾼다.

---

## 3. 공통 스타일 문구

모든 영상 프롬프트 끝에 붙인다.
```
Style: hopeful Japanese idol anime TV opening, cel-shaded 2D animation, clean line art,
vivid saturated colors, sparkling light particles, soft bloom, lens flares, energetic
camera, consistent character design matching the reference, no text, no subtitles, no watermark.
```
특정 실존 애니메이션 스튜디오나 작품 이름은 넣지 않는다.

---

## 4. 샷 리스트 · 프롬프트 · 첨부물

표기: **[키프레임]** = Nano Banana Pro로 먼저 만들 시작(·끝) 이미지, **[영상]** = Kling 3.0 image-to-video 프롬프트.
각 샷은 5초로 생성하고 필요한 구간만 잘라 쓴다(한 샷에 2~4번 생성).

### A. 인트로 · 카운트다운 (0:00 ~ 0:11.7) — "Three, two, one! Ready? ON AIR!"

**S01 0:00–0:02.0 · 대기 모니터**
- [키프레임] `Dark small streaming room at night, a single computer monitor in standby, tiny red power LED glowing, dust in the air, cinematic anime frame, 16:9` 첨부: `bg_room0.webp`
- [영상] `Slow push-in toward the monitor, the standby LED blinks three times in rhythm, faint screen glow starts to rise.` + 스타일
- 편집: 3·2·1 숫자를 편집에서 얹는다.

**S02 0:02.0–0:06.0 · 해질녘 도시**
- [키프레임] `Wide establishing shot of a Korean city at dusk, apartment blocks and a school and office towers, orange and violet sky, first stars appearing.`
- [영상] `Fast drone fly-through over the city at dusk, apartment windows light up one after another (seven windows), birds cross the frame.` + 스타일

**S03 0:06.0–0:09.2 · ON AIR 버튼**
- [키프레임] `Extreme close-up of a fingertip about to press a glowing 'stream start' key on a desk, red ON AIR lamp beside it, dark room.` (글자는 편집에서)
- [영상] `The finger presses the key, the red ON AIR lamp switches on, a shockwave of light ripples across the desk.` + 스타일

**S04 0:09.2–0:11.7 · 화이트 플래시**
- [영상] 시작 프레임 = S03 마지막 프레임. `The monitor light floods the whole room, sparkling particles burst toward the camera, screen fades to white.` + 스타일

### B. 기타 리프 · 타이틀 (0:11.7 ~ 0:27.2)

**S05 0:11.7–0:15.1 · 7인 실루엣**
- [키프레임] Nano Banana 2, 7인 캐릭터 시트 중 4장씩 두 번 생성 후 합성하거나, 확정 시트 7장을 이어 붙인 라인업 1장을 첨부. `Seven VTuber avatars standing in a row as backlit silhouettes on a dark stage, strong rim light, only outlines and hair shapes visible.`
- [영상] `Stage lights slam on one by one from left to right on each beat, silhouettes keep still, smoke rolls.` + 스타일

**S06 0:15.1–0:22.6 · 로고**
- [영상] 텍스트 프롬프트만: `Camera rushes upward through a night sky full of stars and radio waves, a burst of purple and pink light opens in the center, leaving clean empty space in the middle for a logo.` + 스타일
- 편집: 중앙에 `public/brand/title.png`를 얹고 스케일 팝(1마디 1.348초 안에 0.9→1.05→1.0).

**S07 0:22.6–0:27.2 · 시청자 0**
- [키프레임] `Seven small glowing monitors arranged in a grid in darkness, each showing an empty chat window.`
- [영상] `Slow pull-back, monitors flicker softly, quiet and lonely mood, slight blue tint.` + 스타일
- 편집: 각 모니터에 "0" 시청자 수. `design/landscape/assets/broadcast/`의 UI 이미지를 재사용.

### C. 1절 · 귀가 (0:27.2 ~ 0:47.2) — "아무도 모르는 나의 이름 … 작은 방 한구석 모니터 너머"

얼굴은 보이지 않게. 각 2마디(약 2.7초). 키프레임에 해당 캐릭터 시트를 첨부해 **옷 색·실루엣만** 맞춘다(실제 모습이 아니라 분위기 연결용).

| 샷 | 시각 | 캐릭터 | [키프레임] 프롬프트 | [영상] 프롬프트 |
|---|---|---|---|---|
| S08 | 27.2–29.9 | 루나 | `From behind, a young woman returns home after work at dusk and opens the door to a dark room full of canvases and paint tubes, face not visible.` | `She drops her bag, turns on a small lamp, canvases catch the warm light.` |
| S09 | 29.9–32.6 | 모모 | `Close-up of a school backpack with a star keychain dropped onto a desk next to a microphone, idol posters on the wall.` | `The keychain swings, a hand switches on a ring light, the posters glow.` |
| S10 | 32.6–35.3 | 밍트 | `Close-up of sneakers kicked off at a front door, a gaming PC with mint RGB lights glowing in the room behind.` | `Sneakers land, camera tilts up to the PC as it boots, RGB lights sweep.` |
| S11 | 35.3–38.0 | 세라 | `An office ID badge and a laptop bag set down on a tidy shelf in a stylish apartment at night.` | `A hand switches on a soft desk lamp, city lights shimmer through the window.` |
| S12 | 38.0–40.7 | 이안 | `Tall slim man seen from behind setting down a worn guitar case beside a small amp in a cramped room, face not visible.` | `He plugs the cable into the amp, the amp's red light turns on, a faint string vibration.` |
| S13 | 40.7–43.4 | 유하 | `Young man's sneakers sliding into a room with a dance step, rolling chair spinning, only sneakers visible.` | `He slides in with a dance move and lands sitting on the spinning chair.` |
| S14 | 43.4–47.2 | 태오 | `Late night desk with a warm desk lamp, broad-shouldered man's hands putting on headphones beside a broadcast microphone arm, face out of frame.` | `He pulls the mic arm toward him, the lamp glows, a radio-style ON lamp lights up.` |

각 영상 프롬프트 뒤에 스타일 문구를 붙인다.

### D. 프리코러스 · 변신 (0:47.2 ~ 1:01.3) — "몇 번이고 넘어져도 … 가능성은 아직 0과 1 사이"

**S15 0:47.2–0:49.9 · 7개의 ON AIR**
- [영상] 시작 프레임 = S03 키프레임 재사용. `Seven red ON AIR lamps switch on in quick succession in split panels, light lines connect them.` + 스타일 (분할 화면은 편집에서 S08~S14 마지막 프레임으로 만들어도 된다)

**S16 0:49.9–0:58.0 · 변신 몽타주 (7컷, 각 약 1.15초)**
Kling 3.0의 **시작·끝 프레임**을 쓴다. 7번 생성.
- 시작 프레임: `Silhouette of {캐릭터} surrounded by monitor light, outline only, dark room.` (캐릭터 시트 첨부)
- 끝 프레임: 해당 캐릭터 시트의 정면 전신을 `Full-body {캐릭터} VTuber avatar striking a signature pose, sparkling background` 로 다시 그린 이미지
- [영상] `A dark silhouette lit by monitor light is hidden by a bright burst of stars and confetti, the burst clears and the fully dressed VTuber avatar appears in a signature pose, eyes open with a sparkle, camera circles 180 degrees.` + 스타일
- 편집에서 각 컷의 가장 화려한 1.15초만 쓴다.

**S17 0:58.0–1:01.3 · 0 → 1**
- [키프레임] 모모 시트 첨부. `Momo VTuber avatar in front of her streaming setup, looking at the screen nervously, hands clasped.`
- [영상] `Her nervous face turns into a bright surprised smile as a soft glow appears on the screen, a single star particle floats up.` + 스타일
- 편집: 시청자 수 0→1, 첫 채팅 한 줄.

### E. 후렴 · 개별 소개와 성장 (1:01.3 ~ 1:34.1) — "달려가! 저 화면 너머로 … 지금부터 바꿔 버릴 거야"

캐릭터당 약 4.7초(3.5마디). Kling 3.0, 시작 프레임 + 해당 캐릭터 Element. 성장(시청자 수, 채팅 폭주, 후원 연출)은 편집에서 `design/landscape/assets/broadcast/` 의 채팅 배지·후원 연출 이미지와 숫자로 얹는다. 영상 속에서는 빛 입자·하트가 점점 많아지게만 한다.

| 샷 | 시각 | 캐릭터 | [키프레임] (캐릭터 시트 + 방 배경 첨부) | [영상] 프롬프트 (설정에 있는 특징만 사용) |
|---|---|---|---|---|
| S18 | 61.3–66.0 | 루나 | `Luna painting on a large drawing tablet during a stream, whimsical expression, gothic outfit.` | `She swings her stylus, paint splashes fly out of the screen and turn into stars around her, she tilts her head with an odd dreamy smile; floating hearts multiply in the background.` |
| S19 | 66.0–70.7 | 모모 | `Momo singing into a handheld mic in her idol outfit.` | `She sings and winks, heart-shaped light particles burst with each beat, camera orbits around her.` |
| S20 | 70.7–75.4 | 밍트 | `Mint (Ming-teu) in her mint hoodie gripping a game controller, intense focus.` | `She mashes buttons, wins, jumps up laughing and pumps her fist, mint light streaks fill the room.` |
| S21 | 75.4–80.0 | 세라 | `Sera in her buttoned blazer sitting upright in an elegant chair, relaxed confident smile.` | `She sips from a teacup and gives a calm confident smile to the camera, falling petals of light.` |
| S22 | 80.0–84.7 | 이안 | `Ian with an electric guitar, sitting on an amp, black hair over his eyes.` | `He plays a fast riff without looking up, then a burst of floating hearts appears, he immediately looks down and starts tuning the guitar.` (칭찬받으면 튜닝부터 한다) |
| S23 | 84.7–89.4 | 유하 | `Yuha mid-dance move in his cobalt varsity jacket.` | `He finishes a dance combo, points at the camera begging for praise, then a single warm glowing message appears and his ears turn red, he covers his face.` |
| S24 | 89.4–94.1 | 태오 | `Teo at a radio microphone reading a letter under a warm lamp.` | `He reads the letter gently, then a buzzer flash shows a wrong answer, he lifts one finger asking for one more try with a calm serious face.` |

각 영상 프롬프트 뒤에 스타일 문구를 붙인다. 92초 부근에 짧게 소리가 비는 구간이 있어(추정) S24는 그 직후 컷으로 넘어가게 맞추면 좋다.

**편집 팁:** 후렴 첫 박(1:01.3)에 화이트 플래시 1프레임 + 줌 인. 시청자 수는 캐릭터가 바뀔 때마다 단계적으로 커지게(숫자는 예시로 정한다).

### F. 엔딩 · 대형 콘서트 (1:34.1 ~ 1:45.3) — "Zero to Oshi! 나의 세계가 시작돼!"

**Seedance 2.0 사용.** 이 구간 음원을 잘라 오디오 레퍼런스로 넣으면 박자에 맞춘 움직임을 기대할 수 있다.

```bash
ffmpeg -i op-audio-0000-0145.mp3 -ss 94.1 -t 11.2 finale-ref.mp3
```

**S25 1:34.1–1:37.5 · 무대 공개**
- [키프레임] Nano Banana 2로 4인 + 3인 나눠 만든 뒤 합성. 첨부: 캐릭터 시트 7장 중 해당 인원 + `stage_live.webp`. `Seven VTuber idols seen from behind on a huge concert stage, facing a sea of glowing light sticks in a dome arena, giant LED screens.`
- [영상] `Crane shot rising from behind the seven performers to reveal the endless crowd of light sticks waving in sync, confetti cannons fire.` + 스타일

**S26 1:37.5–1:42.9 · 7인 정면 히어로샷 (Seedance 2.0)**
- 첨부: 이미지 @Image1~@Image7 = 7인 캐릭터 시트, @Image8 = 무대 키프레임, @Image9 = S25 키프레임 / 오디오 @Audio1 = `finale-ref.mp3`
- 프롬프트:
```
Front hero shot of the seven idols from @Image1 to @Image7 performing together on the stage
from @Image8. Momo in the center singing, Ian playing guitar, Yuha dancing, Mint, Luna, Sera
and Teo singing and waving to the crowd. Moves hit on the beat of @Audio1. Fast push-in,
fireworks and confetti, light sticks wave. Final pose: all seven raise their hands together.
```
  + 스타일
- Seedance가 만든 소리는 끄고 원곡만 쓴다.

**S27 1:42.9–1:45.3 · 마지막 포즈 + 로고**
- [영상] 시작 프레임 = S26 마지막 프레임. `All seven jump together, freeze in mid-air, a giant burst of light fills the frame.` + 스타일
- 편집: 1:45.3 마지막 타격에 맞춰 화이트 플래시 → `title.png` 로고 고정.

---

## 5. 편집 순서

1. 편집 프로그램(CapCut, Premiere 등)에 `op-audio-0000-0145.mp3`를 깔고 178 BPM 박자 마커를 찍는다.
2. 위 시각대로 컷을 배치하고, 실제 가사 위치에 맞게 마디 단위로 앞뒤 조정한다.
3. 글자·UI는 편집에서 얹는다: 로고 `public/brand/title.png`, 시청자 수·채팅·후원 연출은 `design/landscape/assets/broadcast/`.
4. 색 보정은 한 가지 LUT로 통일해 모델마다 다른 색감을 맞춘다.
5. 출력: 1920×1080, 24fps 또는 30fps.

## 6. 생성 분량 추정

| 항목 | 개수 |
|---|---|
| 캐릭터 시트 | 7장 (+ 재생성) |
| 키프레임 이미지 | 약 30장 |
| Kling 3.0 영상 | 약 27회 × 2~4번 시도 |
| Seedance 2.0 영상 | 1~2회 × 2~4번 시도 |

크레딧과 최대 길이는 요금제마다 다르다(일부 자료: Plus 월간 8초, 연간·Ultra·Max 15초). 실제 화면에서 확인한다.

## 7. 출처

- Kling 3.0 on Higgsfield: https://higgsfield.ai/kling-3.0
- Kling 사용법(시작·끝 프레임): https://higgsfield.ai/creator-hub/help-center/ai-models/how-do-i-use-kling
- Kling 4.0/3.0 프롬프트 가이드(Elements, 멀티샷, 프레임 연결): https://higgsfield.ai/blog/Kling-3.0-is-on-Higgsfield-User-Guide-AI-Video-Generation
- Kling 3.0 멀티샷 발표: https://x.com/higgsfield_ai/status/2019099511105417416
- Seedance 2.0 (이미지 9장, 영상 3개, 오디오 3개, 4~15초): https://higgsfield.ai/seedance/2.0
- Seedance 요금제별 길이: https://geo.higgsfield.ai/task/blog/higgsfield-seedance-2-unlimited-worth-it
- Seedance @ 태그 참조 방식: https://wavespeed.ai/blog/posts/seedance-2-0-complete-guide-multimodal-video-creation/
- Nano Banana Pro 사용법: https://higgsfield.ai/creator-hub/help-center/ai-models/how-do-i-use-nano-banana-pro
- Nano Banana(레퍼런스 장수, Nano Banana 2 다인원): https://higgsfield.ai/creator-hub/help-center/ai-models/how-do-i-use-nano-banana
- 캐릭터 일관성 유지: https://higgsfield.ai/blog/keep-ai-character-consistent
- Higgsfield 모델 목록: https://higgsfield.ai/blog/5-Best-AI-Video-Models-2026-Tested-Compared
