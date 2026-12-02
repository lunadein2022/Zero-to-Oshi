import type { CSSProperties } from 'react';
import { useEffect, useRef, useLayoutEffect, useState } from 'react';
import { CARD_DEF, FAN_BY_ID, RARITY_COLOR } from '../data/fans';
import {
  ACT_CHESTS, DICE_FACES, LOGIN_REWARDS, MISSIONS, STAMP_REWARDS, claimAct, claimAll, claimLogin, claimMail, claimMission,
  loginReward, missionState, rollDice, type PullResult, type Scope,
} from '../game/progress';
import type { GameState, Reward } from '../game/types';
import { Confetti, Ico, RewardRow, Sheet, asset } from './common';
import { cue } from './cue';
import { nextUnlock, unlocksBetween } from '../game/level';

export type Act = (fn: (s: GameState) => void, opts?: { save?: boolean }) => void;
export type Got = (r: Reward | null | undefined, title?: string) => void;

// ===================================================================
// 보상 획득 연출
// ===================================================================
export function GotPopup({ r, title, onClose }: { r: Reward; title: string; onClose: () => void }) {
  useEffect(() => { cue('collect'); const t = window.setTimeout(onClose, 1800); return () => clearTimeout(t); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="got" onClick={onClose}>
      <div className="got-rays" />
      <div className="got-box">
        <b>{title}</b>
        <RewardRow r={r} big />
      </div>
    </div>
  );
}

// ===================================================================
// 미션 (일일 · 주간 · 월간)
// ===================================================================
export function MissionSheet({ g, act, got, onClose }: { g: GameState; act: Act; got: Got; onClose: () => void }) {
  const [sc, setSc] = useState<Scope>('d');
  const list = MISSIONS.filter((m) => m.scope === sc).map((m) => ({ m, st: missionState(g, m) }))
    .sort((a, b) => Number(a.st.claimed) - Number(b.st.claimed) || Number(b.st.done) - Number(a.st.done));
  const badge = (x: Scope) => MISSIONS.filter((m) => m.scope === x).filter((m) => { const s = missionState(g, m); return s.done && !s.claimed; }).length;
  const actV = sc === 'm' ? 0 : g.act[sc];
  const chests = sc === 'm' ? [] : ACT_CHESTS[sc];
  const maxAt = chests.length ? chests[chests.length - 1].at : 1;
  return (
    <Sheet title="미션" icon={<Ico n="ic_mission" />} onClose={onClose} className="mission-sheet">
      <div className="seg">
        {([['d', '일일'], ['w', '주간'], ['m', '월간']] as const).map(([k, l]) => (
          <button key={k} className={sc === k ? 'on' : ''} data-skin="tab_chip" onClick={() => { setSc(k); }}>
            {l}{badge(k) > 0 && <em className="dot-badge">{badge(k)}</em>}
          </button>
        ))}
      </div>
      {sc !== 'm' && (
        <div className="act-bar">
          <span className="act-v">활동 <b>{actV}</b></span>
          <div className="act-track">
            <i style={{ width: `${Math.min(100, (actV / maxAt) * 100)}%` }} />
            {chests.map((c, i) => {
              const key = `act${sc}${i}`;
              const ok = actV >= c.at;
              const done = g.claimed.includes(key);
              return (
                <button key={i} className={'act-chest' + (ok && !done ? ' ready' : '') + (done ? ' done' : '')} style={{ left: `${(c.at / maxAt) * 100}%` }}
                  onClick={() => { if (ok && !done) { let r: Reward | null = null; act((s) => { r = claimAct(s, sc as 'd' | 'w', i); }); got(r, '활동 상자!'); } }}>
                  <img src={asset('ic_chest')} alt="" />
                  <small>{c.at}</small>
                </button>
              );
            })}
          </div>
        </div>
      )}
      <div className="m-list">
        {list.map(({ m, st }) => (
          <div key={m.id} className={'m-row' + (st.claimed ? ' claimed' : st.done ? ' done' : '')} data-skin="tile">
            <span className="m-ic">{m.icon}</span>
            <div className="m-mid">
              <b>{m.text(st.g)}</b>
              <div className="m-prog"><i style={{ width: `${(st.v / st.g) * 100}%` }} /><small>{Math.min(st.v, st.g).toLocaleString()}/{st.g.toLocaleString()}</small></div>
            </div>
            <RewardRow r={m.reward} />
            <button className={'btn tiny' + (st.done && !st.claimed ? ' primary pulse' : '')} disabled={!st.done || st.claimed}
              onClick={() => { let r: Reward | null = null; act((s) => { r = claimMission(s, m.id); }); got(r, '미션 보상!'); }}>
              {st.claimed ? '완료' : st.done ? '받기' : '진행'}
            </button>
          </div>
        ))}
      </div>
      <button className="btn primary big" data-skin="btn_primary" onClick={() => { let r: Reward = {}; act((s) => { r = claimAll(s); }); got(Object.keys(r).length ? r : null, '모두 받기!'); }}>모두 받기</button>
    </Sheet>
  );
}

// ===================================================================
// 출석 (접속 7일 · 방송 출석 도장)
// ===================================================================
export function AttendSheet({ g, act, got, onClose }: { g: GameState; act: Act; got: Got; onClose: () => void }) {
  const cur = (Math.max(1, g.loginDays) - 1) % 7;
  const firstWeek = g.loginDays <= 7;
  const todayStamped = g.stampDay === g.day;
  const streakAlive = todayStamped || g.stampDay === g.day - 1;
  const stampN = streakAlive ? ((g.streak - 1) % 7) + 1 : 0;
  return (
    <Sheet title="출석" icon={<Ico n="ic_calendar" />} onClose={onClose} className="attend-sheet">
      <div className="att-head"><b>접속 출석</b><small>{firstWeek ? '첫 주 보상 2배!' : `누적 ${g.loginDays}일`}</small></div>
      <div className="att-grid">
        {LOGIN_REWARDS.map((r, i) => {
          const rr = firstWeek ? Object.fromEntries(Object.entries(r).map(([k, v]) => [k, (v as number) * 2])) as Reward : r;
          const past = i < cur || (i === cur && g.loginClaimed);
          const now = i === cur && !g.loginClaimed;
          return (
            <div key={i} className={'att-day' + (past ? ' past' : '') + (now ? ' now' : '') + (i === 6 ? ' big' : '')} data-skin="tile">
              <small>{i + 1}일</small>
              <RewardRow r={rr} />
              {past && <span className="stamp">✔</span>}
            </div>
          );
        })}
      </div>
      <button className="btn primary big" data-skin="btn_primary" disabled={g.loginClaimed}
        onClick={() => { let r: Reward | null = null; act((s) => { r = claimLogin(s); }); got(r, '출석 보상!'); }}>
        {g.loginClaimed ? '오늘은 받았어요' : <>받기 <RewardRow r={loginReward(g)} /></>}
      </button>
      <div className="att-head"><b>📺 방송 출석 도장</b><small>{todayStamped ? '오늘 도장 완료!' : '오늘 방송을 켜면 쾅!'} · 연속 {streakAlive ? g.streak : 0}일</small></div>
      <div className="stamp-card">
        {STAMP_REWARDS.map((r, i) => (
          <div key={i} className={'st-cell' + (i < stampN ? ' on' : '') + (i === stampN && !todayStamped ? ' next' : '')}>
            {i < stampN ? <span className="st-mark">ON<br />AIR</span> : <RewardRow r={r} />}
          </div>
        ))}
      </div>
    </Sheet>
  );
}

// ===================================================================
// 아침 주사위 (3D 큐브)
// ===================================================================
const FACE_ROT = ['rotateX(0deg) rotateY(0deg)', 'rotateY(-90deg)', 'rotateY(180deg)', 'rotateY(90deg)', 'rotateX(-90deg)', 'rotateX(90deg)'];
export function DiceSheet({ g, act, onClose }: { g: GameState; act: Act; onClose: () => void }) {
  const done = g.diceDay === g.day;
  const [face, setFace] = useState<number | null>(null);
  const [rolling, setRolling] = useState(false);
  const [landed, setLanded] = useState(0);
  const roll = () => {
    if (done || rolling) return;
    setRolling(true);
    setLanded(0);
    let f: number | null = null;
    cue('card');
    let n = 0;
    const id = window.setInterval(() => { cue('blip', 400 + Math.random() * 400); if (++n > 14) clearInterval(id); }, 70);
    window.setTimeout(() => {
      act((s) => { f = rollDice(s); });
      setFace(f);
      setRolling(false);
      setLanded(Date.now());
      if (f === 5) cue('smack'); else cue('bonus');
    }, 1500);
  };
  return (
    <Sheet title="아침 주사위" icon={<Ico n="ic_dice" />} onClose={onClose} className="dice-sheet">
      {/* 주사위 어디를 눌러도 굴러간다. 다 굴리면 아래 버튼으로 닫는다 */}
      <div className={'dice-wrap' + (rolling ? ' throwing' : '') + (landed ? ' landed' : '')} key={landed || 'w'} onClick={roll}>
        <div className="dice-pad" />
        <div className="dice-glow" />
        {landed > 0 && !rolling && Array.from({ length: 10 }, (_, i) => <i key={i} className="dice-spark" style={{ ['--a' as string]: `${i * 36}deg`, ['--d' as string]: `${60 + (i % 3) * 18}px` }} />)}
        <div className={'dice-cube' + (rolling ? ' rolling' : '')} style={!rolling && face !== null ? { transform: FACE_ROT[face] } : undefined}>
          {DICE_FACES.map((f, i) => (
            <div key={i} className={'dface f' + i}><span>{f.icon}</span></div>
          ))}
        </div>
        <div className="dice-shadow" />
      </div>
      {face !== null && !rolling && (
        <div className={'dice-res' + (face === 5 ? ' jackpot' : '')}>
          {face === 5 && <Confetti n={24} />}
          <b>{DICE_FACES[face].icon} {DICE_FACES[face].label}</b>
        </div>
      )}
      {face === null && <div className="dice-faces">{DICE_FACES.map((f, i) => <span key={i}>{f.icon}<small>{f.label}</small></span>)}</div>}
      <button className="btn primary big" data-skin="btn_primary" disabled={rolling} onClick={done ? onClose : roll}>
        {rolling ? '데굴데굴…' : done ? (face !== null ? '좋은 하루! ✓' : '내일 또 굴려요') : '🎲 톡! 굴리기'}
      </button>
    </Sheet>
  );
}

// ===================================================================
// 우편함
// ===================================================================
export function MailSheet({ g, act, got, onClose }: { g: GameState; act: Act; got: Got; onClose: () => void }) {
  return (
    <Sheet title="우편함" icon={<Ico n="prop_letter" />} onClose={onClose} className="mail-sheet">
      {g.mail.length === 0 && <div className="empty"><img src={asset('prop_letter')} alt="" /><p>새 편지가 없어요</p></div>}
      <div className="m-list">
        {g.mail.map((m) => (
          <div key={m.id} className="m-row mail" data-skin="tile">
            <img className="mail-ic" src={asset('prop_gift')} alt="" />
            <div className="m-mid"><b>{m.title}</b><small>{m.from} · D{m.day}</small></div>
            <RewardRow r={m.reward} />
          </div>
        ))}
      </div>
      <button className="btn primary big" data-skin="btn_primary" disabled={!g.mail.length} onClick={() => { let r: Reward = {}; act((s) => { r = claimMail(s); }); got(r, '선물 도착!'); }}>모두 받기</button>
    </Sheet>
  );
}

// ===================================================================
// 레벨업 · 체급 상승
// ===================================================================
export function LevelUp({ lv, from, tier, onDone }: { lv: number; from: number; tier: string | null; onDone: () => void }) {
  // 이번에 새로 열린 것 · 다음 목표
  const opened = unlocksBetween(from, lv);
  const next = nextUnlock(lv);
  useEffect(() => {
    cue('levelup');
    const t = window.setTimeout(onDone, tier || opened.length ? 3600 : 2200);
    return () => clearTimeout(t);
  }, [lv, tier]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={'lvup' + (tier ? ' tier' : '')} onClick={onDone}>
      <div className="lvup-rays" />
      {tier && <Confetti n={44} />}
      <div className="lvup-text" data-skin="fx_levelup">
        <b>LEVEL UP!</b>
        <span key={lv}>Lv.{lv}</span>
      </div>
      {opened.length > 0 && <div className="lvup-open">{opened.slice(0, 4).map((u) => <b key={u.lv + u.text}>🔓 {u.text}</b>)}{opened.length > 4 && <small>외 {opened.length - 4}개</small>}</div>}
      {next && <small className="lvup-next">다음 해금 · Lv.{next.lv} {next.text}{next.more ? ` 외 ${next.more}개` : ''}</small>}
      {tier && (
        <div className="tier-band" data-skin="cutin_band">
          <small>체급 상승!</small>
          <b>{tier}</b>
        </div>
      )}
    </div>
  );
}

// ===================================================================
// 팬카드 뽑기 결과
// ===================================================================
function SpecialCut({ r, onNext }: { r: PullResult; onNext: () => void }) {
  const f = FAN_BY_ID[r.id];
  const d = CARD_DEF[r.id];
  const [rdy, setRdy] = useState(false);
  useEffect(() => {
    if (r.r === 'SSR') cue('ssr'); else { cue('reveal'); cue('shower', 1); }
    const t = window.setTimeout(() => setRdy(true), 1100);
    return () => clearTimeout(t);
  }, [r]);
  return (
    <div className={'sp-cut sp-' + r.r} onClick={() => rdy && onNext()}>
      <div className="sp-rays" /><div className="sp-rays r2" />
      <div className="sp-flash" />
      <Confetti n={r.r === 'SSR' ? 60 : 30} />
      <div className="sp-banner"><b>{r.r}</b><small>{r.r === 'SSR' ? 'LEGENDARY!!' : 'SUPER RARE!'}</small></div>
      <div className="sp-card">
        <img src={asset('fan_' + r.id)} alt="" draggable={false} />
        <div className="sp-shine" />
        {Array.from({ length: 8 }, (_, i) => <span key={i} className="sp-star" style={{ left: `${(i * 37) % 100}%`, top: `${(i * 53) % 100}%`, animationDelay: `${i * 0.18}s` }}>✦</span>)}
      </div>
      <div className="sp-name"><small>{d?.title}</small><b>{f?.name}</b>{r.isNew && <i>NEW!</i>}</div>
      {rdy && <div className="sp-tap">탭해서 계속</div>}
    </div>
  );
}
export function PullReveal({ res, onClose, onAgain, canAgain }: { res: PullResult[]; onClose: () => void; onAgain: () => void; canAgain: boolean }) {
  const [open, setOpen] = useState(0);
  const best = res.some((r) => r.r === 'SSR') ? 'SSR' : res.some((r) => r.r === 'SR') ? 'SR' : 'R';
  const [intro, setIntro] = useState(true);
  const [sp, setSp] = useState(-1);
  const specials = res.some((r) => r.r === 'SSR') ? res.filter((r) => r.r === 'SSR').slice(0, 3) : res.length === 1 && res[0].r === 'SR' ? [res[0]] : [];
  useEffect(() => {
    setOpen(0);
    setIntro(true);
    setSp(-1);
    cue('card');
    cue('gachaSpin', best !== 'R' ? 1 : 0);
    const t = window.setTimeout(() => { setIntro(false); if (specials.length) setSp(0); }, best === 'SSR' ? 1900 : best === 'SR' ? 1500 : 1150);
    return () => clearTimeout(t);
  }, [res]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (intro || sp >= 0 || open >= res.length) return;
    const t = window.setTimeout(() => {
      const r = res[open];
      cue('boing', open);
      if (r.r === 'SSR') { cue('slam'); cue('shower', 1); } else if (r.r === 'SR') cue('reveal');
      setOpen(open + 1);
    }, open === 0 ? 250 : res.length > 1 ? 190 : 350);
    return () => clearTimeout(t);
  }, [open, intro, sp, res]);
  const all = open >= res.length;
  useEffect(() => { if (all && res.length > 1 && best !== 'R') cue('shower', 1); if (all && (best !== 'R' || res.length > 1)) cue('fanfare'); }, [all]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={'pull-reveal best-' + best + (res.length > 1 ? ' ten' : ' one')} onClick={() => { if (!all && sp < 0 && !intro) setOpen(res.length); }}>
      {intro && (
        <div className={'pull-intro long b-' + best}>
          {best !== 'R' && <div className="pi-rays" />}
          <img src={asset('prop_gacha')} alt="" />
          <div className="pi-flash" />
          {Array.from({ length: best === 'R' ? 6 : 14 }, (_, i) => <span key={i} className="pi-spark" style={{ ['--a' as string]: `${i * (360 / (best === 'R' ? 6 : 14))}deg`, animationDelay: `${0.5 + (i % 5) * 0.12}s` }}>✦</span>)}
        </div>
      )}
      {!intro && sp >= 0 && <SpecialCut key={sp} r={specials[sp]} onNext={() => setSp(sp + 1 < specials.length ? sp + 1 : -1)} />}
      {!intro && sp < 0 && (
        <div className="pull-grid">
          {res.map((r, i) => {
            const f = FAN_BY_ID[r.id];
            const d = CARD_DEF[r.id];
            const on = i < open;
            return (
              <div key={i} className={'pcard r-' + r.r + (on ? ' on' : '')} style={{ ['--rc' as string]: RARITY_COLOR[r.r], animationDelay: `${i * 0.05}s` }}>
                <div className="pc-in">
                  <div className="pc-back" data-skin="card_back"><span>✦</span></div>
                  <div className="pc-front">
                    <img src={asset('fan_' + r.id)} alt="" draggable={false} />
                    <em>{r.r}</em>
                    <b>{f?.name}</b>
                    <small>{d?.title}</small>
                    {r.isNew && <i className="tag-new">NEW</i>}
                    {r.lvUp && <i className="tag-up">Lv UP</i>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {all && sp < 0 && !intro && (
        <div className="pull-btns" onClick={(e) => e.stopPropagation()}>
          <button className="btn" onClick={onClose}>확인</button>
          <button className="btn primary" disabled={!canAgain} onClick={onAgain}>한 번 더</button>
        </div>
      )}
      {all && sp < 0 && !intro && best === 'SSR' && <Confetti n={40} />}
    </div>
  );
}
// ===================================================================
// 튜토리얼 가이드 (손가락 + 말풍선, 화면 조작은 막지 않음)
// ===================================================================
export function Guide({ text, target, onSkip, skipLabel = '건너뛰기' }: { text: string; target: string; onSkip: () => void; skipLabel?: string }) {
  const [rect, setRect] = useState<DOMRect | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const [boxH, setBoxH] = useState(120);
  useLayoutEffect(() => {
    const find = () => {
      const el = document.querySelector(`[data-tut="${target}"]`);
      setRect(el ? el.getBoundingClientRect() : null);
      if (box.current) setBoxH(box.current.offsetHeight);
    };
    find();
    const id = window.setInterval(find, 300);
    return () => clearInterval(id);
  }, [target]);
  const W = window.innerWidth, H = window.innerHeight;
  // 위 상태줄 · 아래 홈 인디케이터 · 양옆 카메라 자리는 피한다
  const cs = getComputedStyle(document.documentElement);
  const px = (v: string) => parseFloat(cs.getPropertyValue(v)) || 0;
  const safeL = px('--sai-l'), safeR = px('--sai-r'), safeB = px('--sai-b');
  const hudBottom = (document.querySelector('.hud, .top-hud, .topbar')?.getBoundingClientRect().bottom ?? 44) + 6;
  const clampTop = (t: number) => Math.max(hudBottom, Math.min(H - safeB - boxH - 8, t));
  let style: CSSProperties;
  const wide = W > H * 1.25;
  const roomR = rect ? W - safeR - rect.right - 16 : 0, roomL = rect ? rect.left - safeL - 16 : 0;
  if (wide && rect && Math.max(roomR, roomL) >= 300) {
    // 가로 화면: 대상 옆에 (대상과 겹치지 않게, 세로는 대상 가운데에 맞춤)
    const right = roomR >= roomL;
    const w = Math.min(460, (right ? roomR : roomL) - 8);
    style = { width: w, transform: 'none', top: clampTop(rect.height > H * 0.5 ? rect.top : rect.top + rect.height / 2 - boxH / 2), left: right ? rect.right + 16 : rect.left - 16 - w }; // 키 큰 대상(캐릭터)은 위쪽에 맞춰 아래 패널을 가리지 않게
  } else {
    const below = rect ? rect.top + rect.height / 2 < H * 0.5 : true;
    const t = rect ? (below ? rect.bottom + 34 : rect.top - 34 - boxH) : H * 0.4;
    style = { top: clampTop(t) };
  }
  return (
    <div className="guide-layer" aria-live="polite">
      {rect && <div className="guide-hole" style={{ left: rect.left - 6, top: rect.top - 6, width: rect.width + 12, height: rect.height + 12 }} />}
      {rect && <div className="guide-finger" data-skin="guide_finger" style={{ left: rect.left + rect.width / 2, top: rect.top + rect.height / 2 }}><span className="ico"><i>👆</i></span></div>}
      <div className="guide-box" ref={box} style={style}>
        <img src={asset('comp_manager')} alt="" />
        <div className="bubble">
          <small>가이드 · 한별 <button className="guide-skip" onClick={onSkip}>{skipLabel}</button></small>
          <p>{text}</p>
        </div>
      </div>
    </div>
  );
}
