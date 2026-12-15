#!/usr/bin/env python3
"""
V5 Combat VFX & Icon Asset Processor for 《尘缘问道 · 剑阵万象》.

Converts high-res generated art plates (black-ground VFX, black-ground solid weapon sprites,
white-ground sumi-e ink splashes, and indigo-medallion skill/relic icons) into clean VP8X RGBA
WebP game assets inside src/assets/{interface,actors,world}/.
"""
from __future__ import annotations
import collections
import glob
import os
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_SRC_DIR = Path(os.environ.get(
    "V5_ART_SRC",
    "/Users/gordon/.gemini/antigravity/brain/74b52c3c-fa4a-4f63-a73b-8868d26f7cbd",
))


def find_latest(src_dir: Path, pattern: str) -> Path:
    matches = sorted(src_dir.glob(pattern), key=lambda p: p.stat().st_mtime, reverse=True)
    if not matches:
        raise FileNotFoundError(f"No file matching {pattern} in {src_dir}")
    return matches[0]


def luma_key_black_vfx(img: Image.Image, lo: float = 0.028, hi: float = 0.72, gamma: float = 0.82, circular: bool = False) -> Image.Image:
    """Convert pure-black-background luminous VFX into crisp RGBA with smooth unpremultiplied colors."""
    arr = np.asarray(img.convert("RGB"), dtype=np.float32) / 255.0
    mx = np.max(arr, axis=2)
    lum = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
    val = np.maximum(mx, lum * 1.15)
    alpha = np.clip((val - lo) / max(1e-4, hi - lo), 0.0, 1.0) ** gamma

    # Soft vignette fade near outer edges to eliminate any subtle box borders
    h, w = alpha.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    if circular:
        dist = np.hypot((xx - (w - 1) * 0.5) / (w * 0.5), (yy - (h - 1) * 0.5) / (h * 0.5))
        edge = np.clip((0.99 - dist) / 0.10, 0.0, 1.0)
    else:
        ex = np.minimum(xx, w - 1 - xx) / max(1.0, w * 0.04)
        ey = np.minimum(yy, h - 1 - yy) / max(1.0, h * 0.04)
        edge = np.clip(np.minimum(ex, ey), 0.0, 1.0)
    alpha *= edge

    # Unpremultiply softly so bright colors stay vibrant over both dark and light arenas
    denom = np.maximum(alpha[:, :, None], 0.22)
    rgb = np.clip(arr / denom, 0.0, 1.0)
    # Zero RGB where fully transparent for clean WebP compression
    rgb[alpha < 0.004] = 0.0
    rgba = np.dstack([
        (rgb * 255.0 + 0.5).astype(np.uint8),
        (np.clip(alpha, 0.0, 1.0) * 255.0 + 0.5).astype(np.uint8),
    ])
    return Image.fromarray(rgba, "RGBA")


def ink_on_white_key(img: Image.Image) -> Image.Image:
    """Convert pure-white-background black sumi-e ink splash into rich #061827 RGBA ink texture."""
    arr = np.asarray(img.convert("RGB"), dtype=np.float32) / 255.0
    lum = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
    alpha = np.clip((0.95 - lum) / 0.85, 0.0, 1.0) ** 1.05
    h, w = alpha.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    dist = np.hypot((xx - (w - 1) * 0.5) / (w * 0.5), (yy - (h - 1) * 0.5) / (h * 0.5))
    alpha *= np.clip((0.99 - dist) / 0.08, 0.0, 1.0)

    # Rich xianxia deep ink (#061827 -> #122838 on dry bristles)
    ink_r = (6 + (1.0 - alpha) * 14).astype(np.float32)
    ink_g = (22 + (1.0 - alpha) * 18).astype(np.float32)
    ink_b = (37 + (1.0 - alpha) * 22).astype(np.float32)
    rgba = np.dstack([
        np.clip(ink_r, 0, 255).astype(np.uint8),
        np.clip(ink_g, 0, 255).astype(np.uint8),
        np.clip(ink_b, 0, 255).astype(np.uint8),
        (np.clip(alpha, 0.0, 1.0) * 255.0 + 0.5).astype(np.uint8),
    ])
    return Image.fromarray(rgba, "RGBA")


