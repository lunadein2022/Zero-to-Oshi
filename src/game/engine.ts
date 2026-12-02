import { peerVoice } from './peerChat';
import { CARDS } from './cards';
import {
  CHAPTERS, TOPIC_LABEL, TOPIC_SKILL,
} from './data';
import { checkCrisis, countLifeAction, crisisBlocks } from './crisis';
import { uploadVideo } from './career';
import { UPLOADS, type PlatformId } from '../data/career';
import { CHALLENGE, RULES } from '../data/rules';
import { BALANCE } from '../data/balance';
import { CREW_FX } from '../data/crew';
import { ANON_NAMES, CARD_DEF, FAN_BY_ID, FIRST_WEEK_FANS, NEW_SUPPORTERS, SUPPORTER_LINES } from '../data/fans';
import { GEAR_FX, ITEMS, MODEL_COST } from '../data/gear';
import { DAY_ACTIONS, EVENING_ACTIONS, LIFE_EVENTS } from './life';
import { chance, pick, rand, randInt } from './store';
import { MINI_P, bumpMission, decorateChats, gradeOf, rollMissions, tickRealtime } from './realtime';
import { persona } from './persona';
import {
  LV_GATE, addXp, bonus, clv, gearQuality, glv, initV3, joinCrew, stampStream, track, welcomeGifts, checkLogin, boostsOf } from './progress';
import { fanGrowth, tipRanking } from './recap';
import { SQUAD_LINES, SQUAD_TIP_LINES } from '../data/fanStories';
import { levelSnap } from './level';
import { stageDaily } from './stage';
import { energyPenalty, streamDrops } from './gear';
import { crewFx } from './loadout';
import { addIncome, settleMonth } from './month';
import { addAgencyPoints, agencyBonus, streamPoints } from './agency';
import { consumePromo, promoFollowMul } from './spend';
import { pathChosen, pathFollow, pathOffer, pathTipMul } from './path';
import { passDaily } from './billing';
import { consumeLifeBuff, lifeDaily, lifeFollowMul, lifeTipMul } from './life2';
import { afterStreamFans, dailyFans } from './fanmail';
import { roomDaily, roomStream } from './places';
import { lessonQuality } from './lesson';
import { forcePhase, goPhase } from './fsm';
import { now } from './clock';
import { emit } from '../core/bus';
import type {
  Profile, CardOption, ChatLine, EventCard, Expr, GameState, GrowthSnap, LiveState, LiveViewer, LogEntry, Notice,
  Outfit, Skill, Snapshot, StatDelta, Topic,
} from './types';

export const LIVE_LEN = 75;
const LV_THRESH = [2, 4, 6, 9, 12, 16, 20, 25, 30, 36];
const clamp = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

// =====================================================================
// 생성
// =====================================================================
export function newGame(opts: { name: string; outfit: Outfit; favorite: Skill; reason: string; profile?: Profile }): GameState {
  const g = newGame0(opts);
  initV3(g);
  if (opts.profile) g.profile = opts.profile;
  g.tut = 0;
  if (!g.flags.includes('tut_v2')) g.flags.push('tut_v2'); // 새 튜토리얼 순서 (첫 방송 먼저)
  g.idleAt = Date.now();
  welcomeGifts(g);
  checkLogin(g);
  rollMissions(g);
  return g;
}
function newGame0(opts: { name: string; outfit: Outfit; favorite: Skill; reason: string }): GameState {
  const seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) | 0;
  const skills = { talk: { lv: 0, exp: 0 }, game: { lv: 0, exp: 0 }, song: { lv: 0, exp: 0 } };
  skills[opts.favorite] = { lv: 1, exp: 2 };
  return {
    version: 3, seed, rng: seed,
    name: opts.name, reason: opts.reason, favorite: opts.favorite,
    outfit: opts.outfit, outfitsOwned: [opts.outfit],
    day: 1, phase: 'studio', chapter: 1,
    stamina: 80, mental: 70, life: 60, money: 300000, unpaidWeeks: 0, fullTime: false,
    p: 0, followers: 0, skills, items: [], controversy: 0, monetized: false, staff: [],
    flags: ['p_to_stars'], tags: [], promise: null, fans: {}, anonCounter: 0,
    logs: [], clips: [], letters: [], fandomName: null, bestPeak: { value: 0, day: 0 },
    live: null, dayAction: null, eveningAction: null, lastDayEvent: 0, breather: 0, energyAt: now(), dateAt: now(), streamSec: 0,
    pendingClipBoost: 0, pendingSnsBoost: 0, restStreak: 0, softLandings: [], forcedRest: false,
    noticeQueue: [
      {
        id: 'intro', title: `${opts.name}, 데뷔하는 밤`, art: 'bg_room0',
        body: `시청자 0명에서 최애까지!
체력·멘탈·현생 중 하나라도 0이 되면 위기가 와서 한동안 방송을 쉬어야 해요.`,
      },
    ],
    ending: null, finaleDone: false, milestones: [], lastAux: [],
    missions: [], missionLog: [], challengeNext: false,
  } as unknown as GameState;
}

// =====================================================================
// 공통 계산
// =====================================================================
export function streamCount(s: GameState) {
  return s.logs.filter((l) => l.topic !== null).length;
}
export function regulars(s: GameState) {
  return Object.values(s.fans).filter((f) => f.visits.length >= 3).length;
}
export function skillLevel(exp: number) {
  let lv = 0;
  for (const t of LV_THRESH) if (exp >= t) lv++;
  return lv;
}
export function nextLvNeed(exp: number) {
  return LV_THRESH.find((t) => t > exp) ?? null;
}
export function lifeLabel(s: GameState) {
  return s.fullTime ? '현생(생활·관계)' : '현생(일·학업)';
}
export function chapterInfo(s: GameState) {
  return CHAPTERS[Math.min(s.chapter, 5) - 1];
}
// 장 목표 문구 (팔로워·마일스톤 + 다음 장으로 넘어가는 데 필요한 레벨)
export function chapterGoal(no: number) {
  const c = CHAPTERS[Math.min(no, 5) - 1];
  const lv = LV_GATE[Math.min(no, 5)] ?? 0;
  return lv > 0 ? `${c.goal} · Lv.${lv} 이상` : c.goal;
}
export function roomFor(s: GameState) {
  if (s.chapter >= 6) return 'stage';
  return chapterInfo(s).room;
}

function fmtTpl(s: GameState, text: string, extra: Record<string, string> = {}) {
  return text
    .replace(/\{name\}/g, s.name)
    .replace(/\{fandom\}/g, s.fandomName ?? '여러분')
    .replace(/\{promise\}/g, s.promise?.text ?? '약속')
    .replace(/\{tag\}/g, extra.tag ?? s.tags[s.tags.length - 1] ?? '그 밈');
}
export function cardView(s: GameState, card: EventCard): EventCard {
  const tag = s.tags[s.tags.length - 1];
  return {
    ...card,
    text: fmtTpl(s, card.text, { tag }),
    options: card.options.map((o) => ({ ...o, label: fmtTpl(s, o.label, { tag }), memory: fmtTpl(s, o.memory, { tag }), say: fmtTpl(s, o.say, { tag }) })),
  };
}

export function applyDelta(s: GameState, d: StatDelta | undefined) {
  if (!d) return;
  const P = persona(s);
  if (d.stamina) s.stamina = clamp(s.stamina + d.stamina);
  if (d.mental) s.mental = clamp(s.mental + Math.round(d.mental * (d.mental < 0 ? P.mentalLossMul : P.mentalGainMul)));
  if (d.life) s.life = clamp(s.life + d.life);
  if (d.money) s.money += d.money;
  if (d.p) s.stars += d.p; // 🎟️ P → ⭐
  if (d.controversy) s.controversy = clamp(s.controversy + Math.round(d.controversy * (d.controversy > 0 ? P.controMul : 1)));
  if (d.followers) s.followers = Math.max(0, s.followers + d.followers);
  if (d.exp) for (const k of Object.keys(d.exp) as Skill[]) addExp(s, k, d.exp[k] ?? 0);
}

export function addExp(s: GameState, k: Skill, n: number) {
  const before = s.skills[k].lv;
  s.skills[k].exp += n;
  s.skills[k].lv = skillLevel(s.skills[k].exp);
  return s.skills[k].lv > before;
}

export function optionLocked(s: GameState, o: CardOption): string | null {
  if (!o.requires) return null;
  if (o.requires.item && !s.items.includes(o.requires.item)) return `${ITEMS[o.requires.item]?.name ?? '장비'} 필요`;
  if (o.requires.skill && s.skills[o.requires.skill].lv < (o.requires.level ?? 1)) {
    const lab = { talk: '진행', game: '게임', song: '보컬' }[o.requires.skill];
    return `${lab} Lv.${o.requires.level} 필요`;
  }
  return null;
}

