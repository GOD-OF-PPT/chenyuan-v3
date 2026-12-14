"""Eight original Chinese landscape paintings and the ascension gate.

No source images, network calls, fonts or model downloads. PIL + NumPy only.
python scripts/world-paint.py [--out DIRECTORY] [wilderness sanctum_hub ...]
Coordinates in 1600x900 design space. Use 2x supersampling for brushwork and line art.
"""

import argparse
import random
from itertools import pairwise
from math import cos, pi, sin
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[1] / "src" / "assets" / "world"
W, H, S = 1600, 900, 2
X, Y = np.meshgrid(np.arange(W, dtype="float32"), np.arange(H, dtype="float32"))
# Paper, pooled ink, distant wash, near stone, flooring, moon, reflected light
palettes = {
    "wilderness": ("b9dbd6", "071b24", "377779", "183739", "254452", "fff1bd", "ff8a37"),
    "sanctum_hub": ("fce9c0", "0a2529", "509795", "265754", "47706a", "fffeda", "ffba66"),
    "sect": ("ffda95", "182529", "bd8257", "47524d", "50494a", "ffffbf", "ffb143"),
    "secret": ("799bd1", "070f29", "29547a", "103454", "183950", "eafffc", "5bfde5"),
    "tower": ("bc6251", "170e1a", "55233a", "321b27", "31222f", "ffde8c", "62eecc"),
    "terrace": ("ae89cc", "0c1029", "504882", "39395e", "202541", "fffad4", "ffbe5f"),
    "wanjian_tomb": ("d9957a", "130e1c", "694762", "382c3c", "332c39", "ffd46d", "ff7a37"),
    "cloud_sea_sky": ("b7eee3", "0a2431", "487a9a", "284c59", "1e4557", "ffffcc", "ffd773"),
}


def rgb(c):
    if isinstance(c, str):
        return tuple(bytes.fromhex(c))
    return tuple(int(max(0, min(255, v))) for v in c)


def mix(a, b, t):
    return rgb(x * (1 - t) + y * t for x, y in zip(rgb(a), rgb(b)))


def fade(c, a):
    return rgb(c)[:3] + (min(255, max(0, int(a))),)


def flat(p):
    return (round(p[0] * S), round(p[1] * S))


def poly(pts, c):
    draw.polygon([flat(p) for p in pts], fill=rgb(c))


def line(pts, c, width=1):
    draw.line([flat(p) for p in pts], fill=rgb(c), width=max(1, round(width * S)), joint="curve")


def oval(x, y, rx, ry, c):
    draw.ellipse([flat((x - rx, y - ry)), flat((x + rx, y + ry))], fill=rgb(c))


def bez(pts, n=30):
    a, b, c, d = pts
    return [
        tuple(
            a[j] * (1 - t) ** 3 + 3 * b[j] * t * (1 - t) ** 2 + 3 * c[j] * t * t * (1 - t) + d[j] * t**3
            for j in range(2)
        )
        for t in (k / n for k in range(n + 1))
    ]


def ring(x, y, rx, ry, c, l=1, lo=0, hi=2 * pi):
    n = max(8, int((hi - lo) * max(rx, ry) ** 0.5 * 1.6))
    line([(x + rx * cos(a), y + ry * sin(a)) for a in (lo + (hi - lo) * k / n for k in range(n + 1))], c, l)


def rough(a, b, k):
    if k < 0.82:
        return [a, b]
    mid = ((a[0] + b[0]) * 0.5 + U(-k, k) * 0.6, (a[1] + b[1]) * 0.5 + U(-k, k))
    return rough(a, mid, k * 0.53)[:-1] + rough(mid, b, k * 0.53)


def rocky(pts, k):
    return [p for a, b in pairwise(pts) for p in rough(a, b, k)[:-1]] + pts[-1:]


def grid(w, h):
    return np.asarray(
        Image.fromarray(nrng.uniform(-1, 1, (h, w)).astype("float32")).resize((W, H), Image.Resampling.BICUBIC)
    )


def arr(c):
    return np.array(rgb(c), dtype="float32")


def light(a, x, y, rx, ry, s, col):
    x1 = max(0, int(x - rx * 2))
    x2 = min(W, int(x + rx * 2) + 1)
    y1 = max(0, int(y - ry * 2))
    y2 = min(H, int(y + ry * 2) + 1)
    if x2 < x1 or y2 < y1:
        return
    k = np.exp(-(((X[y1:y2, x1:x2] - x) / rx) ** 2) - ((Y[y1:y2, x1:x2] - y) / ry) ** 2)
    a[y1:y2, x1:x2] += arr(col) * s * k[..., None]


def paper(a):
    return Image.fromarray(np.clip(a, 0, 255).astype("uint8"))


def canvas(pic):
    global art, draw
    art = pic.resize((W * S, H * S), Image.Resampling.BICUBIC)
    draw = ImageDraw.Draw(art, "RGBA")


def reduced():
    return art.resize((W, H), Image.Resampling.LANCZOS)


def seed(name):
    global nrng, R, U, C, sky, ink, haze, slate, base, moon, spark, glows
    number = sum((i + 1) * ord(c) for i, c in enumerate(name))
    R = random.Random(number)
    U = R.uniform
    C = R.choice
    nrng = np.random.default_rng(number)
    sky, ink, haze, slate, base, moon, spark = palettes.get(name, palettes["terrace"])
    glows = []


def wash(y, h, c, strength=1):
    for i in range(70):
        x = U(-120, W + 90)
        yy = y + U(-0.5, 0.5) * h
        oval(x, yy, U(35, 250), U(0.06, 0.28) * h, fade(c, U(4, 17) * strength))


def gold_dust(x, y, rx, ry, count, c="ffdf91", s=1):
    for k in range(count):
        cx = R.gauss(x, rx)
        cy = R.gauss(y, ry)
        size = U(0.2, 1.8) * s
        line([(cx, cy), (cx + U(0.5, 1.6) * size, cy - U(0.3, 1.3) * size)], fade(c, U(50, 230)), size * 0.66)


def peaks(y, top, scale, pigment, light):
    # Ink wash peaks with asymmetric cliff faces and ragged ridges.
    x = -140
    while x < 1760:
        x += U(95, 255) * scale
        ry = U(top, y * 0.65)
        h = y - ry
        w = U(102, 242) * scale
        a = x + U(-0.25, 0.22) * w
        summit = [
            (x - w, y + 47),
            (x - w * 0.68, y - 0.37 * h),
            (a - w * 0.20, ry + h * 0.09),
            (a, ry),
            (a + 0.12 * w, ry + U(0.01, 0.18) * h),
            (a + 0.35 * w, ry + h * 0.54),
            (x + 0.67 * w, y - 0.19 * h),
            (x + w, y + 36),
        ]
        edge = rocky(summit, w * 0.052)
        c = mix(pigment, light, U(0.0, 0.25))
        poly(edge + [(x + w, y + 165), (x - w, y + 165)], c)
        for j in range(48):
            px, py = C(edge)
            l = U(14, 115) * scale
            path = rough((px, py), (px + U(-0.35, 0.35) * l, py + l), l * 0.11)
            line(path, fade(light if px < a else ink, U(6, 43)), U(0.6, 4.5))
        for px, py in R.sample(edge, min(38, len(edge))):
            if U(0, 1) > 0.27:
                continue
            s = U(0.6, 5.2) * scale
            for t in range(3):
                oval(px + U(-6, 6) * scale, py + U(-5, 1) * scale, s, s * 0.5, fade(pigment, 132))
        line(edge, fade(light, 92), 0.8)