def flood_fill_solid_sprite(
    img: Image.Image,
    bg_thresh: int = 24,
    hole_seeds: list[tuple[float, float]] | None = None,
    split_x_frac: float | None = None,
    left_thresh: int | None = None,
    right_thresh: int | None = None,
) -> Image.Image:
    """Cut out solid dark-backed weapon sprites via border flood-fill while preserving dark handles & glowing aura."""
    rgb_img = img.convert("RGB")
    arr = np.asarray(rgb_img, dtype=np.uint8)
    h, w, _ = arr.shape
    mx = np.max(arr, axis=2)
    if split_x_frac is not None:
        split_x = int(w * split_x_frac)
        thresh_map = np.full((h, w), right_thresh if right_thresh is not None else bg_thresh, dtype=np.uint8)
        thresh_map[:, :split_x] = left_thresh if left_thresh is not None else bg_thresh
    else:
        thresh_map = np.full((h, w), bg_thresh, dtype=np.uint8)

    visited = np.zeros((h, w), dtype=np.bool_)
    bg = np.zeros((h, w), dtype=np.bool_)
    q = collections.deque()

    def seed(x: int, y: int):
        if 0 <= x < w and 0 <= y < h and not visited[y, x] and mx[y, x] <= thresh_map[y, x]:
            visited[y, x] = True
            bg[y, x] = True
            q.append((x, y))

    for x in range(w):
        seed(x, 0)
        seed(x, h - 1)
    for y in range(h):
        seed(0, y)
        seed(w - 1, y)
    if hole_seeds:
        for fx, fy in hole_seeds:
            seed(int(fx * w), int(fy * h))

    while q:
        x, y = q.popleft()
        if x > 0 and not visited[y, x - 1] and mx[y, x - 1] <= thresh_map[y, x - 1]:
            visited[y, x - 1] = True; bg[y, x - 1] = True; q.append((x - 1, y))
        if x + 1 < w and not visited[y, x + 1] and mx[y, x + 1] <= thresh_map[y, x + 1]:
            visited[y, x + 1] = True; bg[y, x + 1] = True; q.append((x + 1, y))
        if y > 0 and not visited[y - 1, x] and mx[y - 1, x] <= thresh_map[y - 1, x]:
            visited[y - 1, x] = True; bg[y - 1, x] = True; q.append((x, y - 1))
        if y + 1 < h and not visited[y + 1, x] and mx[y + 1, x] <= thresh_map[y + 1, x]:
            visited[y + 1, x] = True; bg[y + 1, x] = True; q.append((x, y + 1))

    # Build alpha: interior solid = 1.0, outer soft glow = proportional to luminance, deep bg = 0
    fg_mask = (~bg).astype(np.float32)
    mask_pil = Image.fromarray((fg_mask * 255).astype(np.uint8), "L").filter(ImageFilter.GaussianBlur(radius=1.0))
    soft_fg = np.asarray(mask_pil, dtype=np.float32) / 255.0

    glow_lo = np.where(bg, np.maximum(0.08, thresh_map.astype(np.float32) / 255.0 * 0.65), 0.03)
    glow_alpha = np.clip((mx.astype(np.float32) / 255.0 - glow_lo) / 0.34, 0.0, 1.0)
    alpha = np.where(bg, glow_alpha * 0.42, np.maximum(soft_fg, np.clip(mx.astype(np.float32) / 60.0, 0.0, 1.0)))
    eroded = Image.fromarray((fg_mask * 255).astype(np.uint8), "L").filter(ImageFilter.MinFilter(5))
    core = np.asarray(eroded, dtype=np.float32) / 255.0
    alpha = np.maximum(alpha, core)

    ys, xs = np.where(alpha > 0.06)
    rgba = np.dstack([arr, (np.clip(alpha, 0.0, 1.0) * 255.0 + 0.5).astype(np.uint8)])
    out = Image.fromarray(rgba, "RGBA")
    if len(xs) > 0 and len(ys) > 0:
        x0, x1 = int(xs.min()), int(xs.max())
        y0, y1 = int(ys.min()), int(ys.max())
        pad_x = max(8, int((x1 - x0) * 0.04))
        pad_y = max(8, int((y1 - y0) * 0.06))
        out = out.crop((max(0, x0 - pad_x), max(0, y0 - pad_y), min(w, x1 + pad_x), min(h, y1 + pad_y)))
    return out


