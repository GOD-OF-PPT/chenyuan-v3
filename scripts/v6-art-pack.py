#!/usr/bin/env python3
"""
V6.0 Sanctum Architecture, Dungeon Landmarks & Artisan Workbench Asset Processor
for 《尘缘问道 · 剑阵万象》.

Converts high-res generated painterly guofeng art plates into clean VP8X RGBA WebP
world sprites and workbench close-up plates inside src/assets/{world,interface}/.
"""
from __future__ import annotations
import collections
import os
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_SRC_DIR = Path(os.environ.get(
    "V6_ART_SRC",
    "/Users/gordon/.gemini/antigravity/brain/d7698488-cae8-4db2-8f24-ff8094573747",
))


def find_latest(src_dir: Path, pattern: str) -> Path:
    matches = sorted(src_dir.glob(pattern), key=lambda p: p.stat().st_mtime, reverse=True)
    if not matches:
        raise FileNotFoundError(f"No file matching {pattern} in {src_dir}")
    return matches[0]


def find_interior_black_holes(mx: np.ndarray, bg: np.ndarray, hole_thresh: int = 10, min_area: int = 240) -> np.ndarray:
    """Detect enclosed pure-black archway/pillar cutouts (>= min_area px) inside solid architectural sprites."""
    h, w = mx.shape
    cand = (~bg) & (mx <= hole_thresh)
    visited = np.zeros((h, w), dtype=np.bool_)
    holes = np.zeros((h, w), dtype=np.bool_)
    ys, xs = np.where(cand)
    for y0, x0 in zip(ys.tolist(), xs.tolist()):
        if visited[y0, x0]:
            continue
        comp = []
        q = collections.deque([(x0, y0)])
        visited[y0, x0] = True
        while q:
            x, y = q.popleft()
            comp.append((x, y))
            if x > 0 and cand[y, x - 1] and not visited[y, x - 1]:
                visited[y, x - 1] = True; q.append((x - 1, y))
            if x + 1 < w and cand[y, x + 1] and not visited[y, x + 1]:
                visited[y, x + 1] = True; q.append((x + 1, y))
            if y > 0 and cand[y - 1, x] and not visited[y - 1, x]:
                visited[y - 1, x] = True; q.append((x, y - 1))
            if y + 1 < h and cand[y + 1, x] and not visited[y + 1, x]:
                visited[y + 1, x] = True; q.append((x, y + 1))
        if len(comp) >= min_area:
            for cx, cy in comp:
                holes[cy, cx] = True
    return holes


