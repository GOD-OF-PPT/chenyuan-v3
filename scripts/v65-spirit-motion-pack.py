#!/usr/bin/env python3
"""
V6.5 Combat Motion & Spirit VFX Asset Packer (`剑韵流风`)
1. Separates `spirit_crane`, `spirit_carp`, `spirit_dragon` from black-backed RGB
   plates into TRUE VP8X RGBA body sprites (preserving dark feather roots, eyes,
   beak, scales, whiskers via interior hull + un-premultiplied mist edges + 14%
   transparent rotation safety margin) AND dedicated RGBA `*_glow` mist plates.
2. Packs newly painted Gu Changqing (`顾长青`) combat keyframe pose plates into
   clean VP8X RGBA WebPs with calibrated `plantFoot` ground alignment and
   outputs a visual QA contact sheet (dark & bright ground checks + anchor crosshairs).
"""
import argparse
import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from collections import deque

REPO_ROOT = Path(__file__).resolve().parents[1]
ASSETS_IFACE = REPO_ROOT / "src/assets/interface"
ASSETS_ACTORS = REPO_ROOT / "src/assets/actors"
DEFAULT_WORK_DIR = REPO_ROOT / "output/v65-motion-work"
SCRATCH_DIR = DEFAULT_WORK_DIR


def flood_exterior_dark(rgb: np.ndarray, bg_thresh: float = 16.0) -> np.ndarray:
    """BFS flood-fill from image border through near-black pixels to separate exterior void from dark interior anatomy."""
    h, w = rgb.shape[:2]
    maxc = rgb.max(axis=2)
    is_dark = maxc <= bg_thresh
    ext = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        if is_dark[0, x]:
            ext[0, x] = True
            q.append((0, x))
        if is_dark[h - 1, x]:
            ext[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if is_dark[y, 0] and not ext[y, 0]:
            ext[y, 0] = True
            q.append((y, 0))
        if is_dark[y, w - 1] and not ext[y, w - 1]:
            ext[y, w - 1] = True
            q.append((y, w - 1))
    while q:
        y, x = q.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and not ext[ny, nx] and is_dark[ny, nx]:
                ext[ny, nx] = True
                q.append((ny, nx))
    return ext


def separate_spirit_rgba(name: str, src_path: Path, body_out: Path, glow_out: Path,
                         pad_frac: float = 0.14, edge_fade_px: float = 0.0,
                         dark_root_boost: float = 1.0, bg_thresh: float = 15.0,
                         bottom_fade_px: float = 0.0, clean_dark_void: float = 0.0):
    """
    Separate a black-backed RGB painted spirit into:
      - body RGBA (normal source-over): solid dark anatomical interiors preserved,
        luminous outer mist un-premultiplied cleanly with zero black halo, padded
        with transparent safety margin so rotation/flip never exposes corners.
      - glow RGBA (additive lighter): pure outer luminous veil with alpha=0 in void.
    """
    im = Image.open(src_path).convert("RGB")
    arr = np.asarray(im, dtype=np.float32)
    h, w = arr.shape[:2]
    maxc = arr.max(axis=2)
    minc = arr.min(axis=2)
    chroma = maxc - minc

    # 1. Identify exterior near-black void via border flood-fill
    ext_void = flood_exterior_dark(arr, bg_thresh=bg_thresh)
    interior_solid = ~ext_void

    # Core painted silhouette (bright plumes/scales, saturated accents, or dark roots tightly enclosed by bright feathers)
    is_painted_core = (
        (maxc >= 72.0) |
        ((maxc >= 26.0) & (chroma >= 14.0)) |
        (interior_solid & (maxc >= max(16.0, clean_dark_void)))
    )
    core_img = Image.fromarray((is_painted_core.astype(np.uint8) * 255), mode="L")
    closed = core_img.filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.MinFilter(5))
    closed_arr = np.asarray(closed, dtype=np.float32) / 255.0

    # Flood-fill exterior on closed mask so enclosed dark wing roots / eyes stay solid
    not_closed = closed_arr < 0.5
    ext2 = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        if not_closed[0, x]:
            ext2[0, x] = True; q.append((0, x))
        if not_closed[h - 1, x]:
            ext2[h - 1, x] = True; q.append((h - 1, x))
    for y in range(h):
        if not_closed[y, 0] and not ext2[y, 0]:
            ext2[y, 0] = True; q.append((y, 0))
        if not_closed[y, w - 1] and not ext2[y, w - 1]:
            ext2[y, w - 1] = True; q.append((y, w - 1))
    while q:
        y, x = q.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and not ext2[ny, nx] and not_closed[ny, nx]:
                ext2[ny, nx] = True
                q.append((ny, nx))

    inside_silhouette = (~ext2).astype(np.float32)
    sil_soft = np.asarray(
        Image.fromarray(np.uint8(inside_silhouette * 255), mode="L").filter(ImageFilter.GaussianBlur(1.1)),
        dtype=np.float32
    ) / 255.0

    # Soft luminous mist / golden sparkle trail alpha
    energy = np.maximum(maxc - (bg_thresh - 3.0), 0.0) / 140.0
    mist_alpha = np.clip(energy ** 0.88, 0.0, 1.0)

    # Preserve rich dark anatomical regions (feather roots, eyes, dark carp ink) ONLY tightly adjacent to bright anatomy!
    near_bright = np.asarray(
        Image.fromarray(np.uint8((maxc >= 54.0).astype(np.uint8) * 255), mode="L")
        .filter(ImageFilter.MaxFilter(11))
        .filter(ImageFilter.GaussianBlur(2.6)),
        dtype=np.float32
    ) / 255.0
    low_floor = max(12.0, clean_dark_void)
    has_anatomy_tone = np.clip((maxc - low_floor) / 24.0, 0.0, 1.0) * np.clip(near_bright * 1.4, 0.0, 1.0)
    dark_anatomy_alpha = np.clip(sil_soft * np.maximum(has_anatomy_tone * dark_root_boost, np.clip((maxc - (low_floor + 8.0)) / 36.0, 0.0, 1.0)), 0.0, 1.0)

    # For dragon/carp, dissolve dark murky backdrop smoke pockets that sit far from bright scales/feathers
    if clean_dark_void > 0:
        murky = (maxc < clean_dark_void + 18.0) & (chroma < 18.0) & (near_bright < 0.45)
        dark_anatomy_alpha = np.where(murky, 0.0, dark_anatomy_alpha)
        mist_alpha = np.where(murky, mist_alpha * 0.25, mist_alpha)

    body_alpha = np.maximum(dark_anatomy_alpha, mist_alpha)
    void_suppress = np.clip((maxc - (bg_thresh - 4.0)) / 15.0, 0.0, 1.0)
    body_alpha = np.where(ext_void & (maxc < bg_thresh + 2.0), 0.0, body_alpha * np.maximum(void_suppress, dark_anatomy_alpha))

    # Smooth elliptical / border alpha feathering for sprites whose original painting touches frame edges
    yy, xx = np.ogrid[:h, :w]
    edge_mul = np.ones((h, w), dtype=np.float32)
    if edge_fade_px > 0:
        dx_edge = np.minimum(xx, w - 1 - xx).astype(np.float32)
        dy_edge = np.minimum(yy, h - 1 - yy).astype(np.float32)
        fx = np.clip(dx_edge / edge_fade_px, 0.0, 1.0)
        fy = np.clip(dy_edge / edge_fade_px, 0.0, 1.0)
        fx = fx * fx * (3.0 - 2.0 * fx)
        fy = fy * fy * (3.0 - 2.0 * fy)
        edge_mul *= (fx * fy)
    if bottom_fade_px > 0:
        fb = np.clip((h - 1 - yy).astype(np.float32) / bottom_fade_px, 0.0, 1.0)
        fl = np.clip(xx.astype(np.float32) / (bottom_fade_px * 0.72), 0.0, 1.0)
        fb = fb * fb * (3.0 - 2.0 * fb)
        fl = fl * fl * (3.0 - 2.0 * fl)
        edge_mul *= (fb * fl)
    body_alpha *= edge_mul

    # Un-premultiply semi-transparent outer mist/gold rings so bright floors see luminous pure color, NOT dark halo!
    solid_anatomy = np.clip((dark_anatomy_alpha - 0.58) / 0.32, 0.0, 1.0) * np.clip(near_bright * 1.5, 0.0, 1.0)
    unpremult_weight = 1.0 - solid_anatomy
    safe_a = np.maximum(body_alpha, 0.14)
    unpremult_rgb = np.clip(arr / safe_a[:, :, None], 0.0, 255.0)
    out_rgb = arr * (1.0 - unpremult_weight[:, :, None]) + unpremult_rgb * unpremult_weight[:, :, None]
    out_rgb = np.clip(out_rgb, 0.0, 255.0)

    zero_mask = body_alpha < (2.0 / 255.0)
    body_alpha[zero_mask] = 0.0
    out_rgb[zero_mask] = 0.0

    # Dedicated additive glow layer: soft luminous aura halo with alpha=0 everywhere dark/void
    glow_energy = np.clip((maxc - 38.0) / 165.0, 0.0, 1.0) * body_alpha
    glow_img_rgb = Image.fromarray(np.uint8(np.clip(out_rgb * glow_energy[:, :, None], 0, 255)), mode="RGB")
    glow_blur_rgb = np.asarray(glow_img_rgb.filter(ImageFilter.GaussianBlur(6.5)), dtype=np.float32)
    glow_a = np.clip(glow_blur_rgb.max(axis=2) / 145.0, 0.0, 0.82) * edge_mul
    glow_zero = glow_a < (2.0 / 255.0)
    glow_a[glow_zero] = 0.0
    glow_rgb_unp = np.clip(glow_blur_rgb / np.maximum(glow_a[:, :, None], 0.12), 0.0, 255.0)
    glow_rgb_unp[glow_zero] = 0.0

    # Pad BOTH body & glow identically with transparent safety margin (so oblique rotation never clips corners)
    pad_x = int(round(w * pad_frac))
    pad_y = int(round(h * pad_frac))
    out_w, out_h = w + 2 * pad_x, h + 2 * pad_y

    body_rgba = np.zeros((out_h, out_w, 4), dtype=np.uint8)
    body_rgba[pad_y:pad_y + h, pad_x:pad_x + w, :3] = np.uint8(out_rgb)
    body_rgba[pad_y:pad_y + h, pad_x:pad_x + w, 3] = np.uint8(np.clip(body_alpha * 255.0, 0, 255))

    glow_rgba = np.zeros((out_h, out_w, 4), dtype=np.uint8)
    glow_rgba[pad_y:pad_y + h, pad_x:pad_x + w, :3] = np.uint8(glow_rgb_unp)
    glow_rgba[pad_y:pad_y + h, pad_x:pad_x + w, 3] = np.uint8(np.clip(glow_a * 255.0, 0, 255))

    body_im = Image.fromarray(body_rgba, mode="RGBA")
    glow_im = Image.fromarray(glow_rgba, mode="RGBA")

    # Resize gently to crisp target size (~640px wide max) to keep bundle compact while staying sharp
    if out_w > 660:
        scale = 660.0 / out_w
        new_sz = (round(out_w * scale), round(out_h * scale))
        body_im = body_im.resize(new_sz, Image.Resampling.LANCZOS)
        glow_im = glow_im.resize(new_sz, Image.Resampling.LANCZOS)

    body_im.save(body_out, "WEBP", quality=92, alpha_quality=100, method=5)
    glow_im.save(glow_out, "WEBP", quality=86, alpha_quality=96, method=5)
    print(f"[SPIRIT] {name}: body={body_im.size} ({body_out.stat().st_size}B), glow={glow_im.size} ({glow_out.stat().st_size}B)")
    return body_im, glow_im


