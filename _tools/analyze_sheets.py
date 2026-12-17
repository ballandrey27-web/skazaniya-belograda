import numpy as np
from PIL import Image
from collections import deque

SHEETS = {
    "girl": (r"D:\My Game Ai\_tools\out\attach\33_3c56eca8.jpg", 6, 1),
    "merchant": (r"D:\My Game Ai\_tools\out\attach\34_d0bf69bb.jpg", 6, 1),
    "veg": (r"D:\My Game Ai\_tools\out\attach\35_79bbbb2b.jpg", 9, 4),
    "houses": (r"D:\My Game Ai\_tools\out\attach\36_d5c26dad.jpg", 3, 3),
    "chicken": (r"D:\My Game Ai\_tools\out\attach\18_b45ecab9.jpg", 8, 6),
    "rabbit": (r"D:\My Game Ai\_tools\out\attach\19_10a8c556.jpg", 8, 3),
}


def spans(v, gap=2, min_len=8):
    idx = np.where(v)[0]
    out = []
    if not len(idx):
        return out
    a = b = idx[0]
    for i in idx[1:]:
        if i - b <= gap:
            b = i
        else:
            if b - a + 1 >= min_len:
                out.append((int(a), int(b)))
            a = b = i
    if b - a + 1 >= min_len:
        out.append((int(a), int(b)))
    return out


for name, (path, cols, rows) in SHEETS.items():
    arr = np.asarray(Image.open(path).convert("RGB")).astype(np.int16)
    H, W = arr.shape[:2]
    mx = arr.max(2)
    mn = arr.min(2)
    cand = (mn >= 175) & ((mx - mn) <= 40)
    bg = np.zeros((H, W), dtype=bool)
    q = deque()
    for x in range(W):
        for y in (0, H - 1):
            if cand[y, x]:
                bg[y, x] = True
                q.append((y, x))
    for y in range(H):
        for x in (0, W - 1):
            if cand[y, x] and not bg[y, x]:
                bg[y, x] = True
                q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < H and 0 <= nx < W and cand[ny, nx] and not bg[ny, nx]:
                bg[ny, nx] = True
                q.append((ny, nx))
    fg = ~bg
    print(f"\n== {name} fg={fg.mean():.3f}")
    hh = H / rows
    for r in range(rows):
        y0, y1 = int(r * hh), int((r + 1) * hh)
        sp = spans(fg[y0:y1].any(0))
        print(f" row {r}: {len(sp)}", sp)
