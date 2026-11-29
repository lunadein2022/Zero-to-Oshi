// ?mock=title|home|live|attend|gacha : 가로 화면 시안 (지금 게임 구성 + 콘셉트 아트 그림체)
// 실제 게임 데이터와 연결되지 않은 보기용 화면. 아이폰 16 Pro 가로(874×402pt)를 2배 크기 1748×804 로 그린다.
import { useEffect, useState, type ReactNode } from 'react';
import { CloseButton, GemButton, PillButton, RoundButton, Sparkle, LiveBadge, ViewerPill } from './Kit';
import { Icon, type IconName } from './icons';
import './mock.css';

const A = (n: string) => `${import.meta.env.BASE_URL}assets/${n}.webp`;
const M = (n: string) => `${import.meta.env.BASE_URL}mock/${n}.webp`;
export type MockId = 'title' | 'home' | 'live' | 'attend' | 'gacha' | 'palette';

/** 화면 크기에 맞춰 1748×804 무대를 줄여 보여 준다. ?hit=1 이면 88px(44pt)보다 작은 터치 영역을 빨갛게 표시 */
function Stage({ children, bg, blur, theme = THEME, char = CH }: { children: ReactNode; bg: string; blur?: boolean; theme?: string; char?: string }) {
  const [k, setK] = useState(1);
  useEffect(() => { const f = () => setK(Math.min(innerWidth / 1748, innerHeight / 804)); f(); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  useEffect(() => {
    if (!Q.get('hit')) return;
    const id = setTimeout(() => document.querySelectorAll<HTMLElement>('.mk-stage button, .mk-stage a').forEach((el) => {
      const r = el.getBoundingClientRect();
      el.classList.toggle('too-small', r.width / k < 87.5 || r.height / k < 87.5);
    }), 300);
    return () => clearTimeout(id);
  }, [k]);
  const acc = theme === 'pink' ? '#ff6f9f' : theme === 'twilight' ? '#6f7dff' : (CHAR_INFO[char] ?? CHAR_INFO.luna).color;
  return (
    <div className="mk-wrap">
      <div className={'mk-stage th-' + theme + (Q.get('hit') ? ' show-hit' : '')} data-char={char} style={{ transform: `scale(${k})`, ['--acc' as string]: acc }}>
        <div className={'mk-bg' + (blur ? ' blur' : '')} style={{ backgroundImage: `url(${bg})` }} />
        {children}
        <i className="mk-island" title="다이내믹 아일랜드 위치" />
      </div>
    </div>
  );
}

const Q = new URLSearchParams(location.search);
const CH = Q.get('char') ?? 'luna';
const THEME = Q.get('theme') ?? 'brand'; // brand(기본: 황혼 파랑→분홍 + 캐릭터색) | pink | twilight | char
// 캐릭터 테마색은 src/data/characters.ts 와 같은 값
const CHAR_INFO: Record<string, { name: string; color: string; line: string }> = {
  luna: { name: '루나', color: '#9B7FE0', line: '오늘도 수다 떨러 왔어요~!' }, momo: { name: '모모', color: '#FF6FA8', line: '모모의 노래, 들어줄래?' },
  mint: { name: '민트', color: '#2EC4A6', line: '한 판만 더! 진짜 한 판만!' }, duke: { name: '카일런', color: '#4C7DBF', line: '…왔는가. 조용히 경청하도록.' },
  butler: { name: '세바스', color: '#A0394B', line: '어서 오십시오, 주인님.' }, undine: { name: '리안', color: '#2BB5C9', line: '안녕… 같이 물결 타자.' },
};
const INFO = CHAR_INFO[CH] ?? CHAR_INFO.luna;
const gemColor = (): 'pink' | 'twilight' | 'char' => (THEME === 'pink' ? 'pink' : THEME === 'char' ? 'char' : 'twilight');

const ImgIcon = ({ n, s = 40 }: { n: string; s?: number }) => <img src={A(n)} width={s} height={s} alt="" style={{ objectFit: 'contain', display: 'block' }} />;
/** 재화 칸. 보이는 알약은 54px 이지만 누르는 영역은 88px */
function Cur({ img, icon, v, plus }: { img?: string; icon?: 'coin' | 'heart' | 'pcoin'; v: string; plus?: boolean }) {
  return (
    <button className="mk-cur">
      <span className="mk-cpill">{img ? <ImgIcon n={img} s={42} /> : icon === 'pcoin' ? <i className="mk-pcoin">P</i> : <Icon name={icon!} size={40} />}<b>{v}</b>{plus && <i className="mk-plus"><Icon name="plus" size={18} color="#6f7dff" /></i>}</span>
    </button>
  );
}
function Profile() {
  return (
    <button className="mk-prof">
      <span className="mk-face" style={{ backgroundImage: `url(${A(`avatar_${CH}_happy`)})` }}><em>Lv.12</em></span>
      <div><b>{INFO.name} <Sparkle size={18} color="var(--acc)" /></b><small>하꼬 개인세 · D9</small><span className="mk-xp"><i style={{ width: '62%' }} /></span></div>
    </button>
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
          {id === active && <><span className="kg-sweep" /><Sparkle size={16} delay={0.3} style={{ position: 'absolute', left: 14, top: 14 }} /></>}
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
        <GemButton crown ribbons play color={gemColor()}>이어하기</GemButton>
        <small className="mk-cont">{INFO.name} · Lv.12 · D9 · 1장 하꼬 개인세</small>
      </div>
      <div className="mk-title-br"><PillButton icon="sprout" label="새로 데뷔" /></div>
    </Stage>
  );
}

// ===== 2. 홈 · 방송 준비 =====
// ?mock=home&char=duke&theme=brand|pink|twilight|char 로 캐릭터와 색 방식을 바꿔 본다
// 배치: 왼쪽 = 내 상태(게이지 · 퀘스트), 가운데 = 캐릭터, 오른쪽 = 오늘 할 일(방송 준비 패널), 맨 오른쪽 = 바로가기
function HomeMock() {
  const gauges: [IconName, string, number, string][] = [['bolt', '체력', 80, 'sta'], ['mind', '멘탈', 70, 'men'], ['house', '현생', 60, 'life'], ['fire', '논란', 12, 'con']];
  return (
    <Stage bg={A('bg_room0')} blur theme={THEME} char={CH}>
      <TopBar />
      <div className="mk-left">
        <div className="mk-status">
          {gauges.map(([ic, label, v, k]) => (
            <div key={k} className={'mk-g ' + k}><Icon name={ic} size={34} /><span className="lb">{label}</span><span className="bar"><i style={{ width: `${v}%` }} /></span><b>{v}</b></div>
          ))}
          <div className="mk-due"><Icon name="coin" size={28} /> 생활비 납부까지 <b>D-5</b></div>
        </div>
        <button className="mk-quest">
          <div className="mk-row"><span className="ch">1장</span><b>방송 3회 완주</b><span className="cnt">2/3</span></div>
          <div className="mk-row"><span className="nodes"><i className="done" /><i className="now" /><i /><i /><i className="mk-goal" /></span><span className="mk-rw"><ImgIcon n="ic_star" s={30} />100 <ImgIcon n="ic_heart" s={30} />200</span></div>
        </button>
      </div>
      <img className="mk-char" src={A(`avatar_${CH}_happy`)} alt="" />
      <div className="mk-say">"{INFO.line}"</div>
      <SideIcons />
      <NavIllust active="home" />
      <div className="mk-phase">
        <div className="mk-phase-head"><Icon name="onair" size={36} color="#6f7dff" /><b>#3 방송 준비</b><span>방송 출석 연속 2일</span></div>
        <div className="mk-lbl">오늘의 주제</div>
        <div className="mk-topics">
          {([['chat', '잡담', 'Lv.2', true], ['pad', '게임', 'Lv.1'], ['mic', '노래', 'Lv.0']] as [IconName, string, string, boolean?][]).map(([ic, l, lv, on]) => (
            <button key={l} className={'mk-topic' + (on ? ' on' : '')}><Icon name={ic} size={46} /><b>{l}</b><small>{lv}</small></button>
          ))}
        </div>
        <div className="mk-cond"><span>컨디션</span><span className="mk-stars">{[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= 3 ? 'on' : ''}><Icon name="star" size={30} /></i>)}</span><span className="mk-promise">약속: 노래 1곡</span></div>
        <div className="mk-phase-sub"><PillButton icon="moon" label="휴방" /><PillButton icon="fans" label="NPC 합방" /></div>
        <div className="mk-phase-go"><GemButton icon="onair" crown ribbons play color={gemColor()} charColor={THEME === 'char' ? INFO.color : undefined}>ON AIR</GemButton></div>
      </div>
    </Stage>
  );
}

// ===== 3. 라이브 =====
// 지금 게임 라이브에 있는 것: 5구간 진행 · 30초/60초 사건 · 미니게임 · 배속 1/2/4x · 자동 · 콤보 · 필살기 게이지 · 후원 · 채팅 무드
function LiveMock() {
  const chats: [string, string, string, string?][] = [['🍊', '귤껍질', '목소리가 조금 작아요', 'ask'], ['✦', '새벽연필', '(조용히 그림 그리는 중…)'], ['▲', '세이브냥', 'ㅋㅋㅋ 첫 방송 축하해요!', 'lol'], ['·', '보라빛고양이', '귀여워…', 'love']];
  return (
    <Stage bg={A('stage_live')} blur theme={THEME} char={CH}>
      <div className="mk-live-top">
        <LiveBadge /><ViewerPill n={7} />
        <span className="mk-time">
          <b>0:32</b>
          <span className="segs">
            {[0, 1, 2, 3, 4].map((i) => <i key={i} className={i < 2 ? 'done' : i === 2 ? 'now' : ''}>{i === 2 && <em style={{ width: '15%' }} />}</i>)}
            <span className="ev" style={{ left: '40%' }}>사건</span><span className="ev" style={{ left: '80%' }}>카드</span>
          </span>
          <b>1:15</b>
        </span>
        <span className="mk-score"><Icon name="star" size={32} />1,280 <em>A</em></span>
      </div>
      <div className="mk-speed">
        {['1x', '2x', '4x'].map((x) => <button key={x} className={x === '2x' ? 'on' : ''}>{x === '1x' ? <b>1x</b> : <><Icon name="ff" size={26} color={x === '2x' ? '#fff' : '#6f7dff'} /><b>{x}</b></>}</button>)}
        <button className="auto"><Icon name="auto" size={30} color="#6f7dff" /><b>자동</b></button>
      </div>
      <div className="mk-hype"><b>텐션</b><span className="bar"><i style={{ height: '72%' }} /></span><span className="mk-mood">질문<br />많음</span></div>
      <div className="mk-combo"><Icon name="fire" size={44} /><b>콤보 ×12</b></div>
      <div className="mk-donate"><ImgIcon n="ic_heart" s={44} /><span><b>새벽연필</b> 님이 하트 500개 후원!</span></div>
      <img className="mk-char live" src={A(`avatar_${CH}_happy`)} alt="" />
      <div className="mk-sub">안녕하세요~ 오늘도 수다 떨러 왔어요!</div>
      <div className="mk-chat">
        <div className="mk-chat-head"><Icon name="chat" size={36} /><b>실시간 채팅</b><Sparkle size={20} color="#ffd36e" delay={0.6} /></div>
        {chats.map(([sh, who, t, mood]) => <div key={who} className={'mk-line' + (mood ? ' m-' + mood : '')}><span className="sh">{sh}</span><b>{who}</b><span>{t}</span></div>)}
      </div>
      <div className="mk-react">
        {([['lol', 'ㅋㅋ', 'laugh'], ['love', '하트', 'heart'], ['wow', '와!', 'wow'], ['ask', '대답', 'chat'], ['troll', '차단', 'shield']] as [string, string, IconName][]).map(([k, l, ic]) => (
          <button key={k} className={'mk-rx r-' + k + (k === 'ask' ? ' want' : '')}><Icon name={ic} size={46} /><b>{l}</b></button>
        ))}
        <div className="mk-ult">
          <GemButton color="violet" size="m" icon="hand">드립 한 방</GemButton>
          <span className="charge"><span className="bar"><i style={{ width: '80%' }} /></span>필살기 80%</span>
        </div>
      </div>
    </Stage>
  );
}

// ===== 색 역할표 =====
// 브랜드색(황혼 파랑→분홍)은 게임 공통 버튼 · 선택 표시, 캐릭터색은 그 캐릭터에 관한 것에만 쓴다
function PaletteMock() {
  const roles: [string, string, string][] = [
    ['brand', '브랜드 (황혼 파랑 → 분홍)', 'ON AIR · 받기 · 이어하기 같은 주요 버튼, 선택된 탭, 제목'],
    ['acc', '캐릭터색', '레벨 배지 · 경험치 · 말풍선 · 선택한 주제 · 퀘스트 현재 칸 · 라이브 자막 테두리'],
    ['state', '상태색 (고정)', '체력 노랑 · 멘탈 보라 · 현생 민트 · 논란 주황 — 캐릭터가 바뀌어도 같은 색'],
    ['alert', '알림 · 경고 (고정)', '빨간 점 배지, 위기, 생활비 미납'],
  ];
  return (
    <Stage bg={A('life_day')} blur theme={THEME} char={CH}>
      <div className="mk-pal">
        <h2>색 역할</h2>
        {roles.map(([k, t, d]) => (
          <div key={k} className="role"><span className={'sw sw-' + k} /><div><b>{t}</b><small>{d}</small></div></div>
        ))}
        <div className="chars">
          {Object.entries(CHAR_INFO).map(([id, c]) => (
            <a key={id} href={`?mock=home&char=${id}`} className="ch" style={{ ['--cc' as string]: c.color }}>
              <span className="mk-face" style={{ backgroundImage: `url(${A(`avatar_${id}_happy`)})` }} /><b>{c.name}</b><code>{c.color}</code>
            </a>
          ))}
        </div>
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
          <div className="mk-attend-btn"><GemButton play color={gemColor()}>오늘 보상 받기</GemButton></div>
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
        <div className="mk-pull"><span className="mk-tag gold">SR 이상 1장 확정!</span><GemButton size="m" color={gemColor()}>10회 뽑기 <span className="mk-cost"><ImgIcon n="ic_ticket" s={36} />10</span></GemButton></div>
      </div>
      <div className="mk-gacha-sub">
        <button className="mk-chip"><Icon name="chart" size={34} />확률 · 상세</button><button className="mk-chip"><Icon name="scroll" size={34} />뽑기 기록</button>
        <span className="mk-pity">천장(SSR 확정)까지 <b>37</b>회 <span className="bar"><i style={{ width: '26%' }} /></span></span>
      </div>
    </Stage>
  );
}

export default function MockScreen({ id }: { id: MockId }) {
  return { title: <TitleMock />, home: <HomeMock />, live: <LiveMock />, attend: <AttendMock />, gacha: <GachaMock />, palette: <PaletteMock /> }[id];
}
