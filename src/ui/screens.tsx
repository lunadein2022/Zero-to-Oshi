import { useEffect, useMemo, useState } from 'react';
import { FINALE_CORNERS } from '../game/cards';
import { BAD_ENDINGS, CHAPTERS, FAN_BY_ID, ITEMS, SKILL_LABEL, TOPIC_LABEL } from '../game/data';
import {
  availableDayActions, baseQuality, chapterInfo, finaleScript, lifeLabel, nextLvNeed, regulars, streamCount, todayScenes, topicsAvailable,
} from '../game/engine';
import { EVENING_ACTIONS } from '../game/life';
import type { BadEndId, GameState, Meta, Outfit, Skill, Snapshot, Topic } from '../game/types';
import { Art, Avatar, Chips, Modal, asset, num, won } from './common';
import { Stage } from './Live';

// ===================================================================
// 타이틀
// ===================================================================
export function Title({ save, onContinue, onNew, onEndings, onSettings, onInstall, installed }: {
  save: GameState | null; onContinue: () => void; onNew: () => void; onEndings: () => void; onSettings: () => void; onInstall: () => void; installed: boolean;
}) {
  return (
    <div className="screen title-screen">
      <div className="title-art" style={{ backgroundImage: `url(${asset('key_title')})` }} />
      <div className="title-veil" />
      <div className="title-logo">
        <div className="logo-en">Zero <i>to</i> Oshi</div>
        <div className="logo-ko">하꼬에서 최애까지</div>
        <div className="logo-sub">시청자 0명에서 시작하는 버튜버 육성 시뮬레이션</div>
      </div>
      <nav className="title-menu">
        {save && !save.ending && (
          <button className="btn primary big" onClick={onContinue}>
            이어하기 <small>{save.name} · Day {save.day} · {Math.min(save.chapter, 5)}장</small>
          </button>
        )}
        {save?.ending && (
          <button className="btn primary big" onClick={onContinue}>
            엔딩 화면으로 <small>{save.name} · Day {save.day}</small>
          </button>
        )}
        <button className={'btn big' + (save ? '' : ' primary')} onClick={onNew}>새로 시작</button>
        <div className="title-row">
          <button className="btn" onClick={onEndings}>엔딩 도감</button>
          <button className="btn" onClick={onSettings}>설정</button>
          {!installed && <button className="btn" onClick={onInstall}>앱 설치</button>}
        </div>
      </nav>
      <div className="title-foot">© Zero to Oshi · 가상의 인물·채널·시청자입니다</div>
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
      <h2>홈 화면에 추가하기</h2>
      <p className="muted">홈 화면 아이콘으로 실행하면 주소창 없이 앱처럼 전체 화면으로 플레이할 수 있고, 한 번 불러온 뒤에는 오프라인에서도 열립니다.</p>
      {bip && (
        <button className="btn primary big" onClick={async () => { bip.prompt(); await bip.userChoice; onClose(); }}>
          지금 설치하기
        </button>
      )}
      <div className={'guide' + (ios ? ' hi' : '')}>
        <h3>iPhone · iPad (Safari)</h3>
        <ol>
          <li>하단의 <b>공유 버튼(□↑)</b>을 누릅니다.</li>
          <li>목록에서 <b>홈 화면에 추가</b>를 고릅니다.</li>
          <li>오른쪽 위 <b>추가</b>를 누르면 완료!</li>
        </ol>
      </div>
      <div className={'guide' + (!ios ? ' hi' : '')}>
        <h3>Android (Chrome · 삼성 인터넷)</h3>
        <ol>
          <li>오른쪽 위 <b>⋮ 메뉴</b>(삼성 인터넷은 하단 ≡)를 누릅니다.</li>
          <li><b>앱 설치</b> 또는 <b>홈 화면에 추가</b>를 고릅니다.</li>
        </ol>
      </div>
      <button className="btn" onClick={onClose}>닫기</button>
    </Modal>
  );
}

