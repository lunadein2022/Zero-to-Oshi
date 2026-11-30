import { useEffect, useMemo, useState } from 'react';
import { FINALE_CORNERS } from '../game/cards';
import { CHAR_BY_ID } from '../data/characters';
import { CARD_DEF, FAN_BY_ID, RARITY_COLOR } from '../data/fans';
import { SKILL_LABEL } from '../game/data';
import { CRISIS } from '../data/rules';
import { chapterGoal, chapterInfo, finaleScript, nextLvNeed, regulars, streamCount } from '../game/engine';
import { persona } from '../game/persona';
import { tierName, xpNeed } from '../game/progress';
import { broadcastPower, fanRarity } from '../game/realtime';
import type { GameState, Meta, Skill, Topic } from '../game/types';
import { exportAll, importAll } from '../game/store';
import { adminEnabled, setAdmin } from '../game/admin';
import { APP_VERSION } from '../data/changelog';
import { Avatar, Confetti, CountUp, Modal, Sparkles, asset, num, short } from './common';
import { cue } from './cue';
import { OnAirTransition } from './Transition';
import { lookMap } from '../game/closet';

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
          <span className="ch-lv">Lv.{num(g.lv)}</span>
          <div className="xpbar"><i style={{ width: `${(g.xp / xpNeed(g.lv)) * 100}%` }} /></div>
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
            <b>Lv.{sk.lv}</b>
            <div className="xpbar"><i style={{ width: need ? `${(sk.exp / need) * 100}%` : '100%' }} /></div>
          </div>
        );
      })}
      <p className="goal">🎯 {chapterGoal(ch.no)}</p>
      <p className="fandom">💜 팬덤 <b>{g.fandomName ?? '미정'}</b> {!g.fandomName && g.chapter >= 2 && <button className="btn tiny" onClick={onFandom}>정하기</button>}</p>
      <div className="tags">{g.tags.slice(0, 8).map((t) => <span key={t} className="tag">#{t}</span>)}</div>
    </div>
  );
}

// ===== 추억 도감 =====
export function CollectionScreen({ g }: { g: GameState }) {
  const [tab, setTab] = useState<'fan' | 'clip' | 'log'>('fan');
  const allFans = Object.keys(FAN_BY_ID);
  const met = allFans.filter((id) => g.fans[id]).length;
  return (
    <div className="collection">
      <div className="seg">
        {([['fan', '💌 만난 팬'], ['clip', '🎬 클립'], ['log', '📖 일지']] as const).map(([k, l]) => (
          <button key={k} className={tab === k ? 'on' : ''} data-skin="tab_chip" onClick={() => { setTab(k); }}>{l}</button>
        ))}
      </div>
      {tab === 'fan' && (
        <>
          <p className="count">{met}/{allFans.length}</p>
          <div className="book-grid">
            {allFans.map((id) => {
              const nf = FAN_BY_ID[id];
              const f = g.fans[id];
              const r = f ? fanRarity(f.visits.length, f.rel) : (CARD_DEF[id]?.r ?? 'N');
              return (
                <div key={id} className={'bcard r-' + r + (f ? '' : ' locked')} style={{ ['--rc' as string]: RARITY_COLOR[r as 'N'] }}>
                  <img src={asset('fan_' + id)} alt="" />
                  <b>{f ? nf.name : '???'}</b>
                  {f && <small>📅{f.visits.length} {'♥'.repeat(Math.min(5, f.rel))}</small>}
                </div>
              );
            })}
          </div>
        </>
      )}
      {tab === 'clip' && (
        <div className="clips">
          {g.clips.length === 0 && <p className="muted center">🎬 저녁에 클립 편집을 해 보세요</p>}
          {[...g.clips].reverse().slice(0, 30).map((c) => (
            <div key={c.id} className="clip">
              <div className="clip-thumb" style={{ backgroundImage: `url(${asset('bg_room' + Math.min(3, Math.max(0, g.chapter - 1)))})` }}>
                <img src={asset(`avatar_${c.outfit}_${c.expr === 'heart' ? 'happy' : c.expr}`)} alt="" />
                <span>▶ {short(c.views)}</span>
                {c.grade && <em className={'g-' + c.grade}>{c.grade}</em>}
              </div>
              <b>{c.title}</b>
            </div>
          ))}
        </div>
      )}
      {tab === 'log' && (
        <div className="list">
          {[...g.logs].reverse().slice(0, 40).map((l, i) => (
            <div key={i} className={'log' + (l.topic ? '' : ' rest')}>
              <b>D{l.day}</b> <span>{l.topic ? TOPIC_ICON[l.topic] : '😴'}</span>
              {l.grade && <em className={'g-' + l.grade}>{l.grade}</em>}
              <span className="log-t">{l.sceneTitle}</span>
              {l.topic && <small>👁{short(l.peak)} 💜{l.newFollowers >= 0 ? '+' : ''}{short(l.newFollowers)}</small>}
            </div>
          ))}
        </div>
      )}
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
  return (
    <div className="settings">
      <Toggle label="🗣️ 캐릭터 음성" on={s.voice !== false} onChange={(v) => set({ voice: v })} />
      <Toggle label="🔊 사운드" on={s.sound} onChange={(v) => set({ sound: v })} />
      <Volume label="🎵 배경음악" value={s.bgmVol ?? 80} disabled={!s.sound} onChange={(v) => set({ bgmVol: v })} />
      <Volume label="💥 효과음" value={s.sfxVol ?? 100} disabled={!s.sound} onChange={(v) => set({ sfxVol: v })} test />
      <label className="volume sync">
        <span>🎧 리듬 싱크</span>
        <input type="range" min={-150} max={150} step={10} value={s.rhythmSync ?? 0} aria-label="리듬 게임 소리 지연 보정"
          style={{ ['--v' as string]: `${((s.rhythmSync ?? 0) + 150) / 3}%` }} onChange={(e) => { set({ rhythmSync: Number(e.currentTarget.value) }); }} />
        <b>{(s.rhythmSync ?? 0) > 0 ? '+' : ''}{s.rhythmSync ?? 0}</b>
        <small>박에 맞게 쳤는데 EARLY처럼 판정되면 + 쪽으로 (블루투스 이어폰은 +100 안팎)</small>
      </label>
      <Toggle label="🤖 자동 방송" on={s.autoPlay} onChange={(v) => set({ autoPlay: v })} />
      <Toggle label="🌀 모션 줄이기" on={s.reduceMotion} onChange={(v) => set({ reduceMotion: v })} />
      <Toggle label="🔠 큰 자막" on={s.bigSubtitle} onChange={(v) => set({ bigSubtitle: v })} />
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
      {intro && <OnAirTransition outfit={g.outfit} fromBg={asset('bg_stage')} toBg={CONCERT} arena idol={g.outfit === 'luna' && !lookMap(g).luna} reduce={reduce} model2={m2} onDone={() => setIntro(false)} />}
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
        <p className="end-cause">{g.name}{ch ? ` (${ch.title})` : ''} · Lv.{num(g.lv)} {tierName(g.lv)} · D{g.day}</p>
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
