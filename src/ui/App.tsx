import { useCallback, useEffect, useRef, useState } from 'react';
import {
  checkCrisisNow, completeFinale, doDayAction, doEvening, finishLive, newGame, resolveNoticeChoice, plainRun, resolvePlainNotices,
  startLive,
} from '../game/engine';
import { resolveCrisisIfDue } from '../game/crisis';
import { finishCollab, type CollabResult } from '../game/collab';
import { CollabPick, CollabResultModal, CollabScreen } from './Collab';
import { PvpLobby, PvpScreen } from './Pvp';
import { CollectionScreen } from './Collection';
import { TreasureScreen } from './Treasure';
import { AdminButton, AdminPanel } from './Admin';
import { adminEnabled } from '../game/admin';
import { initV3 } from '../game/progress';
import { fitSquad, showLevel } from '../game/level';
import { checkTitles, collectionClaimable, storyUnread } from '../game/collection';
import { CARD_IDS } from '../data/fans';
import { COS_BY_ID } from '../data/cosmetics';
import { RULES } from '../data/rules';
import { canDice, canPull, checkLogin, collectIdle, pull, type PullResult } from '../game/progress';
import { canTap, lineFull, pieceDone } from '../game/gear';
import { loadGame, loadMeta, saveGame, saveMeta, wipeAll } from '../game/store';
import type { GameState, Meta, Reward } from '../game/types';
import { Avatar, portraitUrl, setLooks, Modal, Sheet, asset, useToast } from './common';
import { CrisisCard, Hud, PhasePanel, QuestBar, RecapOverlay, SideIcons, TabBar, TapCharacter, type SideKey, type TabKey } from './Hub';
import { Debut, InstallGuide, Title } from './Intro';
import { LiveScreen } from './Live';
import { APP_VERSION, unseenReleases, type Release } from '../data/changelog';
import { UpdateNotes } from './UpdateNotes';
import { goPhase } from '../game/fsm';
import { emit } from '../core/bus';
import { CafePage, WardrobePage } from './Extra';
import { avatarStyle, lookMap } from '../game/closet';
import { CrewPage, GachaPage, GearPage, MenuPage, type MenuKey } from './Pages';
import { SetupScreen } from './Setup';
import { MyLevelScreen } from './MyLevel';
import { TownScreen } from './Town';
import { AgencyScreen, GemShop, RankScreen } from './Online';
import { Outing, type OutView } from './Outing';
import { markGuide, nextGuide } from '../game/guides';
import { LifeEventModal, MonthReportModal, PhoneSheet } from './Phone';
import { dueNow } from '../game/life2';
import { buyEnergy, energyBlock } from '../game/mylevel';
import { careerStage } from '../game/career';
import { StageScreen } from './Stage';
import { LessonMap } from './LessonMap';
import { tickTime } from '../game/timeflow';
import { canConcert, canFanMeet, venueOpen } from '../game/stage';
import { VENUES } from '../data/stage';
import {
  ChannelScreen, CutIn, DebutComplete, EndingList, FandomModal, Finale, ReportModal, SettingsScreen,
} from './screens';
import { AttendSheet, DiceSheet, GotPopup, Guide, LevelUp, MailSheet, MissionSheet, PullReveal } from './Sheets';
import { applySkin } from './skin';
import { cue, voice } from './cue';
import { CloudConflict, useServerBridge } from './Account';
import { UpdateBanner } from './UpdateBanner';

type View = 'title' | 'debut' | 'game' | 'endings' | 'settings';

const PRELOAD = [
  'bg_title', 'home_1_day', 'home_1_night', 'prop_gacha', 'ic_heart', 'ic_star', 'ic_ticket', 'ic_chest', 'comp_manager',
];

