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
