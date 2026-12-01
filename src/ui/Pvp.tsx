// 실시간 합방(PvP): 대기실(접속자 · 빠른 매칭 · 도전) → 대결 화면(같은 문제로 동시에 3라운드 2선승)
// 연결은 src/net/session.ts, 규칙은 src/game/pvp.ts. 상대가 없으면 NPC 합방으로 갈 수 있다.
import { useEffect, useReducer, useRef, useState } from 'react';
import { CHAR_BY_ID } from '../data/characters';
import { COLLAB } from '../data/rivals';
import { canCollab, padPvp, quitCollab, recordRound, recordTheirs, startPvp, withBonus } from '../game/collab';
import { PowerBadge } from './Collab';
import { PVP, type Peer, type PvpProfile } from '../game/pvp';
import type { GameState, Outfit, Topic } from '../game/types';
import * as net from '../net/session';
import { emotesOpen } from '../game/level';
import { EMOTES } from '../data/emotes'; // 방송인 레벨에 따라 앞에서부터 열린다
import type { Status } from '../net/transport';
import { Portrait, Avatar, Sheet, asset } from './common';
import { cue, voice } from './cue';
import { MiniGame, type MiniResult } from './Mini';
import type { Act } from './Sheets';

const GAME_NAME: Record<Topic, string> = { song: '리듬', game: '굿즈', talk: '글자 퍼즐' };

const outfitOf = (c: string): Outfit => (CHAR_BY_ID[c] ? (c as Outfit) : 'luna');
const short = (n: number) => (n >= 10000 ? `${(n / 10000).toFixed(1)}만` : n.toLocaleString());

/** 화면을 다시 그리게 하는 작은 도우미 */
function useTick() { return useReducer((x: number) => x + 1, 0)[1]; }

