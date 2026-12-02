import { useEffect, useRef, useState } from 'react';
import { CHARACTERS } from '../data/characters';
import { SKILL_LABEL } from '../game/data';
import { AGES, PERSONAS, PERSONA_LIST, RACES, genderPool, lorePool } from '../data/personas';
import type { Expr, GameState, Outfit, Pose, Profile, Skill } from '../game/types';
import { Avatar, Ico, Modal, Sparkles, StageFX, asset } from './common';
import { cue } from './cue';
import './title-brand.css';

const TOPIC_ICON: Record<Skill, string> = { talk: '🗯️', game: '🎮', song: '🎤' };

// ===================================================================
// 타이틀 — 캐릭터가 한 명씩 돌아가며 포즈·표정
// ===================================================================
const TITLE_SEQ: { expr: Expr; pose?: Pose; motion: string }[] = [
  { expr: 'happy', motion: 'm-pop' },
  { expr: 'wink', motion: 'm-bounce' },
  { expr: 'neutral', pose: 'aegyo', motion: 'm-jump' },
  { expr: 'laugh', motion: 'm-bounce' },
  { expr: 'neutral', pose: 'cheer', motion: 'm-jump' },
];
/** 이번 실행에서 화면을 한 번이라도 만졌는지 (그 뒤로는 소리가 풀려 있다) */
let touchedOnce = false;
export function Title({ save, onContinue, onNew, onEndings, onSettings, onInstall, installed, reduce, soundOn = true }: {
  save: GameState | null; onContinue: () => void; onNew: () => void; onEndings: () => void; onSettings: () => void; onInstall: () => void; installed: boolean; reduce: boolean; soundOn?: boolean;
}) {
  // 브라우저는 화면을 한 번 만지기 전엔 소리를 못 낸다: 그동안 '눌러서 음악 켜기' 안내
  const [mute, setMute] = useState(() => soundOn && !touchedOnce);
  useEffect(() => {
    if (!mute) return;
    const off = () => { touchedOnce = true; setMute(false); };
    window.addEventListener('pointerup', off, { once: true });
    return () => window.removeEventListener('pointerup', off);
  }, [mute]);
  // 1.5초마다 표정 · 포즈가 바뀌고, 3초(두 번)마다 다음 캐릭터로
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 1500);
    return () => clearInterval(id);
  }, []);
  const ci = Math.floor(tick / 2) % CHARACTERS.length;
  const c = CHARACTERS[ci];
  const step = TITLE_SEQ[tick % TITLE_SEQ.length];
  const pose = step.pose ?? (c.id === 'momo' && tick % TITLE_SEQ.length === 3 ? 'sing' : undefined);
  return (
    <div className="screen title-screen" style={{ ['--cc' as string]: c.color }}>
      <div className="title-bg" style={{ backgroundImage: `url(${asset('stage_title')})` }} />
      <div className="title-glow" />
      <StageFX color={c.color} hot />
      {!reduce && <Sparkles n={24} />}
      <div className="title-char" key={c.id}>
        <Avatar frame="bust" outfit={c.id} expr={step.expr} pose={pose} reduce={reduce} motion={step.motion + ' k' + (tick % 2)} className="title-avatar" />
      </div>
      <h1 className="brand-title">
        <img
          src={`${import.meta.env.BASE_URL}brand/title-compact.png`}
          srcSet={`${import.meta.env.BASE_URL}brand/title-compact.png 768w, ${import.meta.env.BASE_URL}brand/title.png 2098w`}
          sizes="(max-width: 380px) 78vw, 300px"
          width={2098}
          height={749}
          alt="Zero to Oshi 제로 투 오시"
        />
      </h1>
      <nav className="title-menu">
        {save ? (
          <button className="btn primary big pulse" data-skin="btn_primary" onClick={() => { onContinue(); }}>
            ▶ 이어하기 <small>{save.name} · Lv.{save.lv ?? 1} · D{save.day}</small>
          </button>
        ) : (
          <button className="btn primary big pulse" data-skin="btn_primary" onClick={() => { onNew(); }}>✨ 데뷔하기</button>
        )}
        {save && <button className="btn big" data-skin="btn_secondary" onClick={() => { onNew(); }}>✨ 새로 데뷔</button>}
        <div className="title-row">
          <button className="btn small" data-skin="btn_small" onClick={onEndings}>🏆 기록</button>
          <button className="btn small" data-skin="btn_small" onClick={onSettings}>⚙ 설정</button>
          {!installed && <button className="btn small" data-skin="btn_small" onClick={onInstall}>📲 앱 설치</button>}
        </div>
      </nav>
      <div className="title-dots">{CHARACTERS.map((x, i) => <i key={x.id} className={i === ci ? 'on' : ''} />)}</div>
      {mute && <button type="button" className="title-sound" data-sfx="off" onClick={() => { touchedOnce = true; setMute(false); }}>🔊 화면을 누르면 음악이 나와요</button>}
    </div>
  );
}

