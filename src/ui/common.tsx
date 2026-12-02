import './portraits.css';
import portraitCrops from '../data/portraitCrops.json';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { SKILL_LABEL } from '../game/data';
import type { Expr, Outfit, Pose, Reward, StatDelta } from '../game/types';

export const asset = (n: string) => `${import.meta.env.BASE_URL}assets/${n}.webp${/^avatar_(ian|sera)_/.test(n) ? '?fit=2' : ''}`;
export const won = (n: number) => `₩${Math.round(n).toLocaleString('ko-KR')}`;
export const num = (n: number) => Math.round(n).toLocaleString('ko-KR');
// 짧은 숫자 (1.2만, 3.4억)
export const short = (n: number) => {
  const a = Math.abs(n);
  const sg = n < 0 ? '-' : '';
  if (a >= 1e8) return sg + (a / 1e8).toFixed(a >= 1e9 ? 0 : 1) + '억';
  if (a >= 1e4) return sg + (a / 1e4).toFixed(a >= 1e5 ? 0 : 1) + '만';
  return sg + Math.round(a).toLocaleString('ko-KR');
};

// ===== 아이콘 (그림 우선, 없으면 이모지) =====
export function Ico({ n, e, className }: { n?: string; e?: string; className?: string }) {
  return (
    <span className={'ico ' + (className ?? '')}>
      {n ? <img src={asset(n)} alt="" draggable={false} /> : <i>{e}</i>}
    </span>
  );
}

// ===== 보상 표시 =====
export const REWARD_ICON: Record<keyof Reward, { n?: string; e?: string }> = {
  tickets: { n: 'ic_ticket' }, stars: { n: 'ic_star' }, hearts: { n: 'ic_heart' }, p: { n: 'ic_star' }, xp: { e: 'EXP' }, money: { e: '💰' }, shards: { n: 'cur_shard' }, gems: { n: 'cur_gem' }, coupons: { n: 'cur_coupon' },
};
export function RewardRow({ r, big }: { r: Reward; big?: boolean }) {
  const keys = (Object.keys(r) as (keyof Reward)[]).filter((k) => r[k]);
  return (
    <span className={'rw-row' + (big ? ' big' : '')}>
      {keys.map((k) => (
        <span key={k} className="rw">
          <Ico {...REWARD_ICON[k]} />
          <b>{k === 'money' ? short(r[k]!) : num(r[k]!)}</b>
        </span>
      ))}
    </span>
  );
}

// ===== 효과 칩 =====
export function deltaChips(d?: StatDelta): { text: string; good: boolean }[] {
  if (!d) return [];
  const out: { text: string; good: boolean }[] = [];
  const sign = (v: number) => (v > 0 ? `+${v}` : `−${Math.abs(v)}`);
  if (d.stamina) out.push({ text: `⚡${sign(d.stamina)}`, good: d.stamina > 0 });
  if (d.mental) out.push({ text: `💜${sign(d.mental)}`, good: d.mental > 0 });
  if (d.life) out.push({ text: `🏠${sign(d.life)}`, good: d.life > 0 });
  if (d.money) out.push({ text: `💰${d.money > 0 ? '+' : '−'}${Math.round(Math.abs(d.money) / 1000)}k`, good: d.money > 0 });
  if (d.p) out.push({ text: `⭐${sign(d.p)}`, good: d.p > 0 });
  if (d.followers) out.push({ text: `👥${sign(d.followers)}`, good: d.followers > 0 });
  if (d.controversy) out.push({ text: `🔥${sign(d.controversy)}`, good: d.controversy < 0 });
  if (d.exp) for (const [k, v] of Object.entries(d.exp)) if (v) out.push({ text: `${SKILL_LABEL[k as 'talk']}${sign(v)}`, good: v > 0 });
  return out;
}
export function Chips({ d, max = 4 }: { d?: StatDelta; max?: number }) {
  const c = deltaChips(d).slice(0, max);
  if (!c.length) return null;
  return (
    <div className="chips">
      {c.map((x, i) => (
        <span key={i} className={'chip ' + (x.good ? 'good' : 'bad')}>{x.text}</span>
      ))}
    </div>
  );
}

// ===== 숫자 카운트업 =====
export function CountUp({ value, dur = 700, fmt = num }: { value: number; dur?: number; fmt?: (n: number) => string }) {
  const [v, setV] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const a = from.current;
    if (a === value) return;
    const t0 = performance.now();
    let raf = 0;
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      setV(a + (value - a) * e);
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); from.current = value; };
  }, [value, dur]);
  return <>{fmt(v)}</>;
}

