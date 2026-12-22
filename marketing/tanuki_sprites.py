#!/usr/bin/env python3
"""
Build pixel-aligned animated Tanuki Boss real-estate mascot sprite rig from:
  - marketing/tanuki/avatar-tanuki-master.jpg (REAL AI closed mouth)
  - marketing/tanuki/sprites/happy-raw.jpg    (REAL AI open mouth, pixel-aligned)

Outputs (all transparent RGBA PNGs, cropped identically so zero jitter when swapping frames!):
  - marketing/tanuki/sprites/rig_closed.png       (mouth closed + house-roof hat + house lapel pin)
  - marketing/tanuki/sprites/rig_open.png         (mouth open   + house-roof hat + house lapel pin)
  - marketing/tanuki/sprites/rig_wide.png         (mouth wide   + house-roof hat + house lapel pin)
  - marketing/tanuki/sprites/rig_blink_closed.png (eyes blinking, mouth closed)
  - marketing/tanuki/sprites/rig_blink_open.png   (eyes blinking, mouth open)
"""
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
TANUKI_DIR = ROOT / "marketing" / "tanuki"
SPRITES_DIR = TANUKI_DIR / "sprites"

INK = (68, 38, 22, 255)
EMERALD_HI = (30, 108, 90, 255)
EMERALD = (16, 70, 58, 255)
EMERALD_DK = (10, 46, 38, 255)
CREAM = (247, 243, 235, 255)
CREAM_SH = (228, 218, 200, 255)
GOLD = (178, 138, 72, 255)
GOLD_HI = (232, 202, 132, 255)
GOLD_DK = (132, 96, 42, 255)
WINDOW_GLOW = (255, 238, 168, 255)
WINDOW_EDGE = (244, 198, 98, 255)