def flood_fill_solid_sprite(
    img: Image.Image,
    bg_thresh: int = 14,
    cut_holes: bool = True,
    dehalo_hi: int = 72,
    crop_bbox: bool = True,
    pad_frac: float = 0.04,
) -> Image.Image:
    """Cut out solid black-backed painterly sprites cleanly, punching pure-black arch holes and softening outer glow/mist halos."""
    rgb_img = img.convert("RGB")
    arr = np.asarray(rgb_img, dtype=np.uint8)
    h, w, _ = arr.shape
    mx = np.max(arr, axis=2)

    visited = np.zeros((h, w), dtype=np.bool_)
    bg = np.zeros((h, w), dtype=np.bool_)
    q = collections.deque()

    def seed(x: int, y: int):
        if 0 <= x < w and 0 <= y < h and not visited[y, x] and mx[y, x] <= bg_thresh:
            visited[y, x] = True
            bg[y, x] = True
            q.append((x, y))

    for x in range(w):
        seed(x, 0)
        seed(x, h - 1)
    for y in range(h):
        seed(0, y)
        seed(w - 1, y)

    while q:
        x, y = q.popleft()
        if x > 0 and not visited[y, x - 1] and mx[y, x - 1] <= bg_thresh:
            visited[y, x - 1] = True; bg[y, x - 1] = True; q.append((x - 1, y))
        if x + 1 < w and not visited[y, x + 1] and mx[y, x + 1] <= bg_thresh:
            visited[y, x + 1] = True; bg[y, x + 1] = True; q.append((x + 1, y))
        if y > 0 and not visited[y - 1, x] and mx[y - 1, x] <= bg_thresh:
            visited[y - 1, x] = True; bg[y - 1, x] = True; q.append((x, y - 1))
        if y + 1 < h and not visited[y + 1, x] and mx[y + 1, x] <= bg_thresh:
            visited[y + 1, x] = True; bg[y + 1, x] = True; q.append((x, y + 1))

    if cut_holes:
        holes = find_interior_black_holes(mx, bg, hole_thresh=15, min_area=200)
        bg = bg | holes

    # Identify outer mist/glow halo band touching background (pixels near bg whose luminance < dehalo_hi)
    # Run a second constrained flood-fill into soft outer glows/mist up to dehalo_hi so solid interior wood stays 100% opaque!
    if dehalo_hi > bg_thresh:
        bg_pil = Image.fromarray((bg.astype(np.uint8) * 255), "L")
        # Distance band around bg: dilate bg by 28px using MaxFilter passes
        band_pil = bg_pil.filter(ImageFilter.MaxFilter(15)).filter(ImageFilter.MaxFilter(15)).filter(ImageFilter.MaxFilter(11))
        near_bg = np.asarray(band_pil, dtype=np.uint8) > 128

        # Flood from bg into adjacent low-luma mist/glow pixels inside near_bg (stops at bright/solid edges)
        halo = bg.copy()
        hq = collections.deque()
        # Seed edge foreground pixels touching bg
        fg_edge = (~bg) & (np.asarray(bg_pil.filter(ImageFilter.MaxFilter(3)), dtype=np.uint8) > 128) & (mx <= dehalo_hi)
        ey, ex = np.where(fg_edge)
        for y0, x0 in zip(ey.tolist(), ex.tolist()):
            halo[y0, x0] = True
            hq.append((x0, y0))
        while hq:
            x, y = hq.popleft()
            if x > 0 and not halo[y, x - 1] and near_bg[y, x - 1] and mx[y, x - 1] <= dehalo_hi:
                halo[y, x - 1] = True; hq.append((x - 1, y))
            if x + 1 < w and not halo[y, x + 1] and near_bg[y, x + 1] and mx[y, x + 1] <= dehalo_hi:
                halo[y, x + 1] = True; hq.append((x + 1, y))
            if y > 0 and not halo[y - 1, x] and near_bg[y - 1, x] and mx[y - 1, x] <= dehalo_hi:
                halo[y - 1, x] = True; hq.append((x, y - 1))
            if y + 1 < h and not halo[y + 1, x] and near_bg[y + 1, x] and mx[y + 1, x] <= dehalo_hi:
                halo[y + 1, x] = True; hq.append((x, y + 1))

        outer_glow = halo & (~bg)
    else:
        outer_glow = np.zeros((h, w), dtype=np.bool_)

    solid_fg = (~bg) & (~outer_glow)
    solid_pil = Image.fromarray((solid_fg.astype(np.uint8) * 255), "L").filter(ImageFilter.GaussianBlur(radius=0.85))
    solid_alpha = np.asarray(solid_pil, dtype=np.float32) / 255.0
    core_alpha = np.asarray(Image.fromarray((solid_fg.astype(np.uint8) * 255), "L").filter(ImageFilter.MinFilter(3)), dtype=np.float32) / 255.0
    solid_alpha = np.maximum(solid_alpha, core_alpha)

    # Smooth translucent alpha + color unpremultiplication for outer glow/mist pixels!
    arr_f = arr.astype(np.float32) / 255.0
    mx_f = mx.astype(np.float32) / 255.0
    lo_f = bg_thresh / 255.0
    hi_f = max(lo_f + 0.08, dehalo_hi / 255.0)
    glow_alpha = np.clip((mx_f - lo_f) / (hi_f - lo_f), 0.0, 1.0) ** 1.35

    alpha = np.where(bg, 0.0, np.where(outer_glow, np.maximum(solid_alpha * 0.5, glow_alpha * 0.82), solid_alpha))
    out_rgb_f = arr_f.copy()
    # Unpremultiply outer glow colors so dark lantern halo/mist turns into crisp warm gold / jade mist!
    glow_mask = outer_glow & (alpha > 0.015)
    if np.any(glow_mask):
        denom = np.maximum(alpha[:, :, None], 0.24)
        unprem = np.clip(arr_f / denom, 0.0, 1.0)
        out_rgb_f = np.where(glow_mask[:, :, None], unprem, out_rgb_f)

    out_rgb_f[alpha < 0.012] = 0.0
    rgba = np.dstack([
        (out_rgb_f * 255.0 + 0.5).astype(np.uint8),
        (np.clip(alpha, 0.0, 1.0) * 255.0 + 0.5).astype(np.uint8),
    ])
    out = Image.fromarray(rgba, "RGBA")
    if crop_bbox:
        ys, xs = np.where(alpha > 0.08)
        if len(xs) > 0 and len(ys) > 0:
            x0, x1 = int(xs.min()), int(xs.max())
            y0, y1 = int(ys.min()), int(ys.max())
            pad_x = max(6, int((x1 - x0) * pad_frac))
            pad_y = max(6, int((y1 - y0) * pad_frac))
            out = out.crop((max(0, x0 - pad_x), max(0, y0 - pad_y), min(w, x1 + pad_x), min(h, y1 + pad_y)))
    return out


