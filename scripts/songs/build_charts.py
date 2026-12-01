# 채보 만들기: 게임이 실제로 트는 파일(public/audio/songs/<id>.mp3)을 그대로 분석해 노트를 찍는다.
#
# 원칙
# 1) 시간 기준은 재생 파일 그 자체. ffmpeg 로 디코드한다 (브라우저처럼 mp3 앞쪽 인코더 지연을 잘라 낸다).
# 2) 노트는 실제로 '탁' 하고 소리가 시작되는 순간(어택)에만 둔다. 노트 시각 = 어택 시작 + 체감 보정(PERCEPT).
#    (Suno 곡은 템포가 아주 조금씩 흔들려서, 곡 전체에 고정 박자 격자를 대면 뒤로 갈수록 어긋난다)
#    예전 채보는 소리 세기가 가장 센 지점(어택보다 20~40ms 뒤)에 찍혀 있었고, 화성 성분에서 뽑은 노트 일부는
#    근처에 뚜렷한 소리가 없었다 → 박에 맞춰 쳐도 판정이 들쭉날쭉했다.
# 3) 레인은 예전과 같은 규칙: 멜로디는 음 높낮이를 따라, 비트는 킥 바깥 · 스네어 안쪽, 믹스는 둘을 섞는다.
#    두 엄지 규칙(동시 노트는 양손 · 같은 엄지 간격)은 게임(src/game/rhythm.ts)이 적용한다.
#
# 실행: python build_charts.py  (src/data/songCharts.json 의 곡 목록 · 길이를 읽어 charts · bpm 을 다시 쓴다)
import json, os, subprocess, numpy as np, librosa

S = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(S, '../..')
JSON = os.path.join(ROOT, 'src/data/songCharts.json')
SR, HOP = 22050, 64            # 2.9ms 단위로 본다
MERGE = 0.025                  # 이만큼 안의 어택은 같은 소리로 본다
DELTA = 0.07                   # 어택으로 칠 만큼 뚜렷한 소리 (librosa 기본값. 낮추면 희미한 소리에도 노트가 생긴다)
PERCEPT = 0.008                # 어택이 시작되고 귀에 '박'으로 들리기까지 (짧은 보정)
NPS = {'melody': 3.3, 'beat': 3.5, 'mix': 4.0}
GAP = 0.11                     # 같은 채보 안 노트 최소 간격 (두 엄지 규칙은 게임이 따로)


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def envelope(sig):
    return librosa.onset.onset_strength(y=sig, sr=SR, hop_length=HOP)


def attacks(env):
    """소리가 시작되는 순간(에너지가 오르기 시작하는 곳)들"""
    fr = librosa.onset.onset_detect(onset_envelope=env, sr=SR, hop_length=HOP, units='frames', backtrack=False, delta=DELTA, wait=int(0.06 * SR / HOP))
    return librosa.frames_to_time(librosa.onset.onset_backtrack(fr, env), sr=SR, hop_length=HOP)


def strength_at(env, t, win=0.04):
    """어택 t 뒤 win 초 안의 세기 최댓값 (어택 다음에 세기가 솟는다)"""
    a = librosa.time_to_frames(t, sr=SR, hop_length=HOP); b = librosa.time_to_frames(t + win, sr=SR, hop_length=HOP) + 1
    return float(env[a:max(a + 1, b)].max())


def pick(times, strength, nps, t0, t1, gap=GAP):
    idx = [i for i in np.argsort(-strength) if strength[i] > 0 and t0 <= times[i] <= t1]
    n = int(nps * (t1 - t0))
    sel = []
    for i in idx:
        if len(sel) >= n: break
        if all(abs(times[i] - times[j]) >= gap - 1e-6 for j in sel): sel.append(i)
    return sorted(sel)


