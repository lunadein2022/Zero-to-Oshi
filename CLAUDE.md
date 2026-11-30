# 가로형 게임 UI 개발
시작 문서는 [가로 UI 적용 안내](design/landscape/CLAUDE.md)다. [화면 목록](design/landscape/index.html)에서 화면별 A/B 구도를 확인한다. 실시간 방송·방종 결산은 [방송 데모](design/landscape/live-demo.html)와 [최종 미리보기](design/landscape/preview/)를 기준으로 한다. 화면을 구현할 때 [개별 자산 목록](design/landscape/asset-map.csv)에서 원본을 골라 레이어로 배치하고 실제 게임의 상태와 조작을 연결한다. 시안의 숫자는 예시다.

[방송·결산 개별 이미지 매니페스트](design/landscape/broadcast-assets.json)에서 각 파일의 크기와 배치 슬롯을 찾아 사용한다. [개별 SVG 폴더](design/landscape/assets/broadcast/)에는 채팅 배지, 점수·콤보, 시작 버프, 후원 연출, 순위 메달, 경험치 게이지가 있다. 방송 및 결산 화면을 조립할 때 데모가 읽는 개별 이미지를 재사용한다.

## Zero to Oshi 타이틀 로고

게임 이름은 **Zero to Oshi**, 한국어 표기는 **제로 투 오시**다. 타이틀 화면의 로고는 아래 PNG를 배치한다(LIVE 표시 · 마이크 · 별이 들어간 보라 · 분홍 로고). 한동안 쓴 Bang ON!(뱅온!) 표기는 이전 이름이다.

| 배치 위치 | 이미지 파일 | 적용 방식 |
| --- | --- | --- |
| 타이틀 원본 | [title.png](public/brand/title.png) | 투명 배경 2172×724. 여백과 종횡비를 유지한다. |
| 모바일 타이틀 | [title-compact.png](public/brand/title-compact.png) | 가로 768px. 타이틀 화면에서 브라우저가 표시 크기와 픽셀 밀도에 맞춰 선택한다. |
| 공유 미리보기 | [share-1200x630.png](public/brand/share-1200x630.png) | 1200×630 불투명 배경. 링크 공유 카드에 사용한다. |
| 심볼 원화 | [emblem.png](design/brand/emblem.png) | 마이크·전파·별을 모은 투명 정사각 원화. 작은 아이콘 제작의 기준이다. |
| 브라우저 탭 | [favicon-32.png](public/icons/favicon-32.png) | 32×32 투명 심볼. |
| iPhone 홈 화면 | [apple-touch-icon.png](public/icons/apple-touch-icon.png) | 180×180 불투명 배경. |
| 설치 앱 | [icon-192.png](public/icons/icon-192.png), [icon-512.png](public/icons/icon-512.png) | 운영체제에 맞는 심볼 크기를 선택한다. |
| 마스커블 앱 아이콘 | [icon-maskable-512.png](public/icons/icon-maskable-512.png) | 심볼을 중앙에 작게 배치해 OS 마스크 여백을 확보했다. |