// =====================================================================
// 낮(현생)
// =====================================================================
export function startDay(s: GameState) {
  goPhase(s, 'day');
  dayEvents(s);
}
/** 새 하루에 일어나는 일 (미션 · 현생 이벤트 · 진행 이벤트). 단계는 바꾸지 않는다 */
export function dayEvents(s: GameState) {
  rollMissions(s);
  if (s.buff?.xp2 && s.buff.xp2 < s.day) s.buff = {};
  s.dayAction = null;
  s.eveningAction = null;
  // 현생 이벤트
  if (s.day >= 3 && !s.forcedRest && s.day - s.lastDayEvent >= 2 && chance(s, 0.45)) {
    const pool = LIFE_EVENTS.filter((e) => s.day >= e.minDay && (!e.cond || e.cond(s)));
    const total = pool.reduce((a, b) => a + b.weight, 0);
    let r = rand(s) * total;
    for (const e of pool) {
      r -= e.weight;
      if (r <= 0) {
        s.noticeQueue.push(e.notice(s));
        s.lastDayEvent = s.day;
        break;
      }
    }
  }
  // 수익화·전업 등 진행 이벤트
  if (!s.monetized && s.followers >= 50) {
    s.monetized = true;
    s.noticeQueue.push({ id: 'monetize', title: '수익화 승인!', body: '팔로워 50명 달성. 이제 방송 중 후원(₩)이 들어올 수 있다.\n작은 금액이라도, 누군가 내 방송에 돈을 쓴다는 건 이상하고 벅찬 일이다.' });
  }
  if (!s.fullTime && !s.flags.includes('fulltime_offer') && s.chapter >= 4) {
    const recent = s.logs.slice(-5).reduce((a, l) => a + l.won, 0);
    if (recent >= 200000) {
      s.flags.push('fulltime_offer');
      s.noticeQueue.push({
        id: 'fulltime', title: '전업 선언?', speaker: '나',
        body: '최근 방송 수익이 알바 월급을 넘어섰다. 편의점 유니폼을 반납하고 전업 스트리머가 될까?\n전업하면 알바는 못 하지만, 낮 시간을 채널 운영에 쓸 수 있다. 현생 게이지는 "생활·관계"로 바뀐다.',
        choices: [
          { label: '전업 선언한다', hint: '알바 → 채널 운영 회의', flag: 'fulltime', effects: { mental: 8 }, result: '점장님이 마지막 날 케이크를 사 주셨다. "유명해져도 놀러 와라."' },
          { label: '아직은 알바를 유지한다', hint: '안정 우선', effects: { life: 6 }, result: '조금 더 단단해진 다음에 결정하기로 했다.' },
        ],
      });
    }
  }
  if (s.chapter >= 2 && !s.flags.includes('letter_dawn') && s.fans.dawn && s.fans.dawn.visits.length >= 2) {
    s.flags.push('letter_dawn');
    s.letters.push({ day: s.day, from: '새벽연필', text: '(작은 낙서) 방송 켜 두고 그림 그리면 손이 잘 풀려요. 고마워요.' });
    s.noticeQueue.push({ id: 'dawnletter', title: '작은 낙서가 도착했다', body: '조용히 보기만 하던 새벽연필이 일지에 작은 낙서를 남겼다.\n"방송 켜 두고 그림 그리면 손이 잘 풀려요. 고마워요."' });
  }
  if (s.forcedRest) {
    s.noticeQueue.push({ id: 'forced', title: '오늘은 강제 휴식', body: '몸과 마음이 쉬라고 말한다. 오늘은 하루 종일 쉬고, 방송도 쉰다.' });
  }
}

export function availableDayActions(s: GameState) {
  if (s.forcedRest) return DAY_ACTIONS.filter((a) => a.id === 'sleep');
  return DAY_ACTIONS.filter((a) => (!a.available || a.available(s)) && !(a.id === 'work' && crisisBlocks(s, 'work')) && !(a.id === 'friend' && crisisBlocks(s, 'friend')));
}

// ===== 실제 시간: 활동 쿨타임 · ⚡ 에너지 =====
/** 그 활동을 다시 할 수 있을 때까지 남은 ms (0 이면 지금 가능) */
export const coolLeft = (s: GameState, id: string, at = now()) => Math.max(0, (s.cool?.[id] ?? 0) - at);
/** 활동에 드는 ⚡ (효과의 체력 감소) */
export const energyCost = (a: { effects: StatDelta }) => Math.max(0, -(a.effects.stamina ?? 0));
function startCool(s: GameState, id: string, mins: number | undefined, at = now()) {
  if (!mins) return;
  s.cool = { ...(s.cool ?? {}), [id]: at + mins * 60_000 };
}
/** 방송 한 번에 드는 ⚡ */
export const streamCost = (s: GameState, topic: Topic) => Math.round(BALANCE.live.stamina[topic] * persona(s).staminaCostMul * (1 - Math.min(BALANCE.gearTier.capChair, glv(s, 'chair') * GEAR_FX.chairStamina)) * (1 + energyPenalty(s)));
export const canDayAction = (s: GameState, id: string, at = now()) => {
  const a = availableDayActions(s).find((x) => x.id === id);
  return !!a && coolLeft(s, id, at) === 0 && s.stamina >= energyCost(a);
};
export function doDayAction(s: GameState, id: string) {
  const a = availableDayActions(s).find((x) => x.id === id);
  if (!a || !canDayAction(s, id)) return;
  applyDelta(s, a.effects);
  s.dayAction = id;
  startCool(s, id, a.cool);
  if (s.phase !== 'day' && s.phase !== 'studio') goPhase(s, 'day');
  if (id !== 'sleep') countLifeAction(s); // 현생 비상: 현생 행동 횟수
}

/** 그림 · 선택지가 없는 알림 (한 장에 모아 보여 줄 수 있는 것) */
export const plainNotice = (n: Notice) => !n.art && !n.choices;
/** 맨 앞에 이어진 단순 알림 개수 */
export const plainRun = (s: GameState) => { let k = 0; while (k < s.noticeQueue.length && plainNotice(s.noticeQueue[k])) k++; return k; };
/** 단순 알림 n개를 한꺼번에 확인 */
export function resolvePlainNotices(s: GameState, n: number) { for (let i = 0; i < n && s.noticeQueue[0] && plainNotice(s.noticeQueue[0]); i++) s.noticeQueue.shift(); }
export function resolveNoticeChoice(s: GameState, idx: number | null) {
  const n = s.noticeQueue.shift();
  if (!n || idx === null || !n.choices) return null;
  const c = n.choices[idx];
  applyDelta(s, c.effects);
  if (c.flag) {
    if (!s.flags.includes(c.flag)) s.flags.push(c.flag);
    if (c.flag === 'fulltime') s.fullTime = true;
    pathChosen(s, c.flag);
  }
  return c.result ?? null;
}

// =====================================================================
// 방송 준비 → 라이브
// =====================================================================
export function topicsAvailable(s: GameState): Topic[] {
  return streamCount(s) === 0 ? ['talk'] : ['talk', 'game', 'song'];
}

/**
 * 방송 종류는 플레이어가 고르지 않는다. 채팅 분위기 · 사연 카드 같은 방송 내용의 결만 정하는 값으로, 여기서 정해진다.
 * 첫 방송은 잡담 → 시청자와 한 약속이 있으면 그 종류 → 아니면 최근 3번 중 가장 덜 한 종류(같으면 최애 분야).
 * 난수를 쓰지 않으므로 같은 세이브에서는 늘 같은 결과다.
 */
export function autoTopic(s: GameState): Topic {
  const ok = topicsAvailable(s);
  if (ok.length === 1) return ok[0];
  if (s.promise && ok.includes(s.promise.topic)) return s.promise.topic;
  const recent = s.logs.filter((l) => l.topic !== null).slice(-3).map((l) => l.topic);
  const order: Topic[] = [s.favorite, ...(['talk', 'game', 'song'] as Topic[]).filter((t) => t !== s.favorite)];
  return order.reduce((best, t) => (recent.filter((x) => x === t).length < recent.filter((x) => x === best).length ? t : best), order[0]);
}

export function baseQuality(s: GameState, topic: Topic) {
  let q = 0.55 + 0.1 * s.skills[TOPIC_SKILL[topic]].lv + gearQuality(s, topic) + lessonQuality(s, topic);
  q += (s.mental - 50) / 200 + (s.stamina - 50) / 250;
  if (topic === s.favorite) q += 0.05;
  if (s.breather > 0) q += 0.05;
  if (topic === 'song' && s.flags.includes('sorethroat')) q -= 0.25;
  return softQuality(q);
}
/** 방송 품질 상한: 딱 막히지 않고, knee 를 넘는 부분은 over 배만 오른다 (장비 · 레슨을 키운 만큼 계속 조금씩 좋아진다) */
export function softQuality(q: number) {
  const Q = BALANCE.quality;
  const v = q <= Q.knee ? q : Q.knee + (q - Q.knee) * Q.over;
  return Math.max(0.25, Math.min(Q.max, v));
}