// ===================================================================
// 데뷔 설정
// ===================================================================
const REASONS = ['누군가의 하루에 작은 위로가 되고 싶어서', '노래하는 내 목소리를 들려주고 싶어서', '게임을 같이 웃으면서 하고 싶어서', '현생의 나와 다른 내가 되어 보고 싶어서'];
export function Debut({ onStart, onBack }: { onStart: (o: { name: string; outfit: Outfit; favorite: Skill; reason: string }) => void; onBack: () => void }) {
  const [name, setName] = useState('');
  const [outfit, setOutfit] = useState<Outfit>('gothic');
  const [fav, setFav] = useState<Skill>('talk');
  const [reason, setReason] = useState(REASONS[0]);
  const n = name.trim();
  const ok = n.length >= 2 && n.length <= 12;
  return (
    <div className="screen debut-screen scroll">
      <div className="debut-stage">
        <div className="stage-bg" style={{ backgroundImage: `url(${asset('bg_room0')})` }} />
        <Avatar outfit={outfit} expr="neutral" className="debut-avatar" />
      </div>
      <div className="panel">
        <h2>데뷔 준비</h2>
        <label className="field">
          <span>활동명 (2~12자)</span>
          <input value={name} maxLength={12} placeholder="예: 루나 데인" onChange={(e) => setName(e.target.value)} />
        </label>
        <div className="field">
          <span>첫 모델</span>
          <div className="pick2">
            <button className={'pick' + (outfit === 'gothic' ? ' on' : '')} onClick={() => setOutfit('gothic')}>
              <img src={asset('avatar_gothic_happy')} alt="" />
              <b>고딕 드레스</b>
              <small>보랏빛 프릴·십자 장식</small>
            </button>
            <button className={'pick' + (outfit === 'tech' ? ' on' : '')} onClick={() => setOutfit('tech')}>
              <img src={asset('avatar_tech_happy')} alt="" />
              <b>테크웨어 고딕</b>
              <small>후드·라벤더 포인트</small>
            </button>
          </div>
        </div>
        <div className="field">
          <span>자신 있는 것 (시작 Lv.1)</span>
          <div className="seg-btns full">
            {(['talk', 'game', 'song'] as Skill[]).map((k) => (
              <button key={k} className={'btn' + (fav === k ? ' on' : '')} onClick={() => setFav(k)}>{SKILL_LABEL[k]}</button>
            ))}
          </div>
        </div>
        <div className="field">
          <span>방송을 시작하는 이유</span>
          <div className="reasons">
            {REASONS.map((r) => (
              <button key={r} className={'reason' + (reason === r ? ' on' : '')} onClick={() => setReason(r)}>{r}</button>
            ))}
          </div>
        </div>
        <button className="btn primary big" disabled={!ok} onClick={() => onStart({ name: n, outfit, favorite: fav, reason })}>
          {ok ? `${n}, 데뷔한다` : '활동명을 입력해 주세요'}
        </button>
        <button className="btn ghost" onClick={onBack}>타이틀로</button>
      </div>
    </div>
  );
}

