#!/usr/bin/env python3
"""Enhance a dish photo and export web-ready files for the menu.

Usage:
  python3 dish_photo.py <input-image> <slug> [--out client/public/dishes]
                        [--compare <before-after.jpg>] [--strength 1.0]

Writes <out>/<slug>.webp (use this as the Photo URL) and <out>/<slug>.jpg.
A cut-out (transparent background) keeps its transparency in the WebP, is
trimmed to the food and centred on a square canvas, so the square thumbnails
show all of it and the site's coloured photo boxes show through; the JPEG
fallback gets a white background.
"""
import argparse
import math
import os

from PIL import Image, ImageEnhance, ImageFilter, ImageOps

WIDTH = 800          # big enough for the 250px-tall dish popup on 3x phone screens
WEBP_Q, JPEG_Q = 78, 80
MAX_KB, SMALL_WIDTH = 120, 640  # over this, step down to 640px


def drop_strays(alpha):
    """Clear small opaque blobs that don't touch the food: watermark sparkles and
    specks the background remover left behind. Crumbs on or right next to the
    food, and separate bowls or plates, are kept."""
    scale = 300 / max(alpha.size)
    w, h = max(1, round(alpha.width * scale)), max(1, round(alpha.height * scale))
    small = alpha.resize((w, h)).point(lambda v: 1 if v > 40 else 0)
    px, seen, blobs = small.load(), set(), []
    for y in range(h):
        for x in range(w):
            if not px[x, y] or (x, y) in seen:
                continue
            stack, cells = [(x, y)], []
            seen.add((x, y))
            while stack:
                cx, cy = stack.pop()
                cells.append((cx, cy))
                for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if 0 <= nx < w and 0 <= ny < h and px[nx, ny] and (nx, ny) not in seen:
                        seen.add((nx, ny))
                        stack.append((nx, ny))
            blobs.append(cells)
    total = sum(len(c) for c in blobs)
    big = Image.new("L", (w, h), 0)
    bp = big.load()
    for cells in blobs:
        if len(cells) >= total * 0.005:
            for c in cells:
                bp[c] = 255
    near = big.filter(ImageFilter.MaxFilter(9)).load()  # food plus ~4 cells around it
    alpha = alpha.copy()
    for cells in blobs:
        if len(cells) < total * 0.005 and not any(near[c] for c in cells):
            xs, ys = [c[0] for c in cells], [c[1] for c in cells]
            box = [round(v / scale) for v in (min(xs) - 1, min(ys) - 1, max(xs) + 2, max(ys) + 2)]
            alpha.paste(0, box)
    return alpha


def exposure_gain(im):
    """Scale so the bright 10% (paper, plates, bowls) lands at white."""
    hist = im.convert("L").histogram()
    total, seen = sum(hist), 0
    for level, n in enumerate(hist):
        seen += n
        if seen >= total * 0.90:
            break
    return max(1.0, min(1.3, 256 / max(level, 1)))


def enhance(im, strength, cutout=False):
    # A cut-out has no plate or paper to judge white by, and is usually edited
    # already: leave its brightness alone, only add colour and crispness.
    gain = 1 if cutout else 1 + (exposure_gain(im) - 1) * strength
    gamma = 1 if cutout else 1 - 0.14 * strength
    pop = 0.06 * strength

    def curve(v):
        x = min(1, v / 255 * gain) ** gamma
        x = x + pop * math.sin(2 * math.pi * x) * (1 - x)
        return max(0, min(255, round(x * 255)))

    im = im.point([curve(i) for i in range(256)] * 3)
    im = ImageEnhance.Color(im).enhance(1 + 0.14 * strength)
    im = ImageEnhance.Contrast(im).enhance(1 + 0.04 * strength)
    return im.filter(ImageFilter.UnsharpMask(radius=1.6, percent=round(70 * strength), threshold=2))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("input")
    ap.add_argument("slug")
    ap.add_argument("--out", default="client/public/dishes")
    ap.add_argument("--compare")
    ap.add_argument("--strength", type=float, default=1.0)
    a = ap.parse_args()

    src = ImageOps.exif_transpose(Image.open(a.input))  # phone photos keep rotation in EXIF
    alpha = None
    if "A" in src.getbands() or "transparency" in src.info:
        rgba = src.convert("RGBA")
        alpha = rgba.getchannel("A")
        if alpha.getextrema()[0] < 250:  # a real cut-out
            alpha = drop_strays(alpha)
            rgba.putalpha(alpha)
            box = alpha.point(lambda v: 255 if v > 16 else 0).getbbox()
            rgba = rgba.crop(box)
            side = round(max(rgba.size) * 1.06)  # a little breathing room
            canvas = Image.new("RGBA", (side, side), (255, 255, 255, 0))
            canvas.paste(rgba, ((side - rgba.width) // 2, (side - rgba.height) // 2))
            rgba, alpha = canvas, canvas.getchannel("A")
        else:
            alpha = None
        orig = rgba.convert("RGB")
    else:
        orig = src.convert("RGB")

    im = enhance(orig, a.strength, cutout=alpha is not None)
    if alpha:
        im.putalpha(alpha)
    if im.width > WIDTH:  # never upscale
        im = im.resize((WIDTH, round(im.height * WIDTH / im.width)), Image.LANCZOS)

    os.makedirs(a.out, exist_ok=True)
    webp, jpg = f"{a.out}/{a.slug}.webp", f"{a.out}/{a.slug}.jpg"
    im.save(webp, "WEBP", quality=WEBP_Q, method=6)
    if os.path.getsize(webp) > MAX_KB * 1024 and im.width > SMALL_WIDTH:
        # Busy, edge-to-edge toppings: 640px still covers the 560px-wide popup.
        im = im.resize((SMALL_WIDTH, round(im.height * SMALL_WIDTH / im.width)), Image.LANCZOS)
        im.save(webp, "WEBP", quality=76, method=6)
    flat = im
    if alpha:
        flat = Image.new("RGB", im.size, "white")
        flat.paste(im, mask=im.getchannel("A"))
    flat.save(jpg, "JPEG", quality=JPEG_Q, optimize=True, progressive=True)

    if a.compare:
        before = orig.resize(im.size, Image.LANCZOS)
        if alpha:  # show cut-outs as the site does: on the marigold photo box
            def on_bg(x):
                bg = Image.new("RGB", x.size, (251, 227, 166))
                bg.paste(x, mask=im.getchannel("A"))
                return bg
            before, flat = on_bg(before), on_bg(im)
        ba = Image.new("RGB", (im.width * 2 + 20, im.height), "white")
        ba.paste(before, (0, 0))
        ba.paste(flat, (im.width + 20, 0))
        ba.save(a.compare, quality=85)

    for p in (webp, jpg):
        print(f"{p}  {im.width}x{im.height}  {os.path.getsize(p) // 1024} KB")


if __name__ == "__main__":
    main()
