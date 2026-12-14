"""Original stage props and effect textures for Chenyuan V3.
Requires resvg-py 0.5 and Pillow. All art below is linework, no bitmap input.
"""

import io
import math
import random
import sys
from pathlib import Path

import resvg_py
from PIL import Image

OUT = (
    Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / "src" / "assets" / "world"
)
OUT.mkdir(parents=True, exist_ok=True)
pal = {
    "amber": "ffffc1 fdda8c c28d47 774020 d39958",
    "gold": "fffacd ffca67 a46432 63331d",
    "teal": "94e0cb 207774 174357 12283a",
    "jade": "e1fff6 77fbdf 10bba4 106685 274355",
    "sky": "f3fff8 aaefff 4cace4 496dc1 263957",
    "flame": "fffa97 ff8c2e e74412 a01a14",
    "red": "ff8d44 de462b 9f1821 57111d",
    "dark": "30444f 182939 0f1925 111322",
    "wood": "c18a55 8e502e 4b2e27 271618",
    "paper": "fffeda ffd99f e5bb75 a87435",
    "amethyst": "fff1fe f5c1ff ab78e1 493c84 291649",
    "iron": "bbcbc7 62797b 344b51 25303f",
}


def grad(name, colors):
    c = colors.split()
    stops = "".join(f'<stop offset="{i / (len(c) - 1)}" stop-color="#{v}"/>' for i, v in enumerate(c))
    return f'<linearGradient id="{name}" x1=".15" y1=".1" x2=".79" y2=".94">{stops}</linearGradient>'


defs = "".join(grad(k, v) for k, v in pal.items())
for name, c in [("glow", "66ffda"), ("sun", "ff902e"), ("mist", "ffea9c"), ("violet", "bf8aff")]:
    defs += f'<radialGradient id="{name}"><stop offset="0" stop-color="#fff9db"/><stop offset=".28" stop-color="#{c}" stop-opacity=".81"/><stop offset="1" stop-color="#{c}" stop-opacity="0"/></radialGradient>'
art = []


def color(c):
    if not c:
        return "none"
    return f"url(#{c})" if c in pal or c in ("glow", "sun", "mist", "violet") else "#" + c


def p(c, d, s="101c27", w=1.9):
    art.append(f'<path d="{d}" fill="{color(c)}" stroke="{color(s)}" stroke-width="{w}"/>')


def l(c, d, w=1.5):
    p(None, d, c, w)


def e(c, x, y, r, h=None, s=None, w=1):
    art.append(
        f'<ellipse cx="{x}" cy="{y}" rx="{r}" ry="{h or r}" fill="{color(c)}" stroke="{color(s)}" stroke-width="{w}"/>'
    )


def g(transform, alpha=1):
    art.append(f'<g transform="{transform}" opacity="{alpha}">')


def end():
    art.append("</g>")


def save(name, size=296, box="0 0 200 200"):
    if not name.startswith("world_"):
        name = "world_" + name
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}" width="{size}" height="{size}" stroke-linejoin="round" stroke-linecap="round"><defs>{defs}</defs>{"".join(art)}</svg>'
    im = Image.open(io.BytesIO(resvg_py.svg_to_bytes(svg_string=svg, zoom=2, skip_system_fonts=True))).convert(
        "RGBA"
    )
    im.resize((size, size), Image.Resampling.LANCZOS).save(OUT / (name + ".webp"), quality=93, method=5)
    art.clear()


def gem(x, y, r=10, c="jade"):
    g(f"translate({x} {y}) scale({r / 10})")
    p("amber", "M0 -15 11 0 0 15 -11 0Z")
    p(c, "M0 -10 7 0 0 10 -7 0Z", "202436", 1.05)
    l("fffcbd", "M-3 -2 -1 -6", 2)
    end()


