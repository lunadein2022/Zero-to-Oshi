# 곡 분석: 박자 · 구간 경계(1절 끝 찾기) · 소리 나는 지점 → 자르기 위치와 채보 재료
import json, sys, numpy as np, librosa
src, out = sys.argv[1], sys.argv[2]
y, sr = librosa.load(src, sr=22050, mono=True)
dur = len(y) / sr
hop = 512
tempo, beats = librosa.beat.beat_track(y=y, sr=sr, hop_length=hop, units='time')
tempo = float(np.atleast_1d(tempo)[0])
rms = librosa.feature.rms(y=y, hop_length=hop)[0]; rt = librosa.times_like(rms, sr=sr, hop_length=hop)
# 구간 경계: 크로마+MFCC 를 박 단위로 모아 새로움(novelty) 곡선
beat_frames = librosa.time_to_frames(beats, sr=sr, hop_length=hop)
chroma = librosa.feature.chroma_cqt(y=y, sr=sr, hop_length=hop)
mfcc = librosa.feature.mfcc(y=y, sr=sr, hop_length=hop, n_mfcc=13)
feat = np.vstack([librosa.util.normalize(chroma, axis=0), librosa.util.normalize(mfcc, axis=1)])
bf = librosa.util.sync(feat, beat_frames, aggregate=np.median)
bounds = librosa.segment.agglomerative(bf, 10)
bound_times = [float(beats[min(i, len(beats)-1)]) for i in bounds if i < len(beats)]
# 시작: 소리가 충분히 나기 시작하는 첫 박
thr = np.percentile(rms, 60) * 0.35
first_loud = float(rt[np.argmax(rms > thr)])
json.dump({'dur': dur, 'tempo': tempo, 'beats': [float(b) for b in beats], 'bounds': bound_times, 'first': first_loud,
  'rms': [float(x) for x in rms[::10]], 'rms_dt': float(rt[10] - rt[0])}, open(out, 'w'))
print(src.split('/')[-1], 'dur %.1f tempo %.1f first %.2f' % (dur, tempo, first_loud), 'bounds', [round(b, 1) for b in bound_times])