def main():
    data = json.load(open(JSON, encoding='utf-8'))
    for song in data['songs']:
        y = decode(os.path.join(ROOT, 'public', song['file']))
        end = song['duration']; t0, t1 = 0.8, end - 0.3
        H, P = librosa.effects.hpss(y)
        e_full, e_perc, e_harm = envelope(y), envelope(P), envelope(H)
        # 후보: 전체 소리 · 타악 성분의 어택을 합치고, MERGE 안에 겹치면 이른 쪽 하나로
        cand = np.sort(np.concatenate([attacks(e_full), attacks(e_perc)]))
        times = []
        for t in cand:
            if not times or t - times[-1] > MERGE: times.append(float(t))
        times = np.array(times)
        full_n = np.array([strength_at(e_full, t) for t in times])
        perc_n = np.array([strength_at(e_perc, t) for t in times])
        harm_n = np.array([strength_at(e_harm, t) for t in times])
        chroma = librosa.feature.chroma_cqt(y=H, sr=SR, hop_length=256)
        Sx = np.abs(librosa.stft(P, hop_length=256)); freqs = librosa.fft_frequencies(sr=SR)
        low = Sx[freqs < 150].sum(0); high = Sx[freqs > 2500].sum(0)
        fr = lambda t: min(chroma.shape[1] - 1, librosa.time_to_frames(t + 0.03, sr=SR, hop_length=256))
        at = lambda i: round(float(times[i] + PERCEPT), 3)
        # 드럼 종류: 그 순간 타악 성분에서 어느 대역이 가장 도드라지나 (곡 평균 대비). 0 킥 · 1 스네어 · 2 하이햇
        mid = Sx[(freqs >= 150) & (freqs < 5000)].sum(0); hat = Sx[freqs >= 5000].sum(0)
        bands = [low / (low.mean() + 1e-9), mid / (mid.mean() + 1e-9), hat / (hat.mean() + 1e-9)]
        def drum(i):
            a0 = librosa.time_to_frames(times[i], sr=SR, hop_length=256); a1 = a0 + 4  # 어택부터 약 45ms
            return int(np.argmax([b[a0:a1].max() for b in bands]))

        def melody_lanes(sel):
            res, lane, prev = [], 1, None
            for i in sel:
                pc = int(np.argmax(chroma[:, fr(times[i])]))
                if prev is not None:
                    d = (pc - prev) % 12
                    lane += 1 if 0 < d <= 6 else (-1 if d > 6 else 0)
                lane %= 4; prev = pc
                res.append([at(i), lane, drum(i)])
            return res

        def beat_lanes(sel):
            res, side = [], 0
            for i in sel:
                f = fr(times[i])
                kick = low[f] / (low.mean() + 1e-9) > high[f] / (high.mean() + 1e-9)
                if kick: lane = 0 if side == 0 else 3; side ^= 1
                else: lane = 1 if len(res) % 2 else 2
                res.append([at(i), lane, drum(i)])
            return res

        # 멜로디: 화성 성분이 함께 솟는 어택 · 비트: 타악 성분이 센 어택 (둘 다 전체 소리 세기를 조금 더한다)
        melody = melody_lanes(pick(times, harm_n / harm_n.max() + 0.4 * full_n / full_n.max(), NPS['melody'], t0, t1))
        beat = beat_lanes(pick(times, perc_n / perc_n.max() + 0.4 * full_n / full_n.max(), NPS['beat'], t0, t1))
        strong = beat_lanes(pick(times, perc_n, 1.1, t0, t1, gap=0.3))
        mix = sorted(melody + [[t, (l + 2) % 4, d] for t, l, d in strong], key=lambda x: (x[0], x[1]))
        # 롱노트: 멜로디 노트 중 다음 노트까지 0.6초 이상 비고, 그동안 화성 성분(목소리 · 악기)이 이어지면 길게 누르는 노트.
        # 노트 넷째 값 = 누르는 시간(초). 그 손가락은 그동안 다른 노트를 못 치므로 두 엄지 규칙은 게임이 이 길이까지 따진다
        hr = librosa.feature.rms(y=H, hop_length=256)[0]
        hf = lambda t: min(len(hr) - 1, librosa.time_to_frames(t, sr=SR, hop_length=256))
        def add_holds(notes, cap=0.3):
            ts = sorted(set(n[0] for n in notes))
            nxt = {t: (ts[i + 1] if i + 1 < len(ts) else end) for i, t in enumerate(ts)}
            cands = []
            for n in notes:
                g = nxt[n[0]] - n[0]
                if g < 0.6: continue
                l0 = hr[hf(n[0]):hf(n[0] + 0.1) + 1].max()
                body = hr[hf(n[0] + 0.12):hf(n[0] + g - 0.15) + 1]
                if len(body) and np.median(body) >= 0.5 * l0 and body.min() >= 0.28 * l0:
                    cands.append((float(np.median(body) / (l0 + 1e-9)), n, g))
            cands.sort(key=lambda x: -x[0])
            for _, n, g in cands[:int(len(notes) * cap)]:
                n.append(round(min(g - 0.2, 1.8) / 0.05) * 0.05)
            for n in notes:
                if len(n) == 3: n.append(0)
                n[3] = round(float(n[3]), 2)
            return notes
        melody = add_holds(melody)
        beat = [n + [0] for n in beat]
        mix = add_holds([n[:3] for n in mix], cap=0.2)

        # 플릭(옆으로 긋는 노트): 탭 노트 중 소리가 가장 센 강세. 긋는 동안 그 엄지는 바쁘므로 같은 엄지 노트와 앞 0.25초 · 뒤 0.35초 비어 있어야 한다.
        # 노트 다섯째 값 = 긋는 방향(-1 왼쪽 · 1 오른쪽 · 0 일반). 방향은 엄지마다 번갈아
        def add_flicks(notes, share):
            hand = lambda l: 0 if l < 2 else 1
            cands = []
            for i, n in enumerate(notes):
                if n[3]: continue
                if any(abs(m[0] - n[0]) < 0.001 and m is not n for m in notes): continue  # 동시 노트는 빼고
                prev = [m for m in notes[:i] if hand(m[1]) == hand(n[1])]
                nxt = [m for m in notes[i + 1:] if hand(m[1]) == hand(n[1])]
                if prev and n[0] - (prev[-1][0] + prev[-1][3]) < 0.25: continue
                if nxt and nxt[0][0] - n[0] < 0.35: continue
                cands.append((strength_at(e_full, n[0] - PERCEPT), n))
            cands.sort(key=lambda x: -x[0])
            chosen = {id(n) for _, n in cands[:int(len(notes) * share)]}
            side = [-1, 1]
            for n in notes:
                d = 0
                if id(n) in chosen: h = hand(n[1]); d = side[h]; side[h] = -side[h]
                n.append(d)
            return notes
        melody = add_flicks(melody, 0.08); beat = add_flicks(beat, 0.06); mix = add_flicks(mix, 0.08)
        tempo, beat_t = librosa.beat.beat_track(y=y, sr=SR, units='time')
        tempo = float(np.atleast_1d(tempo)[0])
        song['bpm'] = round(tempo)
        # 박자선: 곡에서 찾은 박 시각(초). 게임이 트랙 위에 한 박마다 가는 선 · 네 박마다 굵은 선을 흘린다 (노트가 몇 박인지 보이게)
        # 박 찾기는 소리가 가장 센 곳에 박을 찍어, 어택 시작에 찍힌 노트보다 조금 늦다. 노트들이 반 박 격자에서
        # 평균적으로 얼마나 앞서는지(원형 평균)를 재서 박 전체를 그만큼 당긴다 → 노트가 박자선 · 반 박 선 위에 놓인다
        beat_t = np.asarray(beat_t, dtype=float)
        all_t = np.array(sorted(set(n[0] for n in melody + beat + mix)))
        idx = np.clip(np.searchsorted(beat_t, all_t) - 1, 0, len(beat_t) - 2)
        half = (beat_t[idx + 1] - beat_t[idx]) / 2
        ph = ((all_t - beat_t[idx]) % half) / half  # 반 박 안에서 0~1
        ang = np.angle(np.mean(np.exp(2j * np.pi * ph)))
        shift = (ang / (2 * np.pi)) * float(np.median(half))  # 음수면 노트가 박보다 앞선다
        beat_t = beat_t + shift
        song['beats'] = [round(float(b), 3) for b in beat_t if 0 <= b <= end]
        song.pop('grid', None)
        song['charts'] = {'melody': melody, 'beat': beat, 'mix': mix}
        print(f"{song['id']:9s} 박 {len(song['beats'])} (보정 {shift * 1000:+.0f}ms)  노트 m{len(melody)} b{len(beat)} x{len(mix)}  롱노트 m{sum(1 for n in melody if n[3])} x{sum(1 for n in mix if n[3])}  플릭 m{sum(1 for n in melody if n[4])} b{sum(1 for n in beat if n[4])} x{sum(1 for n in mix if n[4])}  드럼(킥/스네어/햇) {[sum(1 for n in beat if n[2] == k) for k in range(3)]}")
    data['_안내'] = ('사용자 곡(Suno) 1절쯤을 자른 파일과 채보. 채보는 scripts/songs/build_charts.py 가 재생 파일 그대로를 분석해 만든다: '
                    '실제로 소리가 시작되는 순간(어택)에만 노트를 둔다. 노트는 [초, 레인, 드럼(0 킥 · 1 스네어 · 2 하이햇), 롱노트 누르는 시간(초, 0 이면 탭), 플릭 방향(-1 왼쪽 · 1 오른쪽 · 0 없음)]이고, 두 엄지 규칙은 게임(src/game/rhythm.ts)이 적용한다.')
    json.dump(data, open(JSON, 'w', encoding='utf-8'), ensure_ascii=False)


if __name__ == '__main__':
    main()
