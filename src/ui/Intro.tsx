import { useEffect, useRef, useState } from 'react';
import { CHARACTERS } from '../data/characters';
import { SKILL_LABEL } from '../game/data';
import { AGES, GENDERS, LORES, PERSONAS, PERSONA_LIST, RACES } from '../data/personas';
import type { Expr, GameState, Outfit, Pose, Profile, Skill } from '../game/types';
import { Avatar, Ico, Modal, Sparkles, asset } from './common';
import { sfx } from './sound';

const TOPIC_ICON: Record<Skill, string> = { talk: '🗯️', game: '🎮', song: '🎤' };

export function Title({ save, onContinue, onNew, onEndings, onSettings, onInstall, installed }: {
  save: GameState | null; onContinue: () => void; onNew: () => void; onEndings: () => void; onSettings: () => void; onInstall: () => void; installed: boolean;
}) {
  return (
    <main className="screen record-cover" style={{ ['--cover-image' as string]: `url(${new URL(asset('broadcast_cover'), document.baseURI).href})` }}>
      <header className="cover-type">
        <h1 aria-label="Zero to Oshi">Zero <i>to</i><br />Oshi<span>.</span></h1>
        <p>하꼬에서 최애까지</p>
      </header>
      <nav className="cover-actions" aria-label="게임 시작">
        <button className="cover-start" onClick={() => { sfx.tap(); if (save) onContinue(); else onNew(); }}>
          <span>{save ? '이어하기' : '데뷔하기'}{save && <small>{save.name} · DAY {save.day}</small>}</span><b aria-hidden="true">↗</b>
        </button>
        <div className="cover-links">
          {save && <button onClick={onNew}>새로 데뷔</button>}
          <button onClick={onEndings}>엔딩</button><button onClick={onSettings}>설정</button>
          {!installed && <button onClick={onInstall}>앱 설치</button>}
        </div>
      </nav>
    </main>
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
const FIELDS: { k: Field; label: string; pool: () => string[] }[] = [
  { k: 'age', label: '나이', pool: () => AGES },
  { k: 'race', label: '종족', pool: () => RACES },
  { k: 'gender', label: '성별', pool: () => GENDERS },
  { k: 'lore', label: '설정', pool: () => LORES },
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
  const go = (d: number) => { sfx.tap(); setIdx((idx + d + CHARACTERS.length) % CHARACTERS.length); };

  const rollFields = (fields: Field[]) => {
    const base: Profile = prof ?? { age: '', race: '', gender: '', lore: '', persona: 'cheer' };
    const result: Profile = { ...base };
    for (const f of fields) {
      const v = pick(FIELDS.find((x) => x.k === f)!.pool());
      (result as unknown as Record<string, string>)[f] = v;
    }
    setRolling(fields);
    sfx.card();
    const id = window.setInterval(() => {
      setSpin((sp) => {
        const n = { ...sp };
        for (const f of fields) n[f] = pick(FIELDS.find((x) => x.k === f)!.pool());
        return n;
      });
      sfx.blip(300 + Math.random() * 500);
    }, 70);
    timers.current.push(id);
    fields.forEach((f, i) => {
      window.setTimeout(() => {
        sfx.hit(i + 1);
        setRolling((r) => r.filter((x) => x !== f));
        setSpin((sp) => ({ ...sp, [f]: null }));
        if (i === fields.length - 1) {
          clearInterval(id);
          setProf(result);
          sfx.levelup();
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
        <button className="btn small ghost" data-skin="btn_back" onClick={() => { sfx.tap(); if (step === 0) onBack(); else setStep((step - 1) as 0 | 1); }}>←</button>
        <div className="steps">{['모습', '설정 뽑기', '이름'].map((t, i) => <span key={t} className={i === step ? 'on' : i < step ? 'done' : ''}>{i + 1}. {t}</span>)}</div>
        <span />
      </div>

      {step === 0 && (
        <>
          <div className="debut-stage">
            <button className="nav-arrow l" data-skin="btn_arrow_l" onClick={() => go(-1)} aria-label="이전">‹</button>
            <Avatar key={c.id} outfit={c.id} expr="happy" pose={c.id === 'momo' ? 'sing' : c.id === 'luna' ? 'aegyo' : 'cheer'} className="debut-avatar pop" reduce={reduce} motion="m-bounce" />
            <button className="nav-arrow r" data-skin="btn_arrow_r" onClick={() => go(1)} aria-label="다음">›</button>
            <div className="bubble debut-bubble" key={'b' + c.id}>{c.line}</div>
          </div>
          <div className="debut-card" data-skin="panel">
            <div className="dots">{CHARACTERS.map((x, i) => <i key={x.id} className={i === idx ? 'on' : ''} onClick={() => setIdx(i)} />)}</div>
            <div className="debut-name">
              <b>{c.name}</b>
              <span className="badge">{c.title}</span>
              <span className="badge alt">{TOPIC_ICON[c.skill]} {SKILL_LABEL[c.skill]}</span>
            </div>
            <button className="btn primary big" data-skin="btn_primary" onClick={() => { sfx.tap(); setStep(1); if (!prof) window.setTimeout(() => rollFields(FIELDS.map((f) => f.k)), 300); }}>이 모습으로 ▶</button>
          </div>
        </>
      )}

      {step === 1 && (
        <>
          <div className="roll-stage">
            <Avatar outfit={c.id} expr={rolling.length ? 'panic' : react.expr} pose={rolling.length ? null : react.pose} className="roll-avatar" reduce={reduce} motion={rolling.length ? 'm-shake' : 'm-jump'} />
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
              <button className="btn primary" data-skin="btn_primary" disabled={!prof || !!rolling.length} onClick={() => { sfx.tap(); setStep(2); }}>이 설정으로 ▶</button>
            </div>
          </div>
        </>
      )}

      {step === 2 && prof && per && (
        <>
          <div className="roll-stage">
            <Avatar outfit={c.id} expr="wink" pose={null} className="roll-avatar" reduce={reduce} motion="m-bounce" />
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
            <button className="btn primary big pulse" data-skin="btn_primary" onClick={() => { sfx.levelup(); onStart({ name: n, outfit: c.id, favorite: c.skill, reason: prof.lore, profile: prof }); }}>
              ✨ {n}, 데뷔!
            </button>
          </div>
        </>
      )}
    </div>
  );
}
