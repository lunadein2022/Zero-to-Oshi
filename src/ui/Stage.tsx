// 무대: 스트리머 랭킹 · 콘서트(팀 조건 조합 + 리듬 게임 공연) · 팬미팅 · 굿즈 제작
// 규칙은 src/game/stage.ts, 수치 · 이름은 src/data/stage.ts
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { BONUS_LABEL, CARD_DEF, FAN_BY_ID, RARITY_COLOR } from '../data/fans';
import { CONCERT, FANMEET, GOODS, GOODS_RULES, STAGE_UNLOCK, VENUES } from '../data/stage';
import { myLevel, songsOpen } from '../game/level';
import { fanLv, memberBonus } from '../game/progress';
import {
  canConcert, canFanMeet, canMakeGoods, cancelConcert, clubBonus, clubLv, concertPlan, concertReadyIn, condText, doFanMeet, fanMeetCost,
  fanMeetReadyIn, finishConcert, goodsLines, goodsMult, goodsOpen, makeGoods, myRank, rankBoard, startConcert, venueOpen,
  type ConcertResult, type FanMeetResult, meetGuests,
} from '../game/stage';
import type { GameState } from '../game/types';
import { MiniGame } from './Mini';
import { gradeOf } from '../game/gear';
import { getLoadout } from '../game/loadout';
import { Portrait, Modal, RewardRow, asset, short, won } from './common';
import { cue } from './cue';
import type { Act } from './Sheets';

type Tab = 'rank' | 'concert' | 'meet' | 'goods';
export function StageScreen({ g, act, toast }: { g: GameState; act: Act; toast: (m: string) => void }) {
  const [tab, setTab] = useState<Tab>('rank');
  const lv = myLevel(g);
  const tabs: [Tab, string, number][] = [['rank', '📊 스트리머 순위', STAGE_UNLOCK.concert], ['concert', '🎤 콘서트', STAGE_UNLOCK.concert], ['meet', '🎪 팬미팅', STAGE_UNLOCK.fanmeet], ['goods', '🧸 굿즈', STAGE_UNLOCK.goods]];
  return (
    <div className="stage-screen">
      <div className="seg">
        {tabs.map(([k, l, need]) => (
          <button key={k} className={tab === k ? 'on' : ''} data-skin="tab_chip" onClick={() => setTab(k)}>{l}{lv < need && k !== 'rank' && <small className="seg-n">🔒{need}</small>}</button>
        ))}
      </div>
      <p className="stage-club">💜 팬클럽 Lv.{clubLv(g)} · 팔로워 · 후원 +{Math.round(clubBonus(g, 'follow') * 1000) / 10}% · 💠 한계돌파석 {g.shards ?? 0}</p>
      {tab === 'rank' && <RankTab g={g} />}
      {tab === 'concert' && (lv >= STAGE_UNLOCK.concert ? <ConcertTab g={g} act={act} toast={toast} /> : <Locked lv={STAGE_UNLOCK.concert} text="스트리머 순위 안에 들면 작은 공연장부터 콘서트를 열 수 있어요" />)}
      {tab === 'meet' && (lv >= STAGE_UNLOCK.fanmeet ? <MeetTab g={g} act={act} toast={toast} /> : <Locked lv={STAGE_UNLOCK.fanmeet} text="응원단과 단골 팬을 초대해 팬클럽을 키워요" />)}
      {tab === 'goods' && (lv >= STAGE_UNLOCK.goods ? <GoodsTab g={g} act={act} toast={toast} /> : <Locked lv={STAGE_UNLOCK.goods} text="굿즈를 만들어 팔면 판매 정산이 우편으로 와요" />)}
    </div>
  );
}
function Locked({ lv, text }: { lv: number; text: string }) {
  return <div className="stage-locked"><b>🔒 방송인 Lv.{lv}에 열려요</b><p>{text}</p></div>;
}