function attendProb(s: GameState, fanId: string, topic: Topic) {
  const f = s.fans[fanId];
  const nf = FAN_BY_ID[fanId];
  let p = 25;
  if (nf && (nf.likes === topic || nf.likes === 'any')) p += 20;
  if (f.promiseKept) p += 20;
  p += 5 * Math.min(f.rel, 3);
  const lastTwo = s.logs.filter((l) => l.topic !== null).slice(-2).map((l) => l.day);
  if (lastTwo.length === 2 && lastTwo.every((d) => !f.visits.includes(d))) p -= 10;
  p += persona(s).attendBonus * 100;
  return Math.max(10, Math.min(88, p)) / 100;
}

function pickFixedCard(s: GameState, topic: Topic): string | null {
  const n = streamCount(s) + 1;
  if (s.chapter === 1) {
    return ['d1_mic', 'd2_back', 'd3_promise', s.promise ? 'd4_promise' : 'd4_free', 'd5_raid', 'd6_usual', 'd7_week'][n - 1] ?? 'd6_usual';
  }
  const used = new Set(s.logs.map((l) => l.sceneTitle));
  const ch = s.chapter;
  const chStreams = s.logs.filter((l) => l.chapter === ch && l.topic).length;
  const once = (id: string) => !s.flags.includes('card_' + id);
  // 진행 고정 사건
  if (ch >= 2 && s.monetized && once('c2_donation')) return 'c2_donation';
  if (ch >= 2 && s.fans.dawn && s.fans.dawn.visits.length >= 3 && once('c2_fanart')) return 'c2_fanart';
  if (ch === 3 && chStreams >= 3 && !s.milestones.includes('collab')) return 'c3_collab';
  if (ch === 3 && chStreams >= 6 && once('c3_drama')) return 'c3_drama';
  if (ch >= 4 && s.items.includes('model2') && !s.milestones.includes('newmodel')) return 'c4_newmodel';
  if (ch >= 4 && chStreams >= 2 && !s.milestones.includes('staff')) {
    if (once('c4_staff') || chStreams % 4 === 0) return 'c4_staff';
  }
  if (ch === 5 && s.followers >= 15000 && !s.milestones.includes('rehearsal')) return 'c5_rehearsal';
  if (ch === 5 && once('c5_oldfan') && s.fans.gyul) return 'c5_oldfan';
  const pools: Record<number, string[]> = {
    2: ['c2_troll', 'c2_horror', 'c2_request', 'c2_regular', 'aux_I'],
    3: ['c3_viral', 'c3_backseat', 'c3_cover', 'c2_horror', 'c2_regular', 'c2_troll'],
    4: ['c4_overwork', 'c4_merch', 'c3_backseat', 'c3_cover', 'c3_viral', 'c2_horror'],
    5: ['c5_wave', 'c5_superchat', 'c4_merch', 'c3_viral', 'c4_overwork', 'c3_cover'],
  };
  const topicOk: Record<string, Topic[]> = { c2_horror: ['game'], c2_request: ['song'], c3_backseat: ['game'], c3_cover: ['song'] };
  let pool = (pools[Math.min(ch, 5)] ?? pools[5]).filter((id) => !topicOk[id] || topicOk[id].includes(topic));
  if (!s.tags.length) pool = pool.filter((id) => id !== 'c2_regular');
  const recent = s.logs.slice(-3).map((l) => l.sceneTitle);
  const fresh = pool.filter((id) => !recent.includes(CARDS[id].title));
  const cand = fresh.length ? fresh : pool;
  void used;
  return cand.length ? pick(s, cand) : null;
}

function pickAuxCard(s: GameState, topic: Topic, presentAt60: string[], ccv60: number): string | null {
  const n = streamCount(s) + 1;
  if (s.chapter === 1 && (n === 1 || n === 7)) return null;
  const c: string[] = [];
  const has = (id: string) => presentAt60.includes(id);
  const regs = presentAt60.filter((id) => (s.fans[id]?.visits.length ?? 0) >= 2).length;
  if (ccv60 <= 1) c.push('aux_F');
  else {
    if (topic === 'talk' && s.tags.length && regs >= 2) c.push('aux_A');
    if (topic === 'game' && has('savecat')) c.push('aux_B');
    if (topic === 'song' && has('lowdo')) c.push('aux_C');
    if (s.pendingClipBoost > 0 && has('corner')) c.push('aux_D');
    if (topic !== 'song' && ccv60 >= 2) c.push('aux_E');
    if (has('dawn') && (s.fans.dawn?.visits.length ?? 0) >= 2 && !s.flags.includes('dawn_spoke')) c.push('aux_H');
    if (has('night')) c.push('aux_I');
    if (!s.items.includes('mic') || chance(s, 0.3)) c.push('aux_G');
  }
  const ok = c.filter((id) => !s.lastAux.includes(id));
  if (!ok.length) return null;
  if (s.chapter >= 2 && chance(s, 0.35)) return null;
  // 회수 가능한 관계가 있는 카드 우선
  const pri = ok.filter((id) => ['aux_B', 'aux_C', 'aux_D', 'aux_H'].includes(id));
  return pick(s, pri.length ? pri : ok);
}

const OPENERS: Record<Topic, string[]> = {
  talk: ['안녕하세요~ 오늘도 수다 떨러 왔어요!', '다들 저녁은 드셨어요? 저는 삼각김밥…', '오늘 알바하다가 있었던 일 얘기해 줄게요.'],
  game: ['오늘은 게임 갑니다! 못해도 웃어주기~', '자, 어제 막힌 데부터 다시 가 볼게요.', '오늘 처음 해 보는 게임이에요. 두근두근.'],
  song: ['목 풀고 왔어요. 오늘은 노래 방송!', '조용히 들어주셔도 좋아요. 한 곡씩 갈게요.', '신청곡 받아요~ 너무 높은 건 봐주세요.'],
};
const MIDLINES: Record<Topic, string[]> = {
  talk: ['그래서 제가 뭐라고 했냐면요…', '아 맞다, 이 얘기 해야 되는데!', '여러분은 이럴 때 어떻게 해요?'],
  game: ['어? 어?? 잠깐만요!', '여기 길이 맞나…?', '오 방금 좀 잘했다. 인정?'],
  song: ['(흥얼흥얼) 다음 곡 뭐 할까요?', '방금 고음 살짝 삑사리 났죠… 못 들은 걸로!', '이 노래 진짜 좋아하는 노래예요.'],
};
export const FAN_LINES: Record<Topic, string[]> = {
  talk: ['ㅋㅋㅋㅋ', '그거 완전 공감', '오늘 텐션 좋다', '헐 진짜요?', '저도 그런 적 있어요'],
  game: ['오른쪽!!', 'ㅋㅋㅋ 아깝다', '이 게임 저도 해봤어요', '침착해요 침착', '오 나이스'],
  song: ['목소리 좋다…', '👏👏👏', '이 노래 좋아해요', '다음 곡 신청해도 돼요?', '힐링된다'],
};
/** 응원단 후원 기본 금액 (카드 등급별, 카드 Lv 1마다 +25%) */
const SQUAD_TIP: Record<string, number> = { N: 1000, R: 2000, SR: 5000, SSR: 10000 };
export const CROWD_LINES = ['ㅋㅋㅋㅋㅋ', '안녕하세요!', '처음 왔어요', '방송 재밌다', '오늘 몇 시까지 해요?', '하이하이', '👏', '레전드', '귀여워', '이거 클립각', 'ㅋㅋㅋ 미쳤다'];

