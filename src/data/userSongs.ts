// 리듬 미니게임 곡: 사용자가 준 곡(Suno 로 만든 곡) 8개의 1절쯤.
// 자른 소리는 public/audio/songs/*.mp3, 채보 재료(노트 시각 · 레인)는 songCharts.json (분석 스크립트로 만든 값).
import data from './songCharts.json';

export interface Track { id: string; title: string; file: string; duration: number; bpm: number; beats?: number[]; /** 박 한 칸 나눔: 4 = 16분, 3 = 셋잇단 (노트가 이 격자 위에 있다) */ sub?: number; charts: { melody: number[][]; beat: number[][]; mix: number[][] } }
export const TRACKS: Track[] = data.songs as Track[];
