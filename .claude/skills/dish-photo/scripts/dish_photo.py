#!/usr/bin/env python3
"""Enhance a dish photo and export web-ready files for the menu.

Usage:
  python3 dish_photo.py <input-image> <slug> [--out client/public/dishes]
                        [--compare <before-after.jpg>] [--strength 1.0]

Writes <out>/<slug>.webp (use this as the Photo URL) and <out>/<slug>.jpg.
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


def enhance(im, strength):
    gain = 1 + (exposure_gain(im) - 1) * strength
    gamma = 1 - 0.14 * strength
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

    orig = ImageOps.exif_transpose(Image.open(a.input)).convert("RGB")  # phone photos keep rotation in EXIF
    im = enhance(orig, a.strength)
    if im.width > WIDTH:  # never upscale
        im = im.resize((WIDTH, round(im.height * WIDTH / im.width)), Image.LANCZOS)

    os.makedirs(a.out, exist_ok=True)
    webp, jpg = f"{a.out}/{a.slug}.webp", f"{a.out}/{a.slug}.jpg"
    im.save(webp, "WEBP", quality=WEBP_Q, method=6)
    im.save(jpg, "JPEG", quality=JPEG_Q, optimize=True, progressive=True)

    if a.compare:
        before = orig.resize(im.size, Image.LANCZOS)
        ba = Image.new("RGB", (im.width * 2 + 20, im.height), "white")
        ba.paste(before, (0, 0))
        ba.paste(im, (im.width + 20, 0))
        ba.save(a.compare, quality=85)

    for p in (webp, jpg):
        print(f"{p}  {im.width}x{im.height}  {os.path.getsize(p) // 1024} KB")


if __name__ == "__main__":
    main()
