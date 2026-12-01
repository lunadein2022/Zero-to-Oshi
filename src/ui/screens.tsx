import { GEAR } from '../data/gear';
import { AccountPanel } from './Account';
import { equippedIn, gearName, gradeOf, pieceDone, resultOf, resultTier } from '../game/gear';
import { lessonLv } from '../game/lesson';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FINALE_CORNERS } from '../game/cards';
import { CHAR_BY_ID } from '../data/characters';
import { SKILL_LABEL } from '../game/data';
import { CRISIS } from '../data/rules';
import { chapterGoal, chapterInfo, finaleScript, nextLvNeed, regulars, streamCount } from '../game/engine';
import { persona } from '../game/persona';
import { tierName } from '../game/progress';
import { broadcastPower } from '../game/realtime';
import type { GameState, Meta, Skill, Topic } from '../game/types';
import { exportAll, importAll } from '../game/store';
import { adminEnabled, setAdmin } from '../game/admin';
import { showLevel } from '../game/level';
import { APP_VERSION } from '../data/changelog';
import { Avatar, Confetti, CountUp, Modal, Sparkles, asset, num, short } from './common';
import { cue } from './cue';
import { emit } from '../core/bus';
import { OnAirTransition } from './Transition';
import { hasWornArt } from '../game/closet';

const TOPIC_ICON: Record<Topic, string> = { talk: '🗯️', game: '🎮', song: '🎤' };

// ===== 아침 리포트 =====
export function ReportModal({ report, chapterUp, week, onClose }: { report: string[]; chapterUp: boolean; week?: { streams: number; gained: number; peak: number } | null; onClose: () => void }) {
  return (
    <Modal onClose={onClose} className="report-modal">
      <div className="rm-art" style={{ backgroundImage: `url(${asset('life_day')})` }}><b>{week ? '📅 주간 정산' : '☀️ 좋은 아침!'}</b></div>
      {week && (
        <div className="stat-grid">
          <div><span>📺 방송</span><b>{week.streams}</b></div>
          <div><span>💜 팔로워</span><b className="pos">+<CountUp value={week.gained} /></b></div>
          <div><span>👁 최고</span><b>{num(week.peak)}</b></div>
        </div>
      )}
      <ul className="report">{report.slice(0, 6).map((r, i) => <li key={i} style={{ animationDelay: `${i * 0.08}s` }}>{r}</li>)}</ul>
      {chapterUp && <p className="hl">🎉 새 장 오픈!</p>}
      <button className="btn primary big" data-skin="btn_primary" onClick={onClose}>좋아!</button>
    </Modal>
  );
}