def indigo_icon_cutout(img: Image.Image, keep_medallion: bool = False, bg_thresh: float = 38.0) -> Image.Image:
    """Process dark-indigo #091621 painted icons: either crisp circular medallion or transparent cutout."""
    rgb_img = img.convert("RGB")
    arr = np.asarray(rgb_img, dtype=np.float32)
    h, w, _ = arr.shape

    if keep_medallion:
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        dist = np.hypot((xx - (w - 1) * 0.5) / (w * 0.5), (yy - (h - 1) * 0.5) / (h * 0.5))
        alpha = np.clip((0.99 - dist) / 0.03, 0.0, 1.0)
        rgba = np.dstack([arr.astype(np.uint8), (alpha * 255.0 + 0.5).astype(np.uint8)])
        return Image.fromarray(rgba, "RGBA")

    corners = np.concatenate([
        arr[:16, :16].reshape(-1, 3),
        arr[:16, -16:].reshape(-1, 3),
        arr[-16:, :16].reshape(-1, 3),
        arr[-16:, -16:].reshape(-1, 3),
    ], axis=0)
    bg_col = np.median(corners, axis=0)
    dist_col = np.linalg.norm(arr - bg_col[None, None, :], axis=2)

    visited = np.zeros((h, w), dtype=np.bool_)
    bg = np.zeros((h, w), dtype=np.bool_)
    q = collections.deque()
    thresh = bg_thresh

    def seed(x: int, y: int):
        if 0 <= x < w and 0 <= y < h and not visited[y, x] and dist_col[y, x] <= thresh:
            visited[y, x] = True; bg[y, x] = True; q.append((x, y))

    for x in range(w):
        seed(x, 0); seed(x, h - 1)
    for y in range(h):
        seed(0, y); seed(w - 1, y)

    while q:
        x, y = q.popleft()
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny, nx] and dist_col[ny, nx] <= thresh:
                visited[ny, nx] = True; bg[ny, nx] = True; q.append((nx, ny))

    fg = (~bg).astype(np.float32)
    soft_fg = np.asarray(Image.fromarray((fg * 255).astype(np.uint8), "L").filter(ImageFilter.GaussianBlur(1.2)), dtype=np.float32) / 255.0
    halo = np.clip((dist_col - thresh * 0.6) / 42.0, 0.0, 1.0)
    alpha = np.where(bg, halo * 0.35, np.maximum(soft_fg, halo))
    core = np.asarray(Image.fromarray((fg * 255).astype(np.uint8), "L").filter(ImageFilter.MinFilter(5)), dtype=np.float32) / 255.0
    alpha = np.maximum(alpha, core)

    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    rdist = np.hypot((xx - (w - 1) * 0.5) / (w * 0.5), (yy - (h - 1) * 0.5) / (h * 0.5))
    alpha *= np.clip((0.99 - rdist) / 0.08, 0.0, 1.0)

    rgba = np.dstack([arr.astype(np.uint8), (np.clip(alpha, 0.0, 1.0) * 255.0 + 0.5).astype(np.uint8)])
    return Image.fromarray(rgba, "RGBA")


def save_webp(img: Image.Image, target_rel: str, size: tuple[int, int], quality: int = 86):
    out_path = REPO_ROOT / target_rel
    out_path.parent.mkdir(parents=True, exist_ok=True)
    resized = img.resize(size, Image.Resampling.LANCZOS)
    # Ensure RGBA so VP8X alpha flag is written cleanly
    if resized.mode != "RGBA":
        resized = resized.convert("RGBA")
    resized.save(out_path, "WEBP", quality=quality, method=6)
    print(f"  wrote {target_rel} ({size[0]}x{size[1]}, {out_path.stat().st_size:,} bytes)")


