#!/usr/bin/env python3
"""Generate Escape launcher icons from the locked source image.

Source of truth: assets/icon-latest.webp (the packed image chosen for Escape).
The image is never redrawn. This script crops any uniform outer border, then
resizes the exact pixels to legacy, round and adaptive foreground icons.

Requires Pillow: python3 -m pip install pillow
Usage: python3 tools/make_icons.py
"""

import os
from PIL import Image, ImageChops, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(ROOT, "app", "src", "main", "res")
ARTWORK = os.path.join(ROOT, "artwork")
SOURCE = os.path.join(ROOT, "assets", "icon-latest.webp")
NAVY = (11, 31, 61, 255)  # #0B1F3D, same as mipmap background colour

DENSITIES = {
    "mdpi": 1.0,
    "hdpi": 1.5,
    "xhdpi": 2.0,
    "xxhdpi": 3.0,
    "xxxhdpi": 4.0,
}


def load_source():
    if not os.path.isfile(SOURCE):
        raise SystemExit("Missing icon source: %s" % SOURCE)
    img = Image.open(SOURCE).convert("RGBA")
    # Crop a uniform outer border only when it is clearly a frame, not the tile.
    w, h = img.size
    corner = img.getpixel((0, 0))
    bg = Image.new("RGBA", img.size, corner)
    diff = ImageChops.difference(img, bg).convert("L")
    mask = diff.point(lambda v: 255 if v > 24 else 0)
    bbox = mask.getbbox()
    if bbox:
        bw, bh = bbox[2] - bbox[0], bbox[3] - bbox[1]
        if bw >= w * 0.82 and bh >= h * 0.82 and (bw < w or bh < h):
            img = img.crop(bbox)
    # Make the image square without stretching: pad with the corner colour.
    w, h = img.size
    side = max(w, h)
    if w != h:
        square = Image.new("RGBA", (side, side), img.getpixel((0, 0)))
        square.paste(img, ((side - w) // 2, (side - h) // 2))
        img = square
    return img


def round_mask(size):
    scale = 4
    big = Image.new("L", (size * scale, size * scale), 0)
    ImageDraw.Draw(big).ellipse((0, 0, size * scale - 1, size * scale - 1), fill=255)
    return big.resize((size, size), Image.LANCZOS)


def legacy_icon(src, size, round_icon=False):
    icon = src.resize((size, size), Image.LANCZOS)
    if round_icon:
        icon.putalpha(round_mask(size))
    return icon


def adaptive_foreground(src, size):
    """108dp transparent canvas with the source tile in the 66dp safe zone."""
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    safe = int(round(size * 66.0 / 108.0))
    tile = src.resize((safe, safe), Image.LANCZOS)
    offset = (size - safe) // 2
    canvas.alpha_composite(tile, (offset, offset))
    return canvas


def main():
    src = load_source()
    for name, scale in DENSITIES.items():
        folder = os.path.join(RES, "mipmap-" + name)
        os.makedirs(folder, exist_ok=True)
        icon_px = int(round(48 * scale))
        fg_px = int(round(108 * scale))
        legacy_icon(src, icon_px).save(os.path.join(folder, "ic_launcher.png"))
        legacy_icon(src, icon_px, True).save(os.path.join(folder, "ic_launcher_round.png"))
        adaptive_foreground(src, fg_px).save(os.path.join(folder, "ic_launcher_foreground.png"))
        print("wrote mipmap-%s: launcher %dpx, foreground %dpx" % (name, icon_px, fg_px))

    os.makedirs(ARTWORK, exist_ok=True)
    src.resize((512, 512), Image.LANCZOS).save(os.path.join(ARTWORK, "icon-preview.png"))
    print("wrote artwork/icon-preview.png from assets/icon-latest.webp")


if __name__ == "__main__":
    main()