def pagoda(x, y, s, c, roofs=4):
    poly([(x - 18 * s, y), (x - 9 * s, y - 105 * s), (x + 9 * s, y - 105 * s), (x + 18 * s, y)], c)
    for k in range(roofs):
        yy = y - (17 + k * 23) * s
        r = (37 - k * 3) * s
        poly(
            [
                (x - r, yy - 7 * s),
                (x - r * 0.76, yy - 5 * s),
                (x - r * 0.31, yy - 12 * s),
                (x, yy - 21 * s),
                (x + r * 0.3, yy - 12 * s),
                (x + r * 0.76, yy - 5 * s),
                (x + r, yy - 7 * s),
                (x + r * 0.75, yy + 2 * s),
                (x - r * 0.75, yy + 2 * s),
            ],
            c,
        )
        line(
            [(x - r, yy - 7 * s), (x - r * 0.5, yy - 6 * s), (x + r * 0.5, yy - 6 * s), (x + r, yy - 7 * s)],
            fade(moon, 113),
            s,
        )
        for i in range(-1, 2):
            line([(x + i * 6 * s, yy + 5 * s), (x + i * 6 * s, yy + 11 * s)], fade(moon, 129), 2.7 * s)
    line([(x, yy - 11 * s), (x, yy - 42 * s)], c, 1.6 * s)
    oval(x, yy - 31 * s, s * 2, s * 2, c)


def waterfall(x, y, w, length, c):
    poly([(x, y), (x + w, y), (x + w * 1.5, y + length), (x - w * 0.5, y + length)], fade(c, 61))
    for i in range(round(w * 1.4)):
        t = U(0, 1)
        v = x + t * w
        a = U(0, 1)
        line([(v, y + U(-4, 4)), (v + w * (t - 0.5) * a, y + length * a)], fade(c, U(30, 100)), U(0.3, 1.8))


def landscape(kind):
    dark = kind in ("tower", "wanjian_tomb", "secret", "terrace")
    src = (260, 132, 69) if kind in ("wilderness", "sect") else (1230, 142, 89)
    if kind == "terrace":
        src = (798, 107, 128)
    if kind == "cloud_sea_sky":
        src = (1122, 241, 74)
    x, y, r = src
    a = (
        arr(ink if dark else haze)
        + (arr(sky) - arr(ink if dark else haze)) * np.clip(0.22 + Y / 218 + cloud * 0.25, 0, 1)[..., None]
    )
    light(a, x, y, 172, 160, 0.33, moon)
    canvas(paper(a))
    if dark:
        for k in range(430):
            d = U(0.3, 1.4)
            oval(U(0, W), U(0, 385), d, d, fade(moon, U(48, 215)))
    if kind == "secret":
        x, y, r = 1090, 132, 71
    if kind == "terrace":
        x, y, r = 800, 117, 110
    if kind == "wanjian_tomb":
        x, y, r = 473, 127, 79
    if kind not in ("secret", "terrace", "wanjian_tomb"):
        oval(x, y, r, r, fade(moon, 214))
    if kind == "tower":
        oval(x + 2, y - 2, r - 3, r - 3, ink)
    elif kind not in ("wilderness", "terrace", "secret", "wanjian_tomb"):
        ring(x, y, r + 5, r + 5, fade(moon, 146), 1)
        ring(x, y, r + 9, r + 9, fade(moon, 97), 0.5)
    peaks(199, -36, 0.74, mix(sky, haze, 0.42), sky)
    wash(169, 64, sky, 2)
    if kind in ("secret", "terrace", "wanjian_tomb"):
        oval(x, y, r, r, moon)
        for i in range(450):
            a = i * 0.618 * pi * 2
            s = U(0.08, 0.87) * r
            oval(x + s * cos(a), y + s * sin(a), U(1, 9), U(0.45, 4), fade(haze, U(2, 9)))
        if kind == "wanjian_tomb":
            oval(x + 2, y - 1, r - 5, r - 5, ink)
        ring(x, y, r + 3, r + 3, fade(moon, 169), 1.35)
        for i in range(39):
            a = U(-pi, pi)
            dx, dy = cos(a), sin(a)
            f = U(4, 32)
            line(
                [(x + dx * (r + 4), y + dy * (r + 4)), (x + dx * (r + f), y + dy * (r + f))],
                fade(moon, U(21, 106)),
                U(0.65, 2),
            )
        glows.append((x, y, r * 1.88, r * 1.58, 0.21, moon))
    peaks(300, 27, 1.23, mix(sky, haze, 0.79), sky)
    if kind == "wanjian_tomb":
        oval(x, y, r, r, moon)
        oval(x + 1, y - 2, r - 4, r - 4, ink)
    for u, v, s in [(371, 184, 0.58), (1081, 124, 0.50), (1432, 204, 1.26), (93, 180, 0.89)]:
        pagoda(u, v, s, mix(haze, slate, 0.47))
    wash(235, 86, sky, 1.72)
    peaks(446, 123, 1.08, mix(haze, slate, 0.40), sky)
    if kind in ("wilderness", "sanctum_hub", "secret", "cloud_sea_sky"):
        waterfall(191, 228, 49, 360, sky)
        waterfall(253, 226, 15, 314, moon)
        waterfall(1326, 216, 71, 437, sky)
        waterfall(1422, 219, 19, 380, sky)
    wash(352, 150, sky, 2.4)
    a = np.asarray(reduced(), dtype="float32")
    fog = np.clip(0.27 + cloud * 0.37 + 0.36 * np.sin(Y * 0.038) + 0.24 * grain, 0, 1) * np.clip(
        (Y - 61) / 248, 0, 1
    )
    a += (arr(sky) - a) * (fog * 0.54)[..., None]
    a += (arr(slate) - a) * np.clip((Y - 423) / 330, 0, 0.7)[..., None]
    canvas(paper(a))
    # In the far distance the birds are calligraphic strokes.
    for k in range(14):
        t = U(0, 1)
        xx = x + 125 * t - 155
        yy = y + 17 * t + U(-10, 24)
        r = U(1.8, 7)
        line([(xx - r, yy - r * 0.5), (xx, yy), (xx + r * 0.7, yy - r * 0.74)], fade(ink, 137), 1.25)
    if kind in ("wilderness", "secret", "sanctum_hub"):
        for k in range(1760):
            y = U(440, 897)
            x = U(0, W)
            line([(x, y), (x + U(5, 69), y)], fade(C([haze, moon, sky]), U(10, 47)), U(0.25, 1.9))


def leaf(x, y, ang, s, color, thin=False):
    u, v = cos(ang) * s, sin(ang) * s
    f = U(0.06, 0.12) if thin else U(0.16, 0.34)
    poly(
        [
            (x, y),
            (x + u * 0.35 - v * f, y + v * 0.35 + u * f),
            (x + u, y + v),
            (x + u * 0.36 + v * f, y + v * 0.36 - u * f),
        ],
        color,
    )


