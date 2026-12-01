// NPC 합방: 라이벌 고르기 · 3라운드 진행 · 결과
import { useEffect, useState } from 'react';
import { CHAR_BY_ID } from '../data/characters';
import { COLLAB, RIVAL_BY_ID } from '../data/rivals';
import { TOPIC_LABEL } from '../game/data';
import { beginRound, quitCollab, recordRound, rivalsFor, startCollab, withBonus, type CollabResult } from '../game/collab';
import { basePower, powerBonus, rivalPower } from '../game/loadout';
import type { CollabState } from '../game/types';
import type { GameState, Topic } from '../game/types';
import { Portrait, Avatar, Modal, RewardRow, Sheet, asset } from './common';
import { gradeOf } from '../game/gear';
import { MiniGame, type MiniResult } from './Mini';
import type { Act } from './Sheets';
import { cue, voice } from './cue';

const GAME_NAME: Record<Topic, string> = { song: '리듬', game: '굿즈', talk: '퍼즐' };
const stars = (rating: number) => '★'.repeat(Math.max(1, Math.min(5, Math.round((rating - 40) / 10)))).padEnd(5, '☆');

/** 기본 능력치 비교 배지: 앞선 쪽 라운드 점수 +n */
export function PowerBadge({ b }: { b: NonNullable<CollabState['bonus']> }) {
  return <small className={'cb-pow' + (b.me ? ' me' : b.them ? ' them' : '')} title={`기본 능력치 ${b.myPow.toLocaleString()} : ${b.oppPow.toLocaleString()}`}>
    ⚖️ {b.myPow.toLocaleString()} : {b.oppPow.toLocaleString()}<br />{b.me ? `내 점수 +${b.me}` : b.them ? `상대 +${b.them}` : '능력치 비슷'}
  </small>;
}
/** 라이벌 고르기 */
export function CollabPick({ g, act, onClose }: { g: GameState; act: Act; onClose: () => void }) {
  const myPow = basePower(g, 'collab');
  return (
    <Sheet title="NPC 합방 · 상대 고르기" icon="🤝" onClose={onClose}>
      <p className="muted">리듬 → 굿즈 맞추기 → 글자 퍼즐 3판 중 2판을 먼저 이기면 승리. 지면 보상 {Math.round(COLLAB.loseMul * 100)}%. 체력 −{COLLAB.stamina}</p>
      <p className="muted">⚖️ 내 합방 세팅 기본 능력치 <b>{myPow.toLocaleString()}</b> · 능력치가 앞서면 라운드마다 추가 점수 (2배 = +{COLLAB.powerK}, 최대 +{COLLAB.powerCap}). 📺 방송 세팅에서 키워요</p>
      <div className="rival-list">
        {rivalsFor(g).map((r) => {
          const c = CHAR_BY_ID[r.char];
          const wins = g.rivalWins?.[r.id] ?? 0;
          return (
            <button key={r.id} className="rival" style={{ ['--rc' as string]: c.color }} data-sfx="live" onClick={() => { act((s) => { startCollab(s, r.id); }); onClose(); }}>
              <span className="rv-face"><Portrait char={r.char} frame="face" /></span>
              <div className="rv-info">
                <b>{c.name} <small>{c.title}</small></b>
                <span className="rv-stars">{stars(r.rating)}</span>
                <small>잘하는 종목: {GAME_NAME[r.best]} · 내 승리 {wins}{wins === 0 ? ` · 첫 승 🎫+${COLLAB.firstWinTickets}` : ''}</small>
                {(() => { const op = rivalPower(myPow, r.rating), [bm, bt] = powerBonus(myPow, op); return <small>⚖️ 능력치 {op.toLocaleString()} · {bm ? `내가 +${bm}` : bt ? `상대 +${bt}` : '비슷'}</small>; })()}
              </div>
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}

/** 합방 진행 화면 (phase === 'collab') */
export function CollabScreen({ g, act, reduce, onFinish }: { g: GameState; act: Act; reduce: boolean; onFinish: () => void }) {
  const c = g.collab!;
  const r = RIVAL_BY_ID[c.rival];
  const rc = CHAR_BY_ID[r.char];
  const me = CHAR_BY_ID[g.outfit] ?? CHAR_BY_ID.luna;
  const [playing, setPlaying] = useState(false);
  const [lastDone, setLastDone] = useState<number | null>(null);
  const round = c.me.length; // 다음에 할 라운드 (0~2), 3이면 끝
  const topic = COLLAB.rounds[Math.min(round, COLLAB.rounds.length - 1)];
  const myWins = c.me.filter((v, i) => v > c.them[i]).length;
  const theirWins = c.me.length - myWins;
  const over = round >= COLLAB.rounds.length || myWins * 2 > COLLAB.rounds.length || theirWins * 2 > COLLAB.rounds.length;
  const done = (res: MiniResult) => {
    setPlaying(false);
    act((s) => recordRound(s, res.score));
    setLastDone(round);
    const won = withBonus(g, res.score) > c.them[round];
    if (won) { cue('perfect'); voice(g.outfit, 'skill', 0); } else cue('miss');
  };
  // 2판을 먼저 이기면 남은 라운드는 하지 않는다: 남은 칸은 0점으로 채워 정산
  const finish = () => {
    act((s) => { while (s.collab && s.collab.me.length < COLLAB.rounds.length) s.collab.me.push(0); });
    onFinish();
  };
  // 라운드 도중 앱을 껐다 켠 경우: 그 라운드는 기권
  useEffect(() => { if (c.playing && !playing) { act((s) => recordRound(s, 0)); setLastDone(round); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const last = lastDone !== null ? { me: c.me[lastDone], them: c.them[lastDone], topic: COLLAB.rounds[lastDone] } : null;
  return (
    <div className={'screen collab-screen' + (playing ? ' mini-on' : '')}>
      <div className="live-bg" style={{ backgroundImage: `url(${asset('stage_live')})` }} />
      <div className="cb-top">
        <span className="cb-tag">🤝 합방</span>
        <div className="cb-score"><b style={{ color: me.color }}>{myWins}</b> : <b style={{ color: rc.color }}>{theirWins}</b></div>
        {round === 0 && !c.playing && <button className="btn small ghost" onClick={() => act((s) => quitCollab(s))}>그만두기</button>}
      </div>
      <div className="cb-stage">
        <div className="cb-side"><Avatar frame="bust" outfit={g.outfit} expr={last && last.me > last.them ? 'happy' : last ? 'sad' : 'neutral'} reduce={reduce} className="cb-avatar" model2={g.flags.includes('model2')} /><b>{g.name}</b></div>
        <div className="cb-vs">VS{c.bonus && <PowerBadge b={c.bonus} />}</div>
        <div className="cb-side"><Avatar frame="bust" outfit={r.char} expr={last && last.them >= last.me ? 'happy' : last ? 'sad' : 'neutral'} reduce={reduce} className="cb-avatar" /><b>{rc.name}</b></div>
      </div>
      <div className="cb-rounds">
        {COLLAB.rounds.map((t, i) => {
          const has = i < c.me.length;
          const win = has && c.me[i] > c.them[i];
          return (
            <div key={t} className={'cb-round' + (has ? (win ? ' win' : ' lose') : i === round && !over ? ' now' : '')}>
              <small>{i + 1}R · {GAME_NAME[t]}</small>
              <b>{has ? `${c.me[i]} : ${c.them[i]}` : '? : ?'}</b>
            </div>
          );
        })}
      </div>
      <div className="cb-panel" data-skin="panel">
        {round === 0 && !last && <p className="cb-line">{rc.name}: "{r.hello}"</p>}
        {last && <p className="cb-line">{last.me > last.them ? `🎉 ${last.topic === 'song' ? '리듬' : last.topic === 'game' ? '굿즈 맞추기' : '퍼즐'} 라운드 승리! (${last.me} : ${last.them})` : `💧 ${rc.name}의 승리… (${last.me} : ${last.them})`}</p>}
        {!over ? (
          <button className="btn live big" data-skin="btn_live" onClick={() => { act((s) => beginRound(s)); setPlaying(true); }}>{round + 1}라운드 · {GAME_NAME[topic]} ({TOPIC_LABEL[topic]}) 시작</button>
        ) : (
          <button className="btn primary big" data-skin="btn_primary" onClick={() => { finish(); }}>결과 보기</button>
        )}
      </div>
      {playing && <div className="mini-wrap"><MiniGame topic={topic} skillLv={g.skills[topic].lv} char={g.outfit as 'luna'} onDone={done} onCancel={() => done({ score: 0, grade: 'C', detail: '기권' , maxCombo: 0 })} /></div>}
    </div>
  );
}

/** 합방 결과 (저녁 화면 위에 띄움) */
export function CollabResultModal({ g, res, onClose }: { g: GameState; res: CollabResult; onClose: () => void }) {
  if (res.opp) return (
    <Modal onClose={onClose} className="collab-result">
      <h2>{res.win ? '🏆 실시간 합방 승리!' : '⚔️ 실시간 합방 패배'}</h2>
      <p className="muted">vs {res.opp.name} (Lv.{res.opp.lv}) · {res.me.map((m, i) => (m < 0 && res.them[i] < 0 ? '—' : `${m < 0 ? '—' : m}:${res.them[i] < 0 ? '—' : res.them[i]}`)).join(' / ')}</p>
      <p className="cb-line">{res.win ? `${res.opp.name} 님: "다음엔 안 질 거예요!"` : `${res.opp.name} 님: "좋은 합방이었어요!"`}</p>
      <RewardRow r={res.reward} big />
      {res.gear && <p className="muted">🎁 합방 장비 T{res.gear.tier} {gradeOf(res.gear.grade).name} (합방 쪽 성향) · 🔧 공방에서 확인</p>}
      <p className="muted">👥 팔로워 +{res.followers.toLocaleString()}{!res.win ? ` · 패배 보상 ${Math.round(COLLAB.loseMul * 100)}%` : ''} · 실시간 합방 {g.pvpWins ?? 0}승</p>
      <button className="btn primary big" data-skin="btn_primary" onClick={onClose}>저녁으로 🌙</button>
    </Modal>
  );
  const r = RIVAL_BY_ID[res.rival];
  const rc = CHAR_BY_ID[r.char];
  return (
    <Modal onClose={onClose} className="collab-result">
      <h2>{res.win ? '🏆 합방 승리!' : '🤝 합방 패배'}</h2>
      <p className="muted">vs {rc.name} · {res.me.map((m, i) => `${m}:${res.them[i]}`).join(' / ')}</p>
      <p className="cb-line">{rc.name}: "{res.win ? r.lose : r.win}"</p>
      <RewardRow r={res.reward} big />
      {res.gear && <p className="muted">🎁 합방 장비 T{res.gear.tier} {gradeOf(res.gear.grade).name} (합방 쪽 성향) · 🔧 공방에서 확인</p>}
      <p className="muted">👥 팔로워 +{res.followers.toLocaleString()}{res.firstWin ? ` · 🎫 ${rc.name} 상대 첫 승 보너스!` : ''}{!res.win ? ` · 패배 보상 ${Math.round(COLLAB.loseMul * 100)}%` : ''}</p>
      <button className="btn primary big" data-skin="btn_primary" onClick={onClose}>저녁으로 {g.name ? '🌙' : ''}</button>
    </Modal>
  );
}