// ===================================================================
// 홈 화면 추가 안내
// ===================================================================
export function InstallGuide({ onClose }: { onClose: () => void }) {
  const ua = navigator.userAgent;
  const ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const bip = (window as unknown as { __bip?: { prompt: () => void; userChoice: Promise<unknown> } }).__bip;
  return (
    <Modal onClose={onClose}>
      <h2>📲 홈 화면에 추가</h2>
      {bip && (
        <button className="btn primary big" onClick={async () => { bip.prompt(); await bip.userChoice; onClose(); }}>지금 설치</button>
      )}
      <div className={'guide' + (ios ? ' hi' : '')}>
        <h3>iPhone (Safari)</h3>
        <p>공유 □↑ → 홈 화면에 추가</p>
      </div>
      <div className={'guide' + (!ios ? ' hi' : '')}>
        <h3>Android (Chrome)</h3>
        <p>⋮ 메뉴 → 앱 설치</p>
      </div>
      <button className="btn" onClick={onClose}>닫기</button>
    </Modal>
  );
}

// ===================================================================
// 데뷔: ① 모습 고르기 → ② 설정 뽑기(주사위 슬롯) → ③ 이름
// ===================================================================
type Field = 'age' | 'race' | 'gender' | 'lore' | 'persona';
/** pool(male): 고른 캐릭터가 남성이면 성별 · 설정을 남성 캐릭터에 맞춘 목록에서 */
const FIELDS: { k: Field; label: string; pool: (male?: boolean) => string[] }[] = [
  { k: 'age', label: '나이', pool: () => AGES },
  { k: 'race', label: '종족', pool: () => RACES },
  { k: 'gender', label: '성별', pool: (m) => genderPool(m) },
  { k: 'lore', label: '설정', pool: (m) => lorePool(m) },
  { k: 'persona', label: '성격', pool: () => PERSONA_LIST.map((p) => p.id) },
];
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const FREE_REROLL = 5;