def rock(x, y, r, c):
    path = rocky(
        [
            (x - r, y),
            (x - 0.56 * r, y - r * 0.6),
            (x + 0.09 * r, y - r * U(0.67, 1.1)),
            (x + 0.7 * r, y - 0.47 * r),
            (x + r, y + 3),
        ],
        r * 0.077,
    )
    poly(path, c)
    mid = (x + 0.31 * r, y - r * 0.13)
    for i in range(0, len(path) - 2, 2):
        shade = mix(ink, haze, U(0.15, 0.85))
        poly(path[i : i + 3] + [mid], fade(shade, U(20, 125)))
    line(path[: len(path) * 2 // 3], fade(moon, 72), 1.13)
    for i in range(round(r / 5)):
        a, b = C(path)
        leaf(a, b, U(-2.55, -0.31), U(3, 22), C([slate, ink, mix(haze, moon, 0.20)]), True)


def shore(x0, x1, y, depth=20):
    for k in range(round((x1 - x0) / 26)):
        x = U(x0, x1)
        b = y + U(0, depth)
        rock(x, b, U(17, 76), mix(slate, ink, U(0.1, 0.87)))


def foliage(cx, cy, r, leafs, mode):
    # Dappled ink clusters. Dark strokes gather below the lit edge.
    for i in range(63):
        theta = U(0, pi * 2)
        d = r * U(0.10, 1)
        x = cx + cos(theta) * d
        y = cy + sin(theta) * d * 0.50
        col = leafs[int(max(0, min(3, (cy - y) * 3 / r + 1.73 + U(-1, 1))))]
        if mode == "pine":
            oval(x, y, r * 0.175, r * 0.08, fade(col, U(126, 229)))
            for i in range(5):
                leaf(x, y, U(-3.14, 0), U(0.08, 0.16) * r, fade(col, 164), True)
        elif mode == "sakura":
            oval(x, y, U(2, 8), U(1, 6), fade(col, U(136, 246)))
            for i in range(4):
                oval(x + U(-11, 11), y + U(-5, 6), U(1, 4), U(0.5, 3), fade(C(leafs), 207))
        else:
            leaf(x, y, U(-3.14, 3.14), U(7, 19), fade(col, 213))
            for i in range(3):
                leaf(x + U(-9, 9), y + U(-6, 6), U(0, pi), U(2, 12), C(leafs))


def tree(x, y, r, dx=1, mode="maple", seedAngle=-1.34):
    pal = {
        "maple": ["541917", "a42713", "d9471d", "fb8d31"],
        "sakura": ["90453e", "d8766d", "f4aa94", "ffe5c9"],
        "pine": [ink, "0c3636", "23625b", "639579"],
        "fire": ["310d1e", "670e20", "b82b2a", "f96630"],
    }[mode]

    def branch(x, y, s, a, l, w):
        if l <= 0 or s < 11:
            foliage(x, y, U(0.12, 0.20) * r, pal, mode)
            return
        b = a + U(-0.54, 0.54)
        x1 = x + cos(a) * s * dx
        y1 = y + sin(a) * s
        x2 = x1 + cos(b) * s * 0.45 * dx
        y2 = y1 + sin(b) * s * 0.45
        path = rough((x, y), (x1, y1), s * 0.106) + [(x2, y2)]
        line(path, mix(ink, "120f0d", 0.48), w)
        line([(u + dx * w * 0.29, v) for u, v in path], fade("7b6141", 147), w * 0.15)
        line([(u + dx * w * 0.36, v - 1) for u, v in path], fade("c69d56", 111), max(0.5, w * 0.038))
        branch(x2, y2, s * U(0.57, 0.74), min(0.21, max(-2.18, b + U(-0.27, 0.28))), l - 1, w * 0.63)
        branch(
            x1, y1, s * U(0.43, 0.69), min(0.83, max(-2.91, a + C([-1, 1]) * U(0.45, 1.14))), l - 1, w * 0.49
        )
        if l == 2:
            branch(x2, y2, s * 0.6, a + U(-1.39, 1.44), 0, 1)

    branch(x, y, r * 0.267, seedAngle, 6, max(5, r * 0.085))


def bamboo(x, y, s, count):
    for k in range(count):
        x0 = x + U(-s, s) * 0.18
        t = U(-0.23, 0.23)
        w = U(4, 14) * s / 340
        col = mix(ink, slate, U(0.04, 0.75))
        for j in range(6):
            y0 = y - j * s * 0.15
            a = x0 + t * (y0 - y)
            u = a - t * s * 0.15
            v = y0 - s * 0.15
            line([(a, y0), (u, v)], col, w)
            line([(a + w * 0.28, y0), (u + w * 0.28, v)], fade(sky, 62), w * 0.18)
            line([(a - w * 0.60, y0), (a + w * 0.56, y0 - 1)], ink, w * 0.19)
            if U(0, 1) > 0.54:
                b = C([-1, 1]) * U(23, 81)
                line([(a, y0), (a + b, y0 - 48)], col, 1.6)
                for i in range(12):
                    leaf(a + b * U(0.55, 1.10), y0 - U(25, 67), U(-pi, pi), U(17, 53), col, True)


def lantern(x, y, r, cord=45, col="d73917"):
    line([(x, y - cord), (x, y)], ink, 1.3)
    line([(x, y + r), (x, y + r * 2.3)], col, max(1, r * 0.17))
    oval(x, y, r, r * 1.24, "391718")
    oval(x, y, r * 0.93, r * 1.13, col)
    oval(x, y, r * 0.65, r * 1.04, "ff8e29")
    oval(x, y, r * 0.43, r * 0.89, "ffcd63")
    for k in [-0.68, -0.35, 0, 0.35, 0.68]:
        line(
            [(x - r * (1 - k * k) ** 0.5, y + r * k), (x + r * (1 - k * k) ** 0.5, y + r * k)],
            fade("7c3415", 142),
            0.78,
        )
    for k in [-1, 1]:
        line([(x - r * 0.51, y + k * r * 1.07), (x + r * 0.51, y + k * r * 1.07)], ink, r * 0.22)
        line([(x - r * 0.45, y + k * r), (x + r * 0.45, y + k * r)], moon, r * 0.051)
    glows.append((x, y, r * 3.8, r * 3.7, 0.47, "ff7d26"))


def roof(x, y, w, h):
    # Upturned eaves built from bent, individually edged ceramic roof tiles.
    def tile(t, v):
        return (x + w * t * (0.66 + 0.34 * v), y - h * (1 - v) - abs(t) ** 3 * h * (0.17 + 0.39 * v))

    pts = [tile(t / 48, 1) for t in range(-48, 49)]
    poly(pts + [(x + w * 0.72, y - h - 18), (x - w * 0.72, y - h - 18)], ink)
    for i in range(-55, 55):
        a = i / 55
        b = (i + 1) / 55
        c = mix(ink, slate, U(0.25, 0.86))
        path = [tile(a, j * 0.1) for j in range(11)]
        poly(path + [tile(b, j * 0.1) for j in range(10, -1, -1)], c)
        line(path, fade(haze, 137), 1.45)
        line([tile(a + 0.0125, j * 0.1) for j in range(11)], fade(ink, 213), 2)
        for v in range(2, 10, 2):
            line([tile(a, v * 0.1), tile(b, v * 0.1)], fade(ink, 150), 0.87)
        tx, ty = tile(a, 1)
        oval(tx, ty, 2.45, 2.1, ink)
        oval(tx, ty, 1.20, 0.78, haze)
    line([(u, v + 9) for u, v in pts], ink, 13)
    line([(u, v + 12) for u, v in pts], fade("d8ab5d", 175), 2)
    line([(u, v + 5) for u, v in pts], fade("936038", 176), 3)
    for d in (-1, 1):
        tx, ty = tile(d, 1)
        line([(tx - d * 55, ty + 20), (tx, ty), (tx + d * 18, ty - 19), (tx + d * 17, ty - 35)], ink, 5)
        line([(tx - d * 55, ty + 18), (tx, ty - 3), (tx + d * 15, ty - 20)], "bea665", 1.33)
        for p in [11, 24, 37]:
            oval(tx - d * p, ty + p * 0.33 - 5, 3, 6, ink)


def hall(x, y, w, h, broken=False):
    # Star-shaped fretwork behind the columns, diffuse light from the shrine.
    col = "4c2019" if broken else "744027"
    top = y - h
    poly([(x - w, top - 66), (x + w, top - 66), (x + w, y), (x - w, y)], ink)
    for i in range(-6, 6):
        u = x + i * w / 6
        v = u + w / 6
        if (broken and abs(i + 1) <= 1) or i == 0:
            continue
        poly(
            [(u + 4, top + 18), (v - 4, top + 18), (v - 4, y - 12), (u + 4, y - 12)],
            C(["854627", "8a3f22", "bb7437", "482a1f"]),
        )
        for j in range(7):
            line([(u + 4 + j * (v - u - 8) / 6, top + 14), (u + 4 + j * (v - u - 8) / 6, y - 10)], ink, 2.7)
        for j in range(7):
            line([(u + 4, top + 18 + j * (h - 32) / 6), (v - 4, top + 18 + j * (h - 32) / 6)], ink, 1.8)
        line([(u, top), (u, y)], col, 6)
    for i in range(-3, 4):
        u = x + i * w / 3
        line([(u, top - 20), (u, y)], ink, 21)
        line([(u, top - 20), (u, y)], col, 14)
        line([(u - 5, top), (u - 5, y)], fade("f08742", 112), 2.3)
        for j in (0, 1, 2):
            line([(u - 34 + j * 7, top + 3 + j * 7), (u + 34 - j * 7, top + 3 + j * 7)], ink, 7)
            line(
                [(u - 29 + j * 7, top + 4 + j * 7), (u + 29 - j * 7, top + 4 + j * 7)], fade("bc8e4f", 134), 1.8
            )
        line([(u - 13, y - 4), (u + 13, y - 4)], slate, 12)
    for j in range(5):
        yy = y + j * 7
        u = w + 18 + j * 12
        line([(x - u, yy), (x + u, yy)], ink, 8)
        line([(x - u, yy - 3), (x + u, yy - 3)], slate, 5)
        line([(x - u, yy - 5), (x + u, yy - 5)], fade(sky, 118), 0.88)
    roof(x, top, w * 1.35, h * 0.76)
    for d in (-1, 1):
        for n in [0, 1]:
            lantern(x + d * w * (0.81 + 0.15 * n), top + (52 if n else 36), 12 if n else 15, 57)
        if broken:
            x0 = x + d * w * 0.29
            poly(
                [
                    (x0 - 23, top + 12),
                    (x0 + 13, top + 12),
                    (x0 + 22, y - 20),
                    (x0 + 4, y - 34),
                    (x0 - 3, y - 12),
                    (x0 - 10, y - 54),
                    (x0 - 19, y - 27),
                ],
                "681a13",
            )
            line([(x0 - 20, top + 18), (x0 - 11, y - 44)], "b16c37", 2)


def lotus(x, y, r, c):
    oval(x, y, r * 1.6, r * 0.48, mix(haze, ink, 0.52))
    for i in range(11):
        a = i * pi / 5.5
        leaf(x, y - 0.14 * r, a, r * U(0.7, 1.3), mix(c, moon, U(0.1, 0.87)))
    glows.append((x, y, r * 2.6, r * 2, 0.29, c))


def sword(x, y, r, ang, c):
    def pt(a, b):
        return (x + (a * cos(ang) + b * sin(ang)) * r, y + (a * sin(ang) - b * cos(ang)) * r)

    poly([pt(-0.07, 0), pt(-0.045, 0.76), pt(0.045, 0.76), pt(0.07, 0)], ink)
    poly([pt(-0.057, 0), pt(-0.03, 0.77), pt(0, 0.66), pt(0, 0)], mix(c, ink, 0.59))
    line([pt(-0.051, 0), pt(-0.031, 0.69), pt(-0.017, 0.77)], fade(c, 193), 2)
    line([pt(0, 0.7), pt(0, 1)], ink, r * 0.037)
    for i in range(10):
        line([pt(-0.017, 0.76 + i * 0.023), pt(0.017, 0.779 + i * 0.023)], fade(c, 106), r * 0.008)
    for d in [-1, 1]:
        poly([pt(0, 0.64), pt(d * 0.125, 0.70), pt(d * 0.19, 0.78), pt(0, 0.726)], ink)
        line([pt(0, 0.67), pt(d * 0.126, 0.714), pt(d * 0.19, 0.78)], c, 1.83)
    oval(*pt(0, 1), r * 0.034, r * 0.031, ink)
    oval(*pt(0, 1), r * 0.017, r * 0.013, c)
    glows.append((*pt(0, 0.678), r * 0.17, r * 0.19, 0.32, c))


def dais(y, rx, ry, kind):
    x = W / 2
    if kind in ("tower", "terrace", "wanjian_tomb"):
        sides = 12 if kind != "terrace" else 128
        path = [
            (x + rx * cos(a), y + ry * sin(a)) for a in ((i + 0.5) * 2 * pi / sides for i in range(sides + 1))
        ]
    else:
        path = [(x - rx, y), (x, y - ry), (x + rx, y), (x, y + ry), (x - rx, y)]

    def border(s, down, c, w):
        line([(x + (a - x) * s, y + (b - y) * s + down) for a, b in path], c, w)

    poly([(u, v + 122) for u, v in path], ink)
    border(1, 64, slate, 130)
    border(1, 97, ink, 16)
    border(1, 76, mix(ink, haze, 0.45), 12)
    for j in range(50):
        u = U(-rx, rx)
        v = y + ry * max(0, 1 - abs(u / rx) ** (2 if kind in ("tower", "terrace", "wanjian_tomb") else 1)) ** (
            0.5 if kind in ("tower", "terrace", "wanjian_tomb") else 1
        )
        line([(x + u, v + 48), (x + u, v + 89)], fade(ink, 102), U(4, 19))
    border(1, 33, mix(ink, slate, 0.43), 33)
    border(1, 23, mix(ink, moon, 0.33), 3)
    border(1, 9, ink, 20)
    mask = Image.new("L", art.size)
    ImageDraw.Draw(mask).polygon([flat(p) for p in path], fill=255)
    st = Image.new("RGB", art.size, rgb(base))
    g = ImageDraw.Draw(st, "RGBA")
    # Inlaid flagstones, scuffs, channel lines. Clip every mark to the dais.
    tile = 85 if kind == "wilderness" else 112

    def iso(i, j):
        return (x + (i - j) * tile, y + (i + j) * tile * ry / rx)

    for a in range(-10, 10):
        for b in range(-10, 10):
            pts = [iso(a, b), iso(a + 1, b), iso(a + 1, b + 1), iso(a, b + 1)]
            u, v = iso(a + 0.5, b + 0.5)
            if abs(u - x) > rx + tile or abs(v - y) > ry + tile:
                continue
            tone = C([ink, haze, sky])
            g.polygon([flat(p) for p in pts], fill=fade(tone, U(3, 18)))
            path0 = pts + [pts[0]]
            g.line([flat((a, b + 1.9)) for a, b in path0], fill=fade(sky, 41), width=round(1.3 * S))
            g.line([flat(p) for p in path0], fill=fade(ink, 113), width=round(1.7 * S))
            if U(0, 1) < 0.48:
                crack = rough(C(pts), (u + U(-20, 20), v + U(-16, 16)), 10)
                g.line([flat((a, b + 1)) for a, b in crack], fill=fade(sky, 38), width=2)
                g.line([flat(p) for p in crack], fill=fade(ink, 141), width=round(U(0.6, 1.6) * S))
            for i in range(17):
                u0 = u + U(-tile * 0.72, tile * 0.72)
                v0 = v + U(-tile * 0.35, tile * 0.35)
                g.line(
                    [flat((u0, v0)), flat((u0 + U(1, 6), v0 - U(-2, 2)))],
                    fill=fade(C([ink, sky]), U(7, 45)),
                    width=2,
                )
    art.paste(st, (0, 0), mask)
    for ratio, width, c in [
        (1, 3, ink),
        (0.993, 3, mix(base, moon, 0.39)),
        (0.958, 9, slate),
        (0.949, 1.5, ink),
        (0.94, 2, mix(base, moon, 0.46)),
    ]:
        border(ratio, 0, c, width)
    if kind == "wilderness":
        return
    c = "eab66d" if kind != "secret" else "8cebd6"
    r = rx * (0.78 if kind in ("tower", "terrace", "wanjian_tomb") else 0.556)
    f = ry / rx

    def polar(t, a):
        return (x + cos(a) * r * t, y + sin(a) * r * f * t)

    alpha = 142 if kind == "terrace" else 81
    for t, wid in [
        (1, 3),
        (0.986, 1.5),
        (0.948, 1),
        (0.775, 2),
        (0.64, 1),
        (0.35, 2),
        (0.318, 4),
        (0.28, 1),
        (0.142, 1),
    ]:
        ring(x, y, r * t, r * f * t, fade(c, alpha * 0.74), wid)
    for k in range(12):
        a = k * pi / 6
        if kind in ("sanctum_hub", "secret"):
            pts = [polar(0.13, a), polar(0.49, a + 0.22), polar(0.63, a + 0.16), polar(0.765, a)]
            line(
                bez(pts) + bez([pts[-1], polar(0.63, a - 0.16), polar(0.49, a - 0.22), pts[0]]),
                fade(c, alpha),
                1.64,
            )
            line(
                bez([polar(0.68, a), polar(0.38, a - 0.17), polar(0.37, a + 0.13), polar(0.21, a)]),
                fade(c, alpha * 0.8),
                0.88,
            )
        else:
            line([polar(0.344, a), polar(0.95, a + 0.12)], fade(c, alpha * 0.44), 1.18)
            line(
                [polar(0.7, a), polar(0.87, a - 0.128), polar(0.96, a), polar(0.87, a + 0.128), polar(0.7, a)],
                fade(c, alpha * 0.93),
                1.16,
            )
        xx, yy = polar(0.86, a)
        ring(xx, yy, 8, 4, fade(c, alpha * 1.33), 1.3)
        for n in range(-7, 8):
            t = a + n * 0.033
            line([polar(0.953, t), polar(0.979 if n % 3 == 0 else 0.966, t)], fade(c, alpha), 1.96)
        if kind == "terrace":
            prev = None
            for j in range(6):
                xx, yy = polar(U(0.42, 0.68), a + U(0.06, 0.46))
                if prev:
                    line([prev, (xx, yy)], fade(c, 129), 0.9)
                oval(xx, yy, 1.92, 1.46, moon)
                glows.append((xx, yy, 9, 8, 0.26, moon))
                prev = (xx, yy)


def rail(a, b, n, lamps=False):
    def post(x, y, bright):
        col = mix(haze, ink, 0.48)
        for height, width in [(0, 15), (8, 11), (18, 8), (57, 11), (63, 15), (70, 11)]:
            poly(
                [
                    (x - width, y - height),
                    (x - width, y - height - 9),
                    (x + width, y - height - 9),
                    (x + width, y - height),
                ],
                ink,
            )
            line([(x - width + 1, y - height - 9), (x + width - 2, y - height - 9)], haze, 2)
        line([(x, y - 18), (x, y - 64)], ink, 16)
        line([(x - 4, y - 15), (x - 4, y - 63)], col, 5)
        line([(x - 7, y - 22), (x - 7, y - 54)], fade(moon, 62), 1.85)
        oval(x, y - 86, 8, 9, ink)
        oval(x - 3, y - 87, 4, 5, col)
        if bright:
            poly([(x - 13, y - 77), (x - 14, y - 109), (x + 14, y - 109), (x + 13, y - 77)], ink)
            poly([(x - 10, y - 80), (x - 10, y - 107), (x + 10, y - 107), (x + 10, y - 80)], spark)
            line([(x - 3, y - 77), (x - 3, y - 110)], ink, 1.9)
            poly([(x - 24, y - 107), (x, y - 128), (x + 24, y - 107)], ink)
            line([(x - 23, y - 107), (x - 2, y - 128), (x + 22, y - 107)], fade(sky, 118), 1.4)
            oval(x, y - 127, 3.5, 5, ink)
            glows.append((x, y - 93, 48, 48, 0.59, spark))
            glows.append((x, y - 93, 13, 14, 0.62, moon))

    def at(t):
        return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)

    for dy, w0 in [(6, 7), (26, 5), (49, 9)]:
        for offset, k, c in [(0, w0 + 4, ink), (-2, w0, slate), (-w0 * 0.65, 1.2, fade(moon, 97))]:
            line([(x, y - dy + offset) for x, y in [a, b]], c, k)
    for i in range(n + 1):
        post(*at(i / n), lamps and i in (0, n))


def building_foundation(x, y, w):
    poly([(x - w, y - 7), (x + w, y - 7), (x + w - 24, y + 117), (x - w + 16, y + 138)], ink)
    for j in range(6):
        xx = x - w + 6
        yy = y + 4 + j * 19
        while xx < x + w - 18:
            n = min(xx + U(21, 74), x + w - 3)
            c = mix(ink, slate, U(0.28, 0.87))
            poly([(xx, yy), (n - 2, yy), (n - 2, yy + 16), (xx, yy + 16)], c)
            line([(xx, yy), (n, yy)], fade(haze, 98), 0.88)
            xx = n
    for i in range(37):
        rock(U(x - w, x + w), y + 133 + U(0, 41), U(29, 81), mix(slate, ink, U(0.18, 0.86)))


def stairs(cx, y, w, d, run, depth, n):
    def p(k, off):
        return (cx + run * k * d + off * (w + k * 0.7), y + k * depth)

    for k in range(n):
        a, b = p(k, -1), p(k, 1)
        u, v = p(k + 1, -1), p(k + 1, 1)
        poly([a, b, v, u], mix(haze, ink, U(0.29, 0.59)))
        line([u, v], ink, depth * 0.36)
        line([(u[0], u[1] - 2), (v[0], v[1] - 2)], fade(sky, 98), 1.3)
        for j in range(8):
            x1 = U(a[0], b[0])
            y1 = a[1] + U(0, depth)
            line([(x1, y1), (x1 + U(1, 11), y1)], fade(ink, 69), 1.1)
    for i in (-1, 1):
        rail(p(0, i), p(n, i), 2)
        line([p(0, i), p(n, i)], slate, 11)
        line([p(0, i), p(n, i)], fade(sky, 111), 1.32)


def moss(x, y, rx, ry, n):
    for i in range(n):
        px = x + R.gauss(0, rx)
        py = y + R.gauss(0, ry)
        s = U(1, 6)
        oval(px, py, s, s * 0.41, fade(C(["0b2422", "54703a", "193c2c", "77823a"]), U(81, 179)))


def brazier(x, y, s, c):
    for i in range(6):
        oval(x, y - i * s * 7, s * (19 - i * 1.4), s * 7, ink)
        ring(x, y - i * 7 * s, s * (18 - i * 1.4), s * 7, fade("c1ae72", 132), 1)
    poly(
        [
            (x - 12 * s, y - 31 * s),
            (x - 29 * s, y - 56 * s),
            (x + 29 * s, y - 56 * s),
            (x + 12 * s, y - 31 * s),
        ],
        ink,
    )
    ring(x, y - 56 * s, 30 * s, 9 * s, "dbac6b", 2.41)
    for k in range(33):
        xx = x + U(-15, 15) * s
        yy = y - 55 * s
        h = U(8, 41) * s
        poly([(xx - s * 3, yy), (xx + U(-9, 11) * s, yy - h), (xx + 4 * s, yy)], fade(C([c, moon]), U(76, 218)))
    glows.append((x, y - 61 * s, 41 * s, 46 * s, 0.71, c))
    gold_dust(x, y - 94 * s, 11, 19, 24, c)


def silk(x, y, endx, endy, c, n=12):
    pts = bez([(x, y), (x + 90, y + 87), (endx - 68, endy + 89), (endx, endy)], n)
    line(pts, ink, 2.1)
    for i, (xx, yy) in enumerate(pts):
        if i % 2 == 0:
            continue
        k = U(9, 31)
        poly([(xx - 5, yy), (xx + 5, yy), (xx + 3, yy + k), (xx - 6, yy + k + 4)], c)
        line([(xx - 3, yy + 4), (xx + 3, yy + 3)], fade(moon, 171), 1.35)
        line([(xx, yy + 6), (xx - 1, yy + k * 0.8)], fade(moon, 171), 1)


def crags(x, y, width, c):
    for k in range(36):
        xx = x + U(-width, width)
        yy = y + U(0, 94)
        r = U(30, 114)
        path = rocky(
            [
                (xx - r, yy + 143),
                (xx - r * 0.5, yy + 43),
                (xx + r * 0.03, yy),
                (xx + r * 0.5, yy + 44),
                (xx + r, yy + 176),
            ],
            7.4,
        )
        poly(path, mix(c, ink, U(0.16, 0.75)))
        for p in path[2:-2:3]:
            line(rough(p, (p[0] + U(-46, 25), p[1] + U(40, 94)), 5), fade(haze, 53), U(1, 4))
        line(path[: len(path) // 2], fade(sky, 64), 1.17)
        if k % 3 == 0:
            moss(xx, yy + 11, 14, 8, 29)


def cloudbank(x, y, r, c):
    # Overlapping S-shaped wisps. Their underside breaks into thin ragged strokes.
    for i in range(6):
        xx = x + r * (i * 0.17 - 0.52)
        yy = y + r * 0.1 * sin(i * 1.81)
        rad = r * U(0.12, 0.26)
        path = bez(
            [
                (xx - rad, yy + rad * 0.38),
                (xx + rad * 0.12, yy + rad * 0.31),
                (xx - rad * 0.41, yy - rad * 0.6),
                (xx + rad * 0.23, yy - rad * 0.38),
            ]
        )
        path += bez(
            [
                path[-1],
                (xx + rad * 0.59, yy - rad * 0.22),
                (xx + rad * 0.3, yy + rad * 0.05),
                (xx + rad * 0.31, yy - rad * 0.06),
            ]
        )
        end = bez(
            [
                path[-1],
                (xx + rad * 0.78, yy - rad * 0.36),
                (xx + rad, yy + rad * 0.41),
                (xx + rad * 1.6, yy + rad * 0.5),
            ]
        )
        line(path + end, fade(moon, 128), 1.22)
        for j in range(10):
            line(
                [(u + U(-1, 1), v + 3 + j * rad * 0.06) for u, v in path + end],
                fade(c, 26 - 2 * j),
                rad * 0.057,
            )
        line([(u, v + 6) for u, v in path], fade(moon, 72), 1.2)
        line(
            bez(
                [
                    (xx + rad * 0.1, yy),
                    (xx - rad * 0.38, yy - rad * 0.34),
                    (xx + rad * 0.37, yy - rad * 0.47),
                    (xx + rad * 0.07, yy - rad * 0.13),
                ]
            ),
            fade(moon, 113),
            1.5,
        )


def floating_island(x, y, s):
    # Cracked, terraced shale pillars suspended in the cloud sea.
    pts = [
        (x + s * u, y + s * v)
        for u, v in [
            (-120, 12),
            (-72, 78),
            (-49, 136),
            (-42, 118),
            (-15, 218),
            (8, 161),
            (17, 194),
            (46, 104),
            (52, 125),
            (112, 12),
            (11, -38),
            (-120, 12),
        ]
    ]
    poly(rocky(pts, 9 * s), mix(ink, haze, 0.36))
    for u in range(-97, 100, 12):
        v = U(24, 57) + (1 - abs(u) / 103) * U(50, 142)
        line(
            rough((x + u * s, y + s * 12), (x + u * s * 0.32, y + s * v), s * 7),
            fade(C([haze, ink, sky]), U(26, 137)),
            s * U(2, 9),
        )
    poly([(x - s * 120, y + 9 * s), (x, y - 36 * s), (x + 109 * s, y + 12 * s), (x + 2 * s, y + 44 * s)], slate)
    for i in range(4):
        line(
            [
                (x - 120 * s, y + s * (9 + i * 4)),
                (x, y + s * (44 + i * 4)),
                (x + s * 109, y + s * (12 + i * 4)),
            ],
            fade(moon, 88 - i * 13),
            0.89,
        )
    for i in range(36):
        a = U(-1, 1)
        u = x + s * a * 102
        v = y + s * (34 - 24 * abs(a))
        oval(u, v, s * U(2, 11), s * U(2, 5), mix(ink, haze, U(0.06, 0.89)))
    for j in range(7):
        x0 = x + U(-168, 152) * s
        y0 = y + U(69, 215) * s
        poly([(x0 - 6 * s, y0), (x0 + 5 * s, y0 - 3 * s), (x0, y0 + 10 * s)], fade(slate, 180))


def frame(kind):
    if kind == "wilderness":
        building_foundation(1155, 252, 285)
        hall(1155, 261, 271, 154, True)
        bamboo(90, 438, 484, 10)
        bamboo(1483, 420, 366, 8)
        shore(1024, 1650, 371, 34)
        shore(-60, 453, 392, 36)
        tree(60, 420, 430, 1, "maple", -0.99)
        tree(1345, 387, 261, 1, "pine", -1.03)
        lantern(204, 274, 14, 125)
        dais(492, 732, 346, kind)
        stairs(1137, 275, 79, -1, 6.4, 9, 8)
        rail((204, 422), (470, 298), 3)
        rail((1282, 375), (1438, 446), 2)
        silk(1181, 117, 1402, 83, "a02b18")
        for u, v in [(202, 468), (454, 325), (1211, 375), (984, 754)]:
            moss(u, v, 59, 17, 215)
        stairs(353, 629, 78, -1, 12, 17, 19)
        stairs(1229, 631, 86, 1, 12, 17, 21)
        rail((93, 508), (254, 580), 2, True)
        rail((1361, 582), (1503, 515), 2, True)
        rail((469, 686), (652, 770), 3)
        rail((926, 782), (1124, 689), 3)
        crags(153, 770, 196, slate)
        crags(1391, 749, 188, slate)
        tree(101, 1011, 293, 1, "maple", -0.97)
        bamboo(1560, 908, 354, 7)
        bamboo(27, 900, 295, 5)
    elif kind == "sanctum_hub":
        building_foundation(405, 231, 205)
        hall(405, 248, 183, 137)
        pagoda(1237, 252, 1.62, mix(slate, haze, 0.19), 5)
        waterfall(132, 283, 63, 525, sky)
        waterfall(1290, 195, 116, 525, sky)
        tree(1439, 422, 449, -1, "sakura", -1.12)
        tree(156, 402, 337, 1, "pine", -1.24)
        shore(1080, 1610, 394, 40)
        shore(-90, 349, 381, 56)
        dais(472, 709, 351, kind)
        stairs(432, 261, 71, 1, 5, 8, 11)
        rail((1094, 275), (1360, 408), 3)
        rail((123, 497), (419, 645), 3)
        rail((1163, 645), (1476, 493), 3)
        stairs(803, 786, 92, 0, 0, 11, 18)
        crags(207, 779, 188, slate)
        crags(1406, 771, 171, slate)
        tree(101, 939, 354, 1, "sakura", -1.03)
        tree(1534, 977, 359, -1, "pine", -1.26)
        lantern(230, 763, 18, 73)
        lantern(1318, 697, 15, 70)
    elif kind == "sect":
        building_foundation(1238, 224, 171)
        hall(1238, 242, 145, 125)
        silk(248, 99, 672, 20, "a63e17")
        bamboo(1491, 450, 450, 5)
        tree(109, 390, 309, 1, "pine", -1.08)
        dais(475, 748, 362, kind)
        for d in (-1, 1):
            rail((800 + d * 676, 429), (800 + d * 344, 275), 4, True)
            rail((800 + d * 663, 531), (800 + d * 226, 737), 6)
            shore(800 + d * 650 - 135, 800 + d * 650 + 181, 864, 90)
        stairs(800, 771, 133, 0, 0, 14, 15)
        for d in (-1, 1):
            brazier(800 + d * 564, 489, 1.1, "ff8b18")
            cloudbank(800 + d * 482, 851, 482, fade(sky, 138))
    elif kind == "secret":
        wash(451, 530, "3974a2", 2.5)
        for k in range(120):
            x = U(35, 1555)
            y = U(323, 893)
            lotus(x, y, U(2, 10), "3ccbb6")
        tree(1438, 408, 375, -1, "pine", -0.97)
        shore(1197, 1610, 411, 46)
        for x in (143, 390, 1172, 1443):
            sword(x, 362, U(154, 253), U(-0.13, 0.13), "7affeb")
        dais(484, 759, 343, kind)
        for d in (-1, 1):
            rail((800 + d * 674, 523), (800 + d * 485, 611), 2, True)
            shore(800 + d * 605 - 162, 800 + d * 605 + 166, 866, 76)
        for k in range(48):
            x = C([U(62, 432), U(1150, 1551)])
            y = U(673, 843)
            lotus(x, y, U(3, 15), "69f8ce")
    elif kind in ("tower", "wanjian_tomb"):
        tomb = kind == "wanjian_tomb"
        if not tomb:
            building_foundation(802, 214, 555)
            hall(802, 222, 531, 129, True)
            for p in range(2):
                silk(163, 56 + p * 46, 632, 38 + p * 29, "c51d1a")
                silk(996, 43 + p * 21, 1517, 58 + p * 48, "c51d1a")
        shore(0, W, 307, 111)
        for k in range(27 if tomb else 0):
            x = U(45, W - 55)
            y = 364 - 142 * sin(x / W * pi)
            if tomb and abs(x - 473) < 110:
                continue
            sword(x, y, U(85, 284) if tomb else U(51, 157), U(-0.47, 0.47), C(["b98c43", spark]))
        for k in range(5 if tomb else 0):
            pts = bez([(120, 36 + k * 35), (312, 218 + k * 15), (605, 95), (935, 184)])
            line(pts, fade("ac311f", 169), 2.5)
        dais(480, 628, 312, kind)
        for d in (-1, 1):
            x = 800 + d * 594
            crags(x, 713, 216, slate)
            if tomb:
                sword(x, 924, 443, d * 0.21, spark)
                sword(x - d * 160, 895, 251, -d * 0.27, "fecd8a")
                sword(x + d * 89, 884, 306, -d * 0.09, "e5a763")
            else:
                tree(x + d * 121, 754, 394, -d, "fire", -1.51)
                rail((x - d * 51, 612), (x - d * 263, 749), 4)
                brazier(x - d * 116, 692, 1.17, spark)
            for k in range(4):
                xx = x - d * k * 108
                yy = 392 - k * 57
                rock(xx, yy, 61, ink)
                brazier(xx, yy - 21, 0.94, spark)
    elif kind == "terrace":
        for x in (145, 377, 1223, 1455):
            pagoda(x, 386, 1.85, mix(slate, ink, 0.6), 5)
            gold_dust(x, 198, 58, 87, 264)
        for i in range(4):
            ring(800, 107, 175 + i * 17, 175 + i * 17, fade("fff3ad", 130), 1.3)
        dais(478, 658, 323, kind)
        for d in (-1, 1):
            x = 800 + d * 537
            for k in range(4):
                xx = x - d * k * 97
                yy = 314 - k * 49
                pagoda(xx, yy, 0.73, mix(ink, haze, 0.29))
                gold_dust(xx, yy, 24, 21, 60)
            shore(x - 93, x + 164, 865, 41)
            brazier(x, 710, 1.2, spark)
            cloudbank(x, 875, 516, fade(haze, 219))
            gold_dust(x, 763, 87, 104, 141)
    elif kind == "cloud_sea_sky":
        for i in range(14):
            x = U(93, 1541)
            y = U(252, 744)
            if i % 2 == 0:
                sword(x, y, U(100, 293), U(-0.50, 0.7), "d6ae65")
            floating_island(x, y, 0.61)
            if i % 4 == 0:
                pagoda(x, y, U(0.42, 0.98), slate)
            wash(y + 100, 106, sky, 1.32)
        for _ in range(3):
            wash(U(411, 899), 175, moon, 1.24)
        for i in range(17):
            x = U(0, 1600)
            y = U(375, 942)
            cloudbank(x, y, U(285, 642), fade(mix(haze, sky, U(0.24, 0.84)), 138))
        sword(1216, 1214, 970, 0.26, "fcb34a")
        sword(365, 578, 311, -0.55, "ffb441")
        cloudbank(325, 578, 405, fade("dffaff", 179))
        floating_island(349, 541, 1.09)
        pagoda(282, 528, 0.61, slate)
        cloudbank(315, 718, 421, fade(moon, 177))
        for i in range(58):
            cx = U(46, 1506)
            cy = U(71, 861)
            v = U(-12, 12)
            line(
                bez([(cx, cy), (cx + 121, cy + 11), (cx + 136, cy + v), (cx + 340, cy + v * 1.3)]),
                fade(moon, U(20, 90)),
                U(0.67, 1.7),
            )
    if kind in ("wilderness", "sect", "sanctum_hub"):
        pal = (
            ["e8c163", "ffc461", "a94e2c"]
            if kind == "sect"
            else ["efc3a5", "f0b08b", "ffa786"]
            if kind == "sanctum_hub"
            else ["dc4516", "e7661c", "a12916", "fb9c39"]
        )
        for k in range(238):
            x = R.gauss(C([414, 1150, 760]), 121)
            y = R.gauss(C([325, 583, 682]), 73)
            if abs(x - 800) / 700 + abs(y - 480) / 346 > 1 or (430 < x < 1085 and 410 < y < 547):
                continue
            size = U(2, 8)
            a = U(-pi, pi)
            oval(x, y + 2, size * 0.9, size * 0.31, fade(ink, 138))
            for j in [-1, 0, 1]:
                leaf(x, y, a + j * 0.78, size, C(pal))
        for x, y in [(235, 552), (498, 317), (1190, 407), (930, 709)]:
            gold_dust(x, y, 81, 16, 143)


def finish(kind):
    a = np.asarray(reduced(), dtype="float32")
    # Deform the cut edges ever so slightly with a multi-scale brush field.
    x1 = np.clip(np.round(X + grain * 1.25 + grid(325, 272) * 0.67).astype(int), 0, W - 1)
    y1 = np.clip(np.round(Y + grid(161, 240) * 0.68 + grain * 0.97).astype(int), 0, H - 1)
    a = a * 0.52 + a[y1, x1] * 0.48
    floor = np.clip((1.0 - (np.abs(X - 800) / 678) ** 1.32 - (np.abs(Y - 468) / 339) ** 1.32) * 7, 0, 1)
    k = cloud * 0.048 + grid(47, 53) * 0.042 + grain * 0.071 + grid(554, 634) * 0.043
    a *= 1 + k[..., None]
    # Broken reflections on flagstones and a broad pool of afternoon light.
    if kind in ("wilderness", "sanctum_hub", "sect", "secret"):
        wet = grid(88, 712) * 0.52 + cloud * 0.37 + grid(27, 194) * 0.45
        pool = np.clip(0.57 + wet, 0, 1) * floor * np.clip((Y - 235) / 173, 0, 1)
        c = arr("65cbda" if kind in ("secret", "wilderness") else "ffdc8e")
        a += (
            c
            * (
                pool
                * (0.038 + 0.43 * np.exp(-(((X - 435 + (Y - 483) * 0.53) / 140) ** 2) - ((Y - 360) / 175) ** 2))
            )[..., None]
        )
        for x, y in [(392, 403), (1247, 407), (988, 281)]:
            refl = np.exp(-(((X - x) / 21) ** 2) - ((Y - y) / 97) ** 2)
            a += arr(spark) * (refl * np.clip(wet + 0.39, 0, 1) * 0.47 * floor)[..., None]
    if kind == "cloud_sea_sky":
        a += (arr("0b2736") - a) * (0.62 * np.exp(-(((X - 800) / 669) ** 2) - ((Y - 480) / 433) ** 2))[
            ..., None
        ]
        light(a, 948, 154, 288, 120, 0.52, "fff9d2")
        light(a, 537, 736, 416, 198, 0.30, "8edfe0")
    # Windblown pigment and bloom.
    fog = np.clip(0.13 + cloud * 0.44 + grain * 0.09, 0, 1) * (1 - floor) * np.clip((Y - 228) / 192, 0, 1)
    a += (arr(sky) - a) * (fog * 0.31)[..., None]
    for x, y, rx, ry, s, c in glows:
        light(a, x, y, rx, ry, s, c)
    for x, y, rx, ry in [(306, 173, 214, 121), (1156, 237, 264, 89), (709, 837, 485, 81)]:
        light(a, x, y, rx, ry, 0.14, sky)
    if kind in ("wilderness", "sanctum_hub", "sect"):
        light(a, 482, 187, 203, 144, 0.36, sky)
        light(a, 1104, 673, 256, 177, -0.044, sky)
    a *= (1 - 0.14 * ((X - 800) / 814) ** 2 - 0.13 * ((Y - 487) / 487) ** 4)[..., None]
    a += (nrng.normal(0, 2.8, (H, W)) + grid(1274, 463) * 3.12)[..., None]
    return paper(a)


def paint(kind):
    global cloud, grain
    seed(kind)
    cloud = grid(10, 17) + grid(22, 39) * 0.61 + grid(41, 71) * 0.39
    grain = grid(89, 121) * 0.65 + grid(205, 273) * 0.44 + grid(318, 430) * 0.26
    landscape(kind)
    frame(kind)
    dest = OUT / ("arena_" + kind + ".webp")
    finish(kind).save(dest, quality=90, method=5)
    print(dest.name, dest.stat().st_size, flush=True)


def gate():
    seed("gate")
    canvas(Image.new("RGB", (W, H), (1, 2, 3)))
    for k in range(3):
        ring(800, 243, 130 + k * 11, 130 + k * 11, fade(moon, 118), 1.4)
    for d in [-1, 1]:
        x = 800 + d * 145
        line([(x, 202), (x, 493)], ink, 37)
        line([(x + 5 * d, 202), (x + 5 * d, 493)], slate, 16)
        line([(x + d * 12, 202), (x + d * 12, 493)], "ffe49b", 2)
        for y in [222, 250, 451, 475]:
            line([(x - 28, y), (x + 28, y)], ink, 18)
            line([(x - 27, y - 5), (x + 27, y - 5)], "e3bb71", 5)
        lantern(x + d * 53, 252, 16, 96)
    for j in range(31):
        oval(800, 357, 130 - j * 1.5, 158 - j * 1.8, fade("ffdd8e", 22))
    roof(800, 193, 261, 79)
    roof(800, 124, 193, 47)
    for k in range(4):
        line([(605 - k * 18, 489 + k * 11), (995 + k * 18, 489 + k * 11)], ink, 12)
        line([(605 - k * 18, 484 + k * 11), (995 + k * 18, 484 + k * 11)], "edca96", 2)
    pix = np.array(reduced().crop((517, 34, 1083, 533)))
    alpha = np.clip((pix.astype("float32")[:, :, 0] - 1) * 45, 0, 255)
    pic = Image.fromarray(pix)
    pic.putalpha(Image.fromarray(alpha.astype("uint8")))
    pic.resize((340, 300), Image.Resampling.LANCZOS).save(OUT / "world_gate.webp", quality=90)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=OUT)
    parser.add_argument("scenes", nargs="*")
    opts = parser.parse_args()
    OUT = opts.out
    OUT.mkdir(exist_ok=True, parents=True)
    for kind in opts.scenes or [*palettes, "gate"]:
        if kind == "gate":
            gate()
        else:
            paint(kind)