def pedestal(y, rx=73, material="iron"):
    g(f"translate(100 {y}) scale({rx / 73} 1)")
    for i in range(3):
        r = 73 - i * 6
        yy = i * -10
        p(material, f"M{-r} {yy} L{-r} {yy + 10}Q0 {yy + 44} {r} {yy + 10}V{yy}Z")
        e("dark", 0, yy, r, 14, "ce9c55", 1.78)
    for j in range(8):
        x = (j - 3.5) * 13
        l("dda75f", f"M{x} {-14 + 14 * math.cos(x / 57)}v7", 1)
    end()


def lamp(x, y, s=1):
    g(f"translate({x} {y}) scale({s})")
    e("sun", 0, 0, 30)
    p("red", "M-5 9 Q-20 0 -5 -13 L5 -13 Q20 0 5 9Z")
    e("sun", 0, 0, 14)
    l("fff5bc", "M-4 -9Q-9 -2 -4 5 M1 -10V6", 1.62)
    l("301c27", "M-7 -13H7 M-6 9H6", 4)
    p("flame", "M0 10L-3 26L0 24L3 28Z", "d04216", 1.2)
    end()


def roof(y, s=1, c="teal"):
    g(f"translate(100 {y}) scale({s})")
    p("wood", "M-80 5L-73 20L-62 23L-60 33H60L62 23L73 20L80 5Z")
    l("amber", "M-65 19H65 M-60 27H60", 2.3)
    p(
        c,
        "M-92 -17 Q-74 -2 -41 -29 Q-13 -37 0 -44 Q13 -37 41 -29 Q74 -2 92 -17L86 -5 Q55 23 0 18 Q-55 23 -86 -5Z",
    )
    for i in range(-10, 11):
        x = i * 8
        t = abs(i) / 10
        l("142535", f"M{x * 0.46} {-39 + 12 * t} Q{x * 0.51} 0 {x} {14 - 21 * t * t}", 2.5)
        l("a3bea9", f"M{x * 0.46 + 1.8} {-36 + 12 * t} Q{x * 0.51 + 2} -2 {x + 2} {14 - 21 * t * t}", 1)
    l("f8c665", "M-96 -23 Q-83 18 0 18 Q83 18 96 -23", 3.25)
    l("amber", "M-54 -32 Q-39 -25 0 -42Q39 -25 54 -32", 4.1)
    gem(0, -38, 7)
    gem(0, 17, 7)
    end()


def lattice(x, y, w, h):
    g(f"translate({x},{y})")
    p("wood", f"M0 0h{w}v{h}h{-w}Z")
    for i in range(1, 5):
        l("b57543", f"M{i * w / 5} 1v{h - 2}", 1.3)
    for j in range(1, 5):
        l("7f4a29", f"M0 {j * h / 5}h{w}", 1.4)
    end()


def sheet(x, y, a, w=22, h=31):
    g(f"translate({x} {y}) rotate({a})")
    p("paper", f"M0 0h{w}v{h}h{-w}Z", "442525", 1.24)
    for k in range(4):
        l("76532b", f"M4 {6 + 5 * k}h{w - 9 - k * 1.15}", 1.23)
    e("a32a28", w - 6, h - 6, 3)
    end()


pedestal(169, 81)
lattice(36, 54, 128, 94)
for i in range(5):
    sheet(45 + i * 19, 85 + 6 * (i % 3), (-1 if i % 2 else 1) * 8, 23, 38)
for x in (33, 159):
    p("wood", f"M{x} 66h10v88h-10Z")
    l("amber", f"M{x} 72h10 M{x} 142h10", 3)
roof(51, 1)
lamp(29, 95, 0.73)
lamp(170, 95, 0.73)
save("bounty_jade_board")