/** 대기실: 지금 접속한 사람 · 빠른 매칭 · 도전 신청. 상대가 없으면 NPC 합방으로 */
export function PvpLobby({ g, act, onClose, onNpc }: { g: GameState; act: Act; onClose: () => void; onNpc: () => void }) {
  const tick = useTick();
  const [status, setStatus] = useState<Status>(net.status);
  const [invite, setInvite] = useState<{ p: PvpProfile; inv: string } | null>(null);
  const [msg, setMsg] = useState('');
  const [waitFrom, setWaitFrom] = useState(0);
  const matched = useRef(false);
  useEffect(() => net.onStatus(setStatus), []);
  useEffect(() => {
    let alive = true;
    void net.openLobby(net.profileOf(g)).then((lb) => {
      if (!alive || !lb) return;
      lb.onChange = tick;
      lb.onInvite = (p, inv) => { setInvite({ p, inv }); cue('card'); };
      lb.onDecline = () => { setMsg('상대가 이번엔 사양했어요'); cue('miss'); };
      lb.onMatch = (m) => {
        matched.current = true;
        net.enterRoom(m);
        cue('live');
        act((s) => { startPvp(s, { room: m.room, seed: m.seed, host: m.host, opp: m.opp }); });
        onClose();
      };
      tick();
    });
    const id = window.setInterval(tick, 1000);
    return () => { alive = false; clearInterval(id); if (!matched.current) net.closeAll(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const lb = net.lobby;
  const peers: Peer[] = lb ? lb.online() : [];
  const queue = !!lb?.queue;
  const waited = queue && waitFrom ? Math.floor((Date.now() - waitFrom) / 1000) : 0;
  const ok = canCollab(g);
  return (
    <Sheet title="실시간 합방" icon="⚔️" onClose={onClose} className="pvp-lobby">
      <p className="muted">지금 접속한 다른 플레이어와 같은 문제로 동시에! 리듬 → 굿즈 맞추기 → 글자 퍼즐, 2판 먼저 이기면 승리. 체력 −{COLLAB.stamina}</p>
      <div className={'pvp-status ' + status}>
        {status === 'online' ? `● 접속 중 · 지금 ${peers.length}명` : status === 'connecting' ? '◌ 연결하는 중…' : '✕ 연결하지 못했어요 (인터넷 · 회사/학교 와이파이 차단 확인)'}
      </div>
      <div className="pvp-actions">
        <button className={'btn big ' + (queue ? 'ghost' : 'live')} data-skin={queue ? undefined : 'btn_live'} disabled={status !== 'online' || !ok}
          onClick={() => { lb?.setQueue(!queue); setWaitFrom(Date.now()); setMsg(''); }}>
          {queue ? `매칭 취소 (${waited}초)` : '⚡ 빠른 매칭'}
        </button>
        <button className="btn" onClick={() => { onClose(); onNpc(); }}>🤖 NPC와 합방</button>
      </div>
      {queue && waited >= 20 && peers.every((p) => !p.queue) && <p className="muted">아직 매칭할 사람이 없어요. 조금 더 기다리거나 NPC와 합방해 보세요.</p>}
      {msg && <p className="muted">{msg}</p>}
      <div className="pvp-list">
        {peers.length === 0 && status === 'online' && <p className="muted">지금은 다른 접속자가 없어요.</p>}
        {peers.map(({ p, queue: q }) => (
          <div key={p.id} className="pvp-peer">
            <span className="rv-face"><Portrait char={outfitOf(p.char)} frame="face" /></span>
            <div><b>{p.name}{p.title && <i className="pvp-title">🏅 {p.title}</i>}</b><small>Lv.{p.lv} · 팔로워 {short(p.followers)}{q ? ' · 매칭 중' : ''}</small></div>
            <button className="btn small" disabled={!ok} onClick={() => { lb?.invite(p.id); setMsg(`${p.name} 님에게 도전 신청을 보냈어요`); }}>도전</button>
          </div>
        ))}
      </div>
      {invite && (
        <div className="pvp-invite" role="alertdialog" aria-label="도전 신청">
          <b>⚔️ {invite.p.name} (Lv.{invite.p.lv}) 님의 합방 신청!</b>
          <div className="row">
            <button className="btn primary" data-skin="btn_primary" disabled={!ok} onClick={() => { lb?.accept(invite.p, invite.inv); setInvite(null); }}>수락</button>
            <button className="btn" onClick={() => { lb?.decline(invite.p.id, invite.inv); setInvite(null); }}>거절</button>
          </div>
        </div>
      )}
    </Sheet>
  );
}

/** 실시간 합방 대결 화면 (phase === 'collab' 이고 collab.pvp 가 있을 때) */
export function PvpScreen({ g, act, reduce, onFinish }: { g: GameState; act: Act; reduce: boolean; onFinish: () => void }) {
  const c = g.collab!;
  const m = c.pvp!;
  const tick = useTick();
  const [playing, setPlaying] = useState<number | null>(null); // 하고 있는 라운드
  const [emote, setEmote] = useState<{ id: number; text: string; mine: boolean } | null>(null);
  const lastProg = useRef(0);
  const synced = useRef(c.them.length);
  const room = net.room && net.room.m.room === m.room ? net.room : null;
  // 연결 고리: 상대 점수가 오면 세이브에도 적는다
  useEffect(() => {
    if (!room) return;
    room.onChange = () => {
      if (room.them.length > synced.current) { synced.current = room.them.length; act((s) => { while (s.collab && s.collab.them.length < room.them.length) recordTheirs(s, room.them[s.collab.them.length]); }); }
      tick();
    };
    room.onGo = (r) => { setPlaying(r); act((s) => { if (s.collab) s.collab.playing = true; }); };
    room.onEmote = (text) => { setEmote({ id: Date.now(), text, mine: false }); cue('chat'); };
    return () => { room.onChange = () => {}; room.onGo = () => {}; room.onEmote = () => {}; };
  }, [room]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!emote) return; const t = window.setTimeout(() => setEmote(null), 2200); return () => clearTimeout(t); }, [emote]);
  const me = CHAR_BY_ID[g.outfit] ?? CHAR_BY_ID.luna;
  const oc = CHAR_BY_ID[outfitOf(m.opp.char)];
  const round = c.me.length;
  const topic = COLLAB.rounds[Math.min(round, COLLAB.rounds.length - 1)] as Topic;
  const scored = Math.min(c.me.length, c.them.length);
  const myWins = c.me.slice(0, scored).filter((v, i) => v > c.them[i]).length;
  const theirWins = c.them.slice(0, scored).filter((v, i) => v > c.me[i]).length; // 같은 점수는 무승부
  const lost = !room; // 앱을 껐다 켜서 방이 사라짐
  const gone = !!room?.gone;
  const over = lost || gone || myWins * 2 > COLLAB.rounds.length || theirWins * 2 > COLLAB.rounds.length || scored >= COLLAB.rounds.length;
  const waitingOpp = c.me.length > c.them.length && !over;
  const iAmReady = !!room?.ready[0];
  const oppReady = !!room?.ready[1];
  const done = (res: MiniResult) => {
    setPlaying(null);
    act((s) => recordRound(s, res.score));
    room?.finishRound(withBonus(g, res.score), res.maxCombo);
    cue(res.score >= (room?.opp.score ?? 0) ? 'perfect' : 'good');
    if (res.score >= 70) voice(g.outfit, 'skill', 0);
  };
  const finish = () => {
    act((s) => padPvp(s, lost ? 'meLeft' : gone ? 'oppLeft' : 'done'));
    net.leaveRoom(!gone);
    net.closeAll();
    onFinish();
  };
  const quit = () => { net.closeAll(); act((s) => { if (s.collab?.pvp && s.collab.me.length === 0) quitCollab(s); }); };
  const sendEmote = (t: string) => { room?.emote(t); setEmote({ id: Date.now(), text: t, mine: true }); };
  const last = scored > 0 ? { me: c.me[scored - 1], them: c.them[scored - 1], topic: COLLAB.rounds[scored - 1] as Topic } : null;
  const line = lost ? '연결이 끊겼어요. 남은 라운드는 기권 처리돼요.'
    : gone ? `${m.opp.name} 님의 연결이 끊겼어요. 남은 라운드는 내 승리!`
    : waitingOpp ? `${m.opp.name} 님이 아직 하는 중… 지금 ${room?.opp.score ?? 0}점`
    : over ? (myWins > theirWins ? '🏆 이겼어요! 결과를 볼까요?' : '아쉽게 졌어요. 결과를 볼까요?')
    : iAmReady ? (oppReady ? '곧 시작!' : `${m.opp.name} 님이 준비하기를 기다리는 중…`)
    : last ? (last.me === last.them ? `🤝 ${GAME_NAME[last.topic]} 라운드 무승부 (${last.me} : ${last.them})` : last.me > last.them ? `🎉 ${GAME_NAME[last.topic]} 라운드 승리! (${last.me} : ${last.them})` : `💧 ${GAME_NAME[last.topic]} 라운드는 ${m.opp.name} 님 승리 (${last.me} : ${last.them})`)
    : `${m.opp.name} 님과 합방! 준비되면 버튼을 눌러요${oppReady ? ' (상대는 준비 완료)' : ''}`;
  return (
    <div className={'screen collab-screen pvp-screen' + (playing !== null ? ' mini-on' : '')}>
      <div className="live-bg" style={{ backgroundImage: `url(${asset('stage_live')})` }} />
      <div className="cb-top">
        <span className="cb-tag">⚔️ 실시간 합방</span>
        <div className="cb-score"><b style={{ color: me.color }}>{myWins}</b> : <b style={{ color: oc.color }}>{theirWins}</b></div>
        <div className="pvp-emotes">{EMOTES.slice(0, emotesOpen(g)).map((t) => <button key={t} className="btn small ghost" disabled={!room || gone} onClick={() => sendEmote(t)}>{t}</button>)}</div>
        {round === 0 && !iAmReady && !lost && <button className="btn small ghost" onClick={quit}>그만두기</button>}
      </div>
      <div className="cb-stage">
        <div className="cb-side">
          {emote?.mine && <span className="pvp-bubble" key={emote.id}>{emote.text}</span>}
          <Avatar frame="bust" outfit={g.outfit} expr={last ? (last.me > last.them ? 'happy' : 'sad') : 'neutral'} reduce={reduce} className="cb-avatar" model2={g.flags.includes('model2')} /><b>{g.name}</b>
        </div>
        <div className="cb-vs">VS{c.bonus && <PowerBadge b={c.bonus} />}</div>
        <div className="cb-side">
          {emote && !emote.mine && <span className="pvp-bubble" key={emote.id}>{emote.text}</span>}
          <Avatar frame="bust" outfit={outfitOf(m.opp.char)} expr={gone ? 'sad' : last ? (last.them >= last.me ? 'happy' : 'sad') : 'neutral'} reduce={reduce} className="cb-avatar" />
          <b>{m.opp.name} <small>Lv.{m.opp.lv}{gone ? ' · 연결 끊김' : oppReady ? ' · 준비 완료' : ''}</small></b>
        </div>
      </div>
      <div className="cb-rounds">
        {COLLAB.rounds.map((t, i) => {
          const has = i < scored;
          const win = has && c.me[i] > c.them[i];
          const tie = has && c.me[i] === c.them[i];
          return (
            <div key={t} className={'cb-round' + (has ? (win ? ' win' : tie ? '' : ' lose') : i === round && !over ? ' now' : '')}>
              <small>{i + 1}R · {GAME_NAME[t as Topic]}</small>
              <b>{has ? `${c.me[i]} : ${c.them[i] < 0 ? '—' : c.them[i]}` : i < c.me.length ? `${c.me[i]} : …` : '? : ?'}</b>
            </div>
          );
        })}
      </div>
      <div className="cb-panel" data-skin="panel">
        <p className="cb-line">{line}</p>
        {over ? (
          <button className="btn primary big" data-skin="btn_primary" onClick={finish}>결과 보기</button>
        ) : (
          <button className="btn live big" data-skin="btn_live" disabled={iAmReady || waitingOpp} onClick={() => { room?.setReady(); cue('tap'); }}>
            {waitingOpp ? '상대를 기다리는 중…' : iAmReady ? '준비 완료!' : `${round + 1}라운드 · ${GAME_NAME[topic]} 준비`}
          </button>
        )}
      </div>
      {playing !== null && room && (
        <div className="mini-wrap">
          <MiniGame topic={topic} skillLv={g.skills[topic].lv} char={g.outfit as 'luna'} seed={room.seedFor(playing)}
            opp={{ name: m.opp.name, score: room.opp.score, combo: room.opp.combo, playing: room.opp.playing, done: c.them[playing] }}
            onLive={(score, combo) => { const t = performance.now(); if (t - lastProg.current > PVP.progEvery) { lastProg.current = t; room.progress(score, combo); } }}
            onDone={done} onCancel={() => done({ score: 0, grade: 'C', detail: '기권', maxCombo: 0 })} />
        </div>
      )}
    </div>
  );
}
