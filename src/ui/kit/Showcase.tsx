// ?kit : 일러스트 버튼 키트 모아 보기
import { CloseButton, CurrencyPill, GemButton, LiveBadge, NavBar, PillButton, RoundButton, SoftButton, ViewerPill } from './Kit';

export default function KitShowcase() {
  return (
    <div className="kit-show">
      <style>{`.kit-show{position:fixed;inset:0;overflow:auto;padding:70px 90px 60px;background:radial-gradient(120% 90% at 30% 10%,#fff1f7,#ece3ff 55%,#dfe9ff);display:flex;flex-direction:column;gap:46px;align-items:flex-start}
      .kit-show .row{display:flex;gap:44px;align-items:center;flex-wrap:wrap}.kit-show h2{margin:0;font:20px 'Jua',sans-serif;color:#6b5a8e}`}</style>
      <h2>메인 보석 버튼</h2>
      <div className="row">
        <GemButton crown ribbons play>데뷔하기</GemButton>
        <GemButton icon="onair" crown ribbons play>방송 켜기</GemButton>
      </div>
      <div className="row">
        <GemButton icon="hand" size="m">인사하기</GemButton>
        <GemButton icon="note" color="blue" size="m">노래로 답하기</GemButton>
        <GemButton color="violet" size="m">오늘 보상 받기</GemButton>
      </div>
      <h2>보조 · 아이콘 버튼</h2>
      <div className="row">
        <SoftButton icon="cap">알바 가기</SoftButton>
        <RoundButton icon="gear" label="설정" />
        <RoundButton icon="headphones" label="음성" />
        <PillButton icon="gift" label="이벤트" stacked />
        <PillButton icon="notice" label="공지사항" stacked />
        <PillButton icon="person" label="계정 연동" />
        <CloseButton />
      </div>
      <h2>상단 · 하단</h2>
      <div className="row">
        <CurrencyPill icon="diamond" value="300" onPlus={() => {}} />
        <CurrencyPill icon="coin" value="10,000" onPlus={() => {}} />
        <CurrencyPill icon="heart" value="120/120" onPlus={() => {}} />
        <LiveBadge />
        <ViewerPill n={3} />
      </div>
      <div style={{ width: 1300 }}>
        <NavBar active="home" items={[{ id: 'home', label: '홈', icon: 'home' }, { id: 'grow', label: '성장', icon: 'sprout' }, { id: 'fans', label: '팬 기록', icon: 'fans' }, { id: 'menu', label: '메뉴', icon: 'menu' }]} />
      </div>
    </div>
  );
}