// 튜토리얼 단계
// 튜토리얼 순서: 게임의 꿈인 '방송'을 먼저 → 결산 뒤 선물 · 뽑기 · 장비 → 현생 (예전 순서 저장은 src/game/progress.ts 에서 옮긴다)
const TUT: { target: string; text: string }[] = [
  { target: 'char', text: '반가워요! 매니저 한별이에요. 캐릭터를 톡톡 눌러 💖하트를 모아 봐요! (5번)' },
  { target: 'onair', text: '그럼 바로 첫 방송! 시청자는 아직 0명이지만, 누군가는 꼭 들어와요. ON AIR!' },
  { target: 'side-mail', text: '첫 방송 수고했어요! 데뷔 축하 선물이 우편함에 와 있어요. 열어 볼까요?' },
  { target: 'tab-cards', text: '받은 🎫뽑기권으로 팬카드를 뽑아요. 시청자들이 응원단이 돼 줘요!' },
  { target: 'pull1', text: '1회 뽑기를 눌러요! (10회 뽑기는 SR 이상 확정)' },
  { target: 'tab-gear', text: '방송 장비를 업글해 볼까요? 장비는 방송이 끝나면 떨어지고, 업글하면 강해져요.' },
  { target: 'gear-up', text: '줄을 골라 업글! ◆ 성공하면 확률이 10% 내려가고, ✕ 실패하면 10% 올라가요. 확률이 낮을 땐 빨간 줄(나쁜 효과)에 쓰는 게 요령!' },
  { target: 'tab-home', text: '좋아요! 홈으로 돌아가요.' },
  { target: 'phase', text: '방송만큼 현생도 중요해요. 현생 활동은 실제 시간으로 쿨타임이 있어요. 하나 해 볼까요? (⚡ 에너지는 8시간이면 가득 차요)' },
];
/** 첫 방송 중 (라이브 화면 안내) */
const TUT_LIVE = 50;
const TUT_DONE = 99;

