# 리듬 미니게임 곡 만들기

원본 곡(mp3)에서 1절쯤을 잘라 `public/audio/songs/<id>.mp3`로 저장하고, 자른 파일을 분석해 채보 재료를 `src/data/songCharts.json`에 쓴다.

1. Python 가상환경에 `librosa`, `soundfile`을 설치하고, `ffmpeg`를 준비한다.
2. 원본을 `songs_in/<id>.mp3`로 두고 `analyze.py songs_in/<id>.mp3 songs_in/<id>.json`으로 박자 · 구간 경계를 뽑는다.
3. `build_songs.py`의 `SONGS` 목록에 `(id, 제목)`을 더하고 실행한다.
   - 자르는 곳: 45~80초 사이의 구간 경계 중 62초에 가장 가까운 곳(없으면 62초 근처 마디 끝), 끝 1.8초 페이드아웃
   - 채보 재료: 멜로디(화성 성분의 소리 시작점, 음 높낮이 따라 레인 이동), 비트(타악 성분, 킥은 바깥 · 스네어는 안쪽 레인), 믹스(멜로디 + 강한 박)
4. 두 엄지 규칙(동시 노트는 양손에 하나씩, 같은 엄지 최소 간격)은 게임(`src/game/rhythm.ts`)이 적용한다. 간격 · 판정 수치는 `public/data/balance.json`의 `rhythm`.
