import { useCallback, useEffect, useRef, useState } from 'react';
import {
  checkBadNow, completeFinale, doDayAction, doEvening, endDay, finishLive, makeSnap, newGame, resolveNoticeChoice, rewindTo,
  skipStream, startLive,
} from '../game/engine';
import { CHARACTERS } from '../game/chars';
import { CHAPTERS } from '../game/data';
import { loadGame, loadMeta, loadSnaps, saveGame, saveMeta, saveSnaps, wipeAll } from '../game/store';
import type { GameState, Meta, Snapshot } from '../game/types';
import { Hud, Modal, asset, useToast } from './common';
import { LiveScreen } from './Live';
import {
  BadEnding, ChannelScreen, CollectionScreen, CutIn, DayScreen, Debut, EndingList, EveningScreen, FandomModal, Finale, InstallGuide,
  NightScreen, RecapScreen, ReportModal, SettingsScreen, StudioScreen, Title, TrueEnding,
} from './screens';
import { playBgm, setSoundEnabled, sfx, unlockAudio } from './sound';

type View = 'title' | 'debut' | 'game' | 'endings' | 'settings';
type Tab = 'today' | 'channel' | 'collect' | 'settings';

const PRELOAD = [
  ...CHARACTERS.flatMap((c) => ['neutral', 'happy', 'panic', 'sad', 'blink', 'talk'].map((e) => `avatar_${c.id}_${e}`)),
  'bg_room0', 'prop_desk', 'life_day', 'life_night',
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
  const [cutin, setCutin] = useState<{ title: string; sub?: string } | null>(null);
  const [finale, setFinale] = useState(false);
  const [fandomOpen, setFandomOpen] = useState(false);
  const toast = useToast();
  const g = gRef.current;

  const setMeta = useCallback((m: Meta) => { setMetaState(m); saveMeta(m); }, []);
  const setSnaps = (list: Snapshot[]) => { setSnapsState(list); saveSnaps(list); };

  const act = useCallback((fn: (s: GameState) => void, opts: { save?: boolean } = {}) => {
    const s = gRef.current;
    if (!s) return;
    fn(s);
    if (s.phase !== 'live' && !s.ending) checkBadNow(s, metaRef.current);
    if (opts.save !== false) saveGame(s);
    setVer((v) => v + 1);
  }, []);

  // 사운드: 첫 터치에서 잠금 해제
  useEffect(() => {
    const h = () => unlockAudio();
    window.addEventListener('pointerdown', h, { once: true });
    return () => window.removeEventListener('pointerdown', h);
  }, []);
  useEffect(() => { setSoundEnabled(meta.settings.sound); }, [meta.settings.sound]);
  // BGM
  const bgm = !g || view !== 'game' ? 'room' : g.ending?.kind === 'true' || finale ? 'finale' : g.ending ? '' : g.phase === 'live' ? 'live' : 'room';
  useEffect(() => { playBgm(bgm as 'room'); }, [bgm]);

  // 미션 완료 알림
  const mlog = g?.missionLog?.length ?? 0;
  useEffect(() => {
    const s = gRef.current;
    if (!s?.missionLog?.length || s.phase === 'live') return;
    const list = s.missionLog.splice(0);
    list.forEach((m, i) => window.setTimeout(() => { sfx.mission(); toast.show(m); }, i * 500));
    saveGame(s);
  }, [mlog, g?.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (g?.ending) {
      const id = g.ending.kind === 'true' ? 'true' : g.ending.id;
      if (!meta.endingsSeen.includes(id)) setMeta({ ...meta, endingsSeen: [...meta.endingsSeen, id] });
    }
  }, [g?.ending]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { PRELOAD.forEach((n) => { const i = new Image(); i.src = asset(n); }); }, []);
  useEffect(() => { document.documentElement.classList.toggle('reduce', meta.settings.reduceMotion); }, [meta.settings.reduceMotion]);

  const installed = typeof window !== 'undefined' && (window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true);

  const start = (o: Parameters<typeof newGame>[0]) => {
    const s = newGame(o);
    gRef.current = s;
    saveGame(s);
    setSnaps([makeSnap(s, 'start', '데뷔 직전')]);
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
    toast.show(`⏪ ${snap.label}`);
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
    if (r && !gRef.current?.ending) {
      setReport({ report: r.report, chapterUp: r.chapterUp, week });
      if (r.chapterUp) {
        const c = CHAPTERS[gRef.current!.chapter - 1];
        setCutin({ title: `${c.no}장 · ${c.title}`, sub: c.sub });
      }
    }
    setEveningMsg(null);
  };

  if (view === 'title' || (view === 'game' && !g)) {
    return (
      <div className="app">
        <Title save={g} installed={installed}
          onContinue={() => { setView('game'); setTab('today'); }}
          onNew={() => setView('debut')}
          onEndings={() => setView('endings')}
          onSettings={() => setView('settings')}
          onInstall={() => setInstall(true)} />
        {install && <InstallGuide onClose={() => setInstall(false)} />}
      </div>
    );
  }
  if (view === 'debut') return <div className="app"><Debut onStart={start} onBack={() => setView('title')} /></div>;
  if (view === 'endings' || view === 'settings') {
    return (
      <div className="app">
        <div className="screen">
          <div className="topbar"><button className="btn small ghost" onClick={() => setView('title')}>←</button><b>{view === 'endings' ? '🏆 엔딩' : '⚙ 설정'}</b></div>
          <div className="scroll-area">
            {view === 'endings' ? <div className="phase scroll-pad"><EndingList meta={meta} /></div> : (
              <SettingsScreen meta={meta} setMeta={setMeta} snaps={snaps} inGame={false} onTitle={() => setView('title')} onInstall={() => setInstall(true)}
                onWipe={() => { wipeAll(); gRef.current = null; setSnapsState([]); setVer((v) => v + 1); toast.show('🗑 삭제 완료'); }} />
            )}
          </div>
        </div>
        {install && <InstallGuide onClose={() => setInstall(false)} />}
        {toast.node}
      </div>
    );
  }

  const s = g!;
  if (s.ending?.kind === 'bad') {
    return <div className="app"><BadEnding g={s} id={s.ending.id} snaps={snaps} onRewind={rewind} onTitle={() => setView('title')} />{toast.node}</div>;
  }
  if (s.ending?.kind === 'true') {
    return <div className="app"><TrueEnding g={s} meta={meta} onTitle={() => setView('title')} /></div>;
  }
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

  const notice = report || cutin ? undefined : s.noticeQueue[0];
  const needFandom = !notice && !report && !cutin && s.noticeQueue.length === 0 && s.chapter >= 2 && !s.fandomName && !s.flags.includes('fandom_asked') && s.phase === 'day';
  const reduce = meta.settings.reduceMotion;
  let body: React.ReactNode = null;
  if (tab === 'today') {
    if (s.phase === 'day') body = <DayScreen g={s} onAction={(id) => act((x) => doDayAction(x, id))} />;
    else if (s.phase === 'studio') body = <StudioScreen key={s.day} g={s} reduce={reduce} onLive={(t) => act((x) => startLive(x, t))} onSkip={() => act((x) => skipStream(x))} onFinale={() => setFinale(true)} onChallenge={(v) => act((x) => { x.challengeNext = v; })} />;
    else if (s.phase === 'recap') body = <RecapScreen g={s} reduce={reduce} onNext={() => act((x) => { x.phase = 'evening'; })} />;
    else if (s.phase === 'evening') body = <EveningScreen key={s.day} g={s} onDo={(id, arg) => { let m = ''; act((x) => { m = doEvening(x, id, arg); }); setEveningMsg(m); }} />;
    else if (s.phase === 'night') body = <NightScreen g={s} msg={eveningMsg} onSleep={sleep} />;
  } else if (tab === 'channel') body = <ChannelScreen g={s} onFandom={() => setFandomOpen(true)} />;
  else if (tab === 'collect') body = <CollectionScreen g={s} meta={meta} />;
  else body = <SettingsScreen meta={meta} setMeta={setMeta} snaps={snaps} inGame onTitle={() => setView('title')} onInstall={() => setInstall(true)}
    onWipe={() => { wipeAll(); gRef.current = null; setSnapsState([]); setView('title'); setVer((v) => v + 1); }} />;

  const pickFandom = (name: string | null) => {
    act((x) => {
      if (name) x.fandomName = name;
      if (!x.flags.includes('fandom_asked')) x.flags.push('fandom_asked');
    });
    setFandomOpen(false);
    if (name) { sfx.mission(); toast.show(`💜 팬덤 "${name}"`); }
  };

  return (
    <div className="app">
      <div className="screen hub">
        <Hud g={s} />
        <div className="scroll-area" key={tab + s.phase}>{body}</div>
        <nav className="bottom-nav">
          {([['today', '오늘', '☀️'], ['channel', '채널', '📈'], ['collect', '도감', '💌'], ['settings', '설정', '⚙️']] as const).map(([k, l, i]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => { sfx.tap(); setTab(k); }}>
              <span>{i}</span>{l}
            </button>
          ))}
        </nav>
      </div>
      {cutin && <CutIn title={cutin.title} sub={cutin.sub} reduce={reduce} onDone={() => setCutin(null)} />}
      {notice && (
        <Modal className="notice">
          {notice.art && <div className="notice-art" style={{ backgroundImage: `url(${asset(notice.art)})` }} />}
          {notice.speaker && <div className="ec-speaker">{notice.speaker}</div>}
          <h2>{notice.title}</h2>
          <p className="pre clamp">{notice.body}</p>
          {notice.choices ? (
            <div className="ec-opts">
              {notice.choices.map((c, i) => (
                <button key={i} className="opt" onClick={() => { sfx.tap(); let r: string | null = null; act((x) => { r = resolveNoticeChoice(x, i); }); setNoticeResult(r); }}>
                  <span className="opt-label">{c.label}</span>
                </button>
              ))}
            </div>
          ) : (
            <button className="btn primary big" onClick={() => { sfx.tap(); act((x) => { resolveNoticeChoice(x, null); }); }}>확인</button>
          )}
        </Modal>
      )}
      {!notice && noticeResult && (
        <Modal onClose={() => setNoticeResult(null)}>
          <p className="pre">{noticeResult}</p>
          <button className="btn primary big" onClick={() => setNoticeResult(null)}>확인</button>
        </Modal>
      )}
      {report && !cutin && <ReportModal {...report} onClose={() => { sfx.tap(); setReport(null); }} />}
      {(needFandom || fandomOpen) && !noticeResult && <FandomModal g={s} onPick={pickFandom} />}
      {install && <InstallGuide onClose={() => setInstall(false)} />}
      {toast.node}
    </div>
  );
}
