import { useCallback, useEffect, useRef, useState } from 'react';
import {
  checkBadNow, completeFinale, doDayAction, doEvening, endDay, finishLive, makeSnap, newGame, resolveNoticeChoice, rewindTo,
  skipStream, startLive,
} from '../game/engine';
import { loadGame, loadMeta, loadSnaps, saveGame, saveMeta, saveSnaps, wipeAll } from '../game/store';
import type { GameState, Meta, Snapshot } from '../game/types';
import { Hud, Modal, asset, useToast } from './common';
import { LiveScreen } from './Live';
import {
  ArchiveScreen, BadEnding, ChannelScreen, DayScreen, Debut, EndingList, EveningScreen, FandomModal, Finale, InstallGuide,
  NightScreen, RecapScreen, ReportModal, SettingsScreen, StudioScreen, Title, TrueEnding,
} from './screens';

type View = 'title' | 'debut' | 'game' | 'endings' | 'settings';
type Tab = 'today' | 'channel' | 'archive' | 'settings';

const PRELOAD = [
  'avatar_gothic_neutral', 'avatar_gothic_happy', 'avatar_gothic_panic', 'avatar_gothic_sad', 'avatar_gothic_blink', 'avatar_gothic_talk',
  'avatar_tech_neutral', 'avatar_tech_happy', 'avatar_tech_panic', 'avatar_tech_sad', 'avatar_tech_blink', 'avatar_tech_talk',
  'bg_room0', 'prop_desk', 'life_day', 'life_night', 'key_title',
];