for name in ["world_bazaar", "world_library"]:
    library = name == "world_library"
    pedestal(165, 92, "wood")
    lattice(42, 62, 116, 79)
    if library:
        for i in range(3):
            for j in range(3):
                u = 50 + j * 33
                v = 77 + i * 18
                p(["teal", "red", "sky"][(i * 2 + j) % 3], f"M{u} {v}h27v13h-27Z")
                l("fff1bb", f"M{u + 2} {v + 4}h20 M{u + 2} {v + 8}h20", 2)
        sheet(40, 112, -9, 30, 41)
    else:
        for i in range(7):
            u = 41 + i * 19
            p("red" if i % 2 == 0 else "paper", f"M{u} 71h19v22l-9 7 -10 -7Z")
        for j in range(5):
            x = 62 + 20 * j
            e("jade" if j % 2 else "red", x, 119, 11, 13, "2d1c1e", 2)
            l("amber", f"M{x - 5} 105h10", 4)
        p("wood", "M27 130H174V157H27Z")
        l("amber", "M30 135H170 M30 150H170", 2.5)
        gem(100, 138, 12, "red")
    roof(48, 0.98, "teal" if library else "red")
    lamp(33, 97, 0.83)
    lamp(168, 97, 0.83)
    save(name)

for key, fire in [("portal_golden_lantern", False), ("portal_crimson_sword", True)]:
    c = "red" if fire else "jade"
    glow = "sun" if fire else "glow"
    pedestal(169, 83)
    e("dark", 100, 102, 55, 56, "fcdc81", 4)
    e(glow, 100, 108, 62, 79)
    ring = "fff7cd"
    for i in range(4):
        e(None, 100, 108, 36 + i * 6, 44 + i * 4, ring if i % 2 else "amber", 1.35)
    for j in range(12):
        g(f"rotate({j * 30},100,108)")
        p("amber", "M96 62L100 46L104 62L100 60Z")
        end()
    p(c, "M100 61L107 109L115 113L107 116L100 154L93 116L85 113L93 109Z", "fff4c3", 2)
    for x in (39, 161):
        p("dark", f"M{x - 6} 63h12v89h-12Z")
        l("amber", f"M{x - 2} 77v70 M{x - 8} 132h17 M{x - 8} 139h17", 2)
    roof(43, 0.91, "red" if fire else "teal")
    lamp(26, 87, 0.64)
    lamp(174, 87, 0.64)
    save(key)

for key, c, glow in [("furnace", "teal", "sun"), ("furnace_taixu_alchemy", "amethyst", "violet")]:
    for i in (-1, 1):
        g(f"translate(100,100) scale({i},1)")
        p("gold", "M34 -10Q74 -76 84 -24Q88 5 48 8 L47 0Q83 -11 73 -32Q62 -38 47 -5Z")
        p("gold", "M27 37L46 47L53 75L38 82L40 72L22 52Z")
        end()
    e(c, 100, 113, 66, 49, "151828", 4)
    l("amber", "M39 106Q100 138 161 106 M45 134 Q100 161 155 134", 4)
    for i in range(8):
        x = 50 + i * 14
        t = math.cos((x - 100) * 0.022)
        p("gold", f"M{x} {107 + t * 12} l-6 10 6 11 6 -11Z")
    e(glow, 100, 119, 75, 41)
    p("gold", "M27 66Q100 93 173 66L164 89Q100 116 36 89Z")
    e("dark", 100, 68, 72, 17, "fbd794", 3)
    p(c, "M41 65Q65 62 81 37L96 30H104L119 37Q135 62 159 65Q100 91 41 65Z")
    l("amber", "M53 64Q100 82 147 64 M70 49Q100 61 130 49", 3.3)
    for x in range(74, 136, 17):
        e("glow" if glow == "violet" else "sun", x, 63, 7)
    gem(100, 33, 15, "amethyst" if glow == "violet" else "flame")
    gem(100, 126, 19, "jade" if glow == "violet" else "flame")
    save(key)

pedestal(168, 78, "wood")
p("iron", "M54 119H152L157 148L174 154L164 166L43 168L31 153L56 137Z")
p("dark", "M9 68L22 93L65 112L75 133H126L143 103L177 99L188 63Z")
p("iron", "M7 64L61 43L161 45L190 63L116 84L51 79Z")
l("amber", "M24 91L68 103H133L173 90 M47 152H154", 3)
p("flame", "M64 72Q62 52 48 40Q68 43 80 52Q71 37 92 17Q94 35 103 40 Q113 50 128 39Q125 58 116 69Z")
e("sun", 95, 64, 62)
g("translate(132,47) rotate(29)")
p("wood", "M-5 -29H7V106H-5Z")
p("iron", "M-42 -15H37L46 -5L43 22H-45Z")
l("amber", "M-23 -13V20 M24 -13V20", 5)
gem(0, 2, 10, "flame")
end()
save("anvil_tiangong_forge")