/** 오늘 이미 한 방송 수 */
export const streamsToday = (s: GameState) => s.logs.filter((l) => l.day === s.day && l.topic !== null).length;
/** 시청자 피로: 오늘 몇 번째 방송인지에 따라 새 시청자 · 수익 · EXP 배율 (balance.json live.fatigue) */
export const fatigue = (s: GameState) => { const f = BALANCE.live.fatigue; return f[Math.min(f.length - 1, streamsToday(s))]; };
/** 방송을 켤 수 있나: 위기 · 강제 휴식이 아니고 ⚡ 에너지가 충분할 때 */
export const canStream = (s: GameState, topic: Topic) => !crisisBlocks(s, 'stream') && !s.forcedRest && s.stamina >= streamCost(s, topic);
export function startLive(s: GameState, topic: Topic) {
  if (crisisBlocks(s, 'stream')) return;
  const no = streamCount(s) + 1;
  const ch1 = s.chapter === 1;
  const q = baseQuality(s, topic);
  const viewers: LiveViewer[] = [];
  const chats: ChatLine[] = [];
  const subs: LiveState['subtitles'] = [];
  const raid = ch1 && no === 5;
  const addViewer = (id: string, enter: number, via: string, forceStay = false) => {
    if (viewers.some((v) => v.id === id)) return;
    const nf = FAN_BY_ID[id];
    const anon = !nf;
    const returning = !!s.fans[id] && s.fans[id].visits.length > 0;
    // 체류: 구간마다 주제 일치 80% / 그 외 60%
    let exit = LIVE_LEN;
    if (!forceStay) {
      const likes = nf ? nf.likes === topic || nf.likes === 'any' : chance(s, 0.4);
      let t = Math.ceil((enter + 0.01) / 15) * 15 + 15; // 최소 한 구간
      while (t < LIVE_LEN) {
        if (!chance(s, likes ? 0.8 : 0.6)) { exit = t; break; }
        t += 15;
      }
    }
    viewers.push({
      id, name: anon ? pick(s, ANON_NAMES) : nf.name, color: anon ? '#B9B4CC' : nf.color, shape: anon ? '·' : nf.shape,
      enter, exit, returning, via, chatty: anon ? 0.35 : nf.chatty,
    });
  };

  // 1) 예정 방문
  if (no === 1) addViewer('gyul', 12, '첫 방문', true);
  if (ch1 && no === 2) addViewer('gyul', 15, '재방문', true);
  // 과거 방문자 출석 추첨
  for (const id of Object.keys(s.fans)) {
    if (viewers.some((v) => v.id === id)) continue;
    if (id.startsWith('anon') && chance(s, 0.5)) continue;
    if (chance(s, attendProb(s, id, topic))) addViewer(id, pick(s, [0, 15, 30, 45]) + randInt(s, 1, 8), '재방문');
  }
  // 응원단에 넣은 팬은 방송에 온다 (첫 방송 제외). 처음부터 끝까지 자리를 지킨다
  if (no >= 2) for (const id of s.squad ?? []) if (id && FAN_BY_ID[id]) addViewer(id, pick(s, [0, 4, 8, 15]) + randInt(s, 1, 5), '응원단', true);
  // 2) 일반 유입 (이름 있는 후보 → 익명)
  if (no >= 2) {
    let n = ch1 ? randInt(s, 0, 2) : 0;
    if (s.pendingClipBoost > 0 && ch1) n += 2;
    if (s.pendingSnsBoost > 0 && ch1) n += 1;
    const unmet = FIRST_WEEK_FANS.filter((id) => !s.fans[id]);
    if (!ch1) {
      // 2장 이후 이름 있는 새 팬 합류
      if (!s.fans.clipper && s.clips.length >= 1) unmet.push('clipper');
      if (!s.fans.night && s.chapter >= 2 && chance(s, 0.3)) unmet.push('night');
      if (!s.fans.piano && topic === 'song' && s.chapter >= 3) unmet.push('piano');
      if (!unmet.length || chance(s, 0.25)) {
        const candidates = NEW_SUPPORTERS.filter(f => !s.fans[f.id] && (f.likes === 'any' || f.likes === topic));
        if (candidates.length) unmet.push(pick(s, candidates).id);
      }
      n = Math.min(unmet.length, chance(s, 0.4) ? 1 : 0);
    }
    for (let i = 0; i < n; i++) {
      const id = unmet.length ? unmet.splice(Math.floor(rand(s) * unmet.length), 1)[0] : `anon${++s.anonCounter}`;
      addViewer(id, pick(s, [15, 30, 45, 60]) + randInt(s, 0, 6), s.pendingClipBoost ? '클립' : '탐색');
    }
  }
  // 레이드
  if (raid) ['raid1', 'raid2', 'raid3'].forEach((id) => addViewer(id, 30, '레이드', true));

  // 3) 군중(익명 집단) — 규모가 커지면 집단으로 계산
  const skillSum = s.skills.talk.lv + s.skills.game.lv + s.skills.song.lv;
  const returningCrowd = ch1 ? 0 : s.followers * 0.055 * q;
  let disc = ch1 ? 0 : (1 + rand(s) * 2) * (1 + skillSum * 0.3) * Math.sqrt(1 + s.followers / 40) * q;
  disc += s.pendingClipBoost + s.pendingSnsBoost;
  if (s.restStreak >= 3) disc *= 0.7;
  const peak = Math.round(returningCrowd + disc * 0.65);
  const shape = [0.2, 0.6, 0.9, 1, 0.95, 0.75];
  const crowdCurve = shape.map((k) => Math.max(0, Math.round(peak * k * (0.92 + rand(s) * 0.16))));
  const crowdNewRatio = peak > 0 ? Math.min(0.9, (disc * 0.65) / Math.max(1, peak)) : 0;

  // 4) 채팅 생성
  const presentAt = (t: number) => viewers.filter((v) => v.enter <= t && v.exit > t);
  for (const v of viewers) {
    chats.push({ t: v.enter, who: '', color: '', shape: '', text: `${v.name}님이 입장했습니다${v.via === '레이드' ? ' (레이드)' : ''}`, sys: true });
    for (let seg = 0; seg < 5; seg++) {
      const a = seg * 15, b = a + 15;
      if (v.exit <= a || v.enter >= b) continue;
      if (!chance(s, v.chatty)) continue;
      const t = Math.max(a, v.enter) + 1 + rand(s) * 10;
      if (t >= Math.min(b, v.exit) || t >= 72) continue;
      const squadLine = v.via === '응원단' && chance(s, 0.5) ? (SUPPORTER_LINES[v.id] && chance(s, 0.5) ? SUPPORTER_LINES[v.id] : pick(s, SQUAD_LINES)) : null;
      chats.push({ t, who: v.name, color: v.color, shape: v.shape, text: squadLine ?? recallLine(s, v.id, topic) ?? (SUPPORTER_LINES[v.id] && chance(s, 0.4) ? SUPPORTER_LINES[v.id] : pick(s, FAN_LINES[topic])), fanId: v.id });
    }
    // 응원단 후원: 수익화 뒤, 카드 등급 · 레벨만큼 (방송 중 한 번)
    const card = v.via === '응원단' ? s.cards?.[v.id] : undefined;
    if (card && s.monetized && chance(s, 0.45)) {
      const won = Math.round(SQUAD_TIP[CARD_DEF[v.id].r] * (1 + 0.25 * (card.lv - 1)) / 100) * 100;
      const t = Math.min(70, v.enter + 15 + rand(s) * 40);
      chats.push({ t, who: v.name, color: v.color, shape: v.shape, text: `₩${won.toLocaleString()} · ${pick(s, SQUAD_TIP_LINES)}`, mood: 'love', kind: 'tip', tip: won, fanId: v.id });
    }
  }
  // 서사 예약 대사
  if (no === 1) chats.push({ t: 18, who: '귤껍질', color: FAN_BY_ID.gyul.color, shape: FAN_BY_ID.gyul.shape, text: '목소리가 조금 작아요', fanId: 'gyul' });
  if (ch1 && no === 2) {
    const line = s.flags.includes('d1_demon') ? '오늘은 마계 통신 상태 괜찮나요ㅋㅋ' : '오늘은 첫 마디부터 잘 들려요';
    chats.push({ t: 19, who: '귤껍질', color: FAN_BY_ID.gyul.color, shape: FAN_BY_ID.gyul.shape, text: line, fanId: 'gyul' });
  }
  if (raid) chats.push({ t: 30, who: '', color: '', shape: '', text: '★ 모모세 리리님이 시청자 3명과 함께 레이드했습니다!', sys: true });
  // 군중 채팅
  for (let seg = 0; seg < 5; seg++) {
    const crowd = crowdCurve[seg + 1];
    const lines = Math.min(7, Math.ceil(crowd * 0.04));
    for (let i = 0; i < lines; i++) {
      const tagLine = s.tags.length && chance(s, 0.15) ? `${pick(s, s.tags)} 오늘도 나오나요 ㅋㅋ` : null;
      chats.push({ t: seg * 15 + 1 + rand(s) * 13, who: pick(s, ANON_NAMES), color: '#B9B4CC', shape: '·', text: tagLine ?? pick(s, [...CROWD_LINES, ...FAN_LINES[topic]]) });
    }
  }
  decorateChats(s, chats, viewers, crowdCurve, crowdNewRatio, no, topic);
  chats.sort((a, b) => a.t - b.t);
  // 자막
  const total0 = presentAt(1).length + crowdCurve[0];
  subs.push({ t: 1, text: total0 === 0 && no <= 3 ? '…아무도 없지만, 시작할게요! 안녕하세요, ' + s.name + '입니다.' : chance(s, 0.55) ? pick(s, persona(s).openers) : pick(s, OPENERS[topic]) });
  subs.push({ t: 22, text: pick(s, MIDLINES[topic]) });
  subs.push({ t: 50, text: pick(s, MIDLINES[topic]) });
  if (s.promise) {
    if (s.promise.topic === topic && !(ch1 && no === 4)) subs.push({ t: 46, text: `약속했던 "${s.promise.text}", 지금 할게요!`, expr: 'happy' });
    else if (s.promise.topic !== topic) subs.push({ t: 46, text: '약속했던 건… 오늘 목이 잠겨서 다음에 할게요.', expr: 'sad' });
  }
  subs.push({ t: 70, text: s.fandomName ? `오늘도 고마워요, ${s.fandomName}! 다음에 또 만나요.` : '오늘도 와 주셔서 고마워요. 다음에 또 만나요!' });

  const at60 = presentAt(60).map((v) => v.id);
  const fixed = pickFixedCard(s, topic);
  const aux = pickAuxCard(s, topic, at60, at60.length + crowdCurve[4]);

  s.live = {
    day: s.day, topic, t: 0, viewers, crowdCurve, crowdNewRatio, chats, shownChats: 0, subtitles: subs,
    fixedCardId: fixed, auxCardId: aux, pendingCard: null, resolved: [], quality: q, expr: 'neutral', raid, startedAt: now(),
    segmentDone: 0, finished: false, tips: 0, tipsWon: 0, clipBoost: s.pendingClipBoost, snsBoost: s.pendingSnsBoost,
    hype: 30, hypeSum: 0, combo: 0, maxCombo: 0, hits: 0, misses: 0, skillAt: 4, auto: false, challenge: !!s.challengeNext,
    score: 0, blocks: 0, thanks: 0, perfects: 0, peakSeen: 0, fx: [],
  };
  s.challengeNext = false;
  if (s.breather > 0) s.breather--;
  goPhase(s, 'live');
  emit('live:start', { topic, day: s.day });
}

