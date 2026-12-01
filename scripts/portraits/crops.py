# 캐릭터 그림(public/assets/portraits)마다 머리 꼭대기 · 발끝 · 얼굴 가운데를 재서 src/data/portraitCrops.json 에 쓴다.
# 게임은 이 값으로 세 구도(얼굴 위주 face · 허리까지 상반신 bust · 허벅지까지 thigh)를 잘라 보여 준다 (src/ui/common.tsx Portrait).
# 두 표정이 한 장에 있는 그림(<캐릭터>.png · cbt/*.webp · tired/*.webp 꾀죄죄)은 왼쪽(#0) · 오른쪽(#1)을 따로 잰다.
# 실행: python scripts/portraits/crops.py  (그림을 바꾸거나 더하면 다시)
import json, os, sys
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')
DIR = os.path.join(ROOT, 'public/assets/portraits')
OUT = os.path.join(ROOT, 'src/data/portraitCrops.json')

def measure(a):
    """a: 알파(H×W). 돌려주는 값은 그 칸 기준 비율: top · bottom(세로), headX · bodyX(가로 가운데)"""
    h, w = a.shape
    m = a > 60
    rows = np.where(m.sum(1) >= 3)[0]
    top, bot = int(rows[0]), int(rows[-1])
    H = bot - top
    def cx(y0, y1):
        sub = m[y0:y1]
        xs = np.nonzero(sub)[1]
        return float(np.median(xs)) if len(xs) else w / 2
    # 얼굴: 머리 꼭대기에서 키의 6% ~ 14% (귀 · 왕관 · 머리카락 끝을 피해 얼굴 높이에서)
    head = cx(top + int(H * 0.06), top + int(H * 0.14))
    body = cx(top + int(H * 0.25), top + int(H * 0.55))
    return {'w': w, 'h': h, 'top': round(top / h, 4), 'bottom': round(bot / h, 4), 'headX': round(head / w, 4), 'bodyX': round(body / w, 4)}

out = {}
for name in sorted(os.listdir(DIR)) + [f'{sub}/{n}' for sub in ('cbt', 'tired') for n in sorted(os.listdir(os.path.join(DIR, sub)))]:
    p = os.path.join(DIR, name)
    if os.path.isdir(p) or not name.lower().endswith(('.png', '.webp')): continue
    im = Image.open(p).convert('RGBA')
    a = np.array(im)[..., 3]
    paired = not name.endswith('-base.png')
    if paired:
        w = a.shape[1] // 2
        for i in (0, 1): out[f'{name}#{i}'] = measure(a[:, i * w:(i + 1) * w])
    else:
        out[name] = measure(a)
json.dump(out, open(OUT, 'w'), ensure_ascii=False, separators=(',', ':'), sort_keys=True)
print(len(out), 'figures ->', OUT)