// ===== 게이지 =====
export function Gauge({ icon, value, kind }: { icon: string; value: number; kind: string }) {
  const danger = value <= 20;
  return (
    <div className={'gauge ' + kind + (danger ? ' danger' : '')} aria-label={`${kind} ${value}`}>
      <span className="g-ic">{icon}</span>
      <div className="gauge-bar">
        <i style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
      </div>
      <b>{Math.round(value)}</b>
    </div>
  );
}

// ===== 아바타 (표정 10종 · 포즈 3종 · 깜빡임 · 말하기 · 모션) =====
const FACES = ['neutral', 'happy', 'panic', 'sad', 'blink', 'talk', 'wink', 'pout', 'shy', 'laugh'] as const;
const POSES: Pose[] = ['sing', 'aegyo', 'cheer'];
export const AVATAR_FRAMES = [...FACES, ...POSES];
// 남성 캐릭터는 표정 8장만 제작 → 나머지는 가까운 표정으로 대체
const MALE_IDS = ['duke', 'butler', 'undine'];
const MALE_ALIAS: Record<string, string> = { blink: 'neutral', talk: 'laugh', pout: 'sad', aegyo: 'wink', cheer: 'laugh' };
export const LOOKS: Record<string, string> = {};
export function setLooks(m: Record<string, string>) { Object.keys(LOOKS).forEach((k) => delete LOOKS[k]); Object.assign(LOOKS, m); }
const HAPPY_SET = ['happy', 'wink', 'laugh', 'cheer', 'aegyo', 'sing', 'heart'];
export function avatarFile(outfit: string, e: string) {
  const lk = LOOKS[outfit];
  if (lk) return `avatar_${outfit}_${lk}_${HAPPY_SET.includes(e) ? 'happy' : 'neutral'}`;
  if (outfit === 'sera' || outfit === 'ian') {
    const alternate: Record<string, string> = { blink: 'neutral', talk: 'happy', pout: 'sad', cheer: 'happy', aegyo: 'wink', sing: 'happy' };
    return `avatar_${outfit}_${alternate[e] ?? e}`;
  }
  return `avatar_${outfit}_${MALE_IDS.includes(outfit) ? MALE_ALIAS[e] ?? e : e}`;
}
const HEAD_SCALE: Record<string, number> = { luna: .86, momo: .88, mint: .84, duke: .82, butler: .72, undine: .83, sera: .83, ian: .73 };
export function WearFigure({ outfit, body, hair, pin, thumbnail }: {
  outfit: string; body?: string; hair?: string; pin?: string; thumbnail?: 'hair' | 'body' | 'look';
}) {
  const scale = HEAD_SCALE[outfit] ?? 1;
  const transform = `translate(240 ${outfit === 'ian' ? 249 : 237}) scale(${scale}) translate(-240 -237)`;
  const viewBox = thumbnail === 'hair' ? '86 0 308 332' : thumbnail === 'body' ? '40 135 400 465' : '0 0 480 600';
  return <svg className={thumbnail ? 'cthumb' : 'wear-figure'} viewBox={viewBox} preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    <image href={asset(body ?? `wear/${outfit}_body_0`)} width="480" height="600" />
    <image href={asset(hair ?? `wear/${outfit}_hair_0`)} width="480" height="600" transform={transform} />
    {pin && <image href={asset(pin)} width="480" height="600" />}
  </svg>;
}
export const portraitUrl = (char: string, paired = false) =>
  `${import.meta.env.BASE_URL}assets/portraits/${char}${paired ? '' : '-base'}.png`;

