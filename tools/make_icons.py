#!/usr/bin/env python3
"""Generate Escape launcher icons (legacy + adaptive foreground) as PNG files.

The artwork is the locked "Escape Frame" icon:
navy rounded square, warm cream open C-shaped frame, muted blue pill.

This script renders that geometry with anti-aliased signed distance fields
using only the Python standard library.

Usage: python3 tools/make_icons.py
"""

import math
import os
import struct
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(ROOT, "app", "src", "main", "res")
ARTWORK = os.path.join(ROOT, "artwork")

NAVY = (11, 31, 61)       # #0B1F3D - launcher tile
CREAM = (245, 237, 220)   # #F5EDDC - open C frame
BLUE = (92, 155, 216)     # #5C9BD8 - pill

# Geometry in source-image pixels (1254 x 1254 source).
TILE = dict(cx=627.5, cy=623.0, hx=532.5, hy=535.0, r=205.0)
C_OUTER = dict(cx=627.0, cy=609.5, hx=350.0, hy=325.5, r=172.0)
C_INNER = dict(cx=627.0, cy=609.5, hx=248.0, hy=223.5, r=72.0)
C_GAP = dict(cx=1000.0, cy=612.0, hx=300.0, hy=112.0, r=0.0)
PILL = dict(cx=883.0, cy=612.0, hx=209.0, hy=71.0, r=71.0)

# Bounding box of the C + pill artwork in source pixels.
ART_CX = (277.0 + 1092.0) / 2.0
ART_CY = (284.0 + 935.0) / 2.0
ART_W = 1092.0 - 277.0

DENSITIES = {
    "mdpi": 1.0,
    "hdpi": 1.5,
    "xhdpi": 2.0,
    "xxhdpi": 3.0,
    "xxxhdpi": 4.0,
}


def sd_rrect(px, py, cx, cy, hx, hy, r):
    """Signed distance to a rounded rectangle. Negative inside."""
    qx = abs(px - cx) - (hx - r)
    qy = abs(py - cy) - (hy - r)
    return math.hypot(max(qx, 0.0), max(qy, 0.0)) + min(max(qx, qy), 0.0) - r


def sd_shell(px, py, outer, inner):
    """Signed distance to a rounded-rectangle ring."""
    return max(sd_rrect(px, py, **outer), -sd_rrect(px, py, **inner))


def sd_c_frame(px, py):
    ring = sd_shell(px, py, C_OUTER, C_INNER)
    gap = sd_rrect(px, py, **C_GAP)
    return max(ring, -gap)


def sd_pill(px, py):
    return sd_rrect(px, py, **PILL)


def sd_tile(px, py):
    return sd_rrect(px, py, **TILE)


def coverage(sd, pixel_size):
    """Anti-aliased coverage in [0, 1] from a signed distance."""
    v = 0.5 - sd / pixel_size
    if v <= 0.0:
        return 0.0
    if v >= 1.0:
        return 1.0
    return v


def blend(dst, color, alpha):
    """Composite a straight-alpha color over a straight-alpha pixel."""
    if alpha <= 0.0:
        return dst
    dr, dg, db, da = dst
    out_a = alpha + da * (1.0 - alpha)
    if out_a <= 0.0:
        return (0.0, 0.0, 0.0, 0.0)
    r = (color[0] * alpha + dr * da * (1.0 - alpha)) / out_a
    g = (color[1] * alpha + dg * da * (1.0 - alpha)) / out_a
    b = (color[2] * alpha + db * da * (1.0 - alpha)) / out_a
    return (r, g, b, out_a)


def write_png(path, width, height, rows):
    raw = bytearray()
    for row in rows:
        raw.append(0)
        for (r, g, b, a) in row:
            raw.extend((r, g, b, a))

    def chunk(tag, data):
        return (
            struct.pack(">I", len(data))
            + tag
            + data
            + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(bytes(raw), 9))
        + chunk(b"IEND", b"")
    )
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as handle:
        handle.write(png)


def to_bytes(pixel):
    r, g, b, a = pixel
    return (
        int(max(0, min(255, round(r)))),
        int(max(0, min(255, round(g)))),
        int(max(0, min(255, round(b)))),
        int(max(0, min(255, round(a * 255.0)))),
    )


def render_legacy(size, round_mask=False):
    """Full launcher icon: navy tile (or circle) + C frame + blue pill."""
    rows = []
    sx = (TILE["hx"] * 2.0) / size
    sy = (TILE["hy"] * 2.0) / size
    pixel_size = (sx + sy) / 2.0
    for y in range(size):
        row = []
        for x in range(size):
            src_x = TILE["cx"] - TILE["hx"] + (x + 0.5) * sx
            src_y = TILE["cy"] - TILE["hy"] + (y + 0.5) * sy
            pixel = (0.0, 0.0, 0.0, 0.0)
            if round_mask:
                dx = (x + 0.5) / size - 0.5
                dy = (y + 0.5) / size - 0.5
                radius = (dx * dx + dy * dy) ** 0.5
                tile_cov = max(0.0, min(1.0, (0.5 - radius) * size + 0.5))
            else:
                tile_cov = coverage(sd_tile(src_x, src_y), pixel_size)
            pixel = blend(pixel, NAVY, tile_cov)
            pixel = blend(pixel, CREAM, coverage(sd_c_frame(src_x, src_y), pixel_size) * tile_cov)
            pixel = blend(pixel, BLUE, coverage(sd_pill(src_x, src_y), pixel_size) * tile_cov)
            row.append(to_bytes(pixel))
        rows.append(row)
    return rows


def render_adaptive_foreground(size):
    """Adaptive foreground layer (108dp canvas): C frame + blue pill only."""
    rows = []
    canvas_dp = 108.0
    dp_per_src = 66.0 / ART_W  # artwork box fits 66dp of the 108dp canvas
    dp_per_px = canvas_dp / size
    src_per_px = dp_per_px / dp_per_src
    for y in range(size):
        row = []
        dy_dp = (y + 0.5) * dp_per_px
        for x in range(size):
            dx_dp = (x + 0.5) * dp_per_px
            src_x = ART_CX + (dx_dp - canvas_dp / 2.0) / dp_per_src
            src_y = ART_CY + (dy_dp - canvas_dp / 2.0) / dp_per_src
            pixel = (0.0, 0.0, 0.0, 0.0)
            pixel = blend(pixel, CREAM, coverage(sd_c_frame(src_x, src_y), src_per_px))
            pixel = blend(pixel, BLUE, coverage(sd_pill(src_x, src_y), src_per_px))
            row.append(to_bytes(pixel))
        rows.append(row)
    return rows


def main():
    for name, scale in DENSITIES.items():
        folder = os.path.join(RES, "mipmap-" + name)
        icon_px = int(round(48 * scale))
        fg_px = int(round(108 * scale))
        write_png(os.path.join(folder, "ic_launcher.png"), icon_px, icon_px, render_legacy(icon_px))
        write_png(
            os.path.join(folder, "ic_launcher_round.png"),
            icon_px, icon_px, render_legacy(icon_px, round_mask=True)
        )
        write_png(
            os.path.join(folder, "ic_launcher_foreground.png"),
            fg_px, fg_px, render_adaptive_foreground(fg_px)
        )
        print("wrote mipmap-%s: launcher %dpx, foreground %dpx" % (name, icon_px, fg_px))

    write_png(os.path.join(ARTWORK, "icon-preview.png"), 512, 512, render_legacy(512))
    print("wrote artwork/icon-preview.png")


if __name__ == "__main__":
    main()
