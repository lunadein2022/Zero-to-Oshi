// 관리자 패널 (?admin=1): 성장 시스템을 바로바로 확인하는 테스트 도구
import { showLevel } from '../game/level';
import { useState } from 'react';
import { CRISIS } from '../data/rules';
import {
  addPurse, clearCrisis, deleteSlot, fastForward, finishTutorial, forceCrisis, levelTo, listSlots, loadSlot, newLoginDay, presetSave,
  resetDice, saveSlot, setGauge, skipIdle, type FFResult, type Gauge, type Purse,
} from '../game/admin';
import { careerStage } from '../game/career';
import { totalSubs } from '../game/career';
import type { BadEndId, GameState } from '../game/types';
import { Sheet, short } from './common';
import type { Act } from './Sheets';

export function AdminButton({ onOpen }: { onOpen: () => void }) {
  return <button className="admin-fab" onClick={onOpen} aria-label="관리자 도구">🛠</button>;
}

export function AdminPanel({ g, act, replace, toast, onClose }: {
  g: GameState; act: Act; replace: (s: GameState) => void; toast: (m: string) => void; onClose: () => void;
}) {
  const [slotName, setSlotName] = useState('');
  const [lvIn, setLvIn] = useState('');
  const [, refresh] = useState(0);
  const slots = listSlots();
  const ff = (label: string, max: number, until?: (s: GameState) => boolean) => {
    let r: FFResult | null = null;
    const t0 = performance.now();
    act((s) => { r = fastForward(s, max, until); });
    const x = r as FFResult | null;
    if (x) toast(`⏩ ${label}: ${x.days}일 진행 · D${x.from.day}→D${x.to.day} · Lv.${x.from.lv}→${x.to.lv}${x.crises ? ` · 위기 ${x.crises}회` : ''} (${Math.round(performance.now() - t0)}ms)`);
  };
  const preset = (label: string, target: number | 'debut') => {
    if (!confirm(`지금 세이브를 "자동 백업" 슬롯에 저장하고, 새로 데뷔해서 ${label}까지 자동 진행한 세이브로 바꿀까요?`)) return;
    saveSlot(g, '자동 백업');
    const t0 = performance.now();
    const ns = presetSave(g, target);
    replace(ns);
    toast(`✨ ${label} 세이브 생성: D${ns.day} · Lv.${ns.lv} (${Math.round(performance.now() - t0)}ms)`);
  };
  const purse = (k: Purse, n: number) => act((s) => addPurse(s, k, n));
  const gauge = (k: Gauge, v: number) => act((s) => setGauge(s, k, v));
  const stage = careerStage(g) ? `커리어 ${careerStage(g)}단계` : `${Math.min(5, g.chapter)}장`;
  return (
    <Sheet title="관리자 도구" icon="🛠" onClose={onClose} className="admin">
      <p className="adm-now">D{g.day} · {stage} · Lv.{showLevel(g.lv, g.xp).lv} (내부 {g.lv}) · 팔로워 {short(g.followers)}{careerStage(g) ? ` · 구독자 ${short(totalSubs(g))}` : ''}{g.crisis ? ` · 위기: ${CRISIS[g.crisis.id].name}` : ''}</p>

      <h4>⏩ 자동 진행 <small>지금 세이브에서 봇이 대신 플레이 (알림 선택지는 첫 번째로)</small></h4>
      <div className="adm-row">
        <button className="btn small" onClick={() => ff('하루', 1)}>+1일</button>
        <button className="btn small" onClick={() => ff('일주일', 7)}>+7일</button>
        <button className="btn small" onClick={() => ff('30일', 30)}>+30일</button>
        <button className="btn small" onClick={() => { const c = g.chapter; ff('다음 장', 200, (s) => s.chapter > c || !!s.finaleDone); }}>다음 장까지</button>
        <button className="btn small" onClick={() => ff('데뷔 편 완료', 400, (s) => !!s.finaleDone)}>데뷔 편 완료까지</button>
      </div>

      <h4>✨ 단계별 세이브 만들기 <small>같은 이름 · 캐릭터로 새로 데뷔 → 목표까지 자동 진행 (지금 세이브는 자동 백업)</small></h4>
      <div className="adm-row">
        {[2, 3, 4, 5].map((c) => <button key={c} className="btn small" onClick={() => preset(`${c}장 시작`, c)}>{c}장 시작</button>)}
        <button className="btn small" onClick={() => preset('데뷔 편 완료', 'debut')}>커리어 1단계</button>
      </div>

      <h4>💰 재화</h4>
      <div className="adm-row">
        <button className="btn small" onClick={() => purse('hearts', 10000)}>💖 +1만</button>
        <button className="btn small" onClick={() => purse('stars', 1500)}>⭐ +1,500</button>
        <button className="btn small" onClick={() => purse('tickets', 10)}>🎫 +10</button>
        <button className="btn small" onClick={() => purse('p', 200)}>P +200</button>
        <button className="btn small" onClick={() => purse('money', 1000000)}>₩ +100만</button>
        <button className="btn small" onClick={() => act((s) => { s.followers += 1000; })}>👥 +1,000</button>
      </div>

      <h4>⬆️ 레벨</h4>
      <div className="adm-row">
        <button className="btn small" onClick={() => act((s) => levelTo(s, s.lv + 10))}>+10</button>
        <button className="btn small" onClick={() => act((s) => levelTo(s, s.lv + 100))}>+100</button>
        <input className="adm-in" inputMode="numeric" placeholder="목표 Lv" value={lvIn} onChange={(e) => setLvIn(e.target.value.replace(/\D/g, ''))} />
        <button className="btn small" disabled={!lvIn} onClick={() => { act((s) => levelTo(s, Number(lvIn))); setLvIn(''); }}>맞추기</button>
      </div>

      <h4>📊 게이지</h4>
      {([['stamina', '⚡ 체력'], ['mental', '💜 멘탈'], ['life', '🏠 현생'], ['controversy', '🔥 논란']] as [Gauge, string][]).map(([k, label]) => (
        <div key={k} className="adm-row adm-gauge">
          <span>{label} <b>{g[k]}</b></span>
          {[0, 10, 50, 100].map((v) => <button key={v} className="btn small" onClick={() => gauge(k, v)}>{v}</button>)}
        </div>
      ))}

      <h4>🌧️ 위기</h4>
      <div className="adm-row">
        {(Object.keys(CRISIS) as BadEndId[]).map((id) => <button key={id} className="btn small" onClick={() => act((s) => forceCrisis(s, id))}>{CRISIS[id].icon} {CRISIS[id].name}</button>)}
        <button className="btn small primary" disabled={!g.crisis} onClick={() => act((s) => clearCrisis(s))}>위기 바로 끝내기</button>
      </div>

      <h4>⏱️ 시간 · 기타</h4>
      <div className="adm-row">
        <button className="btn small" onClick={() => act((s) => skipIdle(s, 8))}>방치 +8시간</button>
        <button className="btn small" onClick={() => act((s) => newLoginDay(s))}>새 접속일 (출석)</button>
        <button className="btn small" onClick={() => act((s) => resetDice(s))}>주사위 다시</button>
        <button className="btn small" onClick={() => act((s) => finishTutorial(s))}>튜토리얼 끝내기</button>
      </div>

      <h4>💾 세이브 슬롯 <small>이 기기에만 저장 · 최대 10개</small></h4>
      <div className="adm-row">
        <input className="adm-in wide" placeholder="슬롯 이름 (예: 3장 직전)" value={slotName} onChange={(e) => setSlotName(e.target.value)} />
        <button className="btn small primary" disabled={!slotName.trim()} onClick={() => { saveSlot(g, slotName.trim()); setSlotName(''); refresh((v) => v + 1); toast('💾 저장했어요'); }}>저장</button>
      </div>
      {slots.map((x) => (
        <div key={x.name} className="adm-slot">
          <span><b>{x.name}</b><small>D{x.day} · {x.chapter >= 6 ? '커리어' : `${x.chapter}장`} · Lv.{x.lv} · {new Date(x.at).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</small></span>
          <button className="btn small" onClick={() => { const s = loadSlot(x.name); if (s) { replace(s); toast(`📂 ${x.name} 불러옴`); } }}>불러오기</button>
          <button className="btn small ghost" onClick={() => { deleteSlot(x.name); refresh((v) => v + 1); }}>삭제</button>
        </div>
      ))}

      <p className="adm-off">주소 끝에 <code>?admin=0</code> 을 붙여 열면 관리자 도구가 꺼져요. 이 도구는 이 기기의 세이브만 바꿔요.</p>
    </Sheet>
  );
}