function recallLine(s: GameState, id: string, topic: Topic): string | null {
  const f = s.fans[id];
  if (!f || f.visits.length === 0 || !chance(s, 0.5)) return null;
  if (id === 'savecat' && topic === 'game') {
    if (s.flags.includes('door_chat')) return '저번에 제가 고른 빨간 문 기억나요? ㅋㅋ';
    if (s.flags.includes('door_self')) return '저번 파란 문 공략 맛있었어요';
  }
  if (id === 'lowdo' && topic === 'song' && s.flags.includes('lowkey')) return '저번에 낮은 키로 완곡한 거 좋았어요';
  if (id === 'corner' && s.clips.length) return `클립 "${s.clips[s.clips.length - 1].title}" 보고 또 왔어요`;
  if (id === 'lastbus' && s.promise?.topic === topic) return '예고한 거 보러 왔습니다';
  if (topic === 'game' && s.flags.includes('exorcism') && f.visits.length >= 2) return '오늘도 사랑으로 퇴마하나요';
  if (id === 'gyul' && s.flags.includes('d1_demon') && chance(s, 0.3)) return '오늘 마계 통신 양호 ㅋㅋ';
  return null;
}

// 현재 시청 수
export function ccvAt(live: LiveState, t: number) {
  const named = live.viewers.filter((v) => v.enter <= t && v.exit > t).length;
  const i = Math.min(4, Math.floor(t / 15));
  const f = (t - i * 15) / 15;
  const mul = 0.85 + (live.hype ?? 50) * 0.003;
  const crowd = Math.round((live.crowdCurve[i] + (live.crowdCurve[i + 1] - live.crowdCurve[i]) * f) * mul);
  return named + crowd;
}

// 시간을 진행. 카드가 뜨면 멈춤. 반환: 새로 카드가 열렸는지
export function advanceLive(s: GameState, dt: number) {
  const L = s.live;
  if (!L || L.finished || L.pendingCard) return;
  const prev = L.t;
  let next = Math.min(LIVE_LEN, prev + dt);
  const done = L.resolved.map((r) => r.cardId);
  if (prev < 30 && next >= 30 && L.fixedCardId && !done.includes(L.fixedCardId)) {
    next = 30;
    L.pendingCard = 'fixed';
  } else if (prev < 60 && next >= 60 && L.auxCardId && !done.includes(L.auxCardId)) {
    next = 60;
    L.pendingCard = 'aux';
  }
  L.t = next;
  tickRealtime(s, L, next - prev);
  while (L.shownChats < L.chats.length && L.chats[L.shownChats].t <= L.t) L.shownChats++;
  L.segmentDone = Math.floor(L.t / 15);
  if (L.t >= LIVE_LEN && !L.pendingCard) L.finished = true;
}

export function resolveCard(s: GameState, idx: number) {
  const L = s.live;
  if (!L || !L.pendingCard) return;
  const id = L.pendingCard === 'fixed' ? L.fixedCardId! : L.auxCardId!;
  if (L.resolved.some((r) => r.cardId === id)) { L.pendingCard = null; return; }
  const card = cardView(s, CARDS[id]);
  let o = card.options[idx];
  if (!o || optionLocked(s, o)) o = card.options[card.defaultIndex];
  applyDelta(s, o.effects);
  L.quality = Math.max(0.25, L.quality + (o.quality ?? 0));
  if (o.flag && !s.flags.includes(o.flag)) s.flags.push(o.flag);
  if (!s.flags.includes('card_' + id)) s.flags.push('card_' + id);
  if (id === 'aux_H') s.flags.push('dawn_spoke');
  if (o.tag && !s.tags.includes(o.tag)) s.tags.push(o.tag);
  if (o.promise) {
    const [text, topic] = o.promise.split('|');
    s.promise = { text, topic: topic as Topic, madeDay: s.day };
  }
  if (o.keepPromise && s.promise) keepPromise(s, L.topic);
  if (o.holdPromise && s.promise) s.promise.held = true;
  if (id === 'c3_collab') s.milestones.push('collab');
  if (id === 'c4_newmodel') {
    s.milestones.push('newmodel');
    joinCrew(s, 'designer');
    if (!s.flags.includes('model2')) s.flags.push('model2');
  }
  if (id === 'c4_staff' && o.flag === 'staff_editor') { s.milestones.push('staff'); joinCrew(s, 'editor'); }
  if (id === 'c5_rehearsal') s.milestones.push('rehearsal');
  L.expr = o.expr ?? 'neutral';
  L.resolved.push({ cardId: id, option: idx, memory: o.memory, expr: o.expr, title: card.title });
  L.subtitles.push({ t: L.t + 0.2, text: o.say, expr: o.expr });
  // 반응 채팅: 실제 출석자만
  const present = L.viewers.filter((v) => v.enter <= L.t && v.exit > L.t);
  const crowdNow = ccvAt(L, L.t) - present.length;
  let dt = 1.2;
  for (const c of o.chats ?? []) {
    let v: LiveViewer | undefined;
    if (c.who === '*') v = present.length ? pick(s, present) : undefined;
    else if (c.who !== 'crowd') v = present.find((p) => p.id === c.who);
    if (v) {
      const voice = peerVoice(v.id);
      L.chats.push({ t: L.t + dt, who: v.name, color: v.color, shape: v.shape, text: voice ? pick(s, voice.event) : c.text, fanId: v.id });
    }
    else if (c.who === 'crowd' && crowdNow > 0) L.chats.push({ t: L.t + dt, who: pick(s, ANON_NAMES), color: '#B9B4CC', shape: '·', text: c.text });
    else if (c.who === '*' && crowdNow > 2) L.chats.push({ t: L.t + dt, who: pick(s, ANON_NAMES), color: '#B9B4CC', shape: '·', text: c.text });
    dt += 1.3;
  }
  // 실제 후원이 따르는 선택(예: 첫 후원): 지금 있는 시청자 이름으로 후원 채팅 한 줄 → 방종 정산의 후원 합계 · 랭킹에 들어간다
  if (o.tip) {
    const v = present.length ? pick(s, present) : undefined;
    L.chats.push({ t: L.t + 0.3, who: v?.name ?? pick(s, ANON_NAMES), color: v?.color ?? '#B9B4CC', shape: v?.shape ?? '·', text: `₩${o.tip.toLocaleString()} · 방송 덕분에 퇴근길이 즐거워요`, mood: 'love', kind: 'tip', tip: o.tip, fanId: v?.id });
  }
  // 이미 보여준 채팅 이후로만 정렬
  const shown = L.chats.slice(0, L.shownChats);
  const rest = L.chats.slice(L.shownChats).sort((a, b) => a.t - b.t);
  L.chats = [...shown, ...rest];
  if (L.pendingCard === 'aux') s.lastAux = [...s.lastAux, id].slice(-2);
  L.pendingCard = null;
}