export default function App() {
  const gRef = useRef<GameState | null>(loadGame());
  const [, setVer] = useState(0);
  const [meta, setMetaState] = useState<Meta>(loadMeta);
  const metaRef = useRef(meta);
  metaRef.current = meta;
  const [snaps, setSnapsState] = useState<Snapshot[]>(loadSnaps);
  const [view, setView] = useState<View>('title');
  const [tab, setTab] = useState<Tab>('today');
  const [install, setInstall] = useState(false);
  const [noticeResult, setNoticeResult] = useState<string | null>(null);
  const [eveningMsg, setEveningMsg] = useState<string | null>(null);
  const [report, setReport] = useState<{ report: string[]; chapterUp: boolean; week: { streams: number; gained: number; peak: number } | null } | null>(null);
  const [finale, setFinale] = useState(false);
  const [fandomOpen, setFandomOpen] = useState(false);
  const toast = useToast();
  const g = gRef.current;

  const setMeta = useCallback((m: Meta) => { setMetaState(m); saveMeta(m); }, []);
  const setSnaps = (list: Snapshot[]) => { setSnapsState(list); saveSnaps(list); };

  // 상태 변경: 제자리 수정 후 다시 그리기
  const act = useCallback((fn: (s: GameState) => void, opts: { save?: boolean } = {}) => {
    const s = gRef.current;
    if (!s) return;
    fn(s);
    if (s.phase !== 'live' && !s.ending) checkBadNow(s, metaRef.current);
    if (opts.save !== false) saveGame(s);
    setVer((v) => v + 1);
  }, []);

  // 엔딩 도감 기록
  useEffect(() => {
    if (g?.ending) {
      const id = g.ending.kind === 'true' ? 'true' : g.ending.id;
      if (!meta.endingsSeen.includes(id)) setMeta({ ...meta, endingsSeen: [...meta.endingsSeen, id] });
    }
  }, [g?.ending]); // eslint-disable-line react-hooks/exhaustive-deps

  // 이미지 미리 불러오기
  useEffect(() => { PRELOAD.forEach((n) => { const i = new Image(); i.src = asset(n); }); }, []);
  useEffect(() => { document.documentElement.classList.toggle('reduce', meta.settings.reduceMotion); }, [meta.settings.reduceMotion]);

  const installed = typeof window !== 'undefined' && (window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true);

  // ---------------- 시작 ----------------
  const start = (o: Parameters<typeof newGame>[0]) => {
    const s = newGame(o);
    gRef.current = s;
    saveGame(s);
    setSnaps([makeSnap(s, 'start', '데뷔 직전 · 첫 방송 전')]);
    setTab('today');
    setView('game');
    setVer((v) => v + 1);
  };

  const rewind = (snap: Snapshot) => {
    const s = gRef.current;
    const bad = s?.ending?.kind === 'bad' ? s.ending.id : null;
    const ns = rewindTo(snap);
    gRef.current = ns;
    saveGame(ns);
    setMeta({ ...meta, rewinds: meta.rewinds + 1, immune: bad && !meta.immune.includes(bad) ? [...meta.immune, bad] : meta.immune });
    setSnaps(snaps.filter((x) => x.createdAt <= snap.createdAt));
    setTab('today');
    setReport(null);
    setEveningMsg(null);
    setVer((v) => v + 1);
    toast.show(`${snap.label}(으)로 돌아왔다. 이번엔 다를 거야.`);
  };

  const sleep = () => {
    const s = gRef.current!;
    const weekEnd = s.day % 7 === 0;
    const weekLogs = s.logs.filter((l) => l.day > s.day - 7);
    const week = weekEnd ? { streams: weekLogs.filter((l) => l.topic).length, gained: weekLogs.reduce((a, l) => a + l.newFollowers, 0), peak: Math.max(0, ...weekLogs.map((l) => l.peak)) } : null;
    let res: ReturnType<typeof endDay> | null = null;
    act((x) => { res = endDay(x, metaRef.current); });
    const r = res as ReturnType<typeof endDay> | null;
    if (r?.snapshot) setSnaps([...loadSnaps(), r.snapshot]);
    if (r && !gRef.current?.ending) setReport({ report: r.report, chapterUp: r.chapterUp, week });
    setEveningMsg(null);
  };

  // ---------------- 화면 ----------------
  if (view === 'title' || (view === 'game' && !g)) {
    return (
      <div className="app">
        <Title
          save={g}
          installed={installed}
          onContinue={() => { setView('game'); setTab('today'); }}
          onNew={() => setView('debut')}
          onEndings={() => setView('endings')}
          onSettings={() => setView('settings')}
          onInstall={() => setInstall(true)}
        />
        {install && <InstallGuide onClose={() => setInstall(false)} />}
      </div>
    );
  }
  if (view === 'debut') return <div className="app"><Debut onStart={start} onBack={() => setView('title')} /></div>;
  if (view === 'endings' || view === 'settings') {
    return (
      <div className="app">
        <div className="screen">
          <div className="topbar"><button className="btn small" onClick={() => setView('title')}>← 타이틀</button><b>{view === 'endings' ? '엔딩 도감' : '설정'}</b></div>
          <div className="scroll-area">
            {view === 'endings' ? <div className="phase scroll-pad"><EndingList meta={meta} /></div> : (
              <SettingsScreen meta={meta} setMeta={setMeta} snaps={snaps} inGame={false} onTitle={() => setView('title')} onInstall={() => setInstall(true)}
                onWipe={() => { wipeAll(); gRef.current = null; setSnapsState([]); setVer((v) => v + 1); toast.show('진행 데이터를 지웠다.'); }} />
            )}
          </div>
        </div>
        {install && <InstallGuide onClose={() => setInstall(false)} />}
        {toast.node}
      </div>
    );
  }

  const s = g!;
  // 엔딩
  if (s.ending?.kind === 'bad') {
    return <div className="app"><BadEnding g={s} id={s.ending.id} snaps={snaps} onRewind={rewind} onTitle={() => setView('title')} />{toast.node}</div>;
  }
  if (s.ending?.kind === 'true') {
    return <div className="app"><TrueEnding g={s} meta={meta} onTitle={() => setView('title')} /></div>;
  }
  // 라이브는 전체 화면
  if (s.phase === 'live' && s.live) {
    return (
      <div className="app">
        <LiveScreen g={s} meta={meta} setMeta={setMeta} act={act}
          onFinish={() => act((x) => { finishLive(x); checkBadNow(x, metaRef.current); })} />
      </div>
    );
  }
  if (finale) {
    return (
      <div className="app">
        <div className="screen"><div className="scroll-area">
          <Finale g={s} reduce={meta.settings.reduceMotion} onBack={() => setFinale(false)} onDone={() => { setFinale(false); act((x) => completeFinale(x)); }} />
        </div></div>
      </div>
    );
  }

  const notice = report ? undefined : s.noticeQueue[0];
  const needFandom = !notice && !report && s.noticeQueue.length === 0 && s.chapter >= 2 && !s.fandomName && !s.flags.includes('fandom_asked') && s.phase === 'day';

  let body: React.ReactNode = null;
  if (tab === 'today') {
    if (s.phase === 'day') body = <DayScreen g={s} onAction={(id) => act((x) => doDayAction(x, id))} />;
    else if (s.phase === 'studio') body = <StudioScreen key={s.day} g={s} reduce={meta.settings.reduceMotion} onLive={(t) => act((x) => startLive(x, t))} onSkip={() => act((x) => skipStream(x))} onFinale={() => setFinale(true)} />;
    else if (s.phase === 'recap') body = <RecapScreen g={s} onNext={() => act((x) => { x.phase = 'evening'; })} />;
    else if (s.phase === 'evening') body = <EveningScreen key={s.day} g={s} onDo={(id, arg) => { let m = ''; act((x) => { m = doEvening(x, id, arg); }); setEveningMsg(m); }} />;
    else if (s.phase === 'night') body = <NightScreen g={s} msg={eveningMsg} onSleep={sleep} />;
  } else if (tab === 'channel') body = <ChannelScreen g={s} onFandom={() => setFandomOpen(true)} />;
  else if (tab === 'archive') body = <ArchiveScreen g={s} meta={meta} />;
  else body = <SettingsScreen meta={meta} setMeta={setMeta} snaps={snaps} inGame onTitle={() => setView('title')} onInstall={() => setInstall(true)}
    onWipe={() => { wipeAll(); gRef.current = null; setSnapsState([]); setView('title'); setVer((v) => v + 1); }} />;

  const pickFandom = (name: string | null) => {
    act((x) => {
      if (name) x.fandomName = name;
      if (!x.flags.includes('fandom_asked')) x.flags.push('fandom_asked');
    });
    setFandomOpen(false);
    if (name) toast.show(`팬덤 이름이 "${name}"(으)로 정해졌다!`);
  };

  return (
    <div className="app">
      <div className="screen hub">
        <Hud g={s} />
        <div className="scroll-area" key={tab + s.phase}>{body}</div>
        <nav className="bottom-nav">
          {([['today', '오늘', '☀'], ['channel', '채널', '✦'], ['archive', '기록', '❖'], ['settings', '설정', '⚙']] as const).map(([k, l, i]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
              <span>{i}</span>{l}
            </button>
          ))}
        </nav>
      </div>

      {notice && (
        <Modal className="notice">
          {notice.art && <div className="notice-art" style={{ backgroundImage: `url(${asset(notice.art)})` }} />}
          {notice.speaker && <div className="ec-speaker">{notice.speaker}</div>}
          <h2>{notice.title}</h2>
          <p className="pre">{notice.body}</p>
          {notice.choices ? (
            <div className="ec-opts">
              {notice.choices.map((c, i) => (
                <button key={i} className="opt" onClick={() => { let r: string | null = null; act((x) => { r = resolveNoticeChoice(x, i); }); setNoticeResult(r); }}>
                  <span className="opt-label">{c.label}</span>
                  {c.hint && <span className="opt-hint">{c.hint}</span>}
                </button>
              ))}
            </div>
          ) : (
            <button className="btn primary big" onClick={() => act((x) => { resolveNoticeChoice(x, null); })}>확인</button>
          )}
        </Modal>
      )}
      {!notice && noticeResult && (
        <Modal onClose={() => setNoticeResult(null)}>
          <p className="pre">{noticeResult}</p>
          <button className="btn primary big" onClick={() => setNoticeResult(null)}>확인</button>
        </Modal>
      )}
      {report && <ReportModal {...report} onClose={() => setReport(null)} />}
      {(needFandom || fandomOpen) && !noticeResult && <FandomModal g={s} onPick={pickFandom} />}
      {install && <InstallGuide onClose={() => setInstall(false)} />}
      {toast.node}
    </div>
  );
}