// ===== 캐릭터 구도: 얼굴 위주(face) · 허리까지 상반신(bust) · 허벅지까지(thigh) =====
// 그림마다 머리 꼭대기 · 발끝 · 얼굴 가운데를 미리 재 둔 값(src/data/portraitCrops.json, scripts/portraits/crops.py)으로 자른다.
// 두 표정이 한 장인 그림은 왼쪽(평소) · 오른쪽(웃음) 반쪽을 따로 쓴다.
export type Frame = 'face' | 'bust' | 'thigh';
/** 구도별: 위에서부터 키의 몇 %까지 · 가로/세로 비 · 가로 가운데 기준 */
const FRAME: Record<Frame, { h: number; aspect: number; x: 'head' | 'mix' | 'body' }> = {
  face: { h: 0.25, aspect: 0.95, x: 'head' },
  bust: { h: 0.47, aspect: 0.78, x: 'mix' },
  thigh: { h: 0.72, aspect: 0.6, x: 'body' },
};
type Crop = { w: number; h: number; top: number; bottom: number; headX: number; bodyX: number };
const CROPS = portraitCrops as Record<string, Crop>;
/** 그림 주소와 구도 키: 기본 전신(-base) · 신의상(두 표정, 반쪽 0/1) */
export function portraitSrc(char: string, opts: { sheet?: string; reaction?: boolean; alternate?: boolean } = {}) {
  const paired = !!(opts.sheet || opts.reaction);
  const file = opts.sheet ?? (paired ? `${char}.png` : `${char}-base.png`);
  return { url: `${import.meta.env.BASE_URL}assets/portraits/${file}`, key: paired ? `${file}#${opts.alternate ? 1 : 0}` : file, half: paired ? (opts.alternate ? 1 : 0) : -1 };
}
export function Portrait({ char, sheet, reaction, alternate = false, frame = 'thigh', className, locked }: {
  char: string; sheet?: string; reaction?: boolean; alternate?: boolean; frame?: Frame; className?: string; locked?: boolean;
}) {
  const { url, key, half } = portraitSrc(char, { sheet, reaction, alternate });
  const c = CROPS[key];
  const style = locked ? { filter: 'brightness(0)' } : undefined;
  if (!c) return <img className={className} src={url} alt="" draggable={false} style={style} />; // 아직 재지 않은 그림은 통째로
  const f = FRAME[frame], H = (c.bottom - c.top) * c.h, top = c.top * c.h;
  const ch = (f.h + 0.015) * H, cw = ch * f.aspect;
  const cx = (f.x === 'head' ? c.headX : f.x === 'body' ? c.bodyX : (c.headX + c.bodyX) / 2) * c.w;
  return <svg className={className} viewBox={`${cx - cw / 2} ${top - 0.015 * H} ${cw} ${ch}`} preserveAspectRatio="xMidYMax meet" aria-hidden="true" style={style}>
    <svg width={c.w} height={c.h} overflow="hidden">
      <image href={url} x={half > 0 ? -c.w : 0} width={half >= 0 ? c.w * 2 : c.w} height={c.h} />
    </svg>
  </svg>;
}
/** 신의상 썸네일 (뽑기 · 옷장 · 성장): 허벅지까지 */
export function ReactionPortrait({ char, sheet, alternate = false, thumb = false, locked = false, frame = 'thigh' }: {
  char: string; sheet?: string; alternate?: boolean; thumb?: boolean; locked?: boolean; frame?: Frame;
}) {
  return <Portrait char={char} sheet={sheet} reaction alternate={alternate} frame={frame} className={thumb ? 'cthumb' : 'reaction-portrait'} locked={locked} />;
}

