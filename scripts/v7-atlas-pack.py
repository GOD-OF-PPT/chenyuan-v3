#!/usr/bin/env python3
"""
V7.0 Sprite-Sheet Slicer, Baseline Foot-Aligner & Chroma RGBA Atlas Packer
for 《尘缘问道 · 剑阵万象》V7.0 WebGL2 Engine.

Takes AI-painted structured grid animation sheets (e.g. 4x2 = 8 frames or 3x2 = 6 frames
on flat #00FF00 chroma green), removes green backdrop with spill suppression while
preserving Gu Changqing's celadon-teal palette, slices each cell cleanly, aligns every
frame onto a uniform cell size (e.g. 256x256 or 320x320) with consistent foot-baseline
grounding and horizontal center-of-mass stability (preventing animation jitter!), packs
a crisp GPU-ready WebP RGBA horizontal/grid atlas, and emits a QA verification contact
sheet over dark rainstone & bright cloud floors.
"""
import argparse
import json
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

REPO_ROOT = Path(__file__).resolve().parents[1]
ASSETS_ACTORS = REPO_ROOT / "src/assets/actors"
ASSETS_IFACE = REPO_ROOT / "src/assets/interface"
ASSETS_WORLD = REPO_ROOT / "src/assets/world"
DEFAULT_WORK = REPO_ROOT / "output/v7-atlas-work"


def chroma_cut_rgba(im: Image.Image, chroma: str = "green", spill_thresh: float = 52.0) -> Image.Image:
    """Remove flat chroma background (#00FF00 green or #FF00FF magenta) cleanly with edge despill."""
    rgba = im.convert("RGBA")
    arr = np.array(rgba, dtype=np.float32)
    h, w = arr.shape[:2]
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    corners = np.concatenate([
        arr[:12, :12, :3].reshape(-1, 3),
        arr[:12, -12:, :3].reshape(-1, 3),
        arr[-12:, :12, :3].reshape(-1, 3),
        arr[-12:, -12:, :3].reshape(-1, 3),
    ], axis=0)
    bg_med = np.median(corners, axis=0)
    dist_bg = np.linalg.norm(arr[:, :, :3] - bg_med[None, None, :], axis=2)

    if chroma == "green":
        excess = g - np.maximum(r, b)
        # Neon #00FF00 chroma green has g ~255 & excess >200; requiring g>155 & excess>76 preserves celadon/jade silk!
        is_bg = ((excess > 76.0) & (g > 155.0)) | (dist_bg < 56.0)
        inner_holes = (excess > 92.0) & (g > 170.0)
    elif chroma == "magenta":
        excess = np.minimum(r, b) - g
        is_bg = (excess > 32.0) | (dist_bg < 48.0)
        inner_holes = excess > 48.0
    elif chroma == "black":
        maxc = np.maximum(np.maximum(r, g), b)
        is_bg = maxc < 20.0
        inner_holes = np.zeros((h, w), dtype=bool)
    else:
        is_bg = dist_bg < 24.0
        inner_holes = np.zeros((h, w), dtype=bool)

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

    bg_mask = ext | inner_holes
    alpha = (~bg_mask).astype(np.float32)

    # Dilate bg_mask by 2px to locate border fringe pixels for clean anti-aliased despill
    fg_dist = np.asarray(
        Image.fromarray(np.uint8(bg_mask * 255), mode="L").filter(ImageFilter.MaxFilter(5)),
        dtype=np.float32
    ) / 255.0
    near_edge = (fg_dist > 0.5) & (~bg_mask)

    if chroma == "green":
        max_rb = np.maximum(r, b)
        spill = np.maximum(0.0, g - max_rb)
        soft_factor = np.clip(1.0 - np.maximum(0.0, spill - 10.0) / 38.0, 0.0, 1.0)
        alpha = np.where(near_edge, alpha * soft_factor, alpha)
        arr[:, :, 1] = np.where(near_edge | (spill > spill_thresh), np.minimum(g, max_rb + 4.0), g)
    elif chroma == "magenta":
        min_rb = np.minimum(r, b)
        spill = np.maximum(0.0, min_rb - g)
        soft_factor = np.clip(1.0 - np.maximum(0.0, spill - 10.0) / 38.0, 0.0, 1.0)
        alpha = np.where(near_edge, alpha * soft_factor, alpha)
        arr[:, :, 0] = np.where(near_edge, np.minimum(r, g + 8.0), r)
        arr[:, :, 2] = np.where(near_edge, np.minimum(b, g + 8.0), b)

    alpha_u8 = np.uint8(np.clip(alpha * 255.0, 0, 255))
    alpha_soft = np.array(Image.fromarray(alpha_u8, mode="L").filter(ImageFilter.GaussianBlur(0.55)), dtype=np.uint8)
    alpha_soft[bg_mask] = 0
    arr[:, :, 3] = alpha_soft
    arr[alpha_soft == 0, :3] = 0
    return Image.fromarray(np.uint8(np.clip(arr, 0, 255)), mode="RGBA")