// ===== 랭킹 =====
function RankTab({ g }: { g: GameState }) {
  const board = rankBoard(g);
  const me = board.findIndex((r) => r.me);
  const show = new Set<number>([...Array(10).keys(), ...[-3, -2, -1, 0, 1, 2, 3].map((d) => me + d)].filter((i) => i >= 0 && i < board.length));
  const rows = [...show].sort((a, b) => a - b);
  const next = VENUES.find((v) => !venueOpen(g, v));
  return (
    <div className="rank-tab">
      <p className="muted">팔로워 순 스트리머 순위 (게임 속 스트리머들과 비교) · 매주 순위 보상이 우편으로 와요. 실제 유저 랭킹은 광장 전광판에서{next ? ` · 다음 공연장 ${next.icon}${next.name}: 랭킹 ${next.rank}위 · Lv.${next.lv}` : ''}</p>
      <ol className="rank-list">
        {rows.map((i, k) => (
          <li key={board[i].id} className={(board[i].me ? 'me' : '') + (board[i].rival ? ' rival' : '') + (k > 0 && rows[k - 1] !== i - 1 ? ' gap' : '')}>
            <em>{i + 1}</em>
            {board[i].rival && <Portrait char={board[i].rival} frame="face" className="rank-face" />}
            <b>{board[i].me ? `⭐ ${board[i].name} (나)` : board[i].name}</b>
            <span>{short(board[i].followers)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

// ===== 콘서트 =====
function ConcertTab({ g, act, toast }: { g: GameState; act: Act; toast: (m: string) => void }) {
  const open = VENUES.filter((v) => venueOpen(g, v));
  const [venue, setVenue] = useState(open[open.length - 1]?.id ?? VENUES[0].id);
  const v = VENUES.find((x) => x.id === venue)!;
  const owned = Object.keys(g.cards).sort((a, b) => memberBonus(g, b) - memberBonus(g, a));
  const [team, setTeam] = useState<string[]>(() => { const c = getLoadout(g, 'concert').squad.filter((id): id is string => !!id && !!g.cards?.[id]); return (c.length ? c : (g.squad ?? []).filter((id): id is string => !!id)).slice(0, v.team); }); // 콘서트 세팅의 응원단부터
  const [playing, setPlaying] = useState(false);
  const [res, setRes] = useState<ConcertResult | null>(null);
  const t = team.slice(0, v.team);
  const plan = concertPlan(g, venue, t)!;
  const wait = concertReadyIn(g);
  const rank = myRank(g);
  const toggle = (id: string) => setTeam((x) => (x.includes(id) ? x.filter((y) => y !== id) : x.length >= v.team ? x : [...x, id]));
  const start = () => {
    if (!venueOpen(g, v)) { toast(`🔒 스트리머 순위 ${v.rank}위 안 · 방송인 Lv.${v.lv}`); return; }
    if (!canConcert(g)) { toast(wait ? `다음 공연까지 ${wait}일` : g.phase !== 'day' ? '☀️ 낮에만 공연할 수 있어요' : `⚡ 체력 ${CONCERT.stamina} 필요`); return; }
    if (!t.length) { toast('팀에 카드를 넣어 주세요'); return; }
    let ok = false;
    act((s) => { ok = !!startConcert(s, venue, t); });
    if (ok) { cue('live'); setPlaying(true); }
  };
  return (
    <div className="concert-tab">
      <div className="venue-row">
        {VENUES.map((x) => {
          const on = venueOpen(g, x);
          return <button key={x.id} className={'venue' + (x.id === venue ? ' sel' : '') + (on ? '' : ' locked')} onClick={() => setVenue(x.id)}>
            <span>{x.icon}</span><b>{x.name}</b><small>{on ? `${x.cap.toLocaleString()}석 · ₩${short(x.price)}` : `🔒 ${x.rank}위 · Lv.${x.lv}`}</small>
          </button>;
        })}
      </div>
      <div className="concert-body">
        <div className="concert-conds" data-skin="panel">
          <b>{v.icon} {v.name} · 이번 주 조건</b>
          {plan.conds.map((x, i) => <p key={i} className={x.ok ? 'ok' : ''}>{x.ok ? '✅' : '⬜'} {condText(x.c)} <small>수요 +{Math.round(CONCERT.condDemand * 100)}% · 💠+{CONCERT.condShards}</small></p>)}
          <p className={plan.conds.every((x) => x.ok) ? 'ok all' : 'all'}>🌟 모두 맞추면 스타 +{CONCERT.allStars * (VENUES.indexOf(v) + 1)}</p>
          <div className="concert-est">
            <span>팀 파워 <b>+{plan.power}%</b></span>
            <span>관객 <b>{plan.sold.toLocaleString()}</b>/{v.cap.toLocaleString()}{plan.demand > v.cap ? ' 매진!' : ''}</span>
            <span>내 몫 <b>{won(plan.won)}</b></span>
          </div>
          <small className="muted">공연 = 리듬 게임. 점수가 높을수록 EXP · 새 팔로워 ↑, {CONCERT.encore}점 이상이면 앵콜! · 랭킹 {rank}위</small>
          <button className={'btn live big' + (canConcert(g) && venueOpen(g, v) ? ' pulse' : '')} data-skin="btn_live" onClick={start}>
            {wait ? `🎤 다음 공연까지 ${wait}일` : `🎤 공연 시작 (⚡−${CONCERT.stamina})`}
          </button>
        </div>
        <div className="concert-team">
          <b>팀 {t.length}/{v.team} <small>카드를 눌러 넣고 빼요</small></b>
          <div className="team-grid">
            {owned.map((id) => {
              const d = CARD_DEF[id];
              const inTeam = t.includes(id);
              return <button key={id} className={'tcard r-' + d.r + (inTeam ? ' in' : '')} style={{ ['--rc' as string]: RARITY_COLOR[d.r] }} onClick={() => toggle(id)}>
                <img src={asset('fan_' + id)} alt="" />
                <em>{d.r}</em>
                <small>{FAN_BY_ID[id]?.name} · Lv.{g.cards[id].lv} · 💜{fanLv(g, id)}</small>
                <small>{BONUS_LABEL[d.kind]} +{Math.round(memberBonus(g, id) * 100)}%</small>
              </button>;
            })}
          </div>
        </div>
      </div>
      {playing && createPortal(<div className="concert-wrap">
        <div className="concert-bg" style={{ backgroundImage: `url(${asset('bg_stage')})` }} />
        <MiniGame topic="song" skillLv={g.skills.song.lv} char={g.outfit as 'luna'} songs={songsOpen(g)}
          onDone={(r) => { let out: ConcertResult | null = null; act((s) => { out = finishConcert(s, r.score); }); setPlaying(false); setRes(out); cue('levelup'); }}
          onCancel={() => { act((s) => cancelConcert(s)); setPlaying(false); }} />
      </div>, document.querySelector('.app') ?? document.body)}
      {res && <ConcertResultModal res={res} onClose={() => setRes(null)} />}
    </div>
  );
}
function ConcertResultModal({ res, onClose }: { res: ConcertResult; onClose: () => void }) {
  const v = res.plan.venue;
  return (
    <Modal onClose={onClose} className="concert-res">
        <h2>{res.encore ? '🎉 앵콜!!' : '👏 공연 성공!'}</h2>
        <p>{v.icon} {v.name} · 관객 {res.plan.sold.toLocaleString()}명 · 점수 {Math.round(res.score)}</p>
        <p>새 팔로워 +{res.newFans.toLocaleString()} · 팬클럽 EXP +{res.club}</p>
        <p className="muted">공연 정산서가 📮 우편함에 도착했어요</p>
        <RewardRow r={res.reward} big />
        <button className="btn primary" data-skin="btn_primary" onClick={onClose}>확인</button>
    </Modal>
  );
}

// ===== 팬미팅 =====
function MeetTab({ g, act, toast }: { g: GameState; act: Act; toast: (m: string) => void }) {
  const [res, setRes] = useState<FanMeetResult | null>(null);
  const guests = meetGuests(g);
  const wait = fanMeetReadyIn(g);
  const cost = fanMeetCost(g);
  const go = () => {
    if (!canFanMeet(g)) { toast(wait ? `다음 팬미팅까지 ${wait}일` : g.phase !== 'day' ? '☀️ 낮에만 열 수 있어요' : g.money < cost ? '💰 용돈이 부족해요' : `⚡ 체력 ${FANMEET.stamina} 필요`); return; }
    let r: FanMeetResult | null = null;
    act((s) => { r = doFanMeet(s); });
    if (r) { cue('bonus'); setRes(r); }
  };
  return (
    <div className="meet-tab" data-skin="panel">
      <p>응원단과 단골 팬 최대 {FANMEET.invite}명을 초대해요. 💠 한계돌파석과 팬미팅 쪽 장비도 받아요. 팬마다 💜애청 EXP +{FANMEET.fanExp} · 친밀도 ♥+1, 팬클럽 EXP +{FANMEET.clubExp}+. 다녀간 팬들의 편지가 우편으로 와요.</p>
      <div className="meet-guests">{guests.map((id) => <span key={id} className="meet-guest"><img src={asset('fan_' + id)} alt="" /><small>{FAN_BY_ID[id].name} 💜{fanLv(g, id)}</small></span>)}</div>
      <button className={'btn primary big' + (canFanMeet(g) ? ' pulse' : '')} data-skin="btn_primary" onClick={go}>
        {wait ? `🎪 다음 팬미팅까지 ${wait}일` : `🎪 팬미팅 열기 · ${won(cost)} · ⚡−${FANMEET.stamina}`}
      </button>
      {res && <Modal onClose={() => setRes(null)} className="concert-res">
          <h2>🎪 팬미팅 대성공!</h2>
          <p>팬클럽 Lv.{res.club.before}{res.club.lv > res.club.before ? ` → Lv.${res.club.lv} ⬆️` : ''}</p>
          <div className="meet-guests">{res.guests.map((x) => <span key={x.id} className="meet-guest"><img src={asset('fan_' + x.id)} alt="" /><small>{x.name}{x.lvUp ? ' 💜⬆️' : ''} ♥{x.rel}</small></span>)}</div>
          <p>💠 한계돌파석 +{res.shards}{res.gear ? ` · 🎁 장비 T${res.gear.tier} ${gradeOf(res.gear.grade).name} (팬미팅 쪽 성향)` : ''}</p>
          <p className="muted">팬들의 편지가 📮 우편함에 도착했어요</p>
          <button className="btn primary" data-skin="btn_primary" onClick={() => setRes(null)}>확인</button>
      </Modal>}
    </div>
  );
}

// ===== 굿즈 =====
function GoodsTab({ g, act, toast }: { g: GameState; act: Act; toast: (m: string) => void }) {
  const lines = goodsLines(g);
  return (
    <div className="goods-tab">
      <p className="muted">굿즈를 만들면 정해진 날 뒤에 판매 정산이 📮 우편으로 와요 · 동시에 {GOODS_RULES.lines}개까지 · 팔로워 · 팬클럽 레벨이 높을수록 잘 팔려요</p>
      {lines.length > 0 && <div className="goods-lines">{lines.map((x) => { const d = GOODS.find((y) => y.id === x.id)!; return <span key={x.n}>{d.icon} {d.name} · D{x.doneDay} 판매 완료 예정</span>; })}</div>}
      <div className="goods-grid">
        {GOODS.map((d) => {
          const open = goodsOpen(g, d);
          return <div key={d.id} className={'goods-card' + (open ? '' : ' locked')} data-skin="panel">
            <span className="gi">{d.icon}</span>
            <b>{d.name}</b>
            <small>{open ? `${d.days}일 · 예상 ×${goodsMult(g, d).toFixed(2)}` : `🔒 방송인 Lv.${d.lv}`}</small>
            <RewardRow r={d.extra} />
            <button className="btn small" disabled={!open} onClick={() => {
              if (!canMakeGoods(g, d)) { toast(lines.length >= GOODS_RULES.lines ? '제작 라인이 꽉 찼어요' : g.money < d.money ? '💰 용돈이 부족해요' : '🎟️ P가 부족해요'); return; }
              act((s) => { makeGoods(s, d.id); }); cue('redeem'); toast(`${d.icon} ${d.name} 제작 시작!`);
            }}>제작 · 💰{short(d.money)} · 🎟️{d.p}</button>
          </div>;
        })}
      </div>
    </div>
  );
}