for key, c, core in [("prop_guardian_sword_pylon", "teal", "jade"), ("prop_ward_pylon", "red", "flame")]:
    pedestal(166, 67)
    for i in (-1, 1):
        g(f"translate(100 118) scale({i},1)")
        p(c, "M0 31L44 13L70 -34L66 10L48 34L7 47Z")
        l("amber", "M45 27L61 6L65 -21", 2)
        end()
    p("gold", "M100 2L123 59L110 99L150 74L136 103L112 118L105 161H95L88 118L64 103L50 74L90 99L77 59Z")
    p(core, "M100 20L113 59L100 101L87 59Z")
    l("fffac3", "M100 26V91", 2)
    e("sun" if c == "red" else "glow", 100, 79, 57, 80)
    gem(100, 108, 17, core)
    save(key)
for key in ["prop_bagua_secret_gate", "lotus_pedestal_shrine"]:
    gate = key.startswith("prop")
    pedestal(165, 91)
    if gate:
        e("dark", 100, 91, 75, 72, "f7d587", 4)
        for r in (35, 45, 62, 69):
            e(None, 100, 91, r, r, "d9ab5b", 1.8)
        for i in range(8):
            g(f"rotate({45 * i},100,91)")
            for j in range(3):
                y = 34 + j * 5
                l("f8ce76", f"M86 {y}h28" if (i >> j) & 1 else f"M86 {y}h11m6 0h11", 2.7)
            end()
        e("glow", 100, 91, 62)
        gem(100, 91, 26)
    for i in range(9):
        a = i * math.pi / 4
        x = 100 + math.cos(a) * 52
        y = 139 + math.sin(a) * 11
        g(f"translate({x},{y}) rotate({math.cos(a) * 43})")
        p("jade", "M0 13Q-25 2 0 -34Q25 2 0 13Z", "c18b3c", 1.8)
        l("ffffef", "M-4 -5L0 -23", 1.7)
        end()
    save(key)

for i in (54, 142):
    p("wood", f"M{i - 15} 178L{i + 9} 106L{i + 14} 119L{i + 11} 182Z")
p("wood", "M88 37L113 37L119 144L83 144Z")
p("wood", "M17 82L155 77L179 93L178 106L19 110Z")
e("wood", 100, 44, 27, 29, "171720", 3)
p("red", "M63 62Q102 79 140 61L129 106L146 156L113 150L99 143L67 153L69 109Z")
p("gold", "M46 68Q57 51 86 65L83 86L52 95Z M154 68Q143 51 114 65L117 86L148 95Z")
for k in [29, 40, 51]:
    l("ddaa68", f"M75 {k}Q100 {k + 6} 125 {k}", 2.9)
l("gold", "M65 116H133 M64 124H134", 4)
gem(100, 94, 12, "red")
save("prop_puppet_dummy")

for i, (x, h, w, a) in enumerate(
    [
        (69, 106, 19, -24),
        (123, 98, 20, 24),
        (107, 143, 19, 8),
        (89, 114, 27, -5),
        (137, 62, 20, 32),
        (62, 48, 14, -44),
    ]
):
    g(f"translate({x} 158) rotate({a}) scale({w / 20} {h / 100})")
    p("sky", "M0 -100L21 -71L15 -5L0 6L-21 -8L-16 -75Z", "a4efff", 1.3)
    p("f7fff9", "M0 -100L-16 -75L-3 -67L14 -77Z", None)
    p("jade", "M-3 -67L-14 -73L-17 -8L-5 -20Z", None)
    l("ffffff", "M-3 -70L0 -23", 1.55)
    end()