def fit_rgba_canvas(img: Image.Image, target_w: int, target_h: int) -> Image.Image:
    """Contain-fit RGBA sprite onto a centered transparent canvas of exact target size."""
    im = img.copy()
    im.thumbnail((target_w, target_h), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
    ox = (target_w - im.width) // 2
    oy = (target_h - im.height) // 2
    canvas.paste(im, (ox, oy), im)
    return canvas


def save_webp_rgba(img: Image.Image, dest: Path, quality: int = 86):
    dest.parent.mkdir(parents=True, exist_ok=True)
    rgba = img.convert("RGBA")
    rgba.save(dest, "WEBP", quality=quality, method=6, alpha_quality=92)
    print(f"  [RGBA] {dest.relative_to(REPO_ROOT)} ({rgba.width}x{rgba.height}, {dest.stat().st_size:,} B)")


def save_webp_plate(img: Image.Image, dest: Path, target_w: int, target_h: int, quality: int = 85):
    dest.parent.mkdir(parents=True, exist_ok=True)
    rgb = img.convert("RGB")
    src_ar = rgb.width / rgb.height
    dst_ar = target_w / target_h
    if src_ar > dst_ar:
        new_w = int(rgb.height * dst_ar)
        x0 = (rgb.width - new_w) // 2
        rgb = rgb.crop((x0, 0, x0 + new_w, rgb.height))
    elif src_ar < dst_ar:
        new_h = int(rgb.width / dst_ar)
        y0 = (rgb.height - new_h) // 2
        rgb = rgb.crop((0, y0, rgb.width, y0 + new_h))
    rgb = rgb.resize((target_w, target_h), Image.Resampling.LANCZOS)
    rgb.save(dest, "WEBP", quality=quality, method=6)
    print(f"  [RGB ] {dest.relative_to(REPO_ROOT)} ({rgb.width}x{rgb.height}, {dest.stat().st_size:,} B)")


def main():
    src_dir = DEFAULT_SRC_DIR
    print(f"Processing V6.0 art pack from {src_dir} ...")

    world_dir = REPO_ROOT / "src/assets/world"
    ui_dir = REPO_ROOT / "src/assets/interface"

    # 1. Sanctum Architecture & Defense (Transparent VP8X RGBA sprites)
    # tuple: (pattern, out_name, tw, th, bg_thresh, cut_holes, dehalo_hi)
    world_sprites = [
        ("v6_sanctum_spirit_eye_*.jpg",      "world_sanctum_spirit_eye.webp",      360, 320, 20, True,  0),
        ("v6_sanctum_craft_wing_*.jpg",      "world_sanctum_craft_wing.webp",      360, 320, 20, True,  0),
        ("v6_sanctum_council_hall_*.jpg",    "world_sanctum_council_hall.webp",    360, 320, 20, True,  0),
        ("v6_sanctum_friends_veranda_*.jpg", "world_sanctum_friends_veranda.webp", 360, 300, 20, True,  0),
        ("v6_sanctum_dojo_rack_*.jpg",       "world_sanctum_dojo_rack.webp",       320, 300, 20, True,  0),
        ("v6_sanctum_mountain_gate_*.jpg",   "world_sanctum_mountain_gate.webp",   360, 340, 20, True,  0),
        ("v6_defense_core_altar_*.jpg",      "world_defense_core_altar.webp",      320, 320, 20, True,  0),
        ("v6_defense_sword_tower_v2_*.jpg",  "world_defense_sword_tower.webp",     260, 320, 20, True,  0),
        # 2. Dungeon Landmarks (Transparent VP8X RGBA sprites)
        ("v6_prop_sword_remnant_*.jpg",      "world_prop_sword_remnant.webp",      240, 260, 20, True,  0),
        ("v6_prop_search_cache_*.jpg",       "world_prop_search_cache.webp",       240, 240, 20, True,  0),
        ("v6_prop_blood_altar_*.jpg",        "world_prop_blood_altar.webp",        260, 260, 20, True,  0),
        ("v6_prop_immortal_spring_*.jpg",    "world_prop_immortal_spring.webp",    280, 240, 20, True,  0),
        ("v6_prop_field_merchant_*.jpg",     "world_prop_field_merchant.webp",     280, 260, 20, True,  0),
        # 3. Upgraded World Facilities
        ("v6_world_library_*.jpg",           "world_library.webp",                 320, 300, 20, True,  0),
        ("v6_world_bazaar_*.jpg",            "world_bazaar.webp",                  320, 300, 20, True,  0),
    ]

    for pattern, out_name, tw, th, thresh, cut_holes, dehalo_hi in world_sprites:
        p = find_latest(src_dir, pattern)
        im = Image.open(p)
        cut = flood_fill_solid_sprite(im, bg_thresh=thresh, cut_holes=cut_holes, dehalo_hi=dehalo_hi)
        fitted = fit_rgba_canvas(cut, tw, th)
        save_webp_rgba(fitted, world_dir / out_name, quality=86)

    # Foreground eaves frame: keep full 16:9 frame edge-to-edge without cropping, tight bg_thresh=9 to keep dark eaves wood intact!
    p_eaves = find_latest(src_dir, "v6_sanctum_fg_eaves_*.jpg")
    cut_eaves = flood_fill_solid_sprite(Image.open(p_eaves), bg_thresh=9, cut_holes=False, dehalo_hi=0, crop_bbox=False)
    eaves_resized = cut_eaves.resize((640, 360), Image.Resampling.LANCZOS)
    save_webp_rgba(eaves_resized, world_dir / "world_sanctum_fg_eaves.webp", quality=86)

    # 4. Dual-synced Facility Sprites (update both src/assets/world/world_*.webp and src/assets/interface/*.webp)
    dual_sprites = [
        ("v6_world_furnace_17*.jpg",         "world_furnace.webp",                 "furnace.webp",               260, 260),
        ("v6_world_furnace_taixu_*.jpg",     "world_furnace_taixu_alchemy.webp",   "furnace_taixu_alchemy.webp", 260, 260),
        ("v6_world_anvil_forge_*.jpg",       "world_anvil_tiangong_forge.webp",    "anvil_tiangong_forge.webp",  260, 260),
        ("v6_world_bounty_board_*.jpg",      "world_bounty_jade_board.webp",       "bounty_jade_board.webp",     280, 280),
    ]
    for pattern, w_name, ui_name, tw, th in dual_sprites:
        p = find_latest(src_dir, pattern)
        im = Image.open(p)
        cut = flood_fill_solid_sprite(im, bg_thresh=20, cut_holes=True, dehalo_hi=0)
        save_webp_rgba(fit_rgba_canvas(cut, tw, th), world_dir / w_name, quality=86)
        save_webp_rgba(fit_rgba_canvas(cut, 224, 224), ui_dir / ui_name, quality=86)

    # 5. Forge Hammer Transparent Cutout for Tiangong Directional Anvil Animation
    p_hammer = find_latest(src_dir, "v6_ui_forge_hammer_*.jpg")
    cut_hammer = flood_fill_solid_sprite(Image.open(p_hammer), bg_thresh=18, cut_holes=False, dehalo_hi=0)
    save_webp_rgba(fit_rgba_canvas(cut_hammer, 240, 240), ui_dir / "ui_forge_hammer_head.webp", quality=86)

    # 6. Five 16:9 Workbench Close-Up Stage Plates
    wb_plates = [
        ("v6_ui_taixu_furnace_*.jpg",  "ui_workbench_taixu_furnace.webp",  640, 360),
        ("v6_ui_tiangong_anvil_*.jpg", "ui_workbench_tiangong_anvil.webp", 640, 360),
        ("v6_ui_jade_cutting_*.jpg",   "ui_workbench_jade_cutting.webp",   640, 360),
        ("v6_ui_gourd_shelf_*.jpg",    "ui_workbench_gourd_shelf.webp",    640, 360),
        ("v6_ui_council_map_*.jpg",    "ui_workbench_council_map.webp",    640, 360),
    ]
    for pattern, ui_name, tw, th in wb_plates:
        p = find_latest(src_dir, pattern)
        save_webp_plate(Image.open(p), ui_dir / ui_name, tw, th, quality=85)

    print("V6.0 art pack conversion complete!")


if __name__ == "__main__":
    main()