// ===== 장 승급 컷인 =====
export function CutIn({ title, sub, onDone, reduce }: { title: string; sub?: string; onDone: () => void; reduce: boolean }) {
  useEffect(() => {
    cue('levelup');
    const t = window.setTimeout(onDone, 2600);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="cutin" onClick={onDone}>
      {!reduce && <Confetti />}
      <div className="cutin-band" data-skin="cutin_band">
        <small>CHAPTER UP</small>
        <b>{title}</b>
        {sub && <span>{sub}</span>}
      </div>
    </div>
  );
}

// ===== 팬덤 이름 =====
export function FandomModal({ g, onPick }: { g: GameState; onPick: (name: string | null) => void }) {
  const [custom, setCustom] = useState('');
  const cands = [...new Set([...g.tags.map((t) => t.replace(/\s/g, '') + '단'), `${g.name}네`, '반짝이들'])].slice(0, 5);
  return (
    <Modal>
      <h2>💜 팬덤 이름 정하기</h2>
      <div className="reasons">
        {cands.map((c) => <button key={c} className="reason" onClick={() => onPick(c)}>{c}</button>)}
      </div>
      <div className="row">
        <input value={custom} maxLength={10} placeholder="직접 입력" onChange={(e) => setCustom(e.target.value)} />
        <button className="btn" disabled={custom.trim().length < 1} onClick={() => onPick(custom.trim())}>결정</button>
      </div>
      <button className="btn ghost" onClick={() => onPick(null)}>나중에</button>
    </Modal>
  );
}

// ===== 내 채널 (현재 레벨 · 체급만 공개) =====
export function ChannelScreen({ g, onFandom }: { g: GameState; onFandom: () => void }) {
  const ch = chapterInfo(g);
  const regs = regulars(g);
  const pw = broadcastPower(g);
  const P = persona(g);
  return (
    <div className="channel">
      <div className="ch-card" style={{ backgroundImage: `url(${asset('bg_studio')})` }}>
        <Avatar outfit={g.outfit} expr="wink" className="ch-avatar" model2={g.flags.includes('model2')} />
        <div className="ch-info">
          <b className="ch-name">{g.name}</b>
          <span className="ch-tier">{tierName(g.lv)}</span>
          <span className="ch-lv">Lv.{showLevel(g.lv, g.xp).lv}</span>
          <div className="xpbar"><i style={{ width: `${showLevel(g.lv, g.xp).frac * 100}%` }} /></div>
          <small>방송력 <b><CountUp value={pw} /></b></small>
        </div>
      </div>
      <div className="stat-grid">
        <div><span>👥 팔로워</span><b>{short(g.followers)}</b></div>
        <div><span>💌 단골</span><b>{regs}</b></div>
        <div><span>👁 최고</span><b>{short(g.bestPeak.value)}</b></div>
        <div><span>📺 방송</span><b>{streamCount(g)}</b></div>
        <div><span>🔥 연속</span><b>{g.streak}일</b></div>
        <div><span>🏆 최고</span><b>{g.bestGrade ?? '-'}</b></div>
      </div>
      <div className="ch-prof" style={{ ['--pc' as string]: P.color }}>
        <span>{g.profile.age} · {g.profile.race} · {g.profile.gender}</span>
        <b>{P.icon} {P.name}</b>
        <p>“{g.profile.lore}”</p>
        <div className="tone"><small>시청자 말투 물듦</small><div className="xpbar"><i style={{ width: `${Math.round(g.tone * 100)}%` }} /></div><b>{Math.round(g.tone * 100)}%</b></div>
      </div>
      {(['talk', 'game', 'song'] as Skill[]).map((k) => {
        const sk = g.skills[k];
        const need = nextLvNeed(sk.exp);
        return (
          <div key={k} className="skill-row">
            <span>{TOPIC_ICON[k]} {SKILL_LABEL[k]}</span>
            <b>Lv.{sk.lv}{lessonLv(g, k) > 0 && <small className="lesson-lv"> +🎓{lessonLv(g, k)}</small>}</b>
            <div className="xpbar"><i style={{ width: need ? `${(sk.exp / need) * 100}%` : `${lessonLv(g, k) * 10}%` }} /></div>
          </div>
        );
      })}
      <p className="stream-time">⏱️ 누적 방송 시간 <b>{Math.floor((g.streamSec ?? 0) / 3600)}시간 {Math.floor(((g.streamSec ?? 0) % 3600) / 60)}분</b> · 방송 {g.logs.filter((l) => l.topic).length}회</p>
      <EquipSlots g={g} />
      <p className="goal">🎯 {chapterGoal(ch.no)}</p>
      <p className="fandom">💜 팬덤 <b>{g.fandomName ?? '미정'}</b> {!g.fandomName && g.chapter >= 2 && <button className="btn tiny" onClick={onFandom}>정하기</button>}</p>
      <div className="tags">{g.tags.slice(0, 8).map((t) => <span key={t} className="tag">#{t}</span>)}</div>
    </div>
  );
}

export function EndingList({ meta }: { meta: Meta }) {
  const all: { id: string; title: string; cause: string; icon: string }[] = [
    ...Object.entries(CRISIS).map(([id, c]) => ({ id, title: `위기 · ${c.name}`, cause: c.cause, icon: c.icon })),
    { id: 'true', title: '데뷔 편 완료 · 하꼬에서 최애까지', cause: '대형 기념 라이브 성공', icon: '✦' },
  ];
  return (
    <div className="list endings">
      <p className="muted">위기는 게임 오버가 아니에요. 겪고 극복한 기록이 여기 남아요.</p>
      <p className="count">{all.filter((e) => meta.endingsSeen.includes(e.id)).length}/{all.length}</p>
      {all.map((e) => {
        const seen = meta.endingsSeen.includes(e.id);
        return (
          <div key={e.id} className={'ending-row' + (seen ? '' : ' locked') + (e.id === 'true' ? ' true' : '')} data-skin="tile">
            <img src={asset(e.id === 'true' ? 'end_true' : 'end_bad')} alt="" />
            <div><b>{seen ? `${e.icon} ${e.title}` : '???'}</b>{seen && <small>{e.cause}</small>}</div>
          </div>
        );
      })}
    </div>
  );
}


// ===== 설정 =====
export function SettingsScreen({ meta, setMeta, inGame, onTitle, onWipe, onInstall }: {
  meta: Meta; setMeta: (m: Meta) => void; inGame: boolean; onTitle: () => void; onWipe: () => void; onInstall: () => void;
}) {
  const s = meta.settings;
  const set = (p: Partial<Meta['settings']>) => setMeta({ ...meta, settings: { ...s, ...p } });
  const [confirm, setConfirm] = useState(false);
  const [calib, setCalib] = useState(false);
  return (
    <div className="settings">
      <Toggle label="🗣️ 캐릭터 음성" on={s.voice !== false} onChange={(v) => set({ voice: v })} />
      <Toggle label="🔊 사운드" on={s.sound} onChange={(v) => set({ sound: v })} />
      <Volume label="🎵 배경음악" value={s.bgmVol ?? 80} disabled={!s.sound} onChange={(v) => set({ bgmVol: v })} />
      <Volume label="💥 효과음" value={s.sfxVol ?? 100} disabled={!s.sound} onChange={(v) => set({ sfxVol: v })} test />
      <label className="volume sync">
        <span>🎧 리듬 싱크</span>
        <input type="range" min={-300} max={300} step={5} value={s.rhythmSync ?? 0} aria-label="리듬 게임 소리 지연 보정"
          style={{ ['--v' as string]: `${((s.rhythmSync ?? 0) + 300) / 6}%` }} onChange={(e) => { set({ rhythmSync: Number(e.currentTarget.value) }); }} />
        <b>{(s.rhythmSync ?? 0) > 0 ? '+' : ''}{s.rhythmSync ?? 0}</b>
        <small>판정에만 쓰여요(노트 위치는 아래 화면 싱크). 소리에 맞춰 쳤는데 FAST가 자주 뜨면 − 쪽, SLOW가 자주 뜨면 + 쪽. 아래 자동 맞추기가 제일 정확해요</small>
        <button type="button" className="btn small" disabled={!s.sound} onClick={(e) => { e.preventDefault(); setCalib(true); }}>🎯 자동으로 맞추기</button>
      </label>
      <label className="volume sync">
        <span>👀 화면 싱크</span>
        <input type="range" min={-300} max={300} step={5} value={s.rhythmVisual ?? 0} aria-label="리듬 게임 화면 지연 보정"
          style={{ ['--v' as string]: `${((s.rhythmVisual ?? 0) + 300) / 6}%` }} onChange={(e) => { set({ rhythmVisual: Number(e.currentTarget.value) }); }} />
        <b>{(s.rhythmVisual ?? 0) > 0 ? '+' : ''}{s.rhythmVisual ?? 0}</b>
        <small>노트가 판정선에 닿을 때 소리가 늦게 들리면 + 쪽, 일찍 들리면 − 쪽. 자동 맞추기 2단계가 재 줘요</small>
      </label>
      <div className="toggle seg-pick">
        <span>🥁 리듬 타격음</span>
        <div className="seg">
          {([['toon', '👊 퍽'], ['spark', '✨ 반짝'], ['drum', '🥁 드럼']] as const).map(([k, l]) => (
            <button key={k} type="button" className={(s.rhythmSound ?? 'toon') === k ? 'on' : ''} onClick={() => set({ rhythmSound: k })}>{l}</button>
          ))}
        </div>
      </div>
      <div className="toggle seg-pick">
        <span>🎵 노래 미니게임</span>
        <div className="seg">
          {([['cheer', '📣 응원 커맨드'], ['notes', '🎼 노트 리듬']] as const).map(([k, l]) => (
            <button key={k} type="button" className={(s.rhythmMode ?? 'cheer') === k ? 'on' : ''} onClick={() => set({ rhythmMode: k })}>{l}</button>
          ))}
        </div>
      </div>
      <div className="toggle seg-pick">
        <span>⏱️ 타격음 타이밍</span>
        <div className="seg">
          {([['tap', '👆 누를 때'], ['beat', '🎵 박에 맞춰']] as const).map(([k, l]) => (
            <button key={k} type="button" className={(s.rhythmHitTiming ?? 'tap') === k ? 'on' : ''} onClick={() => set({ rhythmHitTiming: k })}>{l}</button>
          ))}
        </div>
      </div>
      <div className="toggle seg-pick">
        <span>🎼 노트 속도</span>
        <div className="seg">
          {([['slow', '느림'], ['normal', '보통'], ['fast', '빠름']] as const).map(([k, l]) => (
            <button key={k} type="button" className={(s.rhythmSpeed ?? 'normal') === k ? 'on' : ''} onClick={() => set({ rhythmSpeed: k })}>{l}</button>
          ))}
        </div>
      </div>
      {calib && <SyncCalibrate onDone={(r) => { setCalib(false); if (r) set({ rhythmSync: r.sync, ...(r.visual !== undefined ? { rhythmVisual: r.visual } : {}) }); }} />}
      <Toggle label="🤖 자동 방송" on={s.autoPlay} onChange={(v) => set({ autoPlay: v })} />
      <Toggle label="🌀 모션 줄이기" on={s.reduceMotion} onChange={(v) => set({ reduceMotion: v })} />
      <Toggle label="🔠 큰 자막" on={s.bigSubtitle} onChange={(v) => set({ bigSubtitle: v })} />
      <AccountPanel />
      <Backup />
      <VersionTap />
      <button className="btn" onClick={onInstall}>📲 홈 화면에 추가</button>
      {inGame && <button className="btn" onClick={onTitle}>🏠 타이틀로</button>}
      {!confirm ? (
        <button className="btn danger" data-skin="btn_danger" onClick={() => setConfirm(true)}>🗑 데이터 지우기</button>
      ) : (
        <div className="row">
          <button className="btn danger" data-skin="btn_danger" onClick={() => { setConfirm(false); onWipe(); }}>정말 지우기</button>
          <button className="btn" onClick={() => setConfirm(false)}>취소</button>
        </div>
      )}
    </div>
  );
}
/** 소리 크기 막대 (0~100). 효과음은 놓을 때 한 번 들려 준다 */
function Volume({ label, value, onChange, disabled, test }: { label: string; value: number; onChange: (v: number) => void; disabled?: boolean; test?: boolean }) {
  return (
    <label className={'volume' + (disabled ? ' off' : '')}>
      <span>{label}</span>
      <input type="range" min={0} max={100} step={5} value={value} disabled={disabled} aria-label={`${label} 크기`}
        style={{ ['--v' as string]: `${value}%` }}
        onChange={(e) => { onChange(Number(e.currentTarget.value)); }}
        onPointerUp={() => { if (test) cue('rPerfect', 0); }} onKeyUp={() => { if (test) cue('rPerfect', 0); }} />
      <b>{value}</b>
    </label>
  );
}
/**
 * 리듬 싱크 자동 맞추기: 메트로놈 14번을 '듣고' 화면 아무 데나 친다 (화면은 안 봐도 된다).
 * 친 시각 − 게임이 계산한 '소리가 들리는 시각'의 중앙값 = 이 기기 · 이 이어폰에서 어긋난 만큼. 앞 두 번은 몸풀기로 뺀다.
 */
const CAL_N = 14, CAL_GAP = 0.6;
function SyncCalibrate({ onDone }: { onDone: (r: { sync: number; visual?: number } | null) => void }) {
  // 1단계 소리: 눈 감고 '틱'에 맞춰 톡 → 소리를 듣고 누르기까지 늦는 만큼(판정 싱크)
  // 2단계 화면: 소리 없이 '반짝'에 맞춰 톡 → 화면을 보고 누르기까지 늦는 만큼. 1단계와의 차이 = 소리가 화면보다 늦게 나오는 만큼(화면 싱크)
  const heard = useRef<((i: number) => number) | null>(null);
  const taps = useRef<number[]>([]);
  const flashes = useRef<number[]>([]);
  const lamp = useRef<HTMLDivElement>(null);
  const [n, setN] = useState(0);
  const [phase, setPhase] = useState<'ready' | 'run' | 'done' | 'vready' | 'vrun' | 'vdone'>('ready');
  const [audio, setAudio] = useState<number | null>(null);
  const [visual, setVisual] = useState<number | null>(null);
  const median = (xs: number[]) => { const a = [...xs].sort((x, y) => x - y); return a[Math.floor(a.length / 2)]; };
  /** 누른 시각들을 가장 가까운 기준 시각에 맞춰, 앞 두 번은 빼고 중앙값(ms). 6번 넘게 맞아야 */
  const offsetOf = (refs: (i: number) => number, count: number) => {
    const diffs: number[] = [];
    for (const t of taps.current) {
      let best = Infinity, bi = -1;
      for (let i = 0; i < count; i++) { const d = t - refs(i); if (Math.abs(d) < Math.abs(best)) { best = d; bi = i; } }
      if (bi >= 2 && Math.abs(best) < CAL_GAP * 500) diffs.push(best);
    }
    return diffs.length >= 6 ? median(diffs) : null;
  };
  const clampMs = (x: number) => Math.max(-300, Math.min(300, Math.round(x / 5) * 5));
  const start = () => {
    taps.current = []; setN(0); setAudio(null); setVisual(null); setPhase('run');
    emit('sync:clicks', { n: CAL_N, interval: CAL_GAP, onReady: (h) => { heard.current = h; } });
    window.setTimeout(() => {
      const h = heard.current;
      const r = h ? offsetOf(h, CAL_N) : null;
      setAudio(r === null ? null : clampMs(r));
      setPhase('done');
    }, (0.6 + CAL_N * CAL_GAP + 0.6) * 1000);
  };
  const startVisual = () => {
    taps.current = []; flashes.current = []; setN(0); setVisual(null); setPhase('vrun');
    const t0 = performance.now() + 900;
    let last = -1, raf = 0;
    // 반짝임은 화면을 그리는 그 프레임 시각을 기록한다 (React 를 거치지 않고 바로 켠다)
    const step = (now: number) => {
      const k = Math.floor((now - t0) / (CAL_GAP * 1000));
      if (k >= 0 && k !== last && k < CAL_N) { last = k; flashes.current[k] = now; lamp.current?.classList.add('on'); window.setTimeout(() => lamp.current?.classList.remove('on'), 110); }
      if (k < CAL_N + 1) raf = requestAnimationFrame(step);
      else {
        const v = flashes.current.length === CAL_N ? offsetOf((i) => flashes.current[i], CAL_N) : null;
        setVisual(v === null || audio === null ? null : clampMs(audio - v));
        setPhase('vdone');
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  };
  const tap = (e: React.PointerEvent) => {
    if (phase !== 'run' && phase !== 'vrun') return;
    const p = performance.now();
    taps.current.push(e.timeStamp > 0 && Math.abs(p - e.timeStamp) < 500 ? e.timeStamp : p);
    setN((x) => x + 1);
  };
  const sign = (x: number) => `${x > 0 ? '+' : ''}${x}ms`;
  return (
    <Modal onClose={() => onDone(null)} className="sync-cal">
      <h3>🎯 리듬 싱크 자동 맞추기 {phase.startsWith('v') ? '2/2 화면' : '1/2 소리'}</h3>
      {phase === 'ready' && <p>평소 리듬 게임 할 때처럼(이어폰이면 이어폰 그대로) 소리를 켜고,<br />들리는 '틱' 소리에 맞춰 아래를 톡 쳐 주세요. 화면은 안 봐도 돼요. {CAL_N}번 울려요.</p>}
      {phase === 'vready' && <p>이번엔 소리 없이, 아래 칸이 <b>반짝</b>하는 순간에 맞춰 톡 쳐 주세요. {CAL_N}번 반짝여요.<br /><small>소리와 화면이 기기에서 나오는 속도 차이를 재요</small></p>}
      {phase !== 'ready' && phase !== 'vready' && (
        <div ref={lamp} className={'cal-pad' + (phase === 'vrun' ? ' lamp' : '')} onPointerDown={tap} role="button" data-sfx="off" aria-label="박자에 맞춰 톡">
          {phase === 'run' || phase === 'vrun' ? <><b>톡!</b><small>{n}번 쳤어요</small></>
            : phase === 'done' ? (audio === null ? <b>조금 더 쳐 주세요</b> : <><b>{sign(audio)}</b><small>{audio > 0 ? '소리를 듣고 누르기까지 늦는 만큼 · 판정에서 빼요' : audio < 0 ? '소리보다 빨리 누르는 편이에요 · 판정에 더해요' : '딱 맞아요'}</small></>)
            : visual === null ? <b>조금 더 쳐 주세요</b> : <><b>판정 {sign(audio ?? 0)} · 화면 {sign(visual)}</b><small>{visual > 0 ? '소리가 화면보다 늦게 나와요 · 노트를 그만큼 늦춰 그려요' : visual < 0 ? '소리가 화면보다 빨리 나와요 · 노트를 그만큼 당겨 그려요' : '소리와 화면이 딱 맞아요'}</small></>}
        </div>
      )}
      <div className="row">
        {(phase === 'ready' || phase === 'done') && <button className="btn" onClick={start}>{phase === 'ready' ? '시작' : '다시'}</button>}
        {phase === 'done' && audio !== null && <button className="btn primary" data-skin="btn_primary" onClick={() => setPhase('vready')}>다음: 화면 맞추기</button>}
        {(phase === 'vready' || phase === 'vdone') && <button className="btn" onClick={startVisual}>{phase === 'vready' ? '시작' : '다시'}</button>}
        {phase === 'vdone' && audio !== null && <button className="btn primary" data-skin="btn_primary" onClick={() => onDone({ sync: audio, visual: visual ?? undefined })}>{visual === null ? '판정만 맞추기' : '이 값으로 맞추기'}</button>}
        {phase === 'vready' && audio !== null && <button className="btn" onClick={() => onDone({ sync: audio })}>판정만 맞추기</button>}
      </div>
    </Modal>
  );
}

/** 버전 표시. 7번 연달아 누르면 관리자 도구를 켜고 끈다 (홈 화면 앱에서도 쓸 수 있게) */
function VersionTap() {
  const [n, setN] = useState(0);
  const [on, setOn] = useState(adminEnabled);
  useEffect(() => { if (!n) return; const t = window.setTimeout(() => setN(0), 1500); return () => clearTimeout(t); }, [n]);
  const tap = () => {
    const k = n + 1;
    if (k < 7) { setN(k); return; }
    setN(0);
    setAdmin(!on);
    setOn(!on);
    cue(on ? 'tap' : 'levelup');
    window.setTimeout(() => location.reload(), 600); // 관리자 버튼은 앱을 다시 열 때 붙는다
  };
  return (
    <button className="version-tap" data-sfx="off" onClick={tap}>
      제로 투 오시 v{APP_VERSION}{on ? ' · 🛠 관리자 도구 켜짐' : ''}{n >= 3 ? ` (${7 - n}번 더 누르면 관리자 도구 ${on ? '끄기' : '켜기'})` : ''}
    </button>
  );
}
function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button className={'toggle' + (on ? ' on' : '')} data-skin="toggle" onClick={() => { onChange(!on); }} role="switch" aria-checked={on}>
      <span>{label}</span>
      <i />
    </button>
  );
}

// ===== 피날레 · 데뷔 편 완료 =====
const CONCERT = `${import.meta.env.BASE_URL}landscape/concert.webp`;
export function Finale({ g, reduce, onDone, onBack }: { g: GameState; reduce: boolean; onDone: () => void; onBack: () => void }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [step, setStep] = useState(-1);
  const [intro, setIntro] = useState(false); // 무대로! → 콘서트 arena 전환 연출
  const script = useMemo(() => (step >= 0 ? finaleScript(g, picked) : null), [step >= 0]); // eslint-disable-line react-hooks/exhaustive-deps
  const m2 = g.flags.includes('model2');
  if (step < 0) {
    return (
      <div className="screen finale">
        <div className="end-art" style={{ backgroundImage: `url(${asset('bg_stage')})` }} />
        {!reduce && <Sparkles n={20} />}
        <Avatar outfit={g.outfit} expr="happy" pose="cheer" reduce={reduce} className="finale-avatar" model2={m2} motion="m-bounce" />
        <div className="finale-panel" data-skin="panel">
          <h2>✦ 대형 기념 라이브</h2>
          <p className="muted">코너 3개를 골라요</p>
          <div className="reasons">
            {FINALE_CORNERS.map((c) => {
              const on = picked.includes(c.id);
              return (
                <button key={c.id} className={'reason' + (on ? ' on' : '')} disabled={!on && picked.length >= 3} onClick={() => { setPicked(on ? picked.filter((x) => x !== c.id) : [...picked, c.id]); }}>
                  {c.name}
                </button>
              );
            })}
          </div>
          <button className="btn finale big" data-skin="btn_finale" data-sfx="live" disabled={picked.length !== 3} onClick={() => { setStep(0); setIntro(true); }}>무대로! ({picked.length}/3)</button>
          <button className="btn ghost" onClick={onBack}>나중에</button>
        </div>
      </div>
    );
  }
  const line = script!.lines[step];
  const pose = step % 3 === 0 ? 'sing' : step % 3 === 1 ? null : 'cheer';
  return (
    <div className="screen finale run" onClick={() => { if (intro) return; cue('tap'); if (step < script!.lines.length - 1) setStep(step + 1); else onDone(); }}>
      <div className="end-art" style={{ backgroundImage: `url(${CONCERT})` }} />
      {intro && <OnAirTransition outfit={g.outfit} fromBg={asset('bg_stage')} toBg={CONCERT} arena idol={g.outfit === 'luna' && !hasWornArt(g, 'luna')} reduce={reduce} model2={m2} onDone={() => setIntro(false)} />}
      <div className="stage-beams" />
      {!reduce && <Sparkles n={24} />}
      <Avatar key={step} outfit={g.outfit} expr={line.expr} pose={pose} talking={!pose} reduce={reduce} className="finale-avatar big" model2={m2} motion="m-pop" />
      <div className="finale-text" data-skin="panel">
        <span className="ec-kind">{step + 1}/{script!.lines.length}</span>
        <h3>{line.title}</h3>
        <p>{line.text}</p>
        <small className="muted">탭 ▶</small>
      </div>
    </div>
  );
}

// 대형 기념 라이브를 마치면 한 번 보여 주는 데뷔 편(튜토리얼) 완료 연출. 게임은 계속된다
export function DebutComplete({ g, onContinue }: { g: GameState; onContinue: () => void }) {
  const title = finaleScript(g, []).title;
  const ch = CHAR_BY_ID[g.outfit];
  return (
    <div className="screen ending true">
      <div className="end-art" style={{ backgroundImage: `url(${asset('end_true')})` }} />
      <Confetti />
      <Avatar outfit={g.outfit} expr="heart" pose="aegyo" className="end-avatar" model2 />
      <div className="end-body" data-skin="panel">
        <small className="end-kind">데뷔 편 완료</small>
        <h1>{title}</h1>
        <p className="end-cause">{g.name}{ch ? ` (${ch.title})` : ''} · Lv.{showLevel(g.lv, g.xp).lv} {tierName(g.lv)} · D{g.day}</p>
        <p className="end-text">"고마워요. 저, 누군가의 최애가 됐네요. 그리고… 이제 시작이에요."</p>
        <div className="stat-grid">
          <div><span>👥 팔로워</span><b><CountUp value={g.followers} dur={1500} /></b></div>
          <div><span>👁 최고</span><b>{num(g.bestPeak.value)}</b></div>
          <div><span>📺 방송</span><b>{streamCount(g)}</b></div>
          <div><span>💌 단골</span><b>{regulars(g)}</b></div>
          <div><span>💰 수익</span><b>{short(g.money)}</b></div>
          <div><span>🛡 위기 극복</span><b>{(g.crisisLog ?? []).length}</b></div>
        </div>
        <button className="btn primary big" data-skin="btn_primary" onClick={onContinue}>계속 방송하기 ▶</button>
      </div>
    </div>
  );
}

function Backup() {
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const copy = async () => {
    const c = exportAll();
    try { await navigator.clipboard.writeText(c); setMsg('✅ 백업 코드가 복사됐어요! 메모장 등에 붙여넣어 보관하세요'); } catch { setCode(c); setMsg('아래 코드를 직접 복사해 주세요'); }
  };
  const file = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([exportAll()], { type: 'text/plain' }));
    a.download = 'zero-to-oshi-save.txt'; a.click(); setMsg('✅ 파일로 저장했어요');
  };
  const load = () => {
    if (importAll(code)) { setMsg('✅ 불러오기 완료! 다시 시작해요'); setTimeout(() => location.reload(), 700); }
    else setMsg('❌ 코드가 올바르지 않아요');
  };
  const pick = (f?: File) => f && f.text().then(setCode);
  return (
    <div className="backup">
      <div className="row">
        <button className="btn" onClick={copy}>💾 백업 코드 복사</button>
        <button className="btn" onClick={file}>📁 파일 저장</button>
      </div>
      <textarea value={code} onChange={(e) => setCode(e.target.value)} placeholder="백업 코드를 붙여넣거나 파일을 선택" rows={2} />
      <div className="row">
        <label className="btn">📂 파일 선택<input type="file" accept=".txt" hidden onChange={(e) => pick(e.target.files?.[0])} /></label>
        <button className="btn" onClick={load}>📥 불러오기</button>
      </div>
      {msg && <p className="bk-msg">{msg}</p>}
    </div>
  );
}

/** 내 정보: 장착한 장비 칸 (방송 · 현생) · 업글 결과 */
function EquipSlots({ g }: { g: GameState }) {
  return (
    <div className="equip-slots" aria-label="장착 장비">
      <small>장착 장비 · 업글 결과 (좋은 줄 · 좋은 줄 · 나쁜 줄)</small>
      <div>
        {GEAR.map((d) => {
          const p = equippedIn(g, d.id);
          const lock = d.ch > g.chapter;
          const col = p ? gradeOf(p.grade).color : '#d9d4e6';
          return (
            <span key={d.id} className={'eslot' + (lock ? ' locked' : '') + (p && pieceDone(p) && resultTier(p) === 'jackpot' ? ' ltd' : '')} style={{ ['--gc' as string]: col }} title={p ? gearName(d.id, p.grade) : d.name}>
              <img src={asset(d.icon)} alt="" />
              <em>{lock ? '🔒' : p ? gradeOf(p.grade).id : '—'}</em>
              <small>{lock ? `${d.ch}장` : p ? resultOf(p).join('·') : '빈 칸'}</small>
            </span>
          );
        })}
      </div>
    </div>
  );
}