export function Avatar({ outfit, expr, pose, reduce, className, model2, motion, onTap, previewHanbok, frame = 'thigh', sheet }: {
  outfit: Outfit; expr: Expr; pose?: Pose | null; talking?: boolean; reduce?: boolean; className?: string; model2?: boolean; motion?: string;
  previewHanbok?: boolean;
  /** 두 표정 그림을 바꿔 끼우기 (예: tired/<캐릭터>.webp 꾀죄죄) */
  sheet?: string;
  /** 구도: 얼굴 위주 · 허리까지 상반신 · 허벅지까지 (기본) */
  frame?: Frame;
  onTap?: (e: React.PointerEvent) => void;
}) {
  const show = pose ?? expr;
  const reaction = !previewHanbok && (!!sheet || LOOKS[outfit] === 'reaction');
  return (
    <div className={'avatar full-portrait ' + (className ?? '') + (reduce ? '' : ' breathe') + (model2 ? ' model2' : '')} onPointerDown={onTap}>
      <div className={'avatar-motion ' + (reduce ? '' : motion ?? '')}>
        {previewHanbok ? <WearFigure outfit={outfit} body={`wear/${outfit}_body_5`} hair={`wear/${outfit}_hair_5`} pin={`wear/${outfit}_pin_5`} /> :
          <Portrait char={outfit} sheet={sheet ?? (reaction ? LOOKS['sheet_' + outfit] : undefined)} reaction={reaction} frame={frame} className="reaction-portrait"
            alternate={reaction && ['shy','panic','pout','sad','heart','happy','laugh','aegyo'].includes(show)} />}
      </div>
      {!reduce && expr === 'heart' && <span className="emote e-heart">💖</span>}
      {!reduce && (expr === 'happy' || expr === 'laugh') && !pose && <span className="emote e-spark">✨</span>}
      {!reduce && expr === 'panic' && <span className="emote e-sweat">💦</span>}
      {!reduce && expr === 'sad' && <span className="emote e-sad">💧</span>}
      {!reduce && expr === 'shy' && <span className="emote e-blush">///</span>}
      {!reduce && expr === 'pout' && <span className="emote e-anger">💢</span>}
      {!reduce && pose === 'sing' && <span className="emote e-note">♪</span>}
      {!reduce && pose === 'aegyo' && <span className="emote e-heart">💕</span>}
    </div>
  );
}

// ===== 모달 (가운데) · 시트 (아래에서 올라옴) =====
export function Modal({ children, onClose, className }: { children: ReactNode; onClose?: () => void; className?: string }) {
  return (
    <div className="modal-back" onClick={onClose}>
      <div className={'modal ' + (className ?? '')} onClick={(e) => e.stopPropagation()} role="dialog">
        {children}
      </div>
    </div>
  );
}
export function Sheet({ title, icon, onClose, children, className, art }: {
  title: string; icon?: ReactNode; onClose: () => void; children: ReactNode; className?: string; art?: string;
}) {
  return (
    <div className="sheet-back" onClick={onClose}>
      <div className={'sheet ' + (className ?? '')} onClick={(e) => e.stopPropagation()} role="dialog" data-skin="panel">
        {art && <img className="sheet-art" src={asset(art)} alt="" draggable={false} />}
        <div className="sheet-ribbon" data-skin="modal_ribbon">{icon}<b>{title}</b></div>
        <button className="x-btn" onClick={onClose} aria-label="닫기" data-skin="btn_close"><span className="ico"><i>✕</i></span></button>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}

// ===== 토스트 =====
export function useToast() {
  const [list, setList] = useState<{ id: number; msg: string }[]>([]);
  const idRef = useRef(1);
  const show = (m: string) => {
    const id = idRef.current++;
    setList((l) => [...l.slice(-2), { id, msg: m }]);
    window.setTimeout(() => setList((l) => l.filter((x) => x.id !== id)), 2600);
  };
  const node = list.length ? (
    <div className="toasts">{list.map((t) => <div key={t.id} className="toast">{t.msg}</div>)}</div>
  ) : null;
  return { show, node };
}

export function Art({ name, className, children }: { name: string; className?: string; children?: ReactNode }) {
  return (
    <div className={'art ' + (className ?? '')} style={{ backgroundImage: `url(${asset(name)})` }}>
      {children}
    </div>
  );
}

// ===== 컨페티 =====
export function Confetti({ n = 36 }: { n?: number }) {
  const cols = ['#FF6FA8', '#9B7FE0', '#2EC4A6', '#FFD166', '#7CC6FF'];
  return (
    <div className="confetti" aria-hidden>
      {Array.from({ length: n }, (_, i) => (
        <i key={i} style={{ left: `${(i * 97) % 100}%`, background: cols[i % cols.length], animationDelay: `${(i % 12) * 0.07}s`, ['--r' as string]: `${(i * 37) % 360}deg` }} />
      ))}
    </div>
  );
}

// ===== 반짝이 배경 =====
export function Sparkles({ n = 14 }: { n?: number }) {
  return (
    <div className="sparkles2" aria-hidden>
      {Array.from({ length: n }, (_, i) => (
        <i key={i} style={{ left: `${(i * 61) % 100}%`, top: `${(i * 37) % 90}%`, animationDelay: `${(i % 7) * 0.45}s`, fontSize: `${10 + (i % 4) * 5}px` }}>{i % 3 ? '✦' : '♡'}</i>
      ))}
    </div>
  );
}

// ===== 파티클 (탭 위치에서 튀는 하트·숫자) =====
export interface Particle { id: number; x: number; y: number; text: string; kind: string }
export function useParticles(max = 24) {
  const [list, setList] = useState<Particle[]>([]);
  const id = useRef(1);
  const emit = (x: number, y: number, text: string, kind = 'heart', life = 900) => {
    const p = { id: id.current++, x, y, text, kind };
    setList((l) => [...l.slice(-max), p]);
    window.setTimeout(() => setList((l) => l.filter((q) => q.id !== p.id)), life);
  };
  const node = (
    <div className="particles" aria-hidden>
      {list.map((p) => (
        <span key={p.id} className={'pt pt-' + p.kind} style={{ left: p.x, top: p.y, ['--dx' as string]: `${((p.id * 53) % 80) - 40}px` }}>{p.text}</span>
      ))}
    </div>
  );
  return { emit, node };
}
/** 아이돌 무대 연출: 스포트라이트, 바닥 조명, 응원봉 */
export function StageFX({ hot = false, color = '#ff6fa8' }: { hot?: boolean; color?: string }) {
  return (
    <div className={'stagefx' + (hot ? ' hot' : '')} style={{ ['--sc' as string]: color }} aria-hidden>
      <i className="beam b1" /><i className="beam b2" /><i className="beam b3" /><i className="beam b4" />
      <div className="stage-floor" />
      <div className="sticks">{Array.from({ length: 16 }).map((_, i) => <b key={i} style={{ left: `${i * 6.4}%`, animationDelay: `${(i % 5) * 0.18}s`, ['--k' as string]: ['#ff6fa8', '#7cc6ff', '#ffd166', '#b79cff', '#6ef0c8'][i % 5] }} />)}</div>
    </div>
  );
}
