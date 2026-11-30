# 가로형 게임 UI 개발
시작 문서는 [가로 UI 적용 안내](design/landscape/CLAUDE.md)다. [화면 목록](design/landscape/index.html)에서 화면별 A/B 구도를 확인한다. 실시간 방송·방종 결산은 [방송 데모](design/landscape/live-demo.html)와 [최종 미리보기](design/landscape/preview/)를 기준으로 한다. 화면을 구현할 때 [개별 자산 목록](design/landscape/asset-map.csv)에서 원본을 골라 레이어로 배치하고 실제 게임의 상태와 조작을 연결한다. 시안의 숫자는 예시다.

[방송·결산 개별 이미지 매니페스트](design/landscape/broadcast-assets.json)에서 각 파일의 크기와 배치 슬롯을 찾아 사용한다. [개별 SVG 폴더](design/landscape/assets/broadcast/)에는 채팅 배지, 점수·콤보, 시작 버프, 후원 연출, 순위 메달, 경험치 게이지가 있다. 방송 및 결산 화면을 조립할 때 데모가 읽는 개별 이미지를 재사용한다.