function keepPromise(s: GameState, topic: Topic) {
  if (!s.promise) return;
  for (const [id, f] of Object.entries(s.fans)) {
    const nf = FAN_BY_ID[id];
    if (nf && (nf.likes === s.promise.topic || nf.likes === 'any')) f.promiseKept = true;
  }
  if (!s.flags.includes('promise_kept')) s.flags.push('promise_kept');
  s.mental = clamp(s.mental + 4);
  void topic;
  s.promise = null;
}

// =====================================================================
// 방종 정산
// =====================================================================
export function finishLive(s: GameState): LogEntry | null {
  const L = s.live;
  if (!L || !L.finished) return null;
  if (L.settled) return s.logs[s.logs.length - 1]; // 중복 정산 방지 (하루에 여러 번 방송하므로 방송마다 표시)
  L.settled = true;
  const no = streamCount(s) + 1;
  // 약속 처리
  if (s.promise) {
    if (s.promise.topic === L.topic && !(s.chapter === 1 && no === 4)) {
      L.resolved.push({ cardId: 'promise', option: 0, memory: `약속을 지켰다: ${s.promise.text}`, title: '약속 이행' });
      keepPromise(s, L.topic);
    } else if (s.promise.topic !== L.topic) {
      if (s.promise.held && s.promise.madeDay < s.day - 1) {
        s.promise = null;
        s.mental = clamp(s.mental - 2);
      } else s.promise.held = true;
    }
  }
  // 수치
  let peak = 0;
  for (let t = 0; t <= LIVE_LEN; t += 1) peak = Math.max(peak, ccvAt(L, t));
  const crowdPeak = Math.max(...L.crowdCurve);
  const crowdUnique = Math.round(crowdPeak * 1.45);
  const crowdNew = Math.round(crowdUnique * L.crowdNewRatio);
  const namedUnique = L.viewers.length;
  const unique = namedUnique + crowdUnique;
  const namedRevisit = L.viewers.filter((v) => v.returning).length;
  const revisit = namedRevisit + (crowdUnique - crowdNew);
  peak = Math.max(peak, L.peakSeen ?? 0);
  const avgHype = (L.hypeSum ?? 0) / LIVE_LEN;
  const qFinal = L.quality * (L.hype === undefined ? 1 : 0.8 + (avgHype / 100) * 0.45);
  const grade = gradeOf(avgHype, L.hits ?? 0, L.misses ?? 0);
  const chOk = grade === 'S' || grade === 'A';
  // 팔로워 증가
  let newF = 0;
  for (const v of L.viewers) {
    if (!s.fans[v.id]) {
      s.fans[v.id] = { id: v.id, firstDay: s.day, visits: [], rel: 0, promiseKept: false, lastSeenDay: 0, via: v.via };
      if (chance(s, 0.55 + qFinal * 0.15) || FAN_BY_ID[v.id]) newF++;
    }
    const f = s.fans[v.id];
    f.visits.push(s.day);
    f.lastSeenDay = s.day;
    const nf = FAN_BY_ID[v.id];
    const stayedToEnd = v.exit >= LIVE_LEN;
    if ((f.promiseKept || (stayedToEnd && nf && (nf.likes === L.topic || nf.likes === 'any'))) && f.visits.length >= 2) f.rel = Math.min(5, f.rel + 1);
    f.promiseKept = false;
  }
  newF += Math.round(crowdNew * (0.12 + 0.1 * qFinal) + (crowdUnique - crowdNew) * 0.02 * qFinal);
  if (newF > 0) newF = Math.round(lifeFollowMul(s) * newF * (1 + bonus(s, 'follow') * 0.5 + crewFx(s, 'editor') * CREW_FX.editorFollow + glv(s, 'pc') * GEAR_FX.pcFollow + agencyBonus(s) + pathFollow(s)) * promoFollowMul(s));
  // 같은 날 여러 번 방송하면 새 시청자 · 수익 · EXP 가 줄어든다 (시청자 피로)
  const fat = fatigue(s);
  if (newF > 0) newF = Math.round(newF * fat);
  if (s.restStreak >= 3) newF -= Math.round(s.followers * 0.01);
  if (L.challenge) newF = chOk ? Math.round(newF * CHALLENGE.winFollowMul) + CHALLENGE.winFollowAdd : Math.round(newF * CHALLENGE.loseFollowMul);
  s.followers = Math.max(0, s.followers + newF);
  addAgencyPoints(s, streamPoints(newF)); // 🏢 소속사 기여
  // 재화
  // 채팅에 뜬 후원은 금액 그대로 들어오고, 그 외 수익(구독·광고)은 시청 규모로 계산한다
  const tipsWon = L.chats.slice(0, L.shownChats).reduce((a, c) => a + (c.kind === 'tip' ? c.tip ?? 0 : 0), 0);
  s.donated = (s.donated ?? 0) + tipsWon;
  const LB = BALANCE.live; // 방종 정산 수치 (public/data/balance.json 의 live)
  const tipsP = LB.p.base + s.chapter * LB.p.perChapter + Math.floor(peak * LB.p.peak * qFinal);
  const won = Math.round(pathTipMul(s) * lifeTipMul(s) * tipsWon) + (s.monetized ? Math.round(pathTipMul(s) * lifeTipMul(s) * peak * (45 + rand(s) * 55) * qFinal * persona(s).incomeMul * (1 + crewFx(s, 'manager') * CREW_FX.managerMoney + bonus(s, 'money')) * fat) : 0);
  const bonusP = (L.thanks ?? 0) * 2 + (L.challenge && chOk ? CHALLENGE.winP : 0) + (miniBonus(L));
  s.stars += Math.round((tipsP + bonusP) * fat); // 후원 포인트는 ⭐ 로
  // 후원받은 만큼 장비 업글쿠폰 (🛠️): P 이만큼마다 1장, 한 방송에 (기본 + 장) 장까지
  const coupons = Math.min(BALANCE.gearTier.streamCouponCap + s.chapter, Math.floor(((tipsP + bonusP) * fat) / BALANCE.gearTier.streamCouponP));
  s.coupons = (s.coupons ?? 0) + coupons;
  if (L.challenge && !chOk) s.mental = clamp(s.mental - CHALLENGE.loseMental);
  s.money += won;
  addIncome(s, won);
  consumeLifeBuff(s);
  consumePromo(s); // 📣 광고 효과 한 번
  roomStream(s);
  // 성장·소모
  addExp(s, TOPIC_SKILL[L.topic], 1);
  s.stamina = clamp(s.stamina - streamCost(s, L.topic));
  // 누적 방송 시간 (실제 시간, 한 번에 최대 30분까지 센다)
  if (L.startedAt) s.streamSec = (s.streamSec ?? 0) + Math.round(Math.max(0, Math.min(1800_000, now() - L.startedAt)) / 1000);
  s.mental = clamp(s.mental + (peak === 0 ? LB.mental.empty : qFinal > LB.mental.greatQuality ? LB.mental.great : LB.mental.normal) + Math.round(bonus(s, 'mental') * LB.mental.bonusMul));
  // v3 성장 보상
  const gMul = LB.gradeMul[grade];
  const lvBefore = s.lv, xpBefore = s.xp;
  const xp = addXp(s, Math.round((LB.xp.base + LB.xp.chapterSq * s.chapter * s.chapter + peak * LB.xp.peak + (L.score ?? 0) * LB.xp.score + Math.max(0, newF) * LB.xp.follow) * gMul * fat * (s.buff?.xp2 === s.day ? 2 : 1)));
  const self: GrowthSnap = levelSnap(lvBefore, xpBefore, s.lv, s.xp, xp); // 화면용 방송인 레벨
  const fg = fanGrowth(s, L);
  const hearts = LB.hearts.base + (L.hits ?? 0) * LB.hearts.perHit + (L.thanks ?? 0) * LB.hearts.perThanks;
  s.hearts += hearts;
  if (grade === 'S') s.stars += LB.stars.S;
  else if (grade === 'A') s.stars += LB.stars.A;
  s.tone = Math.min(1, (s.tone ?? 0) + 0.035);
  const stamp = stampStream(s);
  afterStreamFans(s, L.topic, hearts, grade === 'S' || grade === 'A'); // 💌 팬레터(DM) · 🎁 시청자 선물 (가끔)
  track(s, 'follow', Math.max(0, newF));
  if (grade === 'S') track(s, 'sgrade', 1);
  s.flags = s.flags.filter((f) => f !== 'sorethroat');
  if (peak > s.bestPeak.value) s.bestPeak = { value: peak, day: s.day };
  s.pendingClipBoost = 0;
  s.pendingSnsBoost = 0;
  s.restStreak = 0;
  // 대표 장면
  const main = L.resolved.find((r) => r.cardId === L.fixedCardId) ?? L.resolved[0];
  const firstNick = L.viewers[0]?.name;
  const entry: LogEntry = {
    day: s.day, chapter: s.chapter, topic: L.topic, peak, unique, revisit, newFollowers: newF,
    scene: main?.memory ?? (peak === 0 ? '아무도 없는 방에서 끝까지 방송했다' : '평범하게, 그래도 끝까지 방송했다'),
    sceneTitle: main?.title ?? `${TOPIC_LABEL[L.topic]} 방송`, firstNick, expr: main?.expr ?? L.expr, outfit: s.outfit,
    tags: [...s.tags], raid: L.raid, p: tipsP + bonusP, coupons, won, tipsWon, grade, maxCombo: L.maxCombo ?? 0, xp, hearts, streak: stamp ? s.streak : undefined,
    score: L.score ?? 0, avgHype, finalQuality: qFinal, self, tipRank: tipRanking(L), club: fg.club, fanGrowth: fg.fans, fanGrowthMore: fg.more,
    boosts: boostsOf(s, L.topic),
    drops: streamDrops(s, grade === 'S' || grade === 'A'), // 방송이 끝나면 일반 ~ 희귀 장비가 떨어진다
  };
  const GR = ['C', 'B', 'A', 'S'];
  if (!s.bestGrade || GR.indexOf(grade) > GR.indexOf(s.bestGrade)) s.bestGrade = grade;
  bumpMission(s, 'stream', 1);
  bumpMission(s, 'combo', L.maxCombo ?? 0, true);
  bumpMission(s, 'score', L.score ?? 0, true);
  if (chOk) bumpMission(s, 'grade', 1);
  s.logs.push(entry);
  if (s.chapter === 1 && no >= 7 && !s.milestones.includes('week1')) s.milestones.push('week1');
  // 편집자가 있으면 자동 클립
  if (s.staff.includes('editor') && main) {
    s.clips.push({ id: `clip${s.clips.length + 1}`, day: s.day, title: `[편집자 컷] ${main.title}`, scene: main.memory, expr: main.expr ?? 'neutral', outfit: s.outfit, grade, views: Math.round(s.followers * (0.3 + rand(s))) });
    s.pendingClipBoost = (2 + s.followers * 0.015) * persona(s).clipMul;
  }
  goPhase(s, 'recap');
  emit('live:finish', { topic: L.topic, grade, score: L.score ?? 0 });
  return entry;
}