def keep_main_component(cell: Image.Image, min_ratio: float = 0.008) -> Image.Image:
    """Remove tiny stray dust/grid lines/frame number fragments near cell edges while keeping main character + limbs."""
    arr = np.array(cell)
    a = arr[:, :, 3] > 32
    h, w = a.shape
    # Erase any 4px outer gutter artifacts (dividers/numbers if painter drew thin lines)
    a[:3, :] = False; a[-3:, :] = False; a[:, :3] = False; a[:, -3:] = False
    visited = np.zeros((h, w), dtype=bool)
    comps = []
    for y in range(h):
        for x in range(w):
            if a[y, x] and not visited[y, x]:
                q = deque([(y, x)])
                visited[y, x] = True
                pts = []
                min_x = max_x = x
                min_y = max_y = y
                while q:
                    cy, cx = q.popleft()
                    pts.append((cy, cx))
                    if cx < min_x: min_x = cx
                    if cx > max_x: max_x = cx
                    if cy < min_y: min_y = cy
                    if cy > max_y: max_y = cy
                    for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                        if 0 <= ny < h and 0 <= nx < w and a[ny, nx] and not visited[ny, nx]:
                            visited[ny, nx] = True
                            q.append((ny, nx))
                comps.append((len(pts), min_x, min_y, max_x, max_y, pts))
    if not comps:
        return cell
    comps.sort(key=lambda c: c[0], reverse=True)
    main_sz = comps[0][0]
    keep_mask = np.zeros((h, w), dtype=bool)
    for sz, x0, y0, x1, y1, pts in comps:
        # Drop tiny isolated corner text labels (usually top-left or bottom-center small boxes)
        is_corner_text = sz < main_sz * 0.025 and (y1 < h * 0.14 or y0 > h * 0.90)
        if sz >= max(36, main_sz * min_ratio) and not is_corner_text:
            for py, px in pts:
                keep_mask[py, px] = True
    # Soften keep_mask slightly so anti-aliased fringe around kept components remains intact
    keep_dil = np.asarray(Image.fromarray(np.uint8(keep_mask * 255), mode="L").filter(ImageFilter.MaxFilter(5))) > 0
    arr[~keep_dil] = 0
    return Image.fromarray(arr, mode="RGBA")


def find_grid_cuts(alpha_mask: np.ndarray, count: int, axis: int) -> list:
    """
    Find optimal transparent gutter cut lines separating `count` cells along axis (0=rows, 1=cols).
    Searches +/-12% around uniform divisions for the minimum-occupancy row/column so slightly
    uneven AI sprite sheet spacing never slices through a sword tip or outstretched boot!
    """
    length = alpha_mask.shape[axis]
    occ = alpha_mask.sum(axis=1 - axis)
    cuts = [0]
    for i in range(1, count):
        nom = int(round(length * i / count))
        rad = max(8, int(round(length * 0.11 / count * 2)))
        lo = max(cuts[-1] + 16, nom - rad)
        hi = min(length - 16, nom + rad)
        if lo >= hi:
            cuts.append(nom)
        else:
            # Prefer zero/minimal occupancy closest to nominal split
            window = occ[lo:hi + 1]
            min_val = int(window.min())
            candidates = np.where(window <= min_val + 2)[0] + lo
            best = int(candidates[np.argmin(np.abs(candidates - nom))])
            cuts.append(best)
    cuts.append(length)
    return cuts


