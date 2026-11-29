// ?mock=title|home|live|attend|gacha : 가로 화면 시안 (지금 게임 구성 + 콘셉트 아트 그림체)
// 실제 게임 데이터와 연결되지 않은 보기용 화면. 아이폰 16 Pro 가로(874×402pt)를 2배 크기 1748×804 로 그린다.
import { useEffect, useState, type ReactNode } from 'react';
import { CloseButton, GemButton, PillButton, RoundButton, SoftButton, Sparkle, LiveBadge, ViewerPill } from './Kit';
import { Icon } from './icons';
import './mock.css';

const A = (n: string) => `${import.meta.env.BASE_URL}assets/${n}.webp`;
const M = (n: string) => `${import.meta.env.BASE_URL}mock/${n}.webp`;
export type MockId = 'title' | 'home' | 'live' | 'attend' | 'gacha';

/** 화면 크기에 맞춰 1748×804 무대를 줄여 보여 준다 */
function Stage({ children, bg, blur, theme, accent, char }: { children: ReactNode; bg: string; blur?: boolean; theme?: string; accent?: string; char?: string }) {
  const [k, setK] = useState(1);
  useEffect(() => { const f = () => setK(Math.min(innerWidth / 1748, innerHeight / 804)); f(); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  return (
    <div className="mk-wrap">
      <div className={'mk-stage' + (theme ? ' th-' + theme : '')} data-char={char} style={{ transform: `scale(${k})`, ['--acc' as string]: accent ?? '#ff6f9f' }}>
        <div className={'mk-bg' + (blur ? ' blur' : '')} style={{ backgroundImage: `url(${bg})` }} />
        {children}
        <i className="mk-island" title="다이내믹 아일랜드 위치" />
      </div>
    </div>
  );
}

const ImgIcon = ({ n, s = 40 }: { n: string; s?: number }) => <img src={A(n)} width={s} height={s} alt="" style={{ objectFit: 'contain', display: 'block' }} />;
function Cur({ img, icon, v, plus }: { img?: string; icon?: 'coin' | 'heart' | 'pcoin'; v: string; plus?: boolean }) {
  return <span className="mk-cur">{img ? <ImgIcon n={img} s={40} /> : icon === 'pcoin' ? <i className="mk-pcoin">P</i> : <Icon name={icon!} size={38} />}<b>{v}</b>{plus && <i className="mk-plus"><Icon name="plus" size={16} color="#8a74e6" /></i>}</span>;
}
function Profile() {
  const ch = new URLSearchParams(location.search).get('char') ?? 'luna';
  return (
    <div className="mk-prof">
      <span className="mk-face" style={{ backgroundImage: `url(${A(`avatar_${ch}_happy`)})` }}><em>12</em></span>
      <div><b>{CHAR_INFO[ch]?.name ?? '루나'} <Sparkle size={16} color="#ffb3d1" /></b><small>하꼬 개인세 · D9 화</small><span className="mk-xp"><i style={{ width: '62%' }} /></span></div>
    </div>
  );
}
function Gauges() {
  return (
    <div className="mk-gauges">
      {([['⚡', 80, 'sta'], ['💜', 70, 'men'], ['🏠', 60, 'life']] as const).map(([ic, v, k]) => (
        <span key={k} className={'mk-g ' + k}>{ic}<span className="bar"><i style={{ width: `${v}%` }} /></span><b>{v}</b></span>
      ))}
      <span className="mk-due">월세 D-5</span>
    </div>
  );
}
function TopBar() {
  return (
    <div className="mk-top">
      <Profile />
      <div className="mk-curs">
        <Cur img="ic_heart" v="1,240" plus /><Cur img="ic_star" v="380" plus /><Cur img="ic_ticket" v="6" /><Cur icon="pcoin" v="24" /><Cur icon="coin" v="30만" />
      </div>
    </div>
  );
}
function NavIllust({ active }: { active: string }) {
  const items: [string, string, string][] = [['gear', '강화', 'tab_upgrade'], ['cards', '뽑기', 'tab_cards'], ['home', '홈', 'tab_home'], ['crew', '동료', 'tab_crew'], ['menu', '메뉴', 'tab_menu']];
  return (
    <nav className="mk-nav">
      {items.map(([id, label, img]) => (
        <button key={id} className={'mk-nav-i' + (id === active ? ' on' : '')}>
          {id === active && <><span className="kg-sweep" /><Sparkle size={14} delay={0.3} style={{ position: 'absolute', left: 14, top: 14 }} /></>}
          <img src={A(img)} alt="" /><span>{label}</span>
          {id === 'cards' && <i className="mk-dot">!</i>}
        </button>
      ))}
    </nav>
  );
}
function SideIcons() {
  const list: [string, string, string?][] = [['ic_calendar', '출석', '1'], ['ic_mission', '미션', '3'], ['ic_dice', '주사위', '!'], ['prop_letter', '우편'], ['prop_gift', '선물', '480']];
  return (
    <div className="mk-side">
      {list.map(([img, label, badge]) => (
        <button key={label} className="mk-side-i"><img src={A(img)} alt="" /><span>{label}</span>{badge && <i className="mk-dot">{badge}</i>}</button>
      ))}
    </div>
  );
}

// ===== 1. 타이틀 =====
function TitleMock() {
  return (
    <Stage bg={M('kv_title')}>
      <div className="mk-logo">
        <small>✦ 버추얼 스트리머 육성 시뮬레이션 ✦</small>
        <h1><span>Zero</span><em>to</em><span>Oshi</span></h1>
        <div className="mk-logo-sub">하꼬에서 최애까지</div>
      </div>
      <div className="mk-title-tr"><RoundButton icon="gear" label="설정" /><RoundButton icon="headphones" label="음성" /></div>
      <div className="mk-title-bl"><PillButton icon="trophy" label="기록" stacked /><PillButton icon="download" label="앱 설치" stacked /></div>
      <div className="mk-title-main">
        <GemButton crown ribbons play>이어하기</GemButton>
        <small className="mk-cont">루나 · Lv.12 · D9 · 1장 하꼬 개인세</small>
      </div>
      <div className="mk-title-br"><PillButton icon="sprout" label="새로 데뷔" /></div>
    </Stage>
  );
}

// ===== 2. 홈 · 방송 준비 =====
// ?mock=home&char=duke&theme=twilight|char|pink 로 캐릭터와 색 방식을 바꿔 본다
const CHAR_INFO: Record<string, { name: string; color: string; line: string }> = {
  luna: { name: '루나', color: '#9B7FE0', line: '오늘도 수다 떨러 왔어요~!' }, momo: { name: '모모', color: '#FF6FA8', line: '모모의 노래, 들어줄래?' },
  mint: { name: '민트', color: '#2EC4A6', line: '한 판만 더! 진짜 한 판만!' }, duke: { name: '카일런', color: '#4C7DBF', line: '…왔는가. 조용히 경청하도록.' },
  butler: { name: '세바스', color: '#A0394B', line: '어서 오십시오, 주인님.' }, undine: { name: '리안', color: '#2BB5C9', line: '안녕… 같이 물결 타자.' },
};
function HomeMock() {
  const q = new URLSearchParams(location.search);
  const ch = q.get('char') ?? 'luna';
  const theme = (q.get('theme') ?? 'pink') as 'pink' | 'twilight' | 'char';
  const info = CHAR_INFO[ch] ?? CHAR_INFO.luna;
  const accent = theme === 'char' ? info.color : theme === 'twilight' ? '#6f7dff' : '#ff6f9f';
  return (
    <Stage bg={A('bg_room0')} blur theme={theme} accent={accent} char={ch}>
      <TopBar />
      <div className="mk-left">
        <Gauges />
        <div className="mk-quest"><span className="ch">1장</span><span className="nodes"><i className="done">✔</i><i className="now">2</i><i>3</i><i>4</i><i>★</i></span><b>방송 3회 완주</b><span className="rw"><ImgIcon n="ic_star" s={26} />100 <ImgIcon n="ic_heart" s={26} />200</span></div>
        <div className="mk-say">"{info.line}"</div>
      </div>
      <img className="mk-char" src={A(`avatar_${ch}_happy`)} alt="" />
      <SideIcons />
      <NavIllust active="home" />
      <div className="mk-phase">
        <div className="mk-phase-head"><b>🎙️ #3 방송 준비</b><span>오늘 방송 출석! 연속 2일</span></div>
        <div className="mk-topics">
          <button className="mk-topic on"><span>🗯️</span><b>잡담</b><small>Lv.2</small></button>
          <button className="mk-topic"><span>🎮</span><b>게임</b><small>Lv.1</small></button>
          <button className="mk-topic"><span>🎤</span><b>노래</b><small>Lv.0</small></button>
          <span className="mk-stars">★★★<i>★★</i></span>
        </div>
        <div className="mk-phase-btns">
          <SoftButton icon="moon">휴방</SoftButton>
          <GemButton icon="onair" crown ribbons play color={theme} charColor={theme === 'char' ? info.color : undefined}>ON AIR</GemButton>
        </div>
      </div>
    </Stage>
  );
}

// ===== 3. 라이브 =====
function LiveMock() {
  const chats: [string, string, string, string?][] = [['🍊', '귤껍질', '목소리가 조금 작아요', 'ask'], ['✦', '새벽연필', '(조용히 그림 그리는 중…)'], ['▲', '세이브냥', 'ㅋㅋㅋ 첫 방송 축하해요!', 'lol'], ['·', '보라빛고양이', '귀여워…💜', 'love']];
  return (
    <Stage bg={A('stage_live')} blur>
      <div className="mk-live-top">
        <LiveBadge /><ViewerPill n={7} />
        <span className="mk-time">0:32 <span className="bar"><i style={{ width: '43%' }} /></span> 1:15</span>
        <span className="mk-score">⭐ 1,280 <em>A</em></span>
      </div>
      <div className="mk-hype"><span className="bar"><i style={{ height: '72%' }} /></span><b>텐션</b></div>
      <img className="mk-char live" src={A('avatar_luna_sing')} alt="" />
      <div className="mk-sub">안녕하세요~ 오늘도 수다 떨러 왔어요!</div>
      <div className="mk-chat">
        <div className="mk-chat-head"><Icon name="chat" size={34} /><b>실시간 채팅</b><Sparkle size={18} color="#ffd36e" delay={0.6} /></div>
        {chats.map(([sh, who, t, mood]) => <div key={who} className={'mk-line' + (mood ? ' m-' + mood : '')}><span className="sh">{sh}</span><b>{who}</b><span>{t}</span></div>)}
      </div>
      <div className="mk-react">
        {([['lol', 'ㅋㅋ', '😆'], ['love', '하트', '💖'], ['wow', '와!', '✨'], ['ask', '대답', '💬'], ['troll', '차단', '🛡️']] as const).map(([k, l, e]) => (
          <button key={k} className={'mk-rx r-' + k + (k === 'ask' ? ' want' : '')}><span>{e}</span><b>{l}</b></button>
        ))}
        <GemButton color="violet" size="m" icon="hand">드립 한 방</GemButton>
      </div>
    </Stage>
  );
}

// ===== 4. 출석 =====
function AttendMock() {
  const days: [string, ReactNode, string][] = [
    ['DAY 1', <><ImgIcon n="ic_ticket" s={58} /><ImgIcon n="ic_star" s={58} /></>, '뽑기권 ×6 · 스타 ×600'],
    ['DAY 2', <ImgIcon n="ic_heart" s={70} />, '하트 ×1,000'],
    ['DAY 3', <ImgIcon n="ic_star" s={70} />, '스타 ×600'],
    ['DAY 4', <ImgIcon n="ic_ticket" s={70} />, '뽑기권 ×6'],
    ['DAY 5', <><ImgIcon n="ic_heart" s={58} /><Icon name="coin" size={50} /></>, '하트 ×1,600 · P ×10'],
    ['DAY 6', <ImgIcon n="ic_star" s={70} />, '스타 ×1,000'],
  ];
  return (
    <Stage bg={A('life_day')} blur>
      <div className="mk-book">
        <div className="mk-page l">
          <div className="mk-polaroid a" style={{ backgroundImage: `url(${A('avatar_luna_a_happy')})` }}><span>알바 끝! ♡</span></div>
          <div className="mk-polaroid b" style={{ backgroundImage: `url(${A('avatar_luna_wink')})` }}><span>그리고… 첫 방송!</span></div>
        </div>
        <div className="mk-rings">{Array.from({ length: 7 }, (_, i) => <i key={i} />)}</div>
        <div className="mk-page r">
          <h2>데뷔 첫 주 출석</h2>
          <div className="mk-ribbon-title">첫 주는 보상 2배! 매일 접속해요</div>
          <div className="mk-days">
            {days.map(([d, ic, t], i) => (
              <div key={d} className={'mk-day' + (i < 2 ? ' mk-got' : i === 2 ? ' mk-today' : '')}>
                <span className={'mk-tag ' + (i % 2 ? 'b' : 'p')}>✦ {d} ✦</span><div className="mk-dic">{ic}</div><small>{t}</small>{i < 2 && <em>GET!</em>}
              </div>
            ))}
            <div className="mk-day mk-big"><span className="mk-tag v">✦ DAY 7 ✦</span><img src={A('avatar_luna_cheer')} alt="" /><div className="big-r"><ImgIcon n="ic_ticket" s={70} /><b>뽑기권 ×20</b></div></div>
          </div>
          <div className="mk-attend-btn"><GemButton play>오늘 보상 받기</GemButton></div>
        </div>
      </div>
      <div className="mk-close"><CloseButton /></div>
    </Stage>
  );
}

// ===== 5. 팬카드 뽑기 =====
function GachaMock() {
  return (
    <Stage bg={A('bg_studio')} blur>
      <div className="mk-crumb"><button><Icon name="menu" size={30} color="#fff" /></button><button><Icon name="home" size={30} color="#fff" /></button><b>팬카드 뽑기</b></div>
      <div className="mk-curs right"><Cur img="ic_star" v="380" plus /><Cur img="ic_ticket" v="6" /></div>
      <div className="mk-banners">
        <button className="mk-banner on" style={{ backgroundImage: `url(${A('fan_raid3')})` }}><b>응원단 모집</b><small>팬카드 12종</small></button>
        <button className="mk-banner" style={{ backgroundImage: `url(${A('avatar_luna_b_happy')})` }}><b>꾸미기 뽑기</b><small>의상 · 마이크 · 배경</small></button>
        <button className="mk-banner soon"><b>콜라보 뽑기</b><small>준비 중</small></button>
      </div>
      <div className="mk-feature">
        <img className="mk-fcard c1" src={A('fan_lowdo')} alt="" />
        <img className="mk-fcard c2" src={A('fan_raid3')} alt="" />
        <img className="mk-fcard c3" src={A('fan_savecat')} alt="" />
        <div className="mk-gtitle"><small>✦ SSR 등장 ✦</small><b>리리네 대장 고양이</b><span>응원단에 넣으면 텐션 +12%</span></div>
      </div>
      <div className="mk-pulls">
        <div className="mk-pull"><span className="mk-tag">뽑기권이 없으면 스타 150</span><GemButton color="blue" size="m">1회 뽑기 <span className="mk-cost"><ImgIcon n="ic_ticket" s={36} />1</span></GemButton></div>
        <div className="mk-pull"><span className="mk-tag gold">SR 이상 1장 확정!</span><GemButton size="m">10회 뽑기 <span className="mk-cost"><ImgIcon n="ic_ticket" s={36} />10</span></GemButton></div>
      </div>
      <div className="mk-gacha-sub">
        <button className="mk-chip">📊 확률 · 상세</button><button className="mk-chip">📜 뽑기 기록</button>
        <span className="mk-pity">천장(SSR 확정)까지 <b>37</b>회 <span className="bar"><i style={{ width: '26%' }} /></span></span>
      </div>
    </Stage>
  );
}

export default function MockScreen({ id }: { id: MockId }) {
  return { title: <TitleMock />, home: <HomeMock />, live: <LiveMock />, attend: <AttendMock />, gacha: <GachaMock /> }[id];
}