export function skipStream(s: GameState) {
  s.logs.push({
    day: s.day, chapter: s.chapter, topic: null, peak: 0, unique: 0, revisit: 0, newFollowers: 0, scene: '휴방. 방송 대신 나를 챙긴 날',
    sceneTitle: '휴방', expr: 'neutral', outfit: s.outfit, tags: [...s.tags], p: 0, won: 0,
  });
  s.restStreak++;
  s.stamina = clamp(s.stamina + 10);
  s.mental = clamp(s.mental + 6);
  if (s.restStreak >= 3) s.followers = Math.max(0, s.followers - Math.round(s.followers * 0.015));
  s.live = null;
  goPhase(s, 'day');
}

// =====================================================================
// 저녁
// =====================================================================
export interface EveningArg { skill?: Skill; item?: string; clipTitle?: string; sceneIdx?: number; platform?: PlatformId }

// 위기 중 막힌 저녁 활동 (번아웃: 휴식만, 자숙: SNS 홍보 금지)
export function eveningAllowed(s: GameState, id: string) {
  if (crisisBlocks(s, 'evening') && id !== 'rest') return false;
  if (crisisBlocks(s, 'sns') && id === 'sns') return false;
  return true;
}

export function todayScenes(s: GameState) {
  return s.live?.resolved.filter((r) => r.cardId !== 'promise') ?? [];
}

export const canEvening = (s: GameState, id: string, at = now()) => {
  const a = EVENING_ACTIONS.find((x) => x.id === id);
  // 밤샘 작업은 에너지가 모자라도 할 수 있다 (그래서 위험하다)
  return !!a && eveningAllowed(s, id) && (!a.available || a.available(s)) && coolLeft(s, id, at) === 0 && (id === 'allnight' || s.stamina >= energyCost(a));
};
export function doEvening(s: GameState, id: string, arg: EveningArg = {}): string {
  const a = EVENING_ACTIONS.find((x) => x.id === id);
  if (!a || !canEvening(s, id)) return '';
  startCool(s, id, a.cool);
  let msg = '';
  if (id === 'setup') {
    const gp = 8 + s.chapter * 4;
    const gh = 60 + s.chapter * 40;
    s.stars += gp;
    s.hearts += gh;
    msg = `굿즈를 만들어 팔았다! ⭐+${gp} 💖+${gh}`;
  }
  applyDelta(s, a.effects);
  if (id === 'clip' || id === 'allnight') {
    const scenes = todayScenes(s);
    const sc = scenes[arg.sceneIdx ?? 0] ?? scenes[0];
    if (sc) {
      const title = arg.clipTitle?.trim() || `${s.name}의 ${sc.title.replace(/^\d일차 · /, '')}`;
      s.clips.push({ id: `clip${s.clips.length + 1}`, day: s.day, title, scene: sc.memory, expr: sc.expr ?? 'neutral', outfit: s.outfit, grade: s.logs[s.logs.length - 1]?.grade, views: Math.round(5 + s.followers * (0.2 + rand(s) * 0.8)) });
      s.pendingClipBoost = (2 + s.followers * 0.02) * persona(s).clipMul;
      track(s, 'clip', 1);
      msg = `클립 "${title}" 게시! 다음 방송에 새 얼굴이 올지도.`;
    } else msg = '오늘은 자를 만한 장면이 없었다. 대신 예전 영상을 정리했다.';
  }
  if (id === 'practice' || id === 'allnight') {
    const k = arg.skill ?? s.live?.topic ?? s.favorite;
    const n = s.stamina > 50 ? 2 : 1;
    const up = addExp(s, k as Skill, n);
    msg += (msg ? ' ' : '') + `${{ talk: '진행', game: '게임', song: '보컬' }[k as Skill]} 경험 +${n}${up ? ' — 레벨 업!' : ''}`;
  }
  if (id === 'upload') {
    const r = uploadVideo(s, arg.platform ?? 'yt');
    const d = UPLOADS[r.platform];
    msg = `${d.icon} ${d.content} 업로드! 조회수 ${r.views.toLocaleString()} · 구독자 +${r.subs.toLocaleString()} · ₩${r.won.toLocaleString()}`;
    if (r.milestone) msg += ` · ${r.milestone}`;
  }
  if (id === 'rest') { s.breather = 1; msg = '따뜻한 차 한 잔. 다음 방송에서 숨 고르기 1회.'; }
  if (id === 'sns') { s.pendingSnsBoost = 2 + s.followers * 0.012; msg = '예고 영상을 올렸다. 다음 방송에 새 얼굴이 올지도.'; }
  if (id === 'ego') {
    const badP = 0.25 + (s.followers > 500 ? 0.15 : 0) + s.controversy / 200;
    if (chance(s, badP)) { applyDelta(s, { mental: -15 }); msg = '"얘 왜 봄? 목소리 별로던데" …보지 말 걸 그랬다. (멘탈 −15)'; }
    else { applyDelta(s, { mental: 11 }); msg = `"${s.name} 요즘 내 최애 하꼬임" 이라는 글을 발견했다! (멘탈 +11)`; }
  }
  if (id === 'allnight') s.flags.push('allnight');
  s.eveningAction = id;
  bumpMission(s, 'evening', 1);
  if (s.phase !== 'day' && s.phase !== 'studio') goPhase(s, 'day');
  return msg;
}

// 이번 주 생활비 (페르소나 · 다이어리 · 매니저 반영, 천 원 단위)
export function weeklyCost(s: GameState) {
  return Math.round((RULES.weeklyCost * persona(s).costMul * (1 - Math.min(BALANCE.gearTier.capChair, glv(s, 'planner') * GEAR_FX.plannerCost + clv(s, 'manager') * CREW_FX.managerCost))) / 1000) * 1000;
}

// =====================================================================
// 하루 마무리 · 배드엔딩 판정 · 분기점
// =====================================================================
/** 하루 끝 (테스트 · 예전 흐름 호환): 실제 하루가 지난 것처럼 */
export function endDay(s: GameState): { report: string[]; chapterUp: boolean } {
  return rolloverDay(s, 1);
}
/**
 * 실제 날짜가 바뀌었을 때 (days 일 지남).
 * 생활비는 지나간 날마다 7일째에 내고, 게이지 감소 · 회복은 며칠이 지났든 하루치만 (오래 쉬어도 위기에 빠지지 않게).
 * 에너지는 실제 시간으로 따로 찬다 (src/game/timeflow.ts)
 */
