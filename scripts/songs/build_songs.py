# 1절쯤 잘라 mp3 로 저장한다. 채보는 마지막에 build_charts.py 가 자른 파일 그대로를 분석해 다시 만든다
# (여기서 뽑는 채보 재료는 자리 채움용. 노트 시각이 실제 소리보다 늦게 찍히는 문제가 있어 build_charts.py 로 덮어쓴다)
import json, os, subprocess, sys, numpy as np, librosa
S = os.path.dirname(os.path.abspath(__file__))  # songs_in/ 을 이 폴더에 둔다
OUT_AUDIO = os.path.join(S, '../../public/audio/songs')
OUT_JSON = os.path.join(S, '../../src/data/songCharts.json')
os.makedirs(OUT_AUDIO, exist_ok=True)
SONGS = [  # id, 제목(파일 태그 그대로)
  ('birthday', '생일축하한다'), ('fridge', '냉장고 문을 닫고 살아요'), ('miso', '〈ミソの笑顔は下がらない！〉'), ('ghosting', 'Ghosting'),
  ('scent', '향'), ('wifi', 'dreaming wifi'), ('cityzen', 'ghost cityzen'), ('nocool', '노쿨'),
]
TARGET, LO, HI = 62.0, 45.0, 80.0
NPS = {'melody': 3.4, 'beat': 3.6, 'mix': 4.2}
out = []
for sid, title in SONGS:
    a = json.load(open(f'{S}/songs_in/{sid}.json'))
    beats = np.array(a['beats'])
    cands = [b for b in a['bounds'] if LO <= b <= HI]
    if cands: end = min(cands, key=lambda b: abs(b - TARGET)); how = '구간 경계'
    else:
        # 경계가 없으면 62초 근처 마디(4박) 끝에서 자른다
        idx = int(np.argmin(np.abs(beats - TARGET))); idx -= idx % 4; end = float(beats[idx]); how = '마디'
    end = float(beats[int(np.argmin(np.abs(beats - end)))])  # 박에 맞춤
    clip = end + 1.2  # 끝 박 뒤 여운 + 페이드
    dst = f'{OUT_AUDIO}/{sid}.mp3'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{S}/songs_in/{sid}.mp3', '-t', f'{clip:.3f}', '-af', f'afade=t=in:d=0.03,afade=t=out:st={clip-1.8:.3f}:d=1.8',
                    '-ac', '2', '-ar', '44100', '-b:a', '112k', '-map_metadata', '-1', dst], check=True)
    # ---- 자른 파일로 다시 분석 (시간이 재생 파일과 정확히 같게) ----
    y, sr = librosa.load(dst, sr=22050, mono=True); hop = 256
    H, P = librosa.effects.hpss(y)
    def onsets(sig, **kw):
        env = librosa.onset.onset_strength(y=sig, sr=sr, hop_length=hop, **kw)
        fr = librosa.onset.onset_detect(onset_envelope=env, sr=sr, hop_length=hop, backtrack=False, units='frames')
        return librosa.frames_to_time(fr, sr=sr, hop_length=hop), env[fr]
    play_end = end - 0.3
    mel_t, mel_s = onsets(H)
    chroma = librosa.feature.chroma_cqt(y=H, sr=sr, hop_length=hop)
    S_ = np.abs(librosa.stft(P, hop_length=hop)); freqs = librosa.fft_frequencies(sr=sr)
    low = S_[freqs < 150].sum(0); high = S_[freqs > 2500].sum(0)
    beat_t, beat_s = onsets(P)
    def pick(ts, ss, nps, gap=0.11):
        keep = [(t, s) for t, s in zip(ts, ss) if 0.8 <= t <= play_end]
        n = int(nps * (play_end - 0.8))
        keep = sorted(keep, key=lambda x: -x[1])
        sel = []
        for t, s in keep:
            if len(sel) >= n: break
            if all(abs(t - u) >= gap for u, _ in sel): sel.append((t, s))
        return sorted(sel)
    def melody_lanes(sel):
        res, lane, prev = [], 1, None
        for t, s in sel:
            pc = int(np.argmax(chroma[:, librosa.time_to_frames(t, sr=sr, hop_length=hop)]))
            if prev is not None:
                d = (pc - prev) % 12
                lane += 1 if 0 < d <= 6 else (-1 if d > 6 else 0)
            lane = lane % 4; prev = pc; res.append([round(float(t), 3), lane])
        return res
    def beat_lanes(sel):
        res, side = [], 0
        for t, s in sel:
            f = librosa.time_to_frames(t, sr=sr, hop_length=hop)
            kick = low[f] / (low.mean() + 1e-9) > high[f] / (high.mean() + 1e-9)
            if kick: lane = 0 if side == 0 else 3; side ^= 1
            else: lane = 1 if (len(res) % 2) else 2
            res.append([round(float(t), 3), lane])
        return res
    melody = melody_lanes(pick(mel_t, mel_s, NPS['melody']))
    beat = beat_lanes(pick(beat_t, beat_s, NPS['beat']))
    # 믹스: 멜로디 + 강한 박(마디 첫 박 근처 킥) 을 반대쪽 손에
    strong = beat_lanes(pick(beat_t, beat_s, 1.2))
    mix = sorted(melody + [[t, (l + 2) % 4] for t, l in strong], key=lambda x: (x[0], x[1]))
    tempo = float(np.atleast_1d(librosa.beat.beat_track(y=y, sr=sr)[0])[0])
    out.append({'id': sid, 'title': title, 'file': f'audio/songs/{sid}.mp3', 'duration': round(end, 2), 'bpm': round(tempo),
                'charts': {'melody': melody, 'beat': beat, 'mix': mix}})
    print(f'{sid:9s} {title[:14]:14s} cut {end:6.1f}s ({how}) bpm {tempo:5.0f} notes m{len(melody)} b{len(beat)} x{len(mix)} size {os.path.getsize(dst)//1024}KB')
json.dump({'_안내': '사용자 곡(Suno) 1절쯤을 자른 파일과 채보 재료. scripts/songs/build_songs.py 로 만든다. 노트는 [초, 레인]이고, 두 엄지 규칙은 게임(src/game/rhythm.ts)이 적용한다.', 'songs': out},
          open(OUT_JSON, 'w', encoding='utf-8'), ensure_ascii=False)
# 채보: 재생 파일 그대로에서 어택 기준으로 다시 만든다
subprocess.run([sys.executable, os.path.join(S, 'build_charts.py')], check=True)