def build_spirit_qa_sheet(spirits):
    """Compose spirits over BOTH dark Qinglan rainfloor and bright ice/cloud floor (normal + rotated 32deg + flipped)."""
    dark_bg = Image.open(REPO_ROOT / "src/assets/world/arena_wilderness.webp").convert("RGBA").resize((760, 440))
    # Bright light background (cloud/ice tone)
    bright_bg = Image.open(REPO_ROOT / "src/assets/world/arena_cloud_sea_sky.webp").convert("RGBA").resize((760, 440))
    # Lighten bright_bg slightly to stress-test light floor alpha halos
    ba = np.asarray(bright_bg, dtype=np.float32)
    ba[:, :, :3] = np.clip(ba[:, :, :3] * 0.72 + 78.0, 0, 255)
    bright_bg = Image.fromarray(np.uint8(ba), mode="RGBA")

    sheet = Image.new("RGBA", (1540, 440 * len(spirits)), (12, 22, 30, 255))
    for row, (name, body_im, glow_im) in enumerate(spirits):
        y0 = row * 440
        left_panel = dark_bg.copy()
        right_panel = bright_bg.copy()
        # Composite normal + rotated 28deg + horizontally flipped on BOTH dark & bright panels!
        for panel in (left_panel, right_panel):
            b1 = body_im.resize((320, round(320 * body_im.height / body_im.width)), Image.Resampling.LANCZOS)
            b2 = body_im.transpose(Image.Transpose.FLIP_LEFT_RIGHT).rotate(28, expand=True, resample=Image.Resampling.BICUBIC)
            b2 = b2.resize((300, round(300 * b2.height / b2.width)), Image.Resampling.LANCZOS)
            panel.alpha_composite(b1, (35, (440 - b1.height) // 2))
            panel.alpha_composite(b2, (410, (440 - b2.height) // 2))
        sheet.paste(left_panel, (0, y0))
        sheet.paste(right_panel, (780, y0))
    out_qa = SCRATCH_DIR / "qa_spirits_dark_vs_light.png"
    sheet.convert("RGB").save(out_qa, "PNG")
    print(f"[QA] Wrote {out_qa}")


def cut_chroma_pose(src_path: Path, out_path: Path, target_h: int = 620, chroma_mode: str = "green"):
    """
    Cut out a painted character pose from a solid studio chroma backdrop (#00FF00 green or #FF00FF magenta)
    with border flood-fill, edge spill suppression, and clean alpha padding + foot baseline calibration.
    """
    im = Image.open(src_path).convert("RGBA")
    arr = np.asarray(im, dtype=np.float32)
    h, w = arr.shape[:2]
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    # Sample actual backdrop color from 4 corners
    corners = np.concatenate([
        arr[:14, :14, :3].reshape(-1, 3),
        arr[:14, -14:, :3].reshape(-1, 3),
        arr[-14:, :14, :3].reshape(-1, 3),
        arr[-14:, -14:, :3].reshape(-1, 3),
    ], axis=0)
    bg_med = np.median(corners, axis=0)
    dist_bg = np.linalg.norm(arr[:, :, :3] - bg_med[None, None, :], axis=2)

    if chroma_mode == "green":
        # Pure chroma green has huge positive g - max(r, b); Gu Changqing's celadon scarf has g ≈ b!
        green_excess = g - np.maximum(r, b)
        is_bg = (green_excess > 34.0) | (dist_bg < 48.0)
    elif chroma_mode == "white":
        is_bg = dist_bg < 24.0
    else:
        # Magenta
        mag_excess = np.minimum(r, b) - g
        is_bg = (mag_excess > 34.0) | (dist_bg < 48.0)

    # Flood fill from all 4 borders so enclosed pockets inside sleeves/legs are handled accurately
    ext = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        if is_bg[0, x]:
            ext[0, x] = True; q.append((0, x))
        if is_bg[h - 1, x]:
            ext[h - 1, x] = True; q.append((h - 1, x))
    for y in range(h):
        if is_bg[y, 0] and not ext[y, 0]:
            ext[y, 0] = True; q.append((y, 0))
        if is_bg[y, w - 1] and not ext[y, w - 1]:
            ext[y, w - 1] = True; q.append((y, w - 1))
    while q:
        y, x = q.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and not ext[ny, nx] and is_bg[ny, nx]:
                ext[ny, nx] = True
                q.append((ny, nx))

    # Also remove interior enclosed chroma holes (between legs, under raised arms!)
    if chroma_mode == "green":
        inner_holes = (g - np.maximum(r, b)) > 52.0
    elif chroma_mode == "magenta":
        inner_holes = (np.minimum(r, b) - g) > 52.0
    else:
        inner_holes = np.zeros((h, w), dtype=bool)

    bg_mask = ext | inner_holes
    alpha = (~bg_mask).astype(np.float32)

    # Soften 1.5px transition band & suppress chroma spill on border pixels
    fg_dist = np.asarray(
        Image.fromarray(np.uint8(bg_mask * 255), mode="L").filter(ImageFilter.MaxFilter(5)),
        dtype=np.float32
    ) / 255.0
    near_edge = (fg_dist > 0.5) & (~bg_mask)

    if chroma_mode == "green":
        # Classic green spill suppression on border & soft pixels
        max_rb = np.maximum(r, b)
        spill = np.maximum(0.0, g - max_rb)
        # Smooth alpha feather for anti-aliased semi-green halo pixels
        soft_factor = np.clip(1.0 - np.maximum(0.0, spill - 10.0) / 38.0, 0.0, 1.0)
        alpha = np.where(near_edge, alpha * soft_factor, alpha)
        # Clamp green channel down to max(r, b) ONLY on border/high-spill pixels so celadon scarf interior stays vivid!
        g_clean = np.where(near_edge | (spill > 52.0), np.minimum(g, max_rb + 4.0), g)
        arr[:, :, 1] = g_clean
    elif chroma_mode == "magenta":
        min_rb = np.minimum(r, b)
        spill = np.maximum(0.0, min_rb - g)
        soft_factor = np.clip(1.0 - np.maximum(0.0, spill - 10.0) / 38.0, 0.0, 1.0)
        alpha = np.where(near_edge, alpha * soft_factor, alpha)
        arr[:, :, 0] = np.where(near_edge, np.minimum(r, g + 8.0), r)
        arr[:, :, 2] = np.where(near_edge, np.minimum(b, g + 8.0), b)

    # Slight 0.6px anti-alias on alpha
    alpha_u8 = np.uint8(np.clip(alpha * 255.0, 0, 255))
    alpha_soft = np.array(Image.fromarray(alpha_u8, mode="L").filter(ImageFilter.GaussianBlur(0.6)), dtype=np.uint8)
    alpha_soft[bg_mask] = 0

    arr[:, :, 3] = alpha_soft
    arr[alpha_soft == 0, :3] = 0

    out_im = Image.fromarray(np.uint8(np.clip(arr, 0, 255)), mode="RGBA")
    bbox = out_im.getchannel("A").point(lambda v: 255 if v > 28 else 0).getbbox()
    if not bbox:
        raise RuntimeError(f"Empty foreground cutout for {src_path}")
    # Keep 8px transparent safety border around tight bbox
    x0 = max(0, bbox[0] - 8)
    y0 = max(0, bbox[1] - 8)
    x1 = min(w, bbox[2] + 8)
    y1 = min(h, bbox[3] + 8)
    cropped = out_im.crop((x0, y0, x1, y1))

    # Resize to target height
    scale = target_h / float(cropped.height)
    new_w = max(32, round(cropped.width * scale))
    resized = cropped.resize((new_w, target_h), Image.Resampling.LANCZOS)
    resized.save(out_path, "WEBP", quality=93, alpha_quality=100, method=5)

    # Compute bottom-row foot centroid (bottom 6% of non-transparent pixels) for automatic anchor verification
    ra = np.asarray(resized.getchannel("A"))
    bot_slice = ra[int(target_h * 0.92):, :]
    ys, xs = np.where(bot_slice > 80)
    foot_x_norm = float(np.median(xs) / new_w) if len(xs) else 0.5
    foot_y_norm = float((int(target_h * 0.92) + np.max(ys)) / target_h) if len(ys) else 0.98
    print(f"[POSE] {out_path.name}: {resized.size} ({out_path.stat().st_size}B) foot=({foot_x_norm:.3f}, {foot_y_norm:.3f})")
    return resized, (foot_x_norm, foot_y_norm)


def main():
    global SCRATCH_DIR
    parser = argparse.ArgumentParser()
    parser.add_argument("--work-dir", type=str, default=str(DEFAULT_WORK_DIR), help="Working/QA output directory (defaults to project-relative output/v65-motion-work)")
    parser.add_argument("--spirits", action="store_true", help="Separate spirit_crane/carp/dragon into true RGBA + glow")
    parser.add_argument("--poses-json", type=str, default="", help="JSON mapping pose_key -> source image path & metadata")
    parser.add_argument("--sheet-out", type=str, default="", help="Optional path to save WebP/PNG calibrated keyframe contact sheet")
    parser.add_argument("--sheet-from-assets", type=str, default="", help="Render calibrated contact sheet directly from packed src/assets/actors/*.webp using an anchors recipe JSON (portable across any machine)")
    args = parser.parse_args()
    SCRATCH_DIR = Path(args.work_dir)
    if not SCRATCH_DIR.is_absolute():
        SCRATCH_DIR = (REPO_ROOT / SCRATCH_DIR).resolve()
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)

    if args.spirits:
        # Back up original black-backed RGB spirits once into scratch so re-runs are 100% deterministic!
        results = []
        configs = [
            ("spirit_crane",  0.14, 14.0, 1.15, 16.0,  0.0, 14.0),
            ("spirit_carp",   0.14, 34.0, 1.05, 18.0, 22.0, 22.0),
            ("spirit_dragon", 0.14, 42.0, 1.05, 28.0, 62.0, 38.0),
        ]
        for key, pad_f, edge_px, dark_boost, bg_th, bot_fade, dark_void in configs:
            live = ASSETS_IFACE / f"{key}.webp"
            bak = SCRATCH_DIR / f"orig_{key}.webp"
            if not bak.exists():
                bak.write_bytes(live.read_bytes())
            body_im, glow_im = separate_spirit_rgba(
                key,
                bak,
                ASSETS_IFACE / f"{key}.webp",
                ASSETS_IFACE / f"{key}_glow.webp",
                pad_frac=pad_f,
                edge_fade_px=edge_px,
                dark_root_boost=dark_boost,
                bg_thresh=bg_th,
                bottom_fade_px=bot_fade,
                clean_dark_void=dark_void,
            )
            results.append((key, body_im, glow_im))
        build_spirit_qa_sheet(results)

    if args.poses_json:
        spec_path = Path(args.poses_json)
        if not spec_path.is_absolute():
            spec_path = (REPO_ROOT / spec_path).resolve()
        spec = json.loads(spec_path.read_text("utf8"))
        qa_tiles = []
        meta = {}
        for key, entry in spec.items():
            src = Path(entry["src"])
            if not src.is_absolute():
                src = (REPO_ROOT / src).resolve()
            target_h = int(entry.get("h", 540))
            mode = entry.get("chroma", "green")
            out_p = ASSETS_ACTORS / f"{key}.webp"
            im, foot = cut_chroma_pose(src, out_p, target_h=target_h, chroma_mode=mode)
            qa_tiles.append((key, im, foot, entry))
            meta[key] = {"w": im.width, "h": im.height, "foot": [round(foot[0], 3), round(foot[1], 3)]}
        render_pose_contact_sheet(qa_tiles, Path(args.sheet_out) if args.sheet_out else (SCRATCH_DIR / "qa_hero_poses_grid.png"))
        (SCRATCH_DIR / "pose_metrics.json").write_text(json.dumps(meta, indent=2), "utf8")

    if args.sheet_from_assets:
        recipe_path = Path(args.sheet_from_assets)
        if not recipe_path.is_absolute():
            recipe_path = (REPO_ROOT / recipe_path).resolve()
        recipe = json.loads(recipe_path.read_text("utf8"))
        qa_tiles = []
        for key, entry in recipe.get("poses", {}).items():
            asset_p = ASSETS_ACTORS / f"{key}.webp"
            if not asset_p.exists():
                continue
            im = Image.open(asset_p).convert("RGBA")
            root = entry.get("root", entry.get("foot", [0.5, 0.98]))
            qa_tiles.append((key, im, (root[0], root[1]), entry))
        out_sheet = Path(args.sheet_out) if args.sheet_out else (REPO_ROOT / "docs/gallery/v66-motion-sheet.webp")
        if not out_sheet.is_absolute():
            out_sheet = (REPO_ROOT / out_sheet).resolve()
        render_pose_contact_sheet(qa_tiles, out_sheet)


def render_pose_contact_sheet(qa_tiles, qa_path: Path):
    if not qa_tiles:
        return
    cols = 4
    rows = (len(qa_tiles) + cols - 1) // cols
    cell_w, cell_h = 360, 420
    sheet = Image.new("RGBA", (cols * cell_w, rows * cell_h), (20, 34, 46, 255))
    draw = ImageDraw.Draw(sheet)
    for idx, (key, im, foot, entry) in enumerate(qa_tiles):
        r_i, c_i = divmod(idx, cols)
        x0, y0 = c_i * cell_w, r_i * cell_h
        draw.rectangle([x0, y0, x0 + cell_w // 2, y0 + cell_h], fill=(12, 26, 38, 255))
        draw.rectangle([x0 + cell_w // 2, y0, x0 + cell_w, y0 + cell_h], fill=(176, 194, 204, 255))
        draw.line([x0, y0 + cell_h - 46, x0 + cell_w, y0 + cell_h - 46], fill=(226, 195, 147, 255), width=2)
        sc = min((cell_w - 30) / im.width, (cell_h - 80) / im.height)
        tw, th = round(im.width * sc), round(im.height * sc)
        thumb = im.resize((tw, th), Image.Resampling.LANCZOS)
        px = x0 + (cell_w - tw) // 2
        py = y0 + (cell_h - 46) - round(th * foot[1])
        for frac in (0.2, 0.4, 0.6, 0.8):
            gx_l = px + round(tw * frac)
            gy_l = py + round(th * frac)
            draw.line([gx_l, py, gx_l, py + th], fill=(255, 255, 255, 70), width=1)
            draw.line([px, gy_l, px + tw, gy_l], fill=(255, 255, 255, 70), width=1)
        sheet.alpha_composite(thumb, (px, py))
        # Plot root (gold diamond), leftSole & rightSole (red), shoulder->elbow->wrist->fingertip chain (cyan), grip (yellow)
        root_pt = entry.get("root", foot)
        rx, ry = px + round(tw * root_pt[0]), py + round(th * root_pt[1])
        draw.polygon([(rx, ry - 6), (rx + 6, ry), (rx, ry + 6), (rx - 6, ry)], fill=(255, 216, 101, 255))
        for sk in ("leftSole", "rightSole"):
            sp = entry.get(sk)
            if sp:
                sx_p, sy_p = px + round(tw * sp[0]), py + round(th * sp[1])
                draw.ellipse([sx_p - 4, sy_p - 4, sx_p + 4, sy_p + 4], fill=(255, 92, 92, 255))
        chain_pts = [entry.get(k) for k in ("shoulder", "elbow", "wrist", "fingertip") if entry.get(k)]
        if len(chain_pts) >= 2:
            xy = [(px + round(tw * p[0]), py + round(th * p[1])) for p in chain_pts]
            draw.line(xy, fill=(112, 255, 230, 230), width=2)
            for cx, cy in xy:
                draw.ellipse([cx - 3, cy - 3, cx + 3, cy + 3], fill=(112, 255, 230, 255))
        grip = entry.get("grip")
        if grip:
            gx, gy = px + round(tw * grip[0]), py + round(th * grip[1])
            draw.ellipse([gx - 6, gy - 6, gx + 6, gy + 6], outline=(255, 230, 90, 255), width=2)
        tag = entry.get("label", key.replace("actor_player_", ""))
        draw.text((x0 + 10, y0 + 10), f"{tag} ({im.width}x{im.height})", fill=(255, 245, 214, 255))
    qa_path.parent.mkdir(parents=True, exist_ok=True)
    if qa_path.suffix.lower() == ".webp":
        sheet.convert("RGB").save(qa_path, "WEBP", quality=88, method=5)
    else:
        sheet.convert("RGB").save(qa_path, "PNG")
    print(f"[QA] Wrote {qa_path}")


if __name__ == "__main__":
    main()
