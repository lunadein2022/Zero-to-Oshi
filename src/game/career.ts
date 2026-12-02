// 커리어 단계 · 1단계 멀티 플랫폼 업로드 · 커리어 퀘스트 (수치는 src/data/career.ts)
import {
  CAREER_STAGES, PLATFORM_IDS, SUB_MILESTONES, UPLOADS, UPLOAD_QUALITY, type CareerGoal, type PlatformId,
} from '../data/career';
import { addXp, grant, rewardText, track } from './progress';
import { rand } from './store';
import type { GameState, PlatformStat } from './types';

const clamp = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

/** 지금 커리어 단계 (0 = 데뷔 편 진행 중) */
export function careerStage(s: GameState) {
  return s.finaleDone ? 1 : 0;
}
export function careerInfo(s: GameState) {
  return CAREER_STAGES.find((c) => c.id === careerStage(s)) ?? null;
}

export function platforms(s: GameState): Record<PlatformId, PlatformStat> {
  s.platforms ??= { yt: { subs: 0, uploads: 0, views: 0, best: 0 }, tt: { subs: 0, uploads: 0, views: 0, best: 0 }, ig: { subs: 0, uploads: 0, views: 0, best: 0 } };
  return s.platforms;
}
export const totalSubs = (s: GameState) => PLATFORM_IDS.reduce((a, id) => a + (s.platforms?.[id]?.subs ?? 0), 0);
export const totalUploads = (s: GameState) => PLATFORM_IDS.reduce((a, id) => a + (s.platforms?.[id]?.uploads ?? 0), 0);

export function uploadQuality(s: GameState) {
  const avg = (s.skills.talk.lv + s.skills.game.lv + s.skills.song.lv) / 3;
  return Math.min(UPLOAD_QUALITY.max, UPLOAD_QUALITY.base + UPLOAD_QUALITY.perSkill * avg);
}

export interface UploadResult { platform: PlatformId; views: number; subs: number; won: number; p: number; hearts: number; followers: number; milestone: string | null }
/** 저녁 활동 "영상 업로드" */
export function uploadVideo(s: GameState, id: PlatformId): UploadResult {
  const d = UPLOADS[id];
  const ch = platforms(s)[id];
  const [lo, hi] = d.spread;
  const luck = lo + rand(s) * (hi - lo);
  const views = Math.max(10, Math.round((s.followers * d.reach + ch.subs * d.subReach) * uploadQuality(s) * luck));
  const subs = Math.round(views * d.subRate);
  const won = Math.round(views * d.wonPerView);
  const hearts = 30 + Math.round(views / 500);
  const followers = Math.round(subs * d.cross);
  const before = ch.subs;
  ch.subs += subs;
  ch.uploads++;
  ch.views += views;
  ch.best = Math.max(ch.best, views);
  s.money += won;
  s.stars += d.p; // P → ⭐
  s.hearts += hearts;
  s.followers += followers;
  s.stamina = clamp(s.stamina - d.stamina);
  addXp(s, 30 + Math.round(views / 200));
  track(s, 'clip', 1);
  let milestone: string | null = null;
  for (const m of SUB_MILESTONES) {
    if (before < m.at && ch.subs >= m.at) {
      grant(s, m.reward);
      milestone = `${d.icon} ${d.name} 구독자 ${m.at.toLocaleString()} 달성! ${rewardText(m.reward)}`;
      s.noticeQueue.push({ id: `subs_${id}_${m.at}`, title: `${d.name} 구독자 ${m.at.toLocaleString()} 달성!`, body: `${d.content}을 꾸준히 올린 보람이 있다.\n\n보상: ${rewardText(m.reward)}` });
    }
  }
  return { platform: id, views, subs, won, p: d.p, hearts, followers, milestone };
}

// ===== 커리어 퀘스트 =====
export function careerGoalDone(s: GameState, g: CareerGoal) {
  const pl = s.platforms;
  if (g.kind === 'uploads') return totalUploads(s) >= g.n;
  if (g.kind === 'allPlatforms') return PLATFORM_IDS.every((id) => (pl?.[id]?.uploads ?? 0) > 0);
  if (g.kind === 'subs') return (pl?.[g.platform]?.subs ?? 0) >= g.n;
  if (g.kind === 'totalSubs') return totalSubs(s) >= g.n;
  return (s.collabWins ?? 0) >= g.n;
}