export function rolloverDay(s: GameState, days = 1): { report: string[]; chapterUp: boolean } {
  days = Math.max(1, Math.floor(days));
  const report: string[] = [];
  s.flags = s.flags.filter((f) => f !== 'allnight');
  if (s.stamina > 40) s.mental = clamp(s.mental + 2);
  // 현생 자연 감소 (하루치)
  const decay = (s.fullTime ? 3 : 4) * (1 - Math.min(BALANCE.gearTier.capChair, glv(s, 'shoes') * GEAR_FX.shoesDecay));
  s.life = clamp(s.life - Math.round(decay) + Math.floor(glv(s, 'alarm') * GEAR_FX.alarmLife + rand(s) * 0.99 * (glv(s, 'alarm') > 0 ? 1 : 0)));
  if (glv(s, 'kitchen')) s.mental = clamp(s.mental + Math.round(glv(s, 'kitchen') * GEAR_FX.kitchenMental));
  s.controversy = clamp(s.controversy - 3);
  if (s.forcedRest) s.forcedRest = false;
  // 방송을 안 한 날: 쉬는 날이 이어지면 팔로워가 조금씩 빠진다
  if (s.stampDay !== s.day) { s.restStreak++; if (s.restStreak >= 3) s.followers = Math.max(0, s.followers - Math.round(s.followers * 0.015)); }
  // 🗓️ 월말 정산: 실제 하루 = 게임 한 달. 며칠이 지났어도 한 달치만 (쉬어 간 달은 지출 없음)
  const mr = settleMonth(s, days);
  if (!mr.paid) report.push(`이번 달 고정 지출 ₩${mr.fixed.toLocaleString()}를 다 내지 못했다! (미납 ${s.unpaidWeeks}달)`);
  // 장 진행
  let chapterUp = false;
  const ch = CHAPTERS[s.chapter - 1];
  if (ch && s.chapter <= 5 && s.lv >= (LV_GATE[s.chapter] ?? 0) && ch.check({ followers: s.followers, regulars: regulars(s), milestones: s.milestones, day: s.day })) {
    if (s.chapter < 5) {
      s.chapter++;
      chapterUp = true;
      const nc = CHAPTERS[s.chapter - 1];
      if (s.chapter === 2) joinCrew(s, 'manager');
      if (s.chapter === 3) joinCrew(s, 'mod');
      s.noticeQueue.push({ id: 'chapter' + s.chapter, title: `${s.chapter}장 · ${nc.title}`, body: `${nc.sub}\n\n목표: ${chapterGoal(s.chapter)}`, art: nc.room === 'studio' ? 'bg_studio' : `bg_${nc.room}` });
    } else if (!s.milestones.includes('finale_ready')) {
      s.milestones.push('finale_ready');
      s.noticeQueue.push({ id: 'finale', title: '대형 기념 라이브 개최 확정!', body: '모든 준비가 끝났다. 방송 준비 화면에서 "대형 기념 라이브"를 열 수 있다.\n첫날의 하꼬 방에서 여기까지. 이제 마지막 무대다.', art: 'bg_stage' });
    }
  }
  // 4장 신의상 안내
  if (s.chapter === 4 && !s.items.includes('model2') && !s.flags.includes('model_hint')) {
    s.flags.push('model_hint');
    s.noticeQueue.push({ id: 'modelhint', title: '신의상 의뢰', body: '중견 채널이 되자 일러스트레이터에게서 연락이 왔다. 장비 탭에서 신의상 의뢰(⭐' + MODEL_COST + ')를 맡기자!' });
  }
  for (let i = 0; i < days; i++) { s.day++; stageDaily(s); } // 굿즈 판매 정산 · 주간 팬클럽 선물 · 주간 랭킹 보상 (우편)
  passDaily(s); // 🗓️ 보석 패스
  pathOffer(s); // 🛤️ 3장: 개인세 vs 기획사 제안
  lifeDaily(s); // 현생 이벤트: 지난 일정 처리 · 다가오는 일정 · 돌발
  roomDaily(s, days); // 🏠 내 방이 더러워지고, 청결에 따라 멘탈 ±
  dailyFans(s, days - 1); // 오래 쉬다 오면 반가움 편지 · 데뷔 기념일 축하
  s.dayAction = null; s.eveningAction = null;
  if (report.length) s.noticeQueue.push({ id: `day_${s.day}`, title: `🌅 D${s.day} 새로운 하루`, body: report.join('\n') });
  // 게이지가 바닥나면 엔딩 대신 위기 상태가 된다
  checkCrisis(s);
  if (s.phase === 'evening' || s.phase === 'night') forcePhase(s, 'day', '하루 바뀜');
  dayEvents(s);
  return { report, chapterUp };
}

// 즉시 판정 (라이브·저녁 직후 등). 위기에 들어갔으면 그 id
export function checkCrisisNow(s: GameState) {
  return checkCrisis(s);
}


export function makeSnap(s: GameState, id: string, label: string): Snapshot {
  const copy: GameState = { ...structuredClone(s), live: null };
  return { id: `${id}-${s.day}`, label, day: s.day, chapter: s.chapter, createdAt: Date.now(), state: JSON.stringify(copy) };
}

export function rewindTo(snap: Snapshot): GameState {
  const s = JSON.parse(snap.state) as GameState;
  initV3(s);
  s.ending = null;
  return s;
}

// =====================================================================
// 피날레
// =====================================================================
export function finaleScript(s: GameState, corners: string[]) {
  const firstLog = s.logs.find((l) => l.topic);
  const topClip = [...s.clips].sort((a, b) => b.views - a.views)[0];
  const lines: { title: string; text: string; expr: Expr }[] = [];
  for (const c of corners) {
    if (c === 'opening') lines.push({ title: '오프닝 · 데뷔 장면 재상영', expr: 'happy', text: `스크린에 ${firstLog?.day ?? 1}일차의 작은 방이 비친다. "${firstLog?.scene ?? '첫 방송'}". ${s.fans.gyul ? '그날의 첫 시청자 귤껍질의 채팅이 다시 떠오른다. "' + (s.flags.includes('d1_demon') ? '마계 와이파이 약하네요' : '목소리가 조금 작아요') + '"' : ''} 객석에서 웃음과 박수가 터진다.` });
    if (c === 'corner') lines.push({ title: '대표 코너', expr: 'happy', text: `${s.tags.length ? `우리 채널의 밈 "${s.tags.slice(0, 3).join('", "')}"가 무대 위에서 차례로 재현된다.` : '쌓아 온 대표 코너가 무대 위에서 펼쳐진다.'} ${topClip ? `가장 많이 본 클립 "${topClip.title}"(${topClip.views.toLocaleString()}회)도 라이브로 다시!` : ''}` });
    if (c === 'letter') {
      const named = Object.keys(s.fans).filter((id) => FAN_BY_ID[id] && s.fans[id].visits.length >= 2).map((id) => FAN_BY_ID[id].name);
      lines.push({ title: '팬 편지', expr: 'sad', text: named.length ? `함께해 온 이름들의 편지를 읽는다. ${named.slice(0, 5).join(', ')}… ${s.letters.length ? '"' + s.letters[0].text + '"' : ''} 목소리가 조금 떨린다.` : '수많은 편지 중 몇 장을 골라 읽는다. 이름은 몰라도, 마음은 알 것 같다.' });
    }
    if (c === 'medley') lines.push({ title: '엔딩 메들리', expr: 'happy', text: `보컬 Lv.${s.skills.song.lv}. 첫 녹음의 떨리던 목소리부터 지금까지의 노래를 이어 부른다. ${s.flags.includes('lowkey') ? '낮은 키로 완곡했던 그 신청곡도 이번엔 원키로.' : ''} 보랏빛 응원봉이 파도처럼 흔들린다.` });
  }
  const score = s.mental / 100 + s.stamina / 200 + s.tags.length * 0.05 + regulars(s) * 0.05 + (s.fandomName ? 0.1 : 0);
  const title = score >= 0.9 ? '모두의 최애' : '누군가의 최애';
  return { lines, title };
}

// 대형 기념 라이브 = 데뷔 편(튜토리얼) 완료. 게임은 끝나지 않고 계속된다
export function completeFinale(s: GameState) {
  s.finaleDone = true;
  s.chapter = 6;
}

export const dayOfWeek = (day: number) => ['월', '화', '수', '목', '금', '토', '일'][(day - 1) % 7];
export function noticeOf(n: Notice) { return n; }

// 신의상 의뢰 (4장)
export { MODEL_COST };
function miniBonus(L: LiveState) { return (L.miniK ?? 0) * MINI_P; }
export function buyModel(s: GameState) {
  if (s.chapter < 4 || s.items.includes('model2') || s.stars < MODEL_COST) return false;
  s.stars -= MODEL_COST;
  s.items.push('model2');
  return true;
}