export default function App() {
  // 세이브는 처음 한 번만 읽는다 (useRef(loadGame()) 은 매 렌더마다 읽게 된다)
  const [initialGame] = useState(loadGame);
  const gRef = useRef<GameState | null>(initialGame);
  const [, setVer] = useState(0);
  const [meta, setMetaState] = useState<Meta>(loadMeta);
  const metaRef = useRef(meta);
  metaRef.current = meta;
  const [view, setView] = useState<View>('title');
  const [tab, setTab] = useState<TabKey>('home');
  const [side, setSide] = useState<SideKey | null>(null);
  const [outing, setOuting] = useState<OutView | null>(null); // 🚶 외출 중이면 거리 · 장소
  const [menu, setMenu] = useState<MenuKey | null>(null);
  const [install, setInstall] = useState(false);
  const [noticeResult, setNoticeResult] = useState<string | null>(null);
  const [eveningMsg, setEveningMsg] = useState<string | null>(null);
  const [report, setReport] = useState<{ report: string[]; chapterUp: boolean; week: { streams: number; gained: number; peak: number } | null } | null>(null);
  const [cutin, setCutin] = useState<{ title: string; sub?: string } | null>(null);
  const [finale, setFinale] = useState(false);
  const [fandomOpen, setFandomOpen] = useState(false);
  const [gotR, setGotR] = useState<{ r: Reward; title: string } | null>(null);
  const [updateNotes, setUpdateNotes] = useState<Release[] | null>(null);
  const attendAfter = useRef(false);
  const [lvup, setLvup] = useState<{ lv: number; tier: string | null; from: number } | null>(null);
  const [pullRes, setPullRes] = useState<{ res: PullResult[]; n: 1 | 10 } | null>(null);
  const [collabPick, setCollabPick] = useState(false);
  const [pvpOpen, setPvpOpen] = useState(false); // 실시간 합방 대기실
  const [admin] = useState(adminEnabled);
  const [adminOpen, setAdminOpen] = useState(false);
  const [collabRes, setCollabRes] = useState<CollabResult | null>(null);
  const tutTaps = useRef(0);
  const toast = useToast();
  const g = gRef.current;
  setLooks(g ? lookMap(g) : {});
  const reduce = meta.settings.reduceMotion;

  const setMeta = useCallback((m: Meta) => { setMetaState(m); saveMeta(m); }, []);

  const act = useCallback((fn: (s: GameState) => void, opts: { save?: boolean } = {}) => {
    const s = gRef.current;
    if (!s) return;
    fn(s);
    // 위기: 풀릴 때가 됐으면 회복, 게이지가 바닥났으면 위기 진입 (라이브 중엔 방송이 끝난 뒤에)
    if (s.phase !== 'live') { tickTime(s); resolveCrisisIfDue(s); checkCrisisNow(s); fitSquad(s); checkTitles(s); }
    if (opts.save !== false) saveGame(s);
    setVer((v) => v + 1);
  }, []);
  useServerBridge(g, act); // 로그인했을 때만: 서버 우편 · 주간 랭킹
  // 관리자 도구: 세이브 통째로 바꾸기 (단계별 세이브 · 슬롯 불러오기)
  const replaceGame = (ns: GameState) => { initV3(ns); gRef.current = ns; saveGame(ns); setAdminOpen(false); setTab('home'); setReport(null); setEveningMsg(null); setVer((v) => v + 1); };
  const tutAt = (n: number) => gRef.current?.tut === n;
  const tutNext = (n: number) => {
    if (tutAt(n)) act((s) => {
      const nx = n + 1;
      s.tut = nx >= TUT.length ? TUT_DONE : nx;
    });
  };
  const got = (r: Reward | null | undefined, title = '획득!') => {
    if (!r || !Object.values(r).some((v) => v)) { cue('miss'); toast.show('받을 보상이 없어요'); return; }
    setGotR({ r, title });
  };

  useEffect(() => { applySkin(); }, []);
  // 소리 · 음성 설정은 사운드 매니저에게 알린다 (첫 터치 때 오디오 잠금 해제도 매니저가 한다)
  useEffect(() => { emit('settings:audio', { sound: meta.settings.sound, voice: meta.settings.voice !== false, bgm: (meta.settings.bgmVol ?? 80) / 100, sfx: (meta.settings.sfxVol ?? 100) / 100 }); }, [meta.settings.sound, meta.settings.voice, meta.settings.bgmVol, meta.settings.sfxVol]);
  useEffect(() => { document.documentElement.style.setProperty('--av-filter', g ? avatarStyle(g) : 'none'); }, [g?.equip]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (g && view === 'game') { const t = window.setTimeout(() => voice(g.outfit, 'hello', 0), 900); return () => clearTimeout(t); } }, [view]); // eslint-disable-line react-hooks/exhaustive-deps
  // 배경음악은 사운드 매니저가 고른다: 여기서는 지금 장면만 알린다
  const bgmMood: 'outing' | 'crisis' | null = outing && tab === 'home' ? 'outing' : g?.crisis ? 'crisis' : null;
  const scene = !g || view !== 'game' ? 'title' : g.ending?.kind === 'true' || finale ? 'finale' : g.ending ? 'silent' : 'game';
  useEffect(() => { emit('ui:scene', { scene, phase: gRef.current?.phase, mood: bgmMood }); }, [scene, bgmMood]); // eslint-disable-line react-hooks/exhaustive-deps

  // 접속 출석 (게임 화면 진입 시)
  useEffect(() => {
    if (view !== 'game') return;
    const s = gRef.current;
    if (!s) return;
    const fresh = checkLogin(s);
    saveGame(s);
    const wantAttend = (fresh || !s.loginClaimed) && s.tut >= TUT_DONE && s.phase !== 'live';
    // 업데이트 내역: 이 기기에서 아직 못 본 버전이면 먼저 보여 주고, 닫으면 출석을 연다 (막 데뷔한 새 세이브는 건너뜀)
    const m = metaRef.current;
    const brandNew = !m.seenVersion && s.day <= 1 && !s.logs.length;
    // 출석은 바로 열지 않고 '줄을 세운다': 업데이트 내역 → 오늘의 소식 · 알림 → 출석 순서로 하나씩 (아래 효과가 연다)
    attendAfter.current = wantAttend;
    if (m.seenVersion !== APP_VERSION && !brandNew) setUpdateNotes(unseenReleases(m.seenVersion));
    else if (brandNew) setMeta({ ...m, seenVersion: APP_VERSION });
    setVer((v) => v + 1);
  }, [view]);

  // 알림 · 레벨업 처리 (라이브 중엔 보류)
  const mlog = g?.missionLog?.length ?? 0;
  useEffect(() => {
    const s = gRef.current;
    if (!s?.missionLog?.length || s.phase === 'live' || s.phase === 'recap') return; // 방송 · 결산 화면 위에는 띄우지 않고 끝난 뒤에
    const list = s.missionLog.splice(0);
    let lv = 0;
    let tier: string | null = null;
    const msgs: string[] = [];
    for (const m of list) {
      if (m.startsWith('LVUP:')) lv = Math.max(lv, Number(m.slice(5)));
      else if (m.startsWith('TIER:')) tier = m.slice(5);
      else msgs.push(m);
    }
    // 레벨업 알림은 방송인 레벨(화면 레벨)이 오를 때만. 체급이 오르면 그때도
    const shown = showLevel(s.lv, s.xp).lv;
    if (lv && (shown > (s.shownLevel ?? 0) || tier)) { setLvup({ lv: shown, tier, from: s.shownLevel ?? shown - 1 }); voice(s.outfit, 'lvup', 0); }
    if (lv) s.shownLevel = Math.max(s.shownLevel ?? 0, shown);
    msgs.slice(-3).forEach((m, i) => window.setTimeout(() => { cue('mission'); toast.show(m); }, 400 + i * 500));
    saveGame(s);
  }, [mlog, g?.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // 겪은 위기와 데뷔 편 완료를 기록 목록(meta.endingsSeen)에 남긴다
  const crisisId = g?.crisis?.id;
  const debutDone = !!g?.finaleDone;
  useEffect(() => {
    const id = crisisId ?? (debutDone ? 'true' : null);
    if (id && !meta.endingsSeen.includes(id)) setMeta({ ...meta, endingsSeen: [...meta.endingsSeen, id] });
  }, [crisisId, debutDone]); // eslint-disable-line react-hooks/exhaustive-deps
  // 실제 시간: 10초마다 에너지를 채우고, 날짜가 바뀌었으면 하루를 넘기고, 끝난 레슨을 처리한다 (방송 · 합방 중엔 쉰다)
  useEffect(() => {
    if (view !== 'game') return;
    const t = window.setInterval(() => { const st = gRef.current; if (st && st.phase !== 'live' && st.phase !== 'collab') act(() => {}); }, 10000); // 에너지 · 하루 바뀜 · 레슨
    return () => clearInterval(t);
  }, [view]); // eslint-disable-line react-hooks/exhaustive-deps
  // 위기 중에는 남은 시간을 갱신하고, 시간이 다 되면 회복시킨다
  useEffect(() => {
    if (!crisisId) return;
    const t = window.setInterval(() => act(() => {}), 15000);
    return () => clearInterval(t);
  }, [crisisId]); // eslint-disable-line react-hooks/exhaustive-deps
  // 접속 출석: 다른 창(업데이트 내역 · 알림 · 레벨업 · 보고)이 모두 닫힌 뒤에 연다
  useEffect(() => {
    const st = gRef.current;
    if (!attendAfter.current || !st || view !== 'game' || st.phase === 'live') return;
    if (side || menu || report || cutin || lvup || updateNotes || gotR || pullRes || finale || collabRes || fandomOpen || st.noticeQueue.length > 0) return;
    if (st.chapter >= 2 && !st.fandomName && !st.flags.includes('fandom_asked') && st.phase === 'day') return; // 팬덤 이름 정하기가 먼저
    attendAfter.current = false;
    setSide('attend');
  });
  // 아침 주사위: 자고 일어나 첫 화면이 비면(보고 · 알림 · 다른 창 없음) 저절로 뜬다. 톡 누르면 굴러간다.
  // 닫으면 그날은 다시 띄우지 않는다 (관리자 도구로 주사위를 되돌리면 다시 뜬다)
  const autoDice = useRef('');
  useEffect(() => {
    const st = gRef.current;
    if (!st || view !== 'game' || !canDice(st) || st.phase === 'collab') return;
    const key = `${st.day}:${st.diceDay}`;
    if (autoDice.current === key) return;
    const busy = side || menu || report || cutin || lvup || updateNotes || gotR || pullRes || finale || collabRes || attendAfter.current || st.noticeQueue.length > 0
      || (st.chapter >= 2 && !st.fandomName && !st.flags.includes('fandom_asked')) || (st.finaleDone && !st.flags.includes('debut_seen'));
    const tutOk = st.tut >= TUT_DONE;
    if (busy || !tutOk) return;
    autoDice.current = key;
    setSide('dice');
  });
  // 그림 미리 받기: 지금 캐릭터 · 자주 쓰는 배경을 먼저, 나머지 캐릭터는 한가할 때 조금씩 (한꺼번에 100장 넘게 받으면 아이폰에서 화면 그림이 늦게 뜬다)
  useEffect(() => {
    const mine = g?.outfit;
    if (mine) { const portrait = new Image(); portrait.src = portraitUrl(mine); }
    PRELOAD.forEach((name) => { const image = new Image(); image.src = asset(name); });
  }, [g?.outfit]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { document.documentElement.classList.toggle('reduce', meta.settings.reduceMotion); }, [meta.settings.reduceMotion]);

  const installed = typeof window !== 'undefined' && (window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true);

  const start = (o: Parameters<typeof newGame>[0]) => {
    const s = newGame(o);
    gRef.current = s;
    saveGame(s);
    setTab('home');
    setView('game');
    setVer((v) => v + 1);
  };
  // ===== 타이틀 · 데뷔 · 바깥 화면 =====
  if (view === 'title' || (view === 'game' && !g)) {
    return (
      <div className="app">
        <Title save={g} installed={installed} reduce={reduce} soundOn={meta.settings.sound !== false}
          onContinue={() => { setView('game'); setTab('home'); }}
          onNew={() => setView('debut')}
          onEndings={() => setView('endings')}
          onSettings={() => setView('settings')}
          onInstall={() => setInstall(true)} />
        {install && <InstallGuide onClose={() => setInstall(false)} />}
      </div>
    );
  }
  if (view === 'debut') return <div className="app"><Debut onStart={start} onBack={() => setView('title')} reduce={reduce} /></div>;
  if (view === 'endings' || view === 'settings') {
    return (
      <div className="app">
        <div className="screen outer" style={{ backgroundImage: `url(${asset('bg_title')})` }}>
          <Sheet title={view === 'endings' ? '극복 기록' : '설정'} onClose={() => setView('title')}>
            {view === 'endings' ? <EndingList meta={meta} /> : (
              <SettingsScreen meta={meta} setMeta={setMeta} inGame={false} onTitle={() => setView('title')} onInstall={() => setInstall(true)}
                onWipe={() => { wipeAll(); gRef.current = null; setVer((v) => v + 1); toast.show('🗑 삭제 완료'); }} />
            )}
          </Sheet>
        </div>
        {install && <InstallGuide onClose={() => setInstall(false)} />}
        {toast.node}
      </div>
    );
  }

  const s = g!;
  // 데뷔 편(튜토리얼) 완료 연출: 한 번 보여 주고 계속 플레이
  if (s.finaleDone && !s.flags.includes('debut_seen')) {
    return <div className="app"><DebutComplete g={s} onContinue={() => act((x) => { x.flags.push('debut_seen'); })} /></div>;
  }
  if (s.phase === 'live' && s.live) {
    return (
      <div className="app">
        <LiveScreen g={s} meta={meta} setMeta={setMeta} act={act} tut={s.tut === TUT_LIVE} onTut={() => act((x) => { if (x.tut === TUT_LIVE) x.tut = 2; })}
          onFinish={() => act((x) => { finishLive(x); })} />
      </div>
    );
  }
  if (s.phase === 'collab' && s.collab) {
    return (
      <div className="app">
        {s.collab.pvp
          ? <PvpScreen g={s} act={act} reduce={reduce} onFinish={() => { let r: CollabResult | null = null; act((x) => { r = finishCollab(x); }); setCollabRes(r); }} />
          : <CollabScreen g={s} act={act} reduce={reduce} onFinish={() => { let r: CollabResult | null = null; act((x) => { r = finishCollab(x); }); setCollabRes(r); }} />}
      </div>
    );
  }
  if (finale) {
    return (
      <div className="app">
        <Finale g={s} reduce={reduce} onBack={() => setFinale(false)} onDone={() => { setFinale(false); act((x) => completeFinale(x)); }} />
      </div>
    );
  }

  const notice = report || cutin || lvup || updateNotes ? undefined : s.noticeQueue[0]; // 업데이트 내역을 먼저, 알림은 그다음
  const needFandom = !notice && !report && !cutin && s.noticeQueue.length === 0 && s.chapter >= 2 && !s.fandomName && !s.flags.includes('fandom_asked') && s.phase === 'day';
  const pickFandom = (name: string | null) => {
    act((x) => {
      if (name) x.fandomName = name;
      if (!x.flags.includes('fandom_asked')) x.flags.push('fandom_asked');
    });
    setFandomOpen(false);
    if (name) { cue('mission'); toast.show(`💜 팬덤 "${name}"`); }
  };
  const openSide = (k: SideKey) => {
    if (k === 'idle') {
      let n = 0;
      act((x) => { n = collectIdle(x); });
      if (n > 0) got({ hearts: n }, '방치 선물!'); else toast.show(`💤 조금 뒤에 다시 와요 (최대 ${RULES.idleCapHours}시간)`);
      return;
    }
    if (k === 'out') { cue('tap'); setOuting('street'); return; }
    setSide(k);
  };
  const doPullAgain = () => {
    if (!pullRes) return;
    let res: PullResult[] | null = null;
    act((x) => { res = pull(x, pullRes.n); });
    if (res) setPullRes({ res, n: pullRes.n });
  };
  const eqBg = COS_BY_ID[s.equip?.bg ?? '']?.art;
  const roomBg = eqBg && s.phase === 'studio' ? eqBg : homeBg(s.chapter, s.phase);
  const tutStep = s.tut < TUT.length ? TUT[s.tut] : null;
  // 튜토리얼 대상이 지금 화면에 없으면 숨김
  const tutVisible = tutStep && s.phase !== 'live' && s.phase !== 'recap' && !updateNotes && !side && !menu && !pullRes && !gotR && !lvup && !notice && !report && !cutin
    && (tutStep.target === 'pull1' ? tab === 'cards' : tutStep.target === 'gear-up' ? tab === 'gear' : tutStep.target === 'tab-home' ? tab !== 'home' : tutStep.target.startsWith('tab-') ? tab === 'home' : tab === 'home')
    && (tutStep.target !== 'phase' || s.phase === 'day') && (tutStep.target !== 'onair' || s.phase === 'day' || s.phase === 'studio');
  // 기능 해금 안내: 튜토리얼이 끝난 뒤, 홈이 한가할 때 하나씩
  const unlockGuide = !tutStep && tab === 'home' && !outing && (s.phase === 'day' || s.phase === 'studio') && !updateNotes && !side && !menu && !pullRes && !gotR && !lvup && !notice && !noticeResult && !report && !cutin && !s.monthReport && !dueNow(s)[0] ? nextGuide(s) : null;
  const idleExpr = s.mental < 25 ? 'sad' : s.stamina < 25 ? 'panic' : s.phase === 'night' ? 'shy' : 'neutral';
  const badges = { gear: (s.gearBag ?? []).some((p) => !pieceDone(p) && canTap(s, p.id, [0, 1, 2].find((i) => !lineFull(p, i)) ?? 0)), cards: canPull(s, 1) };

  return (
    <div className="app">
      <div className={'screen hub phase-' + s.phase + ' tab-' + tab}>
        <div className="hub-bg" style={{ backgroundImage: `url(${asset(roomBg)})` }} />
        <div className="hub-bg-shade" />
        <Hud g={s} onProfile={() => setMenu('channel')} onMyLevel={() => setMenu('mylv')} onGems={() => setMenu('gemshop')} />
        {tab === 'home' && outing && <Outing g={s} act={act} toast={toast.show} view={outing} onView={setOuting} reduce={reduce} onHome={() => setOuting(null)} onGear={() => setTab('gear')} />}
        {tab === 'home' && !outing && (
          <>
            <QuestBar g={s} act={act} got={got} />
            <TapCharacter g={s} act={act} reduce={reduce} idleExpr={idleExpr}
              onTap={() => { if (tutAt(0) && ++tutTaps.current >= 5) tutNext(0); }}
              onChest={(r) => got(r, '애교 게이지 MAX!')} />
            <SideIcons g={s} onOpen={openSide} />
            <div className="phase-dock">
              <CrisisCard g={s} act={act} toast={toast.show} />
              <PhasePanel g={s}
                onDay={(id) => { act((x) => doDayAction(x, id)); tutNext(8); }}
                onLive={(t) => { act((x) => { startLive(x, t); if (x.tut === 1) x.tut = TUT_LIVE; }); }}
                onFinale={() => setFinale(true)}
                onSetup={() => setMenu('setup')}
                onChallenge={(v) => act((x) => { x.challengeNext = v; })}
                onCollab={() => (careerStage(s) >= 1 ? setPvpOpen(true) : setCollabPick(true))}
                onEnergy={() => { const why = energyBlock(s); if (why) { cue('miss'); toast.show(why); return; } act((x) => { buyEnergy(x); }); cue('bonus'); toast.show('⚡ 에너지 가득!'); }}
                onEvening={(id, arg) => { let m = ''; act((x) => { m = doEvening(x, id, arg); }); setEveningMsg(m); }}
                msg={eveningMsg} />
            </div>
          </>
        )}
        {tab !== 'home' && <div className="ls-side-avatar" aria-hidden><Avatar frame="bust" outfit={s.outfit} expr="happy" reduce={reduce} model2={s.flags.includes('model2')} /></div>}
        {tab === 'gear' && <GearPage g={s} act={(fn, o) => { act(fn, o); tutNext(6); }} toast={toast.show} />}
        {tab === 'cards' && <GachaPage g={s} act={act} toast={toast.show} onPull={(res, n) => { setPullRes({ res, n }); tutNext(4); }} onGear={() => setTab('gear')} />}
        {tab === 'crew' && <CrewPage g={s} act={act} toast={toast.show} />}
        {tab === 'menu' && <MenuPage badge={{ book: CARD_IDS.filter((id) => storyUnread(s, id)).length, drawer: collectionClaimable(s), stage: (canConcert(s) && VENUES.some((v) => venueOpen(s, v)) ? 1 : 0) + (canFanMeet(s) ? 1 : 0) }} onOpen={(k) => {
          if (k === 'install') setInstall(true);
          else if (k === 'title') setView('title');
          else setMenu(k);
        }} />}
        <TabBar tab={tab} badges={badges} onTab={(t) => {
          setTab(t);
          if (t === 'cards') tutNext(3);
          if (t === 'gear') tutNext(5);
          if (t === 'home') tutNext(7);
        }} />
        {s.phase === 'recap' && tab === 'home' && <RecapOverlay g={s} reduce={reduce} onNext={() => act((x) => goPhase(x, 'day'))} />}
      </div>

      {pvpOpen && <PvpLobby g={s} act={act} onClose={() => setPvpOpen(false)} onNpc={() => setCollabPick(true)} />}
      {collabPick && <CollabPick g={s} act={act} onClose={() => setCollabPick(false)} />}
      {collabRes && <CollabResultModal g={s} res={collabRes} onClose={() => setCollabRes(null)} />}
      {side === 'mission' && <MissionSheet g={s} act={act} got={got} onClose={() => setSide(null)} />}
      {side === 'attend' && <AttendSheet g={s} act={act} got={got} onClose={() => setSide(null)} />}
      {side === 'dice' && <DiceSheet g={s} act={act} onClose={() => setSide(null)} />}
      {side === 'phone' && <PhoneSheet g={s} act={act} toast={toast.show} onOpen={(k) => setSide(k)} onClose={() => setSide(null)} />}
      {side === 'mail' && <MailSheet g={s} act={(fn, o) => { act(fn, o); tutNext(2); }} got={got} onClose={() => setSide(null)} />}
      {menu && (
        <Sheet title={{ gemshop: '💎 보석 상점', rank: '🏆 랭킹', agency: '🏢 소속사', town: '🏙️ 동네', mylv: '👑 내 레벨', setup: '📺 방송 세팅', channel: '내 채널', book: '추억 도감', endings: '극복 기록', settings: '설정', install: '', title: '', drawer: '보물창고', cafe: '팬카페 · SNS', closet: '꾸미기 옷장', stage: '무대', lesson: '레슨 맵' }[menu]} onClose={() => setMenu(null)}>
          {menu === 'setup' && <SetupScreen g={s} act={act} toast={toast.show} />}
          {menu === 'gemshop' && <GemShop g={s} act={act} toast={toast.show} />}
          {menu === 'rank' && <RankScreen g={s} />}
          {menu === 'agency' && <AgencyScreen g={s} act={act} toast={toast.show} />}
          {menu === 'mylv' && <MyLevelScreen g={s} act={act} toast={toast.show} />}
          {menu === 'town' && <TownScreen g={s} act={act} toast={toast.show} onWorkshop={() => { setMenu(null); setTab('gear'); }} />}
          {menu === 'channel' && <ChannelScreen g={s} onFandom={() => setFandomOpen(true)} />}
          {menu === 'book' && <CollectionScreen g={s} act={act} />}
          {menu === 'endings' && <EndingList meta={meta} />}
          {menu === 'drawer' && <TreasureScreen g={s} act={act} got={got} />}
          {menu === 'cafe' && <CafePage g={s} />}
          {menu === 'closet' && <WardrobePage g={s} act={act} />}
          {menu === 'stage' && <StageScreen g={s} act={act} toast={toast.show} />}
          {menu === 'lesson' && <LessonMap g={s} act={act} toast={toast.show} />}
          {menu === 'settings' && (
            <SettingsScreen meta={meta} setMeta={setMeta} inGame onTitle={() => { setMenu(null); setView('title'); }} onInstall={() => setInstall(true)}
              onWipe={() => { wipeAll(); gRef.current = null; setMenu(null); setView('title'); setVer((v) => v + 1); }} />
          )}
        </Sheet>
      )}
      {pullRes && <PullReveal res={pullRes.res} canAgain={canPull(s, pullRes.n)} onAgain={doPullAgain} onClose={() => setPullRes(null)} />}
      {cutin && <CutIn title={cutin.title} sub={cutin.sub} reduce={reduce} onDone={() => setCutin(null)} />}
      {notice && plainRun(s) >= 2 && (
        <Modal className="notice news">
          <h2>📰 오늘의 소식 <small>{plainRun(s)}개</small></h2>
          <ul className="news-list">{s.noticeQueue.slice(0, plainRun(s)).map((n, i) => <li key={n.id + i}>{n.speaker && <em>{n.speaker}</em>}<b>{n.title}</b><p className="pre">{n.body}</p></li>)}</ul>
          <button className="btn primary big" data-skin="btn_primary" onClick={() => { const k = plainRun(s); act((x) => { resolvePlainNotices(x, k); }); }}>모두 확인</button>
        </Modal>
      )}
      {notice && plainRun(s) < 2 && (
        <Modal className="notice">
          {notice.art && <div className="notice-art" style={{ backgroundImage: `url(${asset(notice.art)})` }} />}
          {notice.speaker && <div className="ec-speaker">{notice.speaker}</div>}
          <h2>{notice.title}</h2>
          <p className="pre clamp">{notice.body}</p>
          {notice.choices ? (
            <div className="ec-opts">
              {notice.choices.map((c, i) => (
                <button key={i} className="opt" data-skin="tile" onClick={() => { let r: string | null = null; act((x) => { r = resolveNoticeChoice(x, i); }); setNoticeResult(r); }}>
                  <span className="opt-label">{c.label}</span>
                </button>
              ))}
            </div>
          ) : (
            <button className="btn primary big" data-skin="btn_primary" onClick={() => { act((x) => { resolveNoticeChoice(x, null); }); }}>확인</button>
          )}
        </Modal>
      )}
      {!notice && noticeResult && (
        <Modal onClose={() => setNoticeResult(null)}>
          <p className="pre">{noticeResult}</p>
          <button className="btn primary big" onClick={() => setNoticeResult(null)}>확인</button>
        </Modal>
      )}
      {report && !cutin && <ReportModal {...report} onClose={() => { setReport(null); }} />}
      {!notice && !noticeResult && !report && !cutin && !updateNotes && !lvup && (s.tut ?? 99) >= 99 && s.monthReport && <MonthReportModal r={s.monthReport} onClose={() => act((x) => { x.monthReport = null; })} />}
      {!notice && !noticeResult && !report && !cutin && !updateNotes && !lvup && (s.tut ?? 99) >= 99 && !s.monthReport && s.phase === 'day' && !side && dueNow(s)[0] && <LifeEventModal g={s} p={dueNow(s)[0]} act={act} onDone={(t) => setNoticeResult(t)} />}
      {(needFandom || fandomOpen) && !noticeResult && !report && <FandomModal g={s} onPick={pickFandom} />}
      {install && <InstallGuide onClose={() => setInstall(false)} />}
      <CloudConflict />
      <UpdateBanner hidden={s.phase === 'live'} />
      {gotR && <GotPopup r={gotR.r} title={gotR.title} onClose={() => setGotR(null)} />}
      {updateNotes && <UpdateNotes list={updateNotes} onClose={() => { setUpdateNotes(null); setMeta({ ...metaRef.current, seenVersion: APP_VERSION }); }} />}
      {lvup && !cutin && <LevelUp lv={lvup.lv} from={lvup.from} tier={lvup.tier} onDone={() => setLvup(null)} />}
      {tutVisible && tutStep && <Guide target={tutStep.target} text={tutStep.text} onSkip={() => act((x) => { x.tut = TUT_DONE; })} />}
      {unlockGuide && <UnlockGuide id={unlockGuide.id} target={unlockGuide.target} text={unlockGuide.text} onDone={(id) => act((x) => markGuide(x, id))} />}
      {admin && <AdminButton onOpen={() => setAdminOpen(true)} />}
      {admin && adminOpen && <AdminPanel g={s} act={act} replace={replaceGame} toast={toast.show} onClose={() => setAdminOpen(false)} />}
      {toast.node}
    </div>
  );
}

/** 기능 해금 안내 한 장: '알겠어요'를 누르거나 가리킨 버튼을 누르면 다시 안 나온다 */
function UnlockGuide({ id, target, text, onDone }: { id: string; target: string; text: string; onDone: (id: string) => void }) {
  useEffect(() => {
    const hit = (e: Event) => { if ((e.target as Element | null)?.closest?.(`[data-tut="${target}"]`)) onDone(id); };
    document.addEventListener('click', hit, true);
    return () => document.removeEventListener('click', hit, true);
  }, [id, target]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Guide target={target} text={text} skipLabel="알겠어요" onSkip={() => onDone(id)} />;
}

/**
 * 🏠 홈 배경 = 내 방. 방송인으로 크는 만큼 방도 바뀐다 (1장 자취방 → 2~3장 장비 방 → 4장 방송방 → 5장~ 스튜디오)
 * 실제 시각이 저녁 6시 ~ 아침 6시이거나 게임이 저녁 · 밤이면 밤 그림 (모니터 불빛만 켜진 방)
 */
function homeBg(chapter: number, phase: GameState['phase']) {
  const stage = chapter >= 5 ? 4 : chapter >= 4 ? 3 : chapter >= 2 ? 2 : 1;
  const h = new Date().getHours();
  const night = phase === 'night' || phase === 'evening' || h < 6 || h >= 18;
  return `home_${stage}_${night ? 'night' : 'day'}`;
}