// ===================================================================
// 낮(현생)
// ===================================================================
export function DayScreen({ g, onAction }: { g: GameState; onAction: (id: string) => void }) {
  const acts = availableDayActions(g);
  return (
    <div className="phase">
      <Art name="life_day" className="phase-art">
        <div className="phase-cap">
          <b>낮 · 현생</b>
          <span>{g.fullTime ? '전업 스트리머의 낮. 채널도 생활도 내가 챙긴다.' : '편의점 알바생의 낮. 방송은 밤에.'}</span>
        </div>
      </Art>
      <p className="phase-q">오늘 낮에는 무엇을 할까? <small>{lifeLabel(g)}</small></p>
      <div className="actions">
        {acts.map((a) => (
          <button key={a.id} className="action" onClick={() => onAction(a.id)}>
            <span className="a-icon">{a.icon}</span>
            <span className="a-body">
              <span className="a-name"><b>{a.name}</b>{a.tag && <em>{a.tag}</em>}</span>
              <small>{a.desc}</small>
              <Chips d={a.effects} />
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ===================================================================
// 방송 준비
// ===================================================================
export function StudioScreen({ g, onLive, onSkip, onFinale, reduce }: { g: GameState; onLive: (t: Topic) => void; onSkip: () => void; onFinale: () => void; reduce: boolean }) {
  const topics = topicsAvailable(g);
  const [topic, setTopic] = useState<Topic>(g.promise?.topic && topics.includes(g.promise.topic) ? g.promise.topic : topics.includes(g.favorite) ? g.favorite : topics[0]);
  const q = baseQuality(g, topic);
  const stars = Math.max(1, Math.min(5, Math.round(q * 3.2)));
  const no = streamCount(g) + 1;
  const ready = g.milestones.includes('finale_ready');
  const likes = (t: Topic) =>
    Object.keys(g.fans)
      .filter((id) => FAN_BY_ID[id] && (FAN_BY_ID[id].likes === t) && g.fans[id].visits.length > 0)
      .map((id) => FAN_BY_ID[id].name);
  return (
    <div className="phase">
      <Stage g={g} expr="neutral" reduce={reduce} topic={topic}>
        <div className="stage-cap">
          <b>{no}번째 방송 준비</b>
          {g.chapter === 1 && <span>첫 주 {Math.min(no, 7)}/7</span>}
        </div>
      </Stage>
      <div className="panel">
        {ready && (
          <button className="btn finale big" onClick={onFinale}>
            ✦ 대형 기념 라이브 열기 ✦<small>마지막 무대. 코너 3개를 골라 진행한다</small>
          </button>
        )}
        <div className="field">
          <span>오늘의 방송 주제</span>
          <div className="seg-btns full">
            {(['talk', 'game', 'song'] as Topic[]).map((t) => (
              <button key={t} className={'btn' + (topic === t ? ' on' : '')} disabled={!topics.includes(t)} onClick={() => setTopic(t)}>
                {TOPIC_LABEL[t]} <small>Lv.{g.skills[t].lv}</small>
              </button>
            ))}
          </div>
          {!topics.includes('game') && <small className="muted">첫 방송은 인사 겸 잡담으로 시작한다.</small>}
          {likes(topic).length > 0 && <small className="muted">이 주제를 좋아하는 시청자: {likes(topic).join(', ')}</small>}
        </div>
        {g.promise && (
          <div className={'promise' + (g.promise.topic === topic ? ' ok' : '')}>
            <b>약속</b> "{g.promise.text}" — {TOPIC_LABEL[g.promise.topic]} 방송에서 지킬 수 있다
            {g.promise.topic !== topic && <small> (오늘은 다른 주제라 미뤄진다{g.promise.held ? ' · 한 번 더 미루면 사라진다' : ''})</small>}
          </div>
        )}
        <div className="cond">
          <span>컨디션</span>
          <span className="stars">{'★'.repeat(stars)}{'☆'.repeat(5 - stars)}</span>
          <small>{g.stamina < 30 ? '몸이 무겁다' : g.mental < 30 ? '마음이 무겁다' : g.breather > 0 ? '숨 고르기 준비됨' : '나쁘지 않다'}</small>
        </div>
        <button className="btn live big" onClick={() => onLive(topic)} disabled={g.forcedRest}>
          ● 방송 켜기 <small>체력 −{{ talk: 12, game: 15, song: 17 }[topic]}</small>
        </button>
        <button className="btn ghost" onClick={onSkip}>오늘은 휴방 <small>체력 +10 · 멘탈 +6 · 3일 연속이면 팔로워 감소</small></button>
      </div>
    </div>
  );
}

// ===================================================================
// 방종 일지
// ===================================================================
export function RecapScreen({ g, onNext }: { g: GameState; onNext: () => void }) {
  const log = g.logs[g.logs.length - 1];
  const L = g.live;
  if (!log) return null;
  return (
    <div className="phase">
      <Art name={ROOM(g)} className="phase-art recap-art">
        <Avatar outfit={log.outfit} expr={log.expr} className="recap-avatar" />
        <div className="phase-cap">
          <b>방종 일지 · Day {log.day}</b>
          <span>{log.sceneTitle}</span>
        </div>
      </Art>
      <div className="panel">
        <div className="stat-grid">
          <div><span>최고 동시 시청</span><b>{num(log.peak)}</b></div>
          <div><span>방문(순)</span><b>{num(log.unique)}</b></div>
          <div><span>재방문</span><b>{num(log.revisit)}</b></div>
          <div><span>새 팔로워</span><b className={log.newFollowers < 0 ? 'neg' : 'pos'}>{log.newFollowers >= 0 ? '+' : ''}{num(log.newFollowers)}</b></div>
          <div><span>제작 포인트</span><b>+{log.p}P</b></div>
          <div><span>후원</span><b>{log.won ? won(log.won) : g.monetized ? '₩0' : '수익화 전'}</b></div>
        </div>
        <div className="scene-card">
          <span>오늘의 장면</span>
          <p>“{log.scene}”</p>
          {log.firstNick && <small>오늘 가장 먼저 온 사람: {log.firstNick}</small>}
        </div>
        {L && L.resolved.length > 1 && (
          <ul className="memories">
            {L.resolved.map((r, i) => <li key={i}><b>{r.title}</b> {r.memory}</li>)}
          </ul>
        )}
        <p className="saved">✓ 자동 저장됨</p>
        <button className="btn primary big" onClick={onNext}>저녁 시간으로</button>
      </div>
    </div>
  );
}
const ROOM = (g: GameState) => (g.chapter >= 5 ? 'bg_studio' : `bg_${chapterInfo(g).room}`);

// ===================================================================
// 저녁 한 시간
// ===================================================================
export function EveningScreen({ g, onDo }: { g: GameState; onDo: (id: string, arg: { skill?: Skill; item?: string; clipTitle?: string; sceneIdx?: number }) => void }) {
  const [sel, setSel] = useState<string | null>(null);
  const [skill, setSkill] = useState<Skill>((g.live?.topic as Skill) ?? g.favorite);
  const [item, setItem] = useState<string | null>(null);
  const scenes = todayScenes(g);
  const [sceneIdx, setSceneIdx] = useState(0);
  const [title, setTitle] = useState('');
  const streamed = g.logs[g.logs.length - 1]?.day === g.day && g.logs[g.logs.length - 1]?.topic !== null;
  const shop = Object.entries(ITEMS).filter(([, it]) => it.chapter <= g.chapter);
  const acts = EVENING_ACTIONS;
  const a = acts.find((x) => x.id === sel);
  const canGo =
    !!a && (sel !== 'setup' || (!!item && !g.items.includes(item) && g.p >= ITEMS[item].cost));
  return (
    <div className="phase">
      <Art name="life_night" className="phase-art short">
        <div className="phase-cap">
          <b>저녁 한 시간</b>
          <span>잠들기 전, 딱 한 가지만 할 수 있다.</span>
        </div>
      </Art>
      <div className="actions grid2">
        {acts.map((x) => (
          <button key={x.id} className={'action tile' + (sel === x.id ? ' on' : '')} onClick={() => setSel(x.id)}>
            <span className="a-icon">{x.icon}</span>
            <b>{x.name}</b>
            {x.tag && <em>{x.tag}</em>}
          </button>
        ))}
      </div>
      {a && (
        <div className="panel">
          <p className="muted">{a.desc}</p>
          <Chips d={a.effects} />
          {(sel === 'practice' || sel === 'allnight') && (
            <div className="field">
              <span>연습할 스킬</span>
              <div className="seg-btns full">
                {(['talk', 'game', 'song'] as Skill[]).map((k) => (
                  <button key={k} className={'btn' + (skill === k ? ' on' : '')} onClick={() => setSkill(k)}>
                    {SKILL_LABEL[k]} <small>Lv.{g.skills[k].lv}</small>
                  </button>
                ))}
              </div>
            </div>
          )}
          {(sel === 'clip' || sel === 'allnight') && (
            <div className="field">
              <span>클립으로 자를 장면</span>
              {!streamed || scenes.length === 0 ? (
                <small className="muted">오늘은 자를 만한 장면이 없다. (예전 영상 정리로 대체)</small>
              ) : (
                <>
                  <div className="reasons">
                    {scenes.map((sc, i) => (
                      <button key={i} className={'reason' + (sceneIdx === i ? ' on' : '')} onClick={() => setSceneIdx(i)}>
                        <b>{sc.title}</b> {sc.memory}
                      </button>
                    ))}
                  </div>
                  <input value={title} maxLength={30} placeholder={`클립 제목 (비우면 자동)`} onChange={(e) => setTitle(e.target.value)} />
                </>
              )}
            </div>
          )}
          {sel === 'setup' && (
            <div className="shop">
              {shop.map(([id, it]) => {
                const owned = g.items.includes(id);
                const lack = g.p < it.cost;
                return (
                  <button key={id} className={'shop-item' + (item === id ? ' on' : '') + (owned ? ' owned' : '')} disabled={owned || lack} onClick={() => setItem(id)}>
                    <b>{it.name}</b>
                    <small>{it.desc}</small>
                    <span className="cost">{owned ? '보유' : `${it.cost}P`}</span>
                  </button>
                );
              })}
              <small className="muted">보유 {g.p}P · 방송할 때마다 P가 쌓인다</small>
            </div>
          )}
          <button className="btn primary big" disabled={!canGo} onClick={() => onDo(sel!, { skill, item: item ?? undefined, clipTitle: title, sceneIdx })}>
            {a.name} 하기
          </button>
        </div>
      )}
    </div>
  );
}

// ===================================================================
// 밤 · 하루 마무리
// ===================================================================
export function NightScreen({ g, msg, onSleep }: { g: GameState; msg: string | null; onSleep: () => void }) {
  const week = g.day % 7 === 0;
  return (
    <div className="phase">
      <Art name="life_night" className="phase-art">
        <div className="phase-cap">
          <b>밤 · Day {g.day}</b>
          <span>{msg || '오늘 하루도 끝났다.'}</span>
        </div>
      </Art>
      <div className="panel">
        {week && <p className="warn">오늘 밤 주간 생활비 {won(150000)}가 빠져나간다. 현재 잔고 {won(g.money)}</p>}
        {g.stamina < 25 && <p className="warn">체력이 바닥나고 있다. 내일은 쉬는 게 좋겠다.</p>}
        {g.mental < 25 && <p className="warn">마음이 많이 지쳤다. 친구를 만나거나 휴방하자.</p>}
        {g.life < 25 && <p className="warn">현생이 흔들린다. 일·학업·집안일을 챙기자.</p>}
        {g.controversy >= 60 && <p className="warn">논란이 커지고 있다. 조심스럽게 행동하자.</p>}
        <button className="btn primary big" onClick={onSleep}>잠자리에 든다</button>
      </div>
    </div>
  );
}

export function ReportModal({ report, chapterUp, week, onClose }: { report: string[]; chapterUp: boolean; week?: { streams: number; gained: number; peak: number } | null; onClose: () => void }) {
  return (
    <Modal onClose={onClose}>
      <h2>{week ? '한 주 정산' : '하루 마무리'}</h2>
      {week && (
        <div className="stat-grid">
          <div><span>이번 주 방송</span><b>{week.streams}회</b></div>
          <div><span>늘어난 팔로워</span><b className="pos">+{num(week.gained)}</b></div>
          <div><span>주간 최고 시청</span><b>{num(week.peak)}</b></div>
        </div>
      )}
      <ul className="report">{report.map((r, i) => <li key={i}>{r}</li>)}</ul>
      {chapterUp && <p className="hl">새로운 장이 열렸다! (분기점 저장됨)</p>}
      <button className="btn primary big" onClick={onClose}>다음 날 아침</button>
    </Modal>
  );
}

// ===================================================================
// 팬덤 이름 정하기
// ===================================================================
export function FandomModal({ g, onPick }: { g: GameState; onPick: (name: string | null) => void }) {
  const [custom, setCustom] = useState('');
  const cands = [...new Set([...g.tags.map((t) => t.replace(/\s/g, '') + '단'), `${g.name}네`, '보랏빛 등불'])].slice(0, 5);
  return (
    <Modal>
      <h2>팬덤 이름을 정할까?</h2>
      <p className="muted">첫 주를 버틴 방에 단골이 생기기 시작했다. 채팅에서 오간 밈으로 팬덤 이름을 지어 줄 수 있다. 정하면 방송 인사말과 엔딩에 등장한다.</p>
      <div className="reasons">
        {cands.map((c) => <button key={c} className="reason" onClick={() => onPick(c)}>{c}</button>)}
      </div>
      <div className="row">
        <input value={custom} maxLength={10} placeholder="직접 입력" onChange={(e) => setCustom(e.target.value)} />
        <button className="btn" disabled={custom.trim().length < 1} onClick={() => onPick(custom.trim())}>결정</button>
      </div>
      <button className="btn ghost" onClick={() => onPick(null)}>아직 보류 (채널 탭에서 나중에 정할 수 있다)</button>
    </Modal>
  );
}

// ===================================================================
// 채널 (스킬·장비·목표)
// ===================================================================
export function ChannelScreen({ g, onFandom }: { g: GameState; onFandom: () => void }) {
  const ch = chapterInfo(g);
  const regs = regulars(g);
  return (
    <div className="phase scroll-pad">
      <div className="panel">
        <h2>{g.name}의 채널</h2>
        <div className="ch-head">
          <Avatar outfit={g.outfit} expr="happy" className="mini-avatar" />
          <div>
            <p><b>{Math.min(g.chapter, 5)}장 · {ch.title}</b></p>
            <p className="muted">{ch.sub}</p>
            <p className="goal">목표: {ch.goal}</p>
            <p className="muted">현재 팔로워 {num(g.followers)} · 단골 {regs}명 · 최고 시청 {num(g.bestPeak.value)}{g.bestPeak.day ? ` (Day ${g.bestPeak.day})` : ''}</p>
          </div>
        </div>
        <div className="chapters">
          {CHAPTERS.map((c) => (
            <div key={c.no} className={'chap' + (g.chapter > c.no ? ' done' : g.chapter === c.no ? ' cur' : '')}>
              <span>{c.no}</span>
              <small>{c.title}</small>
            </div>
          ))}
        </div>
      </div>
      <div className="panel">
        <h3>스킬</h3>
        {(['talk', 'game', 'song'] as Skill[]).map((k) => {
          const sk = g.skills[k];
          const need = nextLvNeed(sk.exp);
          return (
            <div key={k} className="skill">
              <span>{SKILL_LABEL[k]}{g.favorite === k ? ' ★' : ''}</span>
              <b>Lv.{sk.lv}</b>
              <div className="gauge-bar"><i style={{ width: need ? `${(sk.exp / need) * 100}%` : '100%' }} /></div>
              <small>{need ? `${sk.exp}/${need}` : 'MAX'}</small>
            </div>
          );
        })}
      </div>
      <div className="panel">
        <h3>장비 · 스태프</h3>
        <div className="tags">
          {g.items.length ? g.items.map((i) => <span key={i} className="tag">{ITEMS[i]?.name}</span>) : <span className="muted">아직 아무것도 없다. 저녁 "세팅 작업"에서 P로 구매.</span>}
          {g.staff.includes('editor') && <span className="tag brass">편집자 (자동 클립)</span>}
          {g.fullTime && <span className="tag brass">전업 스트리머</span>}
        </div>
      </div>
      <div className="panel">
        <h3>팬덤 · 밈</h3>
        <p>팬덤 이름: <b>{g.fandomName ?? '미정'}</b> {!g.fandomName && g.chapter >= 2 && <button className="btn small" onClick={onFandom}>정하기</button>}</p>
        <div className="tags">{g.tags.length ? g.tags.map((t) => <span key={t} className="tag">#{t}</span>) : <span className="muted">아직 밈이 없다.</span>}</div>
        {g.promise && <p className="promise ok">남은 약속: "{g.promise.text}" ({TOPIC_LABEL[g.promise.topic]})</p>}
      </div>
    </div>
  );
}

// ===================================================================
// 기록 (일지·클립·팬·편지·엔딩)
// ===================================================================
export function ArchiveScreen({ g, meta }: { g: GameState; meta: Meta }) {
  const [tab, setTab] = useState<'log' | 'clip' | 'fan' | 'letter' | 'end'>('log');
  const fans = Object.values(g.fans).filter((f) => FAN_BY_ID[f.id]).sort((a, b) => b.visits.length - a.visits.length);
  const anon = Object.keys(g.fans).length - fans.length;
  return (
    <div className="phase scroll-pad">
      <div className="tabs">
        {([['log', '일지'], ['clip', '클립'], ['fan', '시청자'], ['letter', '편지'], ['end', '엔딩']] as const).map(([k, l]) => (
          <button key={k} className={'tab' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      {tab === 'log' && (
        <div className="list">
          {g.logs.length === 0 && <p className="muted">아직 기록이 없다.</p>}
          {[...g.logs].reverse().map((l, i) => (
            <div key={i} className={'log' + (l.topic ? '' : ' rest')}>
              <div className="log-h"><b>Day {l.day}</b> <span>{l.topic ? TOPIC_LABEL[l.topic] : '휴방'}</span> <em>{l.sceneTitle}</em></div>
              <p>{l.scene}</p>
              {l.topic && <small>최고 {num(l.peak)} · 방문 {num(l.unique)} · 재방문 {num(l.revisit)} · 팔로워 {l.newFollowers >= 0 ? '+' : ''}{num(l.newFollowers)}{l.raid ? ' · 레이드!' : ''}</small>}
            </div>
          ))}
        </div>
      )}
      {tab === 'clip' && (
        <div className="clips">
          {g.clips.length === 0 && <p className="muted">저녁 "클립 편집"으로 오늘의 장면을 남겨 보자.</p>}
          {[...g.clips].reverse().map((c) => (
            <div key={c.id} className="clip">
              <div className="clip-thumb" style={{ backgroundImage: `url(${asset(g.chapter >= 5 ? 'bg_studio' : 'bg_room' + Math.min(3, Math.max(0, g.chapter - 1)))})` }}>
                <img src={asset(`avatar_${c.outfit}_${c.expr === 'heart' ? 'happy' : c.expr}`)} alt="" />
                <span>▶ {num(c.views)}</span>
              </div>
              <b>{c.title}</b>
              <small>Day {c.day} · {c.scene}</small>
            </div>
          ))}
        </div>
      )}
      {tab === 'fan' && (
        <div className="list">
          {fans.length === 0 && <p className="muted">아직 아무도 오지 않았다.</p>}
          {fans.map((f) => {
            const nf = FAN_BY_ID[f.id];
            return (
              <div key={f.id} className="fan">
                <span className="fan-shape" style={{ color: nf.color }}>{nf.shape}</span>
                <div>
                  <b style={{ color: nf.color }}>{nf.name}</b> <small>출석 {f.visits.length}회 · 관계 {'♥'.repeat(Math.min(5, f.rel))}{'♡'.repeat(Math.max(0, 3 - f.rel))}</small>
                  <p className="muted">{nf.desc}</p>
                  <small>처음 온 날 Day {f.firstDay}{f.via ? ` · ${f.via}` : ''}</small>
                </div>
              </div>
            );
          })}
          {anon > 0 && <p className="muted">그 밖에 이름을 기억하는 시청자 {anon}명</p>}
        </div>
      )}
      {tab === 'letter' && (
        <div className="list">
          {g.letters.length === 0 && <p className="muted">아직 편지가 없다.</p>}
          {g.letters.map((l, i) => (
            <div key={i} className="letter"><b>{l.from}</b> <small>Day {l.day}</small><p>{l.text}</p></div>
          ))}
          {g.softLandings.length > 0 && (
            <div className="letter soft"><b>되돌아온 기억</b>{g.softLandings.map((s, i) => <p key={i}>{s}</p>)}</div>
          )}
        </div>
      )}
      {tab === 'end' && <EndingList meta={meta} />}
    </div>
  );
}

export function EndingList({ meta }: { meta: Meta }) {
  const all: { id: string; title: string; cause: string }[] = [
    ...Object.entries(BAD_ENDINGS).map(([id, e]) => ({ id, title: e.title, cause: e.cause })),
    { id: 'true', title: 'TRUE END · 하꼬에서 최애까지', cause: '대형 기념 라이브를 무사히 마쳤다' },
  ];
  return (
    <div className="list">
      <p className="muted">발견한 엔딩 {all.filter((e) => meta.endingsSeen.includes(e.id)).length}/{all.length} · 분기점 복귀 {meta.rewinds}회</p>
      {all.map((e) => {
        const seen = meta.endingsSeen.includes(e.id);
        return (
          <div key={e.id} className={'ending-row' + (seen ? '' : ' locked') + (e.id === 'true' ? ' true' : '')}>
            <b>{seen ? e.title : '??? '}</b>
            <small>{seen ? e.cause : '아직 보지 못한 엔딩'}</small>
            {seen && e.id !== 'true' && meta.immune.includes(e.id as BadEndId) && <em>면역</em>}
          </div>
        );
      })}
    </div>
  );
}

// ===================================================================
// 설정
// ===================================================================
export function SettingsScreen({ meta, setMeta, snaps, inGame, onTitle, onWipe, onInstall }: {
  meta: Meta; setMeta: (m: Meta) => void; snaps: Snapshot[]; inGame: boolean; onTitle: () => void; onWipe: () => void; onInstall: () => void;
}) {
  const s = meta.settings;
  const set = (p: Partial<Meta['settings']>) => setMeta({ ...meta, settings: { ...s, ...p } });
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="phase scroll-pad">
      <div className="panel">
        <h2>설정</h2>
        <div className="setting"><span>방송 배속</span>
          <div className="seg-btns">{([1, 2, 4] as const).map((v) => <button key={v} className={'btn small' + (s.speed === v ? ' on' : '')} onClick={() => set({ speed: v })}>{v}x</button>)}</div>
        </div>
        <Toggle label="자동 방송 (작은 사건은 5초 뒤 기본 선택)" on={s.autoPlay} onChange={(v) => set({ autoPlay: v })} />
        <Toggle label="모션 줄이기 (깜빡임·흔들림 끄기)" on={s.reduceMotion} onChange={(v) => set({ reduceMotion: v })} />
        <Toggle label="큰 자막" on={s.bigSubtitle} onChange={(v) => set({ bigSubtitle: v })} />
      </div>
      <div className="panel">
        <h3>분기점</h3>
        <p className="muted">장이 바뀔 때와 매주 시작할 때 자동으로 저장된다. 배드엔딩을 만나면 여기서 골라 돌아갈 수 있다.</p>
        <ul className="snaps">{snaps.length ? [...snaps].reverse().slice(0, 8).map((x) => <li key={x.id}>{x.label} <small>Day {x.day}</small></li>) : <li className="muted">아직 없음</li>}</ul>
      </div>
      <div className="panel">
        <h3>앱처럼 쓰기</h3>
        <button className="btn" onClick={onInstall}>홈 화면에 추가하는 방법</button>
      </div>
      <div className="panel">
        {inGame && <button className="btn" onClick={onTitle}>타이틀로 (자동 저장됨)</button>}
        {!confirm ? (
          <button className="btn danger" onClick={() => setConfirm(true)}>진행 데이터 지우기</button>
        ) : (
          <div className="row">
            <button className="btn danger" onClick={() => { setConfirm(false); onWipe(); }}>정말 지운다</button>
            <button className="btn" onClick={() => setConfirm(false)}>취소</button>
          </div>
        )}
        <small className="muted">엔딩 도감과 배드엔딩 면역은 지워지지 않는다. 저장은 이 기기의 브라우저에만 남는다.</small>
      </div>
    </div>
  );
}
function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button className={'toggle' + (on ? ' on' : '')} onClick={() => onChange(!on)} role="switch" aria-checked={on}>
      <span>{label}</span>
      <i />
    </button>
  );
}

// ===================================================================
// 배드엔딩
// ===================================================================
export function BadEnding({ g, id, snaps, onRewind, onTitle }: { g: GameState; id: BadEndId; snaps: Snapshot[]; onRewind: (s: Snapshot) => void; onTitle: () => void }) {
  const e = BAD_ENDINGS[id];
  const [show, setShow] = useState(false);
  useEffect(() => { const t = setTimeout(() => setShow(true), 900); return () => clearTimeout(t); }, []);
  const list = [...snaps].sort((a, b) => b.createdAt - a.createdAt);
  return (
    <div className="screen ending bad scroll">
      <div className="end-art" style={{ backgroundImage: `url(${asset('end_bad')})` }} />
      <div className="end-body">
        <h1>{e.title}</h1>
        <p className="end-cause">{g.name} · Day {g.day} · {e.cause}</p>
        <p className="end-text">{e.body}</p>
        <p className="end-lesson">💡 {e.lesson}</p>
        {show && (
          <div className="panel rewind">
            <h3>분기점으로 돌아가기</h3>
            <p className="muted">돌아가면 이 기억이 남아, <b>같은 배드엔딩({e.cause})</b>은 다시 일어나지 않는다. 대신 한 번 무너질 뻔하면 강제로 쉬게 된다.</p>
            {list.map((s) => (
              <button key={s.id} className="btn snap" onClick={() => onRewind(s)}>
                <b>{s.label}</b>
                <small>Day {s.day} · {Math.min(s.chapter, 5)}장</small>
              </button>
            ))}
            <button className="btn ghost" onClick={onTitle}>타이틀로</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ===================================================================
// 피날레 · 트루엔딩
// ===================================================================
export function Finale({ g, reduce, onDone, onBack }: { g: GameState; reduce: boolean; onDone: () => void; onBack: () => void }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [step, setStep] = useState(-1);
  const script = useMemo(() => (step >= 0 ? finaleScript(g, picked) : null), [step >= 0]); // eslint-disable-line react-hooks/exhaustive-deps
  if (step < 0) {
    return (
      <div className="phase">
        <div className="stage finale-stage">
          <div className="stage-bg" style={{ backgroundImage: `url(${asset('bg_cathedral')})` }} />
          <Avatar outfit={g.outfit} expr="happy" reduce={reduce} className="stage-avatar" />
          <div className="stage-cap"><b>대형 기념 라이브</b><span>코너 3개를 고르자</span></div>
        </div>
        <div className="panel">
          {FINALE_CORNERS.map((c) => {
            const on = picked.includes(c.id);
            return (
              <button key={c.id} className={'reason' + (on ? ' on' : '')} disabled={!on && picked.length >= 3} onClick={() => setPicked(on ? picked.filter((x) => x !== c.id) : [...picked, c.id])}>
                <b>{c.name}</b> {c.desc}
              </button>
            );
          })}
          <button className="btn finale big" disabled={picked.length !== 3} onClick={() => setStep(0)}>무대에 오른다 ({picked.length}/3)</button>
          <button className="btn ghost" onClick={onBack}>아직 준비가 덜 됐다</button>
        </div>
      </div>
    );
  }
  const line = script!.lines[step];
  return (
    <div className="phase finale-run" onClick={() => (step < script!.lines.length - 1 ? setStep(step + 1) : onDone())}>
      <div className="stage finale-stage tall">
        <div className="stage-bg" style={{ backgroundImage: `url(${asset('bg_cathedral')})` }} />
        <div className="stage-light song" />
        <Avatar outfit={g.outfit} expr={line.expr} talking reduce={reduce} className="stage-avatar" />
        {!reduce && <div className="sparkles" />}
      </div>
      <div className="panel finale-text">
        <span className="ec-kind">{step + 1}/{script!.lines.length}</span>
        <h3>{line.title}</h3>
        <p>{line.text}</p>
        <small className="muted">화면을 눌러 계속</small>
      </div>
    </div>
  );
}

export function TrueEnding({ g, meta, onTitle }: { g: GameState; meta: Meta; onTitle: () => void }) {
  const title = finaleScript(g, []).title;
  const regs = regulars(g);
  const first = g.logs.find((l) => l.topic);
  return (
    <div className="screen ending true scroll">
      <div className="end-art" style={{ backgroundImage: `url(${asset('end_true')})` }} />
      <div className="end-body">
        <h1>TRUE END · {title}</h1>
        <p className="end-cause">{g.name} · Day {g.day}</p>
        <p className="end-text">
          {first ? `Day ${first.day}, 시청자 0명의 작은 방에서 시작했다.` : ''} {g.fans.gyul ? '첫 채팅을 남겨 준 귤껍질은 오늘도 객석 어딘가에 있다. ' : ''}
          화면 너머의 {g.fandomName ?? '모두'}가 보랏빛 응원봉을 흔든다. 현생도, 마음도, 방송도 놓지 않고 여기까지 왔다.
          {'\n'}"고마워요. 저, 누군가의 최애가 됐네요."
        </p>
        <div className="stat-grid">
          <div><span>팔로워</span><b>{num(g.followers)}</b></div>
          <div><span>최고 동시 시청</span><b>{num(g.bestPeak.value)}</b></div>
          <div><span>방송 횟수</span><b>{streamCount(g)}회</b></div>
          <div><span>단골</span><b>{regs}명</b></div>
          <div><span>클립</span><b>{g.clips.length}개</b></div>
          <div><span>분기점 복귀</span><b>{meta.rewinds}회</b></div>
        </div>
        {g.tags.length > 0 && <div className="tags">{g.tags.map((t) => <span key={t} className="tag">#{t}</span>)}</div>}
        <button className="btn primary big" onClick={onTitle}>타이틀로</button>
      </div>
    </div>
  );
}