def extract_row_islands(row_img: Image.Image, cols: int) -> list:
    """
    Extract `cols` separate character islands from a single row strip via connected-component labeling.
    Handles overhanging sword tips / ribbons that extend past uniform `W/cols` boundaries without
    touching the neighboring silhouette! Returns None if islands merge or fewer than `cols` exist.
    """
    arr = np.array(row_img)
    a = arr[:, :, 3] > 28
    h, w = a.shape
    visited = np.zeros((h, w), dtype=bool)
    comps = []
    for y in range(h):
        for x in range(w):
            if a[y, x] and not visited[y, x]:
                q = deque([(y, x)])
                visited[y, x] = True
                pts = []
                sum_x = 0.0
                while q:
                    cy, cx = q.popleft()
                    pts.append((cy, cx))
                    sum_x += cx
                    for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                        if 0 <= ny < h and 0 <= nx < w and a[ny, nx] and not visited[ny, nx]:
                            visited[ny, nx] = True
                            q.append((ny, nx))
                comps.append((len(pts), sum_x / max(1, len(pts)), pts))
    if len(comps) < cols:
        return None
    comps.sort(key=lambda c: c[0], reverse=True)
    # Keep `cols` largest main bodies as anchors; attach smaller nearby fragments (e.g. detached floating tassel) to closest main body
    mains = comps[:cols]
    if mains[-1][0] < mains[0][0] * 0.22:
        return None
    mains.sort(key=lambda c: c[1])  # left-to-right by X centroid
    # Verify monotonic spread across row
    buckets = [list(m[2]) for m in mains]
    main_xs = [m[1] for m in mains]
    for sz, cx, pts in comps[cols:]:
        if sz >= max(24, mains[0][0] * 0.004):
            bi = int(np.argmin([abs(cx - mx) for mx in main_xs]))
            buckets[bi].extend(pts)
    cells = []
    for pts in buckets:
        mask = np.zeros((h, w), dtype=bool)
        for py, px in pts:
            mask[py, px] = True
        mask_dil = np.asarray(Image.fromarray(np.uint8(mask * 255), mode="L").filter(ImageFilter.MaxFilter(5))) > 0
        sub_arr = arr.copy()
        sub_arr[~mask_dil] = 0
        cells.append(Image.fromarray(sub_arr, mode="RGBA"))
    return cells