e("glow", 100, 137, 74, 51)
save("prop_frost_crystal")
p("iron", "M25 126L36 74L88 24L143 37L171 88L154 137L111 173L54 159Z")
p("teal", "M39 74L85 67L111 29L143 37L169 87L93 123L27 126Z")
p("dark", "M26 127L96 116L167 86L154 138L107 174L50 160Z")
l("92fbc7", "M57 56L83 76L65 91L89 104L79 143 M141 48L126 80L92 104L131 99L115 119", 3)
e("glow", 98, 103, 51)
save("world_rough_jade")

# UV-centred brushes for the combat FX pass. No square backplates in additive mode.
for name, c, glow in [
    ("vfx_relic_dharma_wheel", "amber", "mist"),
    ("vfx_qimen_bagua_dial", "jade", "glow"),
    ("vfx_celestial_time_dial", "amber", "violet"),
]:
    e(glow, 100, 100, 51)
    for r in [18, 23, 52, 54, 68, 70, 88, 91]:
        e(None, 100, 100, r, r, c, 1.2 if r in (54, 91) else 0.52)
    for j in range(12 if name.endswith("time_dial") else 8):
        g(f"rotate({j * (30 if name.endswith('time_dial') else 45)},100,100)")
        l(c, "M100 8V17 M100 31V39 M100 47V78 M90 33L100 40L110 33 M92 45L100 39L108 45", 1.12)
        if "bagua" in name:
            for i in range(3):
                l("edffca", f"M87 {19 + i * 4}h26" if (j >> i) & 1 else f"M87 {19 + i * 4}h10m6 0h10", 2)
        else:
            p(c, "M100 15L106 23L100 30L94 23Z", None)
            e("mist", 100, 22, 14)
        l(c, "M100 58Q75 70 100 82Q125 70 100 58Z", 1.13)
        for i in [-8, -5, -2, 2, 5, 8]:
            g(f"rotate({i * 1.52},100,100)")
            l(c, "M100 7V13", 0.93)
            end()
        end()
    save(name, 440)
for c in ("ffae42", "62f8d7"):
    g("rotate(180 100 100)" if c == "ffae42" else "")
    p(c, "M100 24A76 76 0 0 0 100 176 A38 38 0 0 1 100 100 A38 38 0 0 0 100 24Z", None)
    e("fff9d3", 100, 63, 8)
    l(c, "M100 16A84 84 0 0 0 57 171 M86 7A94 94 0 0 0 14 131", 2)
    end()
save("vfx_switch_yin_yang")
rng = random.Random(613)
for key in ["vfx_blade_clash_sparks", "vfx_sky_meteor_plunge"]:
    e("sun", 100, 100, 72)
    e("mist", 100, 100, 44)
    clash = "clash" in key
    for j in range(68):
        g(f"rotate({rng.uniform(0, 360)},100,100)")
        r = rng.uniform(8, 67)
        p("gold" if j % 2 else "fffded", f"M100 {r}L{100 + rng.uniform(0.3, 2.5)} 76L100 97Z", None)
        end()
    if clash:
        for a in [41, -41]:
            g(f"rotate({a},100,100)")
            p("fffedf", "M100 1L106 100L100 199L94 100Z", None)
            end()
    else:
        for r in (66, 75, 82):
            e(None, 100, 100, r, r, "amber", 1.1)
    save(key, 352)
for k in range(2):
    g(f"rotate({180 * k},100,100)")
    p("teal", "M33 122Q-12 25 83 11Q164 0 191 100Q149 11 74 39L89 25Q36 40 33 122Z", "73edd6", 1.1)
    l("fff6c5", "M20 121Q9 60 46 34 M134 26Q164 41 186 90", 1.6)
    p(
        "jade",
        "M13 87L32 96L65 68L48 105L60 99L47 133L73 127L61 158L35 145L23 122L10 143L18 106Z",
        "153039",
        1.7,
    )
    p("amber", "M27 105L2 57L32 95L67 43L38 108Z", "f5b566", 1.04)
    l("ffffff", "M28 110L38 115 M35 129Q78 97 68 142 M23 124Q4 119 8 149", 1.35)
    e("glow", 33, 114, 16)
    end()
save("vfx_ink_dragon_slash", 416)