def main():
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_SRC_DIR
    print(f"[v5-vfx-pack] reading raw plates from {src}")

    # 1. Black-ground luminous VFX textures
    slash_jade = luma_key_black_vfx(Image.open(find_latest(src, "jade_ink_sword_slash_vfx_*.jpg")), lo=0.025, hi=0.68, gamma=0.80)
    save_webp(slash_jade, "src/assets/interface/vfx_slash_crescent.webp", (640, 360), quality=86)

    slash_heavy = luma_key_black_vfx(Image.open(find_latest(src, "vfx_slash_heavy_*.jpg")), lo=0.025, hi=0.68, gamma=0.80)
    save_webp(slash_heavy, "src/assets/interface/vfx_slash_heavy.webp", (640, 360), quality=86)

    thrust = luma_key_black_vfx(Image.open(find_latest(src, "vfx_thrust_lance_*.jpg")), lo=0.025, hi=0.68, gamma=0.80)
    save_webp(thrust, "src/assets/interface/vfx_thrust_lance.webp", (640, 360), quality=86)

    crane_gust = luma_key_black_vfx(Image.open(find_latest(src, "vfx_crane_wing_gust_*.jpg")), lo=0.025, hi=0.66, gamma=0.78)
    save_webp(crane_gust, "src/assets/interface/vfx_crane_wing_gust.webp", (640, 360), quality=86)

    parry_star = luma_key_black_vfx(Image.open(find_latest(src, "vfx_parry_star_v2_*.jpg")), lo=0.022, hi=0.66, gamma=0.80, circular=True)
    save_webp(parry_star, "src/assets/interface/vfx_blade_clash_sparks.webp", (512, 512), quality=86)
    save_webp(parry_star, "src/assets/world/world_vfx_blade_clash_sparks.webp", (512, 512), quality=84)

    carp_ripple = luma_key_black_vfx(Image.open(find_latest(src, "vfx_carp_ripple_*.jpg")), lo=0.028, hi=0.72, gamma=0.82, circular=True)
    save_webp(carp_ripple, "src/assets/interface/vfx_carp_ripple.webp", (512, 512), quality=86)

    lotus_ring = luma_key_black_vfx(Image.open(find_latest(src, "vfx_lotus_ring_*.jpg")), lo=0.028, hi=0.72, gamma=0.82, circular=True)
    save_webp(lotus_ring, "src/assets/interface/vfx_ink_dragon_slash.webp", (512, 512), quality=86)
    save_webp(lotus_ring, "src/assets/world/world_vfx_ink_dragon_slash.webp", (512, 512), quality=84)

    qimen = luma_key_black_vfx(Image.open(find_latest(src, "qimen_bagua_formation_vfx_1*.jpg")), lo=0.03, hi=0.72, gamma=0.82, circular=True)
    save_webp(qimen, "src/assets/interface/vfx_qimen_bagua_dial.webp", (512, 512), quality=86)
    save_webp(qimen, "src/assets/world/world_vfx_qimen_bagua_dial.webp", (512, 512), quality=84)

    dharma = luma_key_black_vfx(Image.open(find_latest(src, "vfx_relic_dharma_wheel_*.jpg")), lo=0.028, hi=0.70, gamma=0.80, circular=True)
    save_webp(dharma, "src/assets/interface/vfx_relic_dharma_wheel.webp", (512, 512), quality=86)
    save_webp(dharma, "src/assets/world/world_vfx_relic_dharma_wheel.webp", (512, 512), quality=84)
    save_webp(dharma, "src/assets/interface/gilt_astrolabe.webp", (512, 512), quality=86)

    celestial = luma_key_black_vfx(Image.open(find_latest(src, "vfx_celestial_time_dial_*.jpg")), lo=0.028, hi=0.70, gamma=0.82, circular=True)
    save_webp(celestial, "src/assets/interface/vfx_celestial_time_dial.webp", (512, 512), quality=86)
    save_webp(celestial, "src/assets/world/world_vfx_celestial_time_dial.webp", (512, 512), quality=84)
    save_webp(celestial, "src/assets/interface/spirit_seal_emblem.webp", (512, 512), quality=86)

    meteor = luma_key_black_vfx(Image.open(find_latest(src, "xianxia_shockwave_impact_vfx_*.jpg")), lo=0.028, hi=0.70, gamma=0.80, circular=True)
    save_webp(meteor, "src/assets/interface/vfx_sky_meteor_plunge.webp", (512, 512), quality=86)
    save_webp(meteor, "src/assets/world/world_vfx_sky_meteor_plunge.webp", (512, 512), quality=84)

    yinyang = luma_key_black_vfx(Image.open(find_latest(src, "vfx_switch_yin_yang_*.jpg")), lo=0.025, hi=0.68, gamma=0.80, circular=True)
    save_webp(yinyang, "src/assets/interface/vfx_switch_yin_yang.webp", (384, 384), quality=86)
    save_webp(yinyang, "src/assets/world/world_vfx_switch_yin_yang.webp", (384, 384), quality=84)

    # 2. Pure white-ground authentic sumi-e ink impact splash
    ink_splash = ink_on_white_key(Image.open(find_latest(src, "vfx_ink_impact_*.jpg")))
    save_webp(ink_splash, "src/assets/interface/splash_ink.webp", (512, 512), quality=88)

    # 3. Solid painted weapon sprites (preserving dark leather grips & shafts while cleaning bright aura halos!)
    sword_sp = flood_fill_solid_sprite(
        Image.open(find_latest(src, "vfx_sword_blade_spirit_*.jpg")),
        split_x_frac=0.36,
        left_thresh=22,
        right_thresh=64,
    )
    save_webp(sword_sp, "src/assets/interface/vfx_sword_blade_spirit.webp", (512, 168), quality=88)

    spear_sp = flood_fill_solid_sprite(Image.open(find_latest(src, "vfx_spear_blade_spirit_*.jpg")), bg_thresh=64)
    save_webp(spear_sp, "src/assets/interface/vfx_spear_blade_spirit.webp", (576, 180), quality=88)

    chakram_sp = flood_fill_solid_sprite(
        Image.open(find_latest(src, "vfx_chakram_wheel_spirit_*.jpg")),
        bg_thresh=64,
        hole_seeds=[(0.5, 0.5)],
    )
    save_webp(chakram_sp, "src/assets/interface/vfx_chakram_wheel_spirit.webp", (384, 384), quality=88)

    # 4. Cohesive guofeng painted skill & relic & stance icons (clean circular medallions / transparent cutouts)
    save_webp(indigo_icon_cutout(Image.open(find_latest(src, "xianxia_sword_skill_icon_*.jpg")), keep_medallion=True), "src/assets/interface/icon_blade.webp", (256, 256), quality=86)
    save_webp(indigo_icon_cutout(Image.open(find_latest(src, "xianxia_flying_sword_skill_icon_*.jpg")), keep_medallion=True), "src/assets/interface/blink_sword.webp", (256, 256), quality=86)
    save_webp(indigo_icon_cutout(Image.open(find_latest(src, "sword_seal_burst_skill_icon_*.jpg")), keep_medallion=True), "src/assets/interface/icon_seal.webp", (256, 256), quality=86)
    save_webp(indigo_icon_cutout(Image.open(find_latest(src, "xianxia_parry_dash_skill_icon_v2_*.jpg")), keep_medallion=True), "src/assets/interface/icon_dash.webp", (256, 256), quality=86)

    save_webp(indigo_icon_cutout(Image.open(find_latest(src, "frost_mist_immortal_sword_icon_*.jpg")), keep_medallion=False, bg_thresh=42.0), "src/assets/interface/relic_frost_sword.webp", (256, 256), quality=86)
    save_webp(indigo_icon_cutout(Image.open(find_latest(src, "xuan_jade_imperial_seal_icon_*.jpg")), keep_medallion=False, bg_thresh=42.0), "src/assets/interface/relic_jade_seal.webp", (256, 256), quality=86)
    save_webp(indigo_icon_cutout(Image.open(find_latest(src, "soul_illuminating_lotus_lamp_icon_*.jpg")), keep_medallion=False, bg_thresh=46.0), "src/assets/interface/relic_soul_lamp.webp", (256, 256), quality=86)
    save_webp(indigo_icon_cutout(Image.open(find_latest(src, "flowing_cloud_mirror_icon_*.jpg")), keep_medallion=False, bg_thresh=42.0), "src/assets/interface/relic_cloud_mirror.webp", (256, 256), quality=86)

    save_webp(indigo_icon_cutout(Image.open(find_latest(src, "wandering_dragon_sword_formation_icon_*.jpg")), keep_medallion=True), "src/assets/interface/stance_dragons.webp", (256, 256), quality=86)
    save_webp(indigo_icon_cutout(Image.open(find_latest(src, "orbiting_sword_wheel_icon_*.jpg")), keep_medallion=True), "src/assets/interface/stance_orbit.webp", (256, 256), quality=86)

    # Final 4 icons
    for pat, dest, med in [
        ("skill_icon_colossal_greatsword_v2_*.jpg", "src/assets/interface/stance_summit.webp", True),
        ("xianxia_three_immortal_weapons_icon_*.jpg", "src/assets/actors/weapon_arsenal_trio.webp", False),
        ("skill_icon_sword_heart_lotus_*.jpg", "src/assets/interface/icon_heart.webp", True),
        ("xianxia_sword_scroll_icon_*.jpg", "src/assets/interface/icon_scroll.webp", True),
    ]:
        p = find_latest(src, pat)
        save_webp(indigo_icon_cutout(Image.open(p), keep_medallion=med), dest, (256, 256), quality=86)

    print("[v5-vfx-pack] done.")


if __name__ == "__main__":
    main()