def pack_sprite_sheet(
    src_path: Path,
    out_path: Path,
    cols: int,
    rows: int,
    cell_w: int = 256,
    cell_h: int = 256,
    align: str = "bottom",
    chroma: str = "green",
    pad_frac: float = 0.06,
    flip_x: bool = False,
    frame_order: list = None,
    quality: int = 88,
):
    """
    Slice a painted grid sheet into normalized uniform GPU atlas cells (`cols*rows` frames in a clean grid)
    with uniform scale across ALL frames in the sheet (preserving real crouch vs jump heights!).
    """
    raw = Image.open(src_path)
    cut_full = chroma_cut_rgba(raw, chroma=chroma)
    if flip_x:
        cut_full = cut_full.transpose(Image.Transpose.FLIP_LEFT_RIGHT)

    a_full = (np.asarray(cut_full.getchannel("A")) > 28).astype(np.int32)
    row_cuts = find_grid_cuts(a_full, rows, axis=0)
    col_cuts = find_grid_cuts(a_full, cols, axis=1)

    raw_cells = []
    bboxes = []
    for r in range(rows):
        row_strip = cut_full.crop((0, row_cuts[r], cut_full.width, row_cuts[r + 1]))
        islands = extract_row_islands(row_strip, cols)
        if islands is not None:
            for sub in islands:
                bb = sub.getchannel("A").point(lambda v: 255 if v > 28 else 0).getbbox()
                raw_cells.append(sub)
                bboxes.append(bb)
        else:
            for c in range(cols):
                sub = cut_full.crop((col_cuts[c], row_cuts[r], col_cuts[c + 1], row_cuts[r + 1]))
                sub = keep_main_component(sub)
                bb = sub.getchannel("A").point(lambda v: 255 if v > 28 else 0).getbbox()
                raw_cells.append(sub)
                bboxes.append(bb)

    if frame_order:
        raw_cells = [raw_cells[i] for i in frame_order]
        bboxes = [bboxes[i] for i in frame_order]

    valid_bbs = [b for b in bboxes if b is not None]
    if not valid_bbs:
        raise RuntimeError(f"No foreground frames detected in {src_path}")

    # Compute ONE shared scale factor across all frames in this sheet so character height stays 100% locked!
    max_fw = max(b[2] - b[0] for b in valid_bbs)
    max_fh = max(b[3] - b[1] for b in valid_bbs)
    usable_w = cell_w * (1.0 - 2.0 * pad_frac)
    usable_h = cell_h * (1.0 - 2.0 * pad_frac)
    shared_scale = min(usable_w / max(1, max_fw), usable_h / max(1, max_fh))

    n_frames = len(raw_cells)
    out_cols = min(n_frames, cols)
    out_rows = (n_frames + out_cols - 1) // out_cols
    atlas = Image.new("RGBA", (out_cols * cell_w, out_rows * cell_h), (0, 0, 0, 0))
    baseline_y = int(round(cell_h * (1.0 - pad_frac * 0.55)))

    frame_meta = []
    for idx, (cell, bb) in enumerate(zip(raw_cells, bboxes)):
        if bb is None:
            frame_meta.append({"empty": True})
            continue
        cropped = cell.crop(bb)
        tw = max(4, round(cropped.width * shared_scale))
        th = max(4, round(cropped.height * shared_scale))
        scaled = cropped.resize((tw, th), Image.Resampling.LANCZOS)

        # Horizontal alignment by alpha center-of-mass (pelvis/torso balance) -> zero horizontal pop between frames!
        sa = np.asarray(scaled.getchannel("A"), dtype=np.float32)
        if align == "bottom":
            # Weight torso/legs middle band (30%..85% height) so waving sword tip doesn't drag torso sideways!
            y_lo = int(th * 0.25)
            y_hi = max(y_lo + 1, int(th * 0.88))
            band = sa[y_lo:y_hi, :]
            total_m = float(band.sum())
            if total_m > 1.0:
                xs = np.arange(tw, dtype=np.float32)[None, :]
                cx_mass = float((band * xs).sum() / total_m)
            else:
                cx_mass = tw * 0.5
            dx = int(round(cell_w * 0.5 - cx_mass))
            # Clamp cleanly so frame stays strictly inside its GPU cell with 2px bleeding guard!
            dx = max(2, min(cell_w - tw - 2, dx))
            dy = max(2, min(cell_h - th - 2, baseline_y - th))
        else:
            # Center alignment (flying spirits / aerial effects / projectiles)
            dx = max(2, min(cell_w - tw - 2, (cell_w - tw) // 2))
            dy = max(2, min(cell_h - th - 2, (cell_h - th) // 2))

        gr, gc = divmod(idx, out_cols)
        atlas.alpha_composite(scaled, (gc * cell_w + dx, gr * cell_h + dy))
        frame_meta.append({"x": dx, "y": dy, "w": tw, "h": th})

    out_path.parent.mkdir(parents=True, exist_ok=True)
    atlas.save(out_path, "WEBP", quality=quality, alpha_quality=100, method=5)
    print(f"[ATLAS] {out_path.name}: {out_cols}x{out_rows} ({n_frames}f @ {cell_w}x{cell_h}) -> {atlas.size} ({out_path.stat().st_size:,}B)")
    return atlas, out_cols, out_rows, frame_meta


def make_qa_strip(atlas: Image.Image, cols: int, rows: int, cell_w: int, cell_h: int, qa_path: Path, title: str = ""):
    """Composite every frame onto split dark-rainstone / bright-cloud cells with baseline marker for visual QA."""
    qa = Image.new("RGBA", (cols * cell_w, rows * cell_h), (12, 24, 34, 255))
    draw = ImageDraw.Draw(qa)
    for r in range(rows):
        for c in range(cols):
            x0, y0 = c * cell_w, r * cell_h
            draw.rectangle([x0, y0, x0 + cell_w // 2, y0 + cell_h], fill=(12, 24, 36, 255))
            draw.rectangle([x0 + cell_w // 2, y0, x0 + cell_w, y0 + cell_h], fill=(168, 186, 198, 255))
            draw.rectangle([x0, y0, x0 + cell_w - 1, y0 + cell_h - 1], outline=(70, 100, 118, 255), width=1)
            by = y0 + int(round(cell_h * 0.967))
            draw.line([x0, by, x0 + cell_w, by], fill=(226, 195, 147, 220), width=1)
            draw.line([x0 + cell_w // 2, y0, x0 + cell_w // 2, y0 + cell_h], fill=(255, 255, 255, 40), width=1)
            draw.text((x0 + 6, y0 + 5), f"f{r * cols + c}", fill=(255, 245, 214, 255))
    qa.alpha_composite(atlas, (0, 0))
    qa_path.parent.mkdir(parents=True, exist_ok=True)
    qa.convert("RGB").save(qa_path, "PNG")
    print(f"[QA] {qa_path}")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--spec", required=True, help="JSON spec describing one or more V7 sprite sheets to slice & pack")
    parser.add_argument("--work-dir", default=str(DEFAULT_WORK), help="Project-relative QA output folder")
    args = parser.parse_args()

    work = Path(args.work_dir)
    if not work.is_absolute():
        work = (REPO_ROOT / work).resolve()
    work.mkdir(parents=True, exist_ok=True)

    spec_p = Path(args.spec)
    if not spec_p.is_absolute():
        spec_p = (REPO_ROOT / spec_p).resolve()
    spec = json.loads(spec_p.read_text("utf8"))

    manifest_out = {}
    for key, cfg in spec.items():
        src = Path(cfg["src"])
        if not src.is_absolute():
            src = (REPO_ROOT / src).resolve()
        group = cfg.get("group", "actors")
        out_dir = ASSETS_ACTORS if group == "actors" else ASSETS_IFACE if group == "interface" else ASSETS_WORLD
        out_p = out_dir / f"{key}.webp"
        cols = int(cfg.get("cols", 4))
        rows = int(cfg.get("rows", 2))
        cw = int(cfg.get("cellW", 256))
        ch = int(cfg.get("cellH", 256))
        atlas, oc, orows, fmeta = pack_sprite_sheet(
            src_path=src,
            out_path=out_p,
            cols=cols,
            rows=rows,
            cell_w=cw,
            cell_h=ch,
            align=cfg.get("align", "bottom"),
            chroma=cfg.get("chroma", "green"),
            pad_frac=float(cfg.get("padFrac", 0.06)),
            flip_x=bool(cfg.get("flipX", False)),
            frame_order=cfg.get("order"),
            quality=int(cfg.get("quality", 88)),
        )
        make_qa_strip(atlas, oc, orows, cw, ch, work / f"qa_{key}.png", title=key)
        manifest_out[key] = {
            "file": f"src/assets/{group}/{key}.webp",
            "cols": oc,
            "rows": orows,
            "frames": len(fmeta),
            "cellW": cw,
            "cellH": ch,
            "align": cfg.get("align", "bottom"),
        }
    (work / "v7_atlas_meta.json").write_text(json.dumps(manifest_out, indent=2), "utf8")


if __name__ == "__main__":
    main()