def flood_white_alpha(img_rgba):
    arr = np.array(img_rgba)
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0].astype(np.int16), arr[:, :, 1].astype(np.int16), arr[:, :, 2].astype(np.int16)
    near_white = (r > 236) & (g > 236) & (b > 236)
    visited = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if near_white[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if near_white[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    while q:
        y, x = q.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and near_white[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))
    alpha = np.where(visited, 0, 255).astype(np.uint8)
    blur = np.array(Image.fromarray(alpha, "L").filter(ImageFilter.GaussianBlur(0.8)))
    return np.where(visited, np.minimum(blur, 180), 255).astype(np.uint8)


def draw_house_hat_and_pin(canvas_1024):
    """Draw a polished illustrated Japanese House-Roof Hat worn snugly between Tanuki's ears + golden house lapel pin."""
    layer = Image.new("RGBA", canvas_1024.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer, "RGBA")
    dy = 30  # Snug fit resting cleanly over the top crown between both ears!

    # Soft curved contact shadow on Tanuki's forehead fur
    sh = Image.new("RGBA", canvas_1024.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh, "RGBA").ellipse([390, 224 + dy, 638, 272 + dy], fill=(68, 36, 14, 155))
    sh = sh.filter(ImageFilter.GaussianBlur(10))
    canvas_1024.alpha_composite(sh)

    # Cozy chimney on right slope
    d.rounded_rectangle([554, 102 + dy, 592, 174 + dy], radius=6, fill=GOLD, outline=INK, width=5)
    d.rounded_rectangle([547, 94 + dy, 599, 114 + dy], radius=5, fill=GOLD_HI, outline=INK, width=5)

    # Cream cottage base body nestled neatly between ears
    d.rounded_rectangle([422, 152 + dy, 606, 246 + dy], radius=16, fill=CREAM, outline=INK, width=6)
    d.rectangle([426, 158 + dy, 602, 188 + dy], fill=CREAM_SH)
    # Slightly curved gold cap brim hugging the head
    d.rounded_rectangle([406, 224 + dy, 622, 254 + dy], radius=15, fill=GOLD, outline=INK, width=5)
    d.line([(422, 232 + dy), (606, 232 + dy)], fill=GOLD_HI, width=4)

    # Warm glowing 4-pane cottage window right in the center
    d.rounded_rectangle([482, 172 + dy, 546, 222 + dy], radius=8, fill=WINDOW_GLOW, outline=INK, width=5)
    d.rectangle([487, 177 + dy, 541, 188 + dy], fill=WINDOW_EDGE)
    d.line([(514, 174 + dy), (514, 220 + dy)], fill=INK, width=4)
    d.line([(484, 197 + dy), (544, 197 + dy)], fill=INK, width=4)
    d.rounded_rectangle([476, 218 + dy, 552, 228 + dy], radius=4, fill=GOLD_HI, outline=INK, width=3)

    # Pitched Japanese emerald-green roof (gable triangle with eaves)
    roof_outer = [(514, 74 + dy), (374, 178 + dy), (392, 196 + dy), (514, 112 + dy), (636, 196 + dy), (654, 178 + dy)]
    roof_fill = [(514, 86 + dy), (392, 176 + dy), (636, 176 + dy)]
    d.polygon(roof_fill, fill=EMERALD, outline=INK)
    for dx in (-76, -38, 0, 38, 76):
        d.line([(514 + dx // 2, 108 + dy + abs(dx) // 3), (514 + dx, 174 + dy)], fill=EMERALD_HI, width=4)
    d.polygon(roof_outer, fill=EMERALD_DK, outline=INK)
    d.line([(514, 74 + dy), (374, 178 + dy)], fill=INK, width=7)
    d.line([(514, 74 + dy), (654, 178 + dy)], fill=INK, width=7)
    d.line([(514, 88 + dy), (386, 182 + dy)], fill=GOLD_HI, width=6)
    d.line([(514, 88 + dy), (642, 182 + dy)], fill=GOLD_HI, width=6)
    d.ellipse([502, 62 + dy, 526, 86 + dy], fill=GOLD_HI, outline=INK, width=5)

    # Golden real-estate HOUSE LAPEL PIN on Tanuki's right jacket lapel
    px, py = 626, 790
    d.ellipse([px - 24, py - 24, px + 24, py + 24], fill=GOLD_HI, outline=INK, width=4)
    d.ellipse([px - 18, py - 18, px + 18, py + 18], fill=EMERALD, outline=GOLD, width=2)
    d.polygon([(px, py - 11), (px - 11, py - 1), (px + 11, py - 1)], fill=GOLD_HI)
    d.rectangle([px - 8, py - 1, px + 8, py + 10], fill=GOLD_HI)
    d.rectangle([px - 3, py + 2, px + 3, py + 10], fill=EMERALD)

    canvas_1024.alpha_composite(layer)
    return canvas_1024


def make_wide_mouth(open_1024):
    """Create wider enthusiastic open mouth from the real AI open-mouth sprite."""
    out = open_1024.copy()
    # Grab the open mouth cavity patch (x=456..568, y=588..648) and gently stretch vertically 1.32x
    mx0, my0, mx1, my1 = 452, 588, 572, 650
    patch = open_1024.crop((mx0, my0, mx1, my1))
    nh = int(patch.height * 1.28)
    stretched = patch.resize((patch.width, nh), Image.Resampling.LANCZOS)
    # Soft elliptical feather mask so chin fur blends seamlessly
    mask = Image.new("L", stretched.size, 0)
    ImageDraw.Draw(mask).ellipse([10, 6, stretched.width - 10, stretched.height - 6], fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(7))
    out.paste(stretched, (mx0, my0 - 2), mask)
    return out


def apply_blink(im_1024):
    """Paint warm dark-brown closed eyelids + smiling curved blink lines aligned to exact eye centers."""
    out = im_1024.copy()
    # Sample exact fur-mask color just below/beside each eye
    arr = np.array(out)
    # Left eye center (408, 482), right eye center (616, 482)
    for cx, cy in ((408, 482), (616, 482)):
        sample = arr[cy - 62:cy - 48, cx - 10:cx + 10, :3]
        fur_col = tuple(int(v) for v in np.median(sample.reshape(-1, 3), axis=0))
        patch = Image.new("RGBA", out.size, (0, 0, 0, 0))
        dp = ImageDraw.Draw(patch, "RGBA")
        dp.ellipse([cx - 64, cy - 60, cx + 64, cy + 62], fill=fur_col + (255,))
        mask = Image.new("L", out.size, 0)
        ImageDraw.Draw(mask).ellipse([cx - 60, cy - 56, cx + 60, cy + 58], fill=255)
        mask = mask.filter(ImageFilter.GaussianBlur(7))
        out.paste(patch, (0, 0), mask)
        d = ImageDraw.Draw(out, "RGBA")
        d.arc([cx - 42, cy - 20, cx + 42, cy + 36], start=195, end=345, fill=INK, width=11)
        d.arc([cx - 38, cy - 14, cx + 38, cy + 40], start=205, end=335, fill=(102, 58, 30, 180), width=4)
    return out


def build_rig():
    hp_raw = Image.open(SPRITES_DIR / "happy-raw.jpg").convert("RGBA")
    av_raw = Image.open(TANUKI_DIR / "avatar-tanuki-master.jpg").convert("RGBA")
    if av_raw.size != hp_raw.size:
        av_raw = av_raw.resize(hp_raw.size, Image.Resampling.LANCZOS)

    # Clean alpha from pure-white background of happy-raw.jpg
    alpha = flood_white_alpha(hp_raw)
    open_full = hp_raw.copy()
    arr_open = np.array(open_full)
    arr_open[:, :, 3] = alpha
    open_full = Image.fromarray(arr_open, "RGBA")

    # Build REAL AI closed-mouth portrait by pasting avatar's mouth region onto open_full (same alpha, zero ring!)
    closed_full = open_full.copy()
    mouth_box = (412, 566, 614, 668)
    m_patch = av_raw.crop(mouth_box)
    m_mask = Image.new("L", m_patch.size, 0)
    ImageDraw.Draw(m_mask).ellipse([10, 6, m_patch.width - 10, m_patch.height - 6], fill=255)
    m_mask = m_mask.filter(ImageFilter.GaussianBlur(10))
    closed_full.paste(m_patch, mouth_box[:2], m_mask)

    wide_full = make_wide_mouth(open_full)

    # Add real-estate house-roof hat + lapel pin to all 3 mouth states
    for im in (closed_full, open_full, wide_full):
        draw_house_hat_and_pin(im)

    blink_closed = apply_blink(closed_full)
    blink_open = apply_blink(open_full)

    # Compute ONE shared bounding box across all frames so swapping mouth/blink has ZERO pixel jitter!
    bb = open_full.getbbox()
    pad = 14
    w, h = open_full.size
    crop_box = (max(0, bb[0] - pad), max(0, bb[1] - pad), min(w, bb[2] + pad), min(h, bb[3] + pad))

    outputs = {
        "rig_closed.png": closed_full,
        "rig_open.png": open_full,
        "rig_wide.png": wide_full,
        "rig_blink_closed.png": blink_closed,
        "rig_blink_open.png": blink_open,
    }
    for name, im in outputs.items():
        im.crop(crop_box).save(SPRITES_DIR / name)

    # Also update happy.png / wave.png / etc. to the new house-hat look so all poses stay consistent
    open_cropped = open_full.crop(crop_box)
    open_cropped.save(SPRITES_DIR / "happy.png")
    open_cropped.save(SPRITES_DIR / "approve.png")

    # Save 4-up preview for immediate visual inspection
    cw, ch = crop_box[2] - crop_box[0], crop_box[3] - crop_box[1]
    prev = Image.new("RGB", (cw * 2, ch * 2), (247, 243, 235))
    tiles = [
        ("CLOSED (idle)", closed_full.crop(crop_box), (0, 0)),
        ("OPEN (talk)", open_full.crop(crop_box), (cw, 0)),
        ("WIDE (loud)", wide_full.crop(crop_box), (0, ch)),
        ("BLINK", blink_closed.crop(crop_box), (cw, ch)),
    ]
    dprev = ImageDraw.Draw(prev)
    for lbl, im, (px, py) in tiles:
        prev.paste(im, (px, py), im)
        dprev.text((px + 20, py + 16), lbl, fill=(16, 70, 58))
    prev.resize((900, int(900 * prev.height / prev.width))).save(TANUKI_DIR / "out" / "_tanuki_rig_preview.jpg", quality=92)
    print("RIG BUILT OK:", crop_box, "size=", (cw, ch))


if __name__ == "__main__":
    build_rig()
