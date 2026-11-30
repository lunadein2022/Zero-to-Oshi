import type { EventCard } from './types';

// {name} = 활동명, {fandom} = 팬덤명, {promise} = 남은 약속
export const CARDS: Record<string, EventCard> = {
  // ================= 1장 고정 사건 =================
  d1_mic: {
    id: 'd1_mic', title: '1일차 · 첫 마이크', speaker: '귤껍질',
    text: '처음 들어온 시청자가 채팅을 남겼다. "목소리가 조금 작아요"',
    defaultIndex: 0,
    options: [
      {
        label: '감사하고 음량을 맞춘다', hint: '진지한 첫인사로 기억된다',
        flag: 'd1_serious', memory: '첫 채팅에 감사하며 음량을 맞췄다', expr: 'happy', quality: 0.05,
        say: '앗, 알려주셔서 감사해요! 지금은… 잘 들리시나요?',
        chats: [{ who: 'gyul', text: '오 이제 잘 들려요!' }],
      },
      {
        label: '마계 통신 탓이라고 농담하고 고친다', hint: '"마계 탓" 밈이 생길지도',
        flag: 'd1_demon', tag: '마계 통신', memory: '음량 사고를 마계 통신 탓으로 돌렸다', expr: 'panic', quality: 0.05,
        say: '아… 아니 이건 마계 통신 상태가… 잠깐만요, 고쳤어요!',
        chats: [{ who: 'gyul', text: 'ㅋㅋㅋ 마계 와이파이 약하네요' }],
      },
    ],
  },
  d2_back: {
    id: 'd2_back', title: '2일차 · 다시 온 닉네임', speaker: '귤껍질',
    text: '어제 그 닉네임이 다시 보인다. 귤껍질이 돌아왔다!',
    defaultIndex: 1,
    options: [
      {
        label: '어제 일을 짧게 소개한다', hint: '첫 재방문이 일지에 찍힌다',
        flag: 'd2_intro', memory: '돌아온 귤껍질에게 어제 이야기를 들려줬다', expr: 'happy', quality: 0.06,
        say: '귤껍질님 또 와주셨네요! 어제 첫 방송에서 무슨 일이 있었냐면요…',
        chats: [{ who: 'gyul', text: '저 1호 시청자 맞죠 ㅋㅋ' }],
      },
      {
        label: '당사자와 인사만 나눈다', hint: '부담 없이 편하게',
        flag: 'd2_greet', memory: '돌아온 귤껍질과 조용히 인사를 나눴다', expr: 'happy', quality: 0.03,
        say: '어서 오세요 귤껍질님. 오늘도 편하게 있다 가세요.',
        chats: [{ who: 'gyul', text: '넹 오늘도 틀어놓고 있을게요' }],
      },
    ],
  },
  d3_promise: {
    id: 'd3_promise', title: '3일차 · 처음 건 약속',
    text: '방송이 끝나갈 즈음, 다음 방송 예고를 할 타이밍이다.',
    defaultIndex: 3,
    options: [
      { label: '다음엔 신청곡 한 곡!', hint: '약속: 노래 방송', promise: '신청곡 한 곡 부르기|song', memory: '다음 방송 신청곡을 약속했다', say: '다음 방송에서는 신청곡 한 곡 받을게요! 진짜로!', expr: 'happy', chats: [{ who: 'lowdo', text: '오 신청곡 메모해둡니다' }] },
      { label: '오늘 진 게임 재도전!', hint: '약속: 게임 방송', promise: '오늘 실패한 게임 재도전|game', memory: '게임 재도전을 약속했다', say: '오늘 못 깬 거, 다음 방송에서 꼭 깹니다.', expr: 'neutral', chats: [{ who: 'savecat', text: '재도전 기대할게요' }] },
      { label: '시청자 사연 읽기 코너!', hint: '약속: 잡담 방송', promise: '시청자 사연 읽기|talk', memory: '사연 코너를 약속했다', say: '다음엔 여러분 사연을 받아서 읽어볼게요!', expr: 'happy', chats: [{ who: 'gyul', text: '사연 써야지 ㅋㅋ' }] },
      { label: '예고 없이 끝낸다', hint: '"즉흥 편성" 태그', tag: '즉흥 편성', memory: '예고 없이 자유롭게 방송을 마쳤다', say: '다음 방송은… 그때 기분 따라! 즉흥이 제 스타일이에요.', expr: 'neutral' },
    ],
  },
  d4_promise: {
    id: 'd4_promise', title: '4일차 · 약속한 날',
    text: '지난번 약속: "{promise}". 오늘 지킬까?',
    defaultIndex: 0,
    options: [
      { label: '약속한 소재를 소화한다', hint: '약속 이행 · 관련 시청자 관계 +', keepPromise: true, memory: '약속을 지켰다: {promise}', say: '약속했던 거, 지금 할게요!', expr: 'happy', quality: 0.1, chats: [{ who: '*', text: '오 진짜 하네 ㅋㅋ 약속 지키는 방장' }] },
      { label: '사정을 설명하고 보류한다', hint: '다음 회차에 한 번만 회수', holdPromise: true, memory: '사정을 말하고 약속을 미뤘다', say: '오늘 목이 잠겨서… 이건 다음에 꼭 할게요.', expr: 'sad', chats: [{ who: '*', text: '괜찮아요 무리하지 마세요' }] },
    ],
  },
  d4_free: {
    id: 'd4_free', title: '4일차 · 약속 없는 날',
    text: '약속이 없는 오늘, 새로운 걸 시험해 볼 수 있다.',
    defaultIndex: 0,
    options: [
      { label: '새 코너를 시험한다', hint: '"실험 코너" 태그', tag: '실험 코너', memory: '즉석에서 새 코너를 만들어 봤다', say: '오늘은 즉석 코너! 채팅으로 주제를 던져주세요.', expr: 'happy', quality: 0.06, chats: [{ who: '*', text: '주제: 최근에 산 쓸데없는 물건' }] },
      { label: '평소대로 간다', hint: '안정적인 진행', memory: '평소 페이스로 방송했다', say: '오늘은 그냥 평소처럼 수다 떨어요~', expr: 'neutral', quality: 0.03 },
    ],
  },
  d5_raid: {
    id: 'd5_raid', title: '5일차 · 뜻밖의 소개', speaker: '모모세 리리',
    text: '동기 버튜버 "모모세 리리"가 레이드로 시청자 3명을 보냈다! 처음 보는 닉네임이 세 개.',
    defaultIndex: 1, big: true,
    options: [
      { label: '대표 장면부터 보여준다', hint: '새 얼굴이 유래를 이해한다 · 오프닝 코너는 건너뜀', flag: 'd5_scene', memory: '레이드 손님에게 우리 방 대표 장면을 소개했다', say: '어서 오세요! 우리 방 명장면부터 보여드릴게요!', expr: 'happy', quality: 0.08, chats: [{ who: 'raid1', text: '오 그게 그 유명한(?) 장면이군요' }, { who: 'raid3', text: '리리님이 재밌다고 해서 왔어요!' }] },
      { label: '평소 코너로 맞이한다', hint: '단골과의 호흡이 살아난다', flag: 'd5_usual', memory: '레이드 손님을 평소 코너로 맞이했다', say: '반가워요! 저흰 늘 하던 대로 갑니다~', expr: 'happy', quality: 0.08, chats: [{ who: 'gyul', text: '손님 오셨다!! 평소대로 가자 ㅋㅋ' }, { who: 'raid2', text: '분위기 좋네요' }] },
    ],
  },
  d6_usual: {
    id: 'd6_usual', title: '6일차 · 평소의 내 방송',
    text: '레이드 손님이 빠진 평소 규모로 문을 열었다. 어제의 열기가 아직 조금 남아 있다.',
    defaultIndex: 1,
    options: [
      { label: '어제 장면의 후속편', hint: '어제 손님이 돌아왔을 때만 반응', flag: 'd6_sequel', memory: '어제 장면의 후속편을 이어갔다', say: '어제 그 얘기, 후속편 있습니다!', expr: 'happy', quality: 0.05, chats: [{ who: 'raid1', text: '어제 그거 후속 있었구나 ㅋㅋ' }] },
      { label: '원래 하던 방송', hint: '평소의 페이스', memory: '평소 하던 대로 차분히 방송했다', say: '오늘은 원래 하던 대로 갈게요.', expr: 'neutral', quality: 0.04 },
    ],
  },
  d7_week: {
    id: 'd7_week', title: '7일차 · 데뷔 일주일', big: true,
    text: '데뷔한 지 딱 일주일. 오늘을 어떻게 기념할까?',
    defaultIndex: 0,
    options: [
      { label: '가장 마음에 든 장면 재상영', hint: '첫 주의 명장면을 다시 본다', flag: 'd7_replay', memory: '첫 주 명장면을 다 같이 다시 봤다', say: '일주일 동안 제일 좋았던 장면, 같이 볼까요?', expr: 'happy', quality: 0.08, chats: [{ who: '*', text: '벌써 일주일이라니ㅠㅠ' }] },
      { label: '팬덤 호칭을 정하자고 한다', hint: '결산에서 이름을 고른다', flag: 'd7_fandom', memory: '팬덤 이름을 함께 고민했다', say: '여러분을 부를 이름… 같이 정해볼래요?', expr: 'happy', quality: 0.08, chats: [{ who: '*', text: '오 팬덤명!! 후보 던집니다' }] },
      { label: '담백한 마지막 인사', hint: '조용하고 따뜻하게', flag: 'd7_thanks', memory: '일주일을 담백한 인사로 마무리했다', say: '와 주셔서 고마워요. 다음 주에도 여기 있을게요.', expr: 'neutral', quality: 0.06, chats: [{ who: '*', text: '다음 주에도 올게요' }] },
    ],
  },

  // ================= 2장 =================
  c2_donation: {
    id: 'c2_donation', title: '첫 후원', speaker: '후원 알림',
    text: '띠링! 첫 후원이 들어왔다. "{name}님 방송 덕분에 퇴근길이 즐거워요"',
    defaultIndex: 0,
    options: [
      { label: '크게 리액션한다', hint: '채팅이 달아오른다 · 멘탈 +', memory: '첫 후원에 소리를 지르며 기뻐했다', tag: '후원 비명', say: '헉!!! 첫 후원!!! 감사합니다아아!!', expr: 'happy', quality: 0.06, effects: { mental: 6, p: 3 }, tip: 5000, chats: [{ who: 'crowd', text: 'ㅋㅋㅋㅋ 리액션 미쳤다' }] },
      { label: '담백하게 감사 인사', hint: '차분한 방의 분위기 유지', memory: '첫 후원에 차분히 감사를 전했다', say: '정말 감사합니다. 퇴근길에 힘이 되었다니 저도 기뻐요.', expr: 'happy', quality: 0.04, effects: { mental: 4, p: 3 }, tip: 5000 },
    ],
  },
  c2_fanart: {
    id: 'c2_fanart', title: '첫 팬아트', speaker: '새벽연필',
    text: '조용하던 새벽연필이 처음으로 채팅을 쳤다. "…그려봤어요" 링크 하나.',
    defaultIndex: 0,
    options: [
      { label: '허락받고 방송에서 소개', hint: '팬아트가 기록에 남는다 · 관계 +', flag: 'fanart_shown', memory: '새벽연필의 첫 팬아트를 소개했다', say: '세상에… 저 이렇게 생겼어요? 너무 예쁘다…', expr: 'happy', quality: 0.08, effects: { mental: 10 }, chats: [{ who: 'dawn', text: '(작게) 감사합니다' }, { who: 'crowd', text: '금손이다' }] },
      { label: '방송 후 조용히 감사 DM', hint: '수줍은 팬을 배려한다', flag: 'fanart_dm', memory: '팬아트에 조용히 감사 인사를 보냈다', say: '(채팅으로) 나중에 꼭 따로 인사할게요!', expr: 'neutral', quality: 0.03, effects: { mental: 6 } },
    ],
  },
  c2_troll: {
    id: 'c2_troll', title: '첫 악플', speaker: '???',
    text: '처음 보는 닉네임. "노잼이네 ㅋ 이러니까 시청자가 없지"',
    defaultIndex: 0,
    options: [
      { label: '못 본 척 넘긴다', hint: '멘탈 - 조금', memory: '악플을 흘려보냈다', say: '(…) 자, 다음 얘기 해볼까요!', expr: 'neutral', effects: { mental: -5 } },
      { label: '조용히 차단한다', hint: '채팅창 정리 · 단골 안심', memory: '악플러를 조용히 차단했다', say: '채팅창 쾌적하게 정리했습니다~', expr: 'neutral', effects: { mental: -2 }, quality: 0.02, chats: [{ who: '*', text: '잘했어요 신경 쓰지 마요' }] },
      { label: '센스 있게 받아친다', hint: '빵 터지거나… 논란이 되거나', tag: '받아치기', memory: '악플을 농담으로 받아쳤다', say: '노잼이라뇨, 지금 잼 만드는 중이에요. 딸기잼.', expr: 'happy', quality: 0.07, effects: { controversy: 8 }, requires: { skill: 'talk', level: 2 }, chats: [{ who: 'crowd', text: '딸기잼ㅋㅋㅋㅋㅋ' }] },
    ],
  },
  c2_horror: {
    id: 'c2_horror', title: '공포 게임의 비명',
    text: '점프 스케어! 비명을 지른 순간, 실수로 표정 키를 눌러 아바타 눈이 하트가 됐다.',
    defaultIndex: 1,
    options: [
      { label: '"사랑으로 퇴마하는 겁니다"', hint: '하트 눈 유지 · 퇴마 밈', tag: '사랑으로 퇴마', flag: 'exorcism', memory: '비명 지르며 하트 눈으로 퇴마했다', say: '이건… 사랑으로 퇴마하는 겁니다!!', expr: 'heart', quality: 0.1, chats: [{ who: 'crowd', text: '사랑으로 퇴마ㅋㅋㅋㅋㅋ' }, { who: 'savecat', text: '클립각' }] },
      { label: '표정을 수습한다', hint: '침착한 수습 하이라이트', memory: '하트 눈을 재빨리 수습했다', say: '아, 아무 일도 없었습니다. 다시 갑니다.', expr: 'panic', quality: 0.05 },
      { label: '표정 키로 당황 표정 전환', hint: '표정 단축키 필요', memory: '표정 키로 완벽하게 당황 연기를 했다', say: '(정확한 당황 표정) 꺄악!', expr: 'panic', quality: 0.09, requires: { item: 'facekey' }, chats: [{ who: 'crowd', text: '리액션 장인' }] },
    ],
  },
  c2_request: {
    id: 'c2_request', title: '키가 높은 신청곡', speaker: '낮은도',
    text: '"이 노래 불러주세요!" 원키로는 조금… 아니 많이 높다.',
    defaultIndex: 0,
    options: [
      { label: '키를 낮춰 끝까지 부른다', hint: '완곡하면 이행으로 기억된다', flag: 'lowkey', memory: '높은 신청곡을 낮은 키로 완곡했다', say: '키 조금 내려서… 끝까지 갑니다!', expr: 'happy', quality: 0.08, chats: [{ who: 'lowdo', text: '완곡 인정입니다 👏' }] },
      { label: '원키 도전!', hint: '보컬 3 이상이면 성공', memory: '원키로 신청곡에 도전했다', say: '원키로 갑니다. 말리지 마세요.', expr: 'panic', quality: 0.12, requires: { skill: 'song', level: 3 }, tag: '원키 장인', chats: [{ who: 'crowd', text: '고음 미쳤다' }] },
      { label: '연습해서 다음에 부르기로 약속', hint: '약속: 노래 방송', promise: '연습한 신청곡 들려주기|song', memory: '신청곡을 연습해 오겠다고 약속했다', say: '이건 제대로 연습해서 들려드릴게요!', expr: 'neutral', quality: 0.03 },
    ],
  },
  c2_regular: {
    id: 'c2_regular', title: '단골끼리만 아는 말',
    text: '단골들이 우리 방 밈으로 신나게 떠들고 있다. 처음 온 사람은 어리둥절한 눈치.',
    defaultIndex: 0,
    options: [
      { label: '유래를 설명해 준다', hint: '새 얼굴이 이해한다', memory: '새 손님에게 우리 방 밈의 유래를 설명했다', say: '아 이게 뭐냐면요, 첫날에 무슨 일이 있었냐면…', expr: 'happy', quality: 0.07, chats: [{ who: 'crowd', text: '아 그래서 다들 그 말을 ㅋㅋ' }] },
      { label: '원래 농담을 이어간다', hint: '단골의 대사가 늘어난다', memory: '단골들과 밈 릴레이를 이어갔다', say: 'ㅋㅋㅋ 오늘도 그 얘기 나오네요', expr: 'happy', quality: 0.05, chats: [{ who: '*', text: '역시 이 방은 이 맛이지' }] },
    ],
  },

  // ================= 3장 =================
  c3_collab: {
    id: 'c3_collab', title: '첫 동기 합방', speaker: '모모세 리리', big: true,
    text: '드디어 모모세 리리와의 첫 합방! 리리네 시청자들도 잔뜩 들어왔다. 공통 코너를 뭘로 할까?',
    defaultIndex: 0,
    options: [
      { label: '두 채널 공통 코너', hint: '안정적 · 다음 초대로 이어진다', flag: 'collab_common', memory: '리리와 공통 코너를 완주했다', say: '자, 오늘은 둘이서 밸런스 게임 갑니다!', expr: 'happy', quality: 0.12, chats: [{ who: 'crowd', text: '케미 좋다' }, { who: 'raid3', text: '리리님이랑 잘 어울려요!' }] },
      { label: '우리 방 밈을 소개한다', hint: '리리네 팬이 우리 방을 알게 된다', flag: 'collab_meme', memory: '리리에게 우리 방 밈을 전수했다', say: '리리, 우리 방엔 이런 말이 있어. 따라 해 봐!', expr: 'happy', quality: 0.1, effects: { followers: 30 }, chats: [{ who: 'crowd', text: '리리가 따라하는 거 귀엽다' }] },
      { label: '즉흥 새 게임으로 전환', hint: '대박 혹은 어색', memory: '합방 중 즉흥으로 새 게임을 켰다', say: '야, 그냥 이거 해 보자! 처음 하는 거!', expr: 'panic', quality: 0.08, requires: { skill: 'game', level: 2 }, tag: '즉흥 합방', chats: [{ who: 'crowd', text: '이 조합 혼돈이다 ㅋㅋ' }] },
    ],
  },
  c3_viral: {
    id: 'c3_viral', title: '클립 떡상', speaker: '알고리즘',
    text: '어제 올린 클립이 추천에 떴다! 처음 보는 닉네임이 쏟아진다. "클립 보고 왔어요!"',
    defaultIndex: 0,
    options: [
      { label: '클립 장면을 재현한다', hint: '신규 시청자 체류 +', memory: '떡상한 클립 장면을 라이브로 재현했다', say: '클립 보고 오셨어요? 그거 지금 다시 해 드릴게요!', expr: 'happy', quality: 0.1, effects: { followers: 40 }, chats: [{ who: 'corner', text: '클립이랑 똑같다 ㅋㅋ' }] },
      { label: '평소 코너를 맛보기로', hint: '원래 방 분위기 유지', memory: '신규 손님에게 평소 코너를 맛보여줬다', say: '여기선 원래 이런 걸 해요. 편하게 보다 가세요~', expr: 'neutral', quality: 0.07 },
    ],
  },
  c3_drama: {
    id: 'c3_drama', title: '저격글', speaker: '커뮤니티',
    text: '커뮤니티에 "{name} 방송 태도 논란"이라는 글이 올라왔다. 잘린 클립 하나. 채팅에서도 그 얘기가 나온다.',
    defaultIndex: 1, big: true,
    options: [
      { label: '방송에선 언급하지 않는다', hint: '멘탈 - · 시간이 해결할지도', memory: '논란을 방송에서 언급하지 않았다', say: '(…) 오늘 방송은 평소처럼 하겠습니다.', expr: 'sad', effects: { mental: -10, controversy: 10 } },
      { label: '짧고 진심으로 사과한다', hint: '논란 진화 · 멘탈 -', flag: 'apology', memory: '오해를 짧고 진심 어린 사과로 풀었다', say: '불편하셨던 분들께 죄송해요. 앞으로 더 조심할게요.', expr: 'sad', quality: 0.04, effects: { mental: -6, controversy: -20 }, chats: [{ who: '*', text: '해명 깔끔하다 응원해요' }] },
      { label: '맞저격으로 반박한다', hint: '위험! 논란이 커질 수 있다', tag: '맞저격', memory: '저격글에 맞저격으로 대응했다', say: '아니 그거 앞뒤 다 잘린 거잖아요. 쓴 사람 누군지 알아요.', expr: 'panic', quality: 0.02, effects: { controversy: 65, mental: -8 }, chats: [{ who: 'crowd', text: '헐 이건 좀…' }, { who: 'crowd', text: '캡처했다' }] },
    ],
  },
  c3_backseat: {
    id: 'c3_backseat', title: '훈수 폭탄',
    text: '"거기 아니라고요" "아 답답해" 게임 훈수 채팅이 쏟아진다.',
    defaultIndex: 0,
    options: [
      { label: '"훈수 금지" 규칙을 웃으며 공지', hint: '채팅 문화 정리', memory: '웃으며 훈수 금지를 공지했다', say: '여러분~ 오늘은 제가 헤매는 걸 구경하는 방송입니다!', expr: 'happy', quality: 0.06, chats: [{ who: 'crowd', text: '넵 구경만 하겠습니다 ㅋㅋ' }] },
      { label: '훈수대로 해 본다', hint: '게임 실력 2 이상이면 깔끔', memory: '훈수를 받아들여 공략했다', say: '오 그쪽이에요? 가 볼게요.', expr: 'neutral', quality: 0.07, requires: { skill: 'game', level: 2 }, chats: [{ who: 'savecat', text: '오 깔끔하다' }] },
      { label: '정색한다', hint: '멘탈 - · 분위기 냉각', memory: '훈수에 정색해 버렸다', say: '…제가 알아서 할게요.', expr: 'sad', quality: -0.05, effects: { controversy: 6, mental: -4 } },
    ],
  },
  c3_cover: {
    id: 'c3_cover', title: '첫 커버곡 공개',
    text: '몇 주 동안 녹음한 첫 커버곡. 방송에서 같이 들을까?',
    defaultIndex: 0,
    options: [
      { label: '다 같이 듣는다', hint: '보컬형 기념 장면', flag: 'cover', memory: '첫 커버곡을 시청자와 함께 들었다', say: '부끄럽지만… 같이 들어요.', expr: 'happy', quality: 0.1, effects: { followers: 25, mental: 6 }, chats: [{ who: 'lowdo', text: '첫 녹음이랑 비교하면 완전 달라졌다…' }, { who: 'piano', text: '반주 따 볼게요!' }] },
      { label: '라이브로 한 소절만', hint: '보컬 2 이상', memory: '라이브로 커버곡 한 소절을 불렀다', say: '음원 대신 라이브로 한 소절 갑니다.', expr: 'happy', quality: 0.11, requires: { skill: 'song', level: 2 } },
    ],
  },

  // ================= 4장 =================
  c4_newmodel: {
    id: 'c4_newmodel', title: '신의상 공개', big: true,
    text: '실루엣 티저 후 드디어 공개일. 카운트다운이 끝나고, 새 옷을 입은 내가 화면에 나타난다.',
    defaultIndex: 0,
    options: [
      { label: '완벽한 공개 연출', hint: '"완벽한 공개" 기록', flag: 'model_perfect', memory: '신의상을 완벽하게 공개했다', say: '짜잔…! 어때요? 첫 모델의 안경이랑 X핀은 그대로 가져왔어요.', expr: 'happy', quality: 0.15, effects: { followers: 200, mental: 10 }, chats: [{ who: 'crowd', text: '미쳤다 미쳤다' }, { who: 'gyul', text: 'X핀 그대로네 ㅠㅠ 첫날 생각난다' }] },
      { label: '구형 모델로 깜짝 복귀 후 공개', hint: '"구형 모델의 귀환" 기록', flag: 'model_oldback', memory: '구형 모델로 먼저 인사한 뒤 신의상을 공개했다', say: '사실 오늘은 옛날 옷으로 시작해요. …그리고, 이제 새 옷!', expr: 'happy', quality: 0.15, effects: { followers: 180, mental: 12 }, chats: [{ who: 'crowd', text: '구모델 반가워ㅠㅠ' }] },
    ],
  },
  c4_staff: {
    id: 'c4_staff', title: '편집자 제안', speaker: '컷장인',
    text: '항상 몰래 클립을 만들던 컷장인이 DM을 보냈다. "정식으로 편집 맡겨주실래요?"',
    defaultIndex: 0,
    options: [
      { label: '정식으로 계약한다', hint: '클립 자동 업로드 · 저녁 여유 +', flag: 'staff_editor', memory: '컷장인을 정식 편집자로 영입했다', say: '컷장인님, 오늘부터 우리 채널 편집자입니다!', expr: 'happy', quality: 0.06, chats: [{ who: 'clipper', text: '열심히 자르겠습니다 ✂️' }] },
      { label: '아직은 혼자 해 본다', hint: '스태프 영입 보류', memory: '편집자 제안을 정중히 미뤘다', say: '고마워요. 조금만 더 혼자 해 볼게요.', expr: 'neutral', quality: 0.02 },
    ],
  },
  c4_overwork: {
    id: 'c4_overwork', title: '스케줄 과밀',
    text: '합방, 녹음, 굿즈 회의, 알바… 캘린더가 빈틈이 없다. 방송 중에도 하품이 나온다.',
    defaultIndex: 0,
    options: [
      { label: '솔직하게 휴방 예고', hint: '멘탈 + · 팬 이해', memory: '피곤하다고 솔직하게 말하고 휴방을 예고했다', say: '여러분, 저 이번 주말은 좀 쉴게요. 미안해요!', expr: 'sad', effects: { mental: 10, stamina: 8 }, chats: [{ who: '*', text: '푹 쉬고 와요!!' }] },
      { label: '괜찮은 척 버틴다', hint: '체력 -- · 멘탈 -', memory: '피곤함을 숨기고 끝까지 버텼다', say: '전 괜찮아요! 오늘도 달립니다!', expr: 'happy', quality: 0.05, effects: { stamina: -12, mental: -8 } },
    ],
  },
  c4_merch: {
    id: 'c4_merch', title: '첫 굿즈 제안',
    text: '아크릴 스탠드 굿즈 제안이 들어왔다. 팬들이 원할까?',
    defaultIndex: 0,
    options: [
      { label: '팬 투표로 디자인 결정', hint: '참여감 ↑ · P +', memory: '굿즈 디자인을 팬 투표로 정했다', say: '디자인은 여러분이 골라주세요! 투표 띄웁니다!', expr: 'happy', quality: 0.08, effects: { p: 15 }, chats: [{ who: 'crowd', text: '2번이요 2번!!' }] },
      { label: '아직은 이르다', hint: '보류', memory: '굿즈는 조금 더 미루기로 했다', say: '굿즈는 조금 더 준비되면 할게요.', expr: 'neutral', quality: 0.03 },
    ],
  },

  // ================= 5장 =================
  c5_rehearsal: {
    id: 'c5_rehearsal', title: '기념 라이브 리허설', big: true,
    text: '대형 기념 라이브까지 2주. 오늘은 공개 리허설이다. 무엇을 중점으로 점검할까?',
    defaultIndex: 0,
    options: [
      { label: '오프닝과 데뷔 영상 재상영', hint: '초창기 장면 회수 준비', flag: 'reh_opening', memory: '리허설에서 데뷔 영상을 점검했다', say: '첫날 영상… 다시 보니까 진짜 하꼬였네요 ㅋㅋ', expr: 'happy', quality: 0.1, chats: [{ who: 'gyul', text: '그 첫 마이크 사고 나오나요? ㅋㅋ' }] },
      { label: '대표 코너 완성도', hint: '본방 품질 +', flag: 'reh_corner', memory: '리허설에서 대표 코너를 다듬었다', say: '대표 코너 동선 한 번만 더 맞춰볼게요.', expr: 'neutral', quality: 0.1 },
      { label: '팬 편지 코너 준비', hint: '팬 참여 준비', flag: 'reh_letter', memory: '리허설에서 팬 편지를 모았다', say: '편지 보내주신 분들, 하나도 빠짐없이 읽고 있어요.', expr: 'happy', quality: 0.1, chats: [{ who: 'dawn', text: '편지 보냈어요' }] },
    ],
  },
  c5_oldfan: {
    id: 'c5_oldfan', title: '1호 시청자', speaker: '귤껍질',
    text: '채팅이 빠르게 흐르는 가운데, 익숙한 닉네임 하나. "첫날 마이크 기억나요?"',
    defaultIndex: 0,
    options: [
      { label: '채팅을 멈추고 읽어 준다', hint: '초창기 회수 장면', flag: 'oldfan_read', memory: '수만 명 앞에서 1호 시청자의 채팅을 읽었다', say: '…귤껍질님. 당연히 기억하죠. 제 첫 시청자.', expr: 'happy', quality: 0.1, effects: { mental: 12 }, chats: [{ who: 'crowd', text: '1호 시청자 ㄷㄷ' }, { who: 'gyul', text: '오늘은 첫 마디부터 잘 들려요' }] },
      { label: '웃으며 지나간다', hint: '빠른 진행', memory: '1호 시청자에게 짧게 손을 흔들었다', say: '(손 흔들기) 다음 코너 갑니다!', expr: 'happy', quality: 0.05 },
    ],
  },
  c5_wave: {
    id: 'c5_wave', title: '악플의 파도',
    text: '규모가 커지자 악플도 조직적으로 몰려온다. 채팅창이 잠깐 혼탁해졌다.',
    defaultIndex: 1,
    options: [
      { label: '매니저에게 맡기고 방송에 집중', hint: '스태프가 있으면 깔끔', memory: '매니저에게 채팅 관리를 맡기고 방송에 집중했다', say: '오늘도 즐거운 것만 봅시다!', expr: 'happy', quality: 0.08, effects: { mental: -3 } },
      { label: '저속 모드를 켜고 한마디', hint: '멘탈 -', memory: '저속 모드를 켜고 차분히 한마디 했다', say: '잠깐 저속 모드 켤게요. 다 같이 즐거운 방송 해요.', expr: 'neutral', quality: 0.05, effects: { mental: -6 } },
      { label: '하나하나 받아친다', hint: '위험', memory: '악플에 하나하나 대응했다', say: '아니 이건 진짜 아니죠.', expr: 'panic', quality: -0.05, effects: { mental: -14, controversy: 25 } },
    ],
  },
  c5_superchat: {
    id: 'c5_superchat', title: '후원 메시지 폭주',
    text: '"현생 힘들 때 {name} 방송 보면서 버텼어요" 같은 메시지가 연달아 올라온다.',
    defaultIndex: 0,
    options: [
      { label: '내 현생 얘기를 꺼낸다', hint: '공감 · 멘탈 ++', memory: '편의점 알바하던 시절 얘기를 처음 꺼냈다', flag: 'reallife_talk', say: '사실 저도… 낮에는 편의점에서 일했어요. 그래서 그 마음 알아요.', expr: 'sad', quality: 0.1, effects: { mental: 14 }, chats: [{ who: 'night', text: '저도 오늘 야근인데 힘이 나요' }] },
      { label: '밝게 감사 인사', hint: '분위기 유지', memory: '응원 메시지에 밝게 화답했다', say: '다들 고마워요! 우리 같이 버텨요!', expr: 'happy', quality: 0.07, effects: { mental: 8 } },
    ],
  },

  // ================= 보조 사건 (60초) =================
  aux_A: {
    id: 'aux_A', title: '단골끼리만 아는 말',
    text: '단골 둘이 우리 방 밈 "{tag}"로 떠든다. 새 얼굴은 어리둥절.',
    defaultIndex: 0,
    options: [
      { label: '유래를 설명한다', hint: '새 얼굴의 이해', memory: '"{tag}"의 유래를 설명했다', say: '아 그거요? 그게 어떻게 생겼냐면…', expr: 'happy', quality: 0.05, chats: [{ who: 'crowd', text: '아하 ㅋㅋㅋ' }] },
      { label: '농담을 이어간다', hint: '기존 팬의 대사 +', memory: '"{tag}" 농담을 이어갔다', say: '오늘도 {tag} 나왔다 ㅋㅋ', expr: 'happy', quality: 0.04, chats: [{ who: '*', text: 'ㅋㅋㅋ 국룰' }] },
    ],
  },
  aux_B: {
    id: 'aux_B', title: '다음 문은 어디', speaker: '세이브냥',
    text: '빨간 문과 파란 문. 세이브냥이 먼저 외친다. "빨간 문이요!"',
    defaultIndex: 0,
    options: [
      { label: '채팅에 결정권을 넘긴다', hint: '선택 주체가 기억된다', flag: 'door_chat', memory: '채팅이 고른 빨간 문으로 들어갔다', say: '좋아요, 채팅이 고른 빨간 문!', expr: 'happy', quality: 0.05, chats: [{ who: 'savecat', text: '제가 골랐습니다 ㅎㅎ' }] },
      { label: '내 공략대로 간다', hint: '게임 실력 1+ 시연', flag: 'door_self', memory: '내 공략으로 파란 문을 골랐다', say: '음… 저는 파란 문 갑니다. 이유가 있어요.', expr: 'neutral', quality: 0.05, requires: { skill: 'game', level: 1 } },
    ],
  },
  aux_C: {
    id: 'aux_C', title: '키가 높은 신청곡', speaker: '낮은도',
    text: '낮은도의 신청곡. 원키는 무리일 것 같다.',
    defaultIndex: 0,
    options: [
      { label: '낮은 키로 부른다', hint: '완곡 = 이행', flag: 'lowkey', memory: '신청곡을 낮은 키로 완곡했다', say: '키 내려서 끝까지 갈게요!', expr: 'happy', quality: 0.06, chats: [{ who: 'lowdo', text: '완곡이면 이행입니다 👍' }] },
      { label: '연습 약속', hint: '다음 노래 방송에 후속', promise: '낮은도 신청곡 완곡하기|song', memory: '신청곡 연습을 약속했다', say: '이건 연습해서 다음에 꼭!', expr: 'neutral', quality: 0.02 },
    ],
  },
  aux_D: {
    id: 'aux_D', title: '처음 보는 닉네임', speaker: '모서리',
    text: '"클립 보고 왔어요" 처음 보는 닉네임이 인사한다.',
    defaultIndex: 0,
    options: [
      { label: '클립 유래를 소개한다', hint: '유입 경로가 기록된다', memory: '클립을 보고 온 손님에게 그 장면 뒷얘기를 해 줬다', say: '아 그 클립! 사실 그때 뒤에서 무슨 일이 있었냐면요…', expr: 'happy', quality: 0.06, chats: [{ who: 'corner', text: '오 비하인드 ㅋㅋ' }] },
      { label: '평소 코너 맛보기', hint: '자연스러운 환영', memory: '클립 손님에게 평소 코너를 보여줬다', say: '반가워요! 여기선 보통 이런 거 해요~', expr: 'neutral', quality: 0.04 },
    ],
  },
  aux_E: {
    id: 'aux_E', title: '하트 눈 단축키',
    text: '손이 미끄러져 표정 키가 눌렸다. 아바타 눈이 하트가 됐다!',
    defaultIndex: 1,
    options: [
      { label: '밈으로 민다', hint: '하트 눈 스티커', tag: '하트 눈', memory: '실수로 켠 하트 눈을 밈으로 밀었다', say: '이건 의도된 연출입니다. 사랑이에요.', expr: 'heart', quality: 0.06, chats: [{ who: 'crowd', text: '하트눈ㅋㅋㅋㅋ' }] },
      { label: '표정 수습', hint: '수습 하이라이트', memory: '하트 눈을 재빨리 수습했다', say: '앗 잠깐만요, 원래대로!', expr: 'panic', quality: 0.04 },
    ],
  },
  aux_F: {
    id: 'aux_F', title: '혼자 떠드는 밤',
    text: '시청자가 거의 없다. 조용한 방, 나 혼자만의 목소리.',
    defaultIndex: 0,
    options: [
      { label: '중계하듯 혼자 떠든다', hint: '진행 경험 +', memory: '빈 방에서 혼자 중계를 이어갔다', say: '자 여기서 {name} 선수, 과감하게 오른쪽으로…!', expr: 'happy', quality: 0.03, effects: { exp: { talk: 1 } } },
      { label: '내일 대본을 미리 연습', hint: '연습 메모 · 멘탈 소폭 +', memory: '빈 방에서 내일 대본을 연습했다', say: '(조용히) 내일은 이렇게 시작해야지…', expr: 'neutral', quality: 0.02, effects: { mental: 2 } },
    ],
  },
  aux_G: {
    id: 'aux_G', title: '마이크 끊김',
    text: '갑자기 마이크가 지직거린다. 채팅이 "??"로 가득.',
    defaultIndex: 0,
    options: [
      { label: '마이크 프리셋으로 즉시 복구', hint: '마이크 프리셋 필요', memory: '마이크 사고를 프리셋으로 1초 만에 복구했다', say: '복구 완료! 장비빨입니다.', expr: 'happy', quality: 0.06, requires: { item: 'mic' } },
      { label: '아무 일 없던 척 마이크를 고친다', hint: '자연스러운 수습', memory: '아무 일 없던 척 마이크를 고쳤다', say: '(…딸깍) 네, 아무 일도 없었습니다.', expr: 'panic', quality: 0.02, chats: [{ who: '*', text: '방금 뭐였죠 ㅋㅋ' }] },
    ],
  },
  aux_H: {
    id: 'aux_H', title: '잠수 시청자의 첫 마디', speaker: '새벽연필',
    text: '늘 조용하던 새벽연필이 처음 채팅을 쳤다. "…항상 작업하면서 듣고 있어요"',
    defaultIndex: 0,
    options: [
      { label: '반갑게 이름을 불러준다', hint: '관계 +', memory: '처음 말을 건 새벽연필의 이름을 불러줬다', say: '새벽연필님! 늘 와 계셨던 거 알아요. 고마워요.', expr: 'happy', quality: 0.05, chats: [{ who: 'dawn', text: '(쑥스)' }] },
      { label: '부담 없게 가볍게 인사', hint: '잠수 문화 존중', memory: '새벽연필에게 가볍게 인사했다', say: '편하게 계속 틀어두세요~', expr: 'neutral', quality: 0.03 },
    ],
  },
  aux_I: {
    id: 'aux_I', title: '현생 고민 상담', speaker: '야간근무자',
    text: '"오늘 회사에서 혼났어요… 방장님은 현생 힘들 때 어떻게 해요?"',
    defaultIndex: 0,
    options: [
      { label: '내 현생 얘기를 조금 꺼낸다', hint: '공감 · 멘탈 +', memory: '시청자의 현생 고민에 내 얘기로 답했다', say: '저도 낮엔 알바하거든요. 그럴 땐 일단 맛있는 거 먹어요.', expr: 'neutral', quality: 0.05, effects: { mental: 3 }, chats: [{ who: 'night', text: '방장님도 알바하는구나… 힘내요 우리' }] },
      { label: '밝게 분위기 전환', hint: '방 분위기 유지', memory: '현생 고민에 밝게 응원을 보냈다', say: '오늘 방송 보면서 다 잊어버려요! 제가 웃겨드림!', expr: 'happy', quality: 0.04 },
    ],
  },
};

export const FINALE_CORNERS = [
  { id: 'opening', name: '오프닝 · 데뷔 장면 재상영', desc: '첫날 하꼬 방과 첫 마이크 사고를 다시 본다.' },
  { id: 'corner', name: '대표 코너', desc: '채널이 쌓아 온 대표 코너와 밈을 무대에서 펼친다.' },
  { id: 'letter', name: '팬 편지', desc: '가상 팬들의 편지를 읽는다. 실제로 함께한 이름만 나온다.' },
  { id: 'medley', name: '엔딩 메들리', desc: '첫 녹음부터 지금까지의 노래를 이어 부른다.' },
];
