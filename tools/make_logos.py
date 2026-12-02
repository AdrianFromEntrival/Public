#!/usr/bin/env python3
"""
Builds the web-ready Entrival logo files used by the sandbox.

Input : the original logo artwork (transparent PNG/WebP, 1024-2000 px).
Output: trimmed, resized copies in docs/assets/entrival/:
  * <name>.webp        - original colours (for light backgrounds)
  * <name>-light.webp  - black lettering recoloured to the site's cream
                         text colour (for dark backgrounds)
The untouched source files are kept in docs/assets/entrival/source/.

Usage:
    python3 tools/make_logos.py <entrival-network-group> <entrival-bar> <golden-division>
"""
import os
import sys

import numpy as np
from PIL import Image

OUT_DIR = os.path.join(os.path.dirname(__file__), "..", "docs", "assets", "entrival")
CREAM = (255, 252, 241)  # #fffcf1 - Coffee Stain "secondary" text colour
NAMES = ("entrival-network-group", "entrival-bar", "golden-division")
MAX_SIDE = 800  # px; plenty for 2x retina at the sizes used on the site


def trim(img, pad=8):
    """Crop away fully transparent borders, keeping a small padding."""
    alpha = np.array(img)[..., 3]
    ys, xs = np.where(alpha > 8)
    box = (max(xs.min() - pad, 0), max(ys.min() - pad, 0),
           min(xs.max() + pad + 1, img.width), min(ys.max() + pad + 1, img.height))
    return img.crop(box)


def to_light(img):
    """Recolour dark, unsaturated pixels (black text / stripe) to cream."""
    a = np.array(img).astype(np.int16)
    rgb = a[..., :3]
    mx, mn = rgb.max(axis=2), rgb.min(axis=2)
    dark_neutral = (mx < 110) & ((mx - mn) < 40)
    a[dark_neutral, 0:3] = CREAM
    return Image.fromarray(a.astype(np.uint8), "RGBA")


def save(img, name):
    img.save(os.path.join(OUT_DIR, name + ".webp"), quality=90, method=6)


def main():
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    os.makedirs(OUT_DIR, exist_ok=True)
    for src, name in zip(sys.argv[1:], NAMES):
        img = trim(Image.open(src).convert("RGBA"))
        img.thumbnail((MAX_SIDE, MAX_SIDE), Image.LANCZOS)
        save(img, name)
        save(to_light(img), name + "-light")
        print(name, img.size)


if __name__ == "__main__":
    main()