export function Debut({ onStart, onBack, reduce }: {
  onStart: (o: { name: string; outfit: Outfit; favorite: Skill; reason: string; profile: Profile }) => void; onBack: () => void; reduce: boolean;
}) {
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [idx, setIdx] = useState(0);
  const c = CHARACTERS[idx];
  const [prof, setProf] = useState<Profile | null>(null);
  const [spin, setSpin] = useState<Record<Field, string | null>>({ age: null, race: null, gender: null, lore: null, persona: null });
  const [rolling, setRolling] = useState<Field[]>([]);
  const [rerolls, setRerolls] = useState(FREE_REROLL);
  const [name, setName] = useState('');
  const [react, setReact] = useState<{ expr: Expr; pose?: Pose }>({ expr: 'happy' });
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => clearInterval(t)), []);
  const go = (d: number) => { setIdx((idx + d + CHARACTERS.length) % CHARACTERS.length); };
  // 캐릭터를 바꾸면 성별 · 설정이 그 캐릭터에 맞게 새로 뽑히도록 지운다
  useEffect(() => { setProf(null); }, [idx]);

  const rollFields = (fields: Field[]) => {
    const base: Profile = prof ?? { age: '', race: '', gender: '', lore: '', persona: 'cheer' };
    const result: Profile = { ...base };
    for (const f of fields) {
      const v = pick(FIELDS.find((x) => x.k === f)!.pool(c.male));
      (result as unknown as Record<string, string>)[f] = v;
    }
    setRolling(fields);
    cue('card');
    const done = new Set<Field>(); // 멈춘 칸은 더 돌리지 않는다 (안 그러면 화면엔 돌던 값이 남고 실제 설정은 다르다)
    const id = window.setInterval(() => {
      setSpin((sp) => {
        const n = { ...sp };
        for (const f of fields) if (!done.has(f)) n[f] = pick(FIELDS.find((x) => x.k === f)!.pool(c.male));
        return n;
      });
      cue('blip', 300 + Math.random() * 500);
    }, 70);
    timers.current.push(id);
    fields.forEach((f, i) => {
      window.setTimeout(() => {
        cue('hit', i + 1);
        done.add(f);
        setRolling((r) => r.filter((x) => x !== f));
        setSpin((sp) => ({ ...sp, [f]: null }));
        if (i === fields.length - 1) {
          clearInterval(id);
          setProf(result);
          cue('levelup');
          const per = PERSONAS[result.persona];
          const ex: Record<string, { expr: Expr; pose?: Pose }> = {
            spender: { expr: 'laugh' }, saver: { expr: 'wink' }, cool: { expr: 'neutral' }, timid: { expr: 'shy' },
            cheer: { expr: 'happy', pose: 'cheer' }, idol: { expr: 'happy', pose: 'aegyo' }, sister: { expr: 'wink' }, tsun: { expr: 'pout' },
          };
          setReact(ex[per.id] ?? { expr: 'happy' });
        }
      }, (reduce ? 200 : 650) + i * (reduce ? 80 : 380));
    });
  };

  const shown = (f: Field) => spin[f] ?? (prof ? (prof as unknown as Record<string, string>)[f] : null);
  const per = prof ? PERSONAS[prof.persona] : null;
  const n = (name.trim() || c.name).slice(0, 12);

  return (
    <div className="screen debut-screen" style={{ ['--cc' as string]: c.color }}>
      <div className="debut-bg" style={{ backgroundImage: `url(${asset(step === 0 ? 'bg_title' : 'bg_studio')})` }} />
      {!reduce && <Sparkles n={10} />}
      <div className="debut-top">
        <button className="btn small ghost" data-skin="btn_back" onClick={() => { if (step === 0) onBack(); else setStep((step - 1) as 0 | 1); }}>←</button>
        <div className="steps">{['모습', '설정 뽑기', '이름'].map((t, i) => <span key={t} className={i === step ? 'on' : i < step ? 'done' : ''}>{i + 1}. {t}</span>)}</div>
        <span />
      </div>

      {step === 0 && (
        <>
          <div className="debut-stage">
            <button className="nav-arrow l" data-skin="btn_arrow_l" onClick={() => go(-1)} aria-label="이전">‹</button>
            <Avatar key={c.id} outfit={c.id} expr="happy" pose={c.id === 'momo' ? 'sing' : c.id === 'luna' ? 'aegyo' : 'cheer'} className="debut-avatar pop" reduce={reduce} motion="m-bounce" />
            <button className="nav-arrow r" data-skin="btn_arrow_r" onClick={() => go(1)} aria-label="다음">›</button>
          </div>
          <div className="debut-card" data-skin="panel">
            <div className="dots">{CHARACTERS.map((x, i) => <i key={x.id} className={i === idx ? 'on' : ''} onClick={() => setIdx(i)} />)}</div>
            <div className="debut-name">
              <b>{c.name}</b>
              <span className="badge">{c.title}</span>
              <span className="badge alt">{TOPIC_ICON[c.skill]} {SKILL_LABEL[c.skill]}</span>
            </div>
            <p className="debut-line" key={c.id}>{c.line}</p>
            <button className="btn primary big" data-skin="btn_primary" onClick={() => { setStep(1); if (!prof) window.setTimeout(() => rollFields(FIELDS.map((f) => f.k)), 300); }}>이 모습으로 ▶</button>
          </div>
        </>
      )}

      {step === 1 && (
        <>
          <div className="roll-stage">
            <Avatar frame="bust" outfit={c.id} expr={rolling.length ? 'panic' : react.expr} pose={rolling.length ? null : react.pose} className="roll-avatar" reduce={reduce} motion={rolling.length ? 'm-shake' : 'm-jump'} />
            {per && !rolling.length && <div className="bubble roll-bubble" key={per.id + prof?.lore}>{per.openers[0]}</div>}
          </div>
          <div className="roll-card" data-skin="panel">
            <div className="roll-head"><Ico n="ic_dice" className={rolling.length ? 'spin' : ''} /><b>설정 뽑기</b><small>🔄 {rerolls}</small></div>
            {FIELDS.map((f) => {
              const v = shown(f.k);
              const isRolling = rolling.includes(f.k);
              const P = f.k === 'persona' && v ? PERSONAS[v as keyof typeof PERSONAS] : null;
              return (
                <div key={f.k} className={'roll-row' + (isRolling ? ' rolling' : v ? ' landed' : '') + (f.k === 'persona' ? ' persona' : '')} style={P ? { ['--pc' as string]: P.color } : undefined}>
                  <span className="rr-label">{f.label}</span>
                  <span className="rr-val" key={isRolling ? 'r' : v ?? ''}>
                    {P ? <>{P.icon} <b>{P.name}</b> <small>{P.desc}</small></> : v ?? '???'}
                  </span>
                  <button className="rr-re" disabled={!!rolling.length || !prof || rerolls <= 0} onClick={() => { setRerolls(rerolls - 1); rollFields([f.k]); }} aria-label="다시">🎲</button>
                </div>
              );
            })}
            <div className="row">
              <button className="btn" data-skin="btn_secondary" disabled={!!rolling.length || rerolls <= 0} onClick={() => { setRerolls(rerolls - 1); rollFields(FIELDS.map((f) => f.k)); }}>🎲 전부 다시 ({rerolls})</button>
              <button className="btn primary" data-skin="btn_primary" disabled={!prof || !!rolling.length} onClick={() => { setStep(2); }}>이 설정으로 ▶</button>
            </div>
          </div>
        </>
      )}

      {step === 2 && prof && per && (
        <>
          <div className="roll-stage">
            <Avatar frame="bust" outfit={c.id} expr="wink" pose={null} className="roll-avatar" reduce={reduce} motion="m-bounce" />
          </div>
          <div className="profile-card" data-skin="panel" style={{ ['--pc' as string]: per.color }}>
            <div className="pf-title">PROFILE</div>
            <input value={name} maxLength={12} placeholder={`활동명 (기본: ${c.name})`} onChange={(e) => setName(e.target.value)} />
            <div className="pf-grid">
              <span>나이</span><b>{prof.age}</b>
              <span>종족</span><b>{prof.race}</b>
              <span>성별</span><b>{prof.gender}</b>
              <span>성격</span><b>{per.icon} {per.name}</b>
            </div>
            <p className="pf-lore">“{prof.lore}”</p>
            <p className="pf-note">시청자들은 점점 {n}의 말투를 따라 하게 돼요.</p>
            <button className="btn primary big pulse" data-skin="btn_primary" data-sfx="levelup" onClick={() => { onStart({ name: n, outfit: c.id, favorite: c.skill, reason: prof.lore, profile: prof }); }}>
              ✨ {n}, 데뷔!
            </button>
          </div>
        </>
      )}
    </div>
  );
}
