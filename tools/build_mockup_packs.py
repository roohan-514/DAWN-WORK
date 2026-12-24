"""Build the official mockup pack shots for the products that still lacked them.

Reads the per-range pack mockups (default D:\\DAWN\\mockup) and writes RGBA
cutouts to public/assets/images/packs/:
  <slug>.webp     max side 1000 px (pack shot shown in the detail panel / flight)
  <slug>-t.webp   max side 320 px  (thumbnail for the preview shelf / range menu)

Mockups that already have a transparent background (PNG) are trimmed and scaled
as-is (soft shadow kept).  Opaque JPG/WebP mockups shot on white are keyed out
first: the near-white background connected to the border becomes transparent and
the neutral grey shadow under the pack is kept as a soft black alpha, so the
cutout drops cleanly onto the site's light panels.

Usage:
  python tools/build_mockup_packs.py ["path/to/mockup"] [slug ...]
Needs: Pillow, numpy, scipy
"""
import os, sys
import numpy as np
from PIL import Image, ImageOps
from scipy import ndimage

BASE = os.path.dirname(os.path.abspath(__file__))
PACKS = os.path.join(BASE, "..", "public", "assets", "images", "packs")
MOCKUP_DEFAULT = r"D:\DAWN\mockup"
MAX_SIDE, THUMB_SIDE = 1000, 320
TRIM_ALPHA = 6

# product img slug -> mockup file (relative to the mockup folder)
MOCKUPS = {
    "chatpatta":            "nugget range/chatpatta-Nuggets-Pack.png",
    "cheesy-bites":         "nugget range/cheesy-bites.png",
    "jungle-fun-nuggets":   "nugget range/jungle-funn-790g.png",
    "aloo-paratha":         "paratha range/Aloo-Paratha-3D.png",
    "chicken-paratha":      "paratha range/Chicken-Paratha..png",
    "lacha-paratha":        "paratha range/Lacha-paratha.png",
    "plain-paratha":        "paratha range/Plain-Paratha-5pcs.png",
    "lahori-kulcha":        "paratha range/lahori-kulcha.png",
    "whole-wheat-chappati": "paratha range/whole-wheat-chappati.png",
    "whole-wheat-paratha":  "paratha range/wholw wheat..jpeg",
    "fajita-toppings":      "toppings/fajita-topping.png",
    "tikka-toppings":       "toppings/tikka-topping.png",
    "royal-burger-patty":   "Patties range/royal burger patty..webp",
    "spring-roll":          "snack range/chicken-Spring-Roll-12pcs.jpg",
    "chicken-tenders":      "snack range/chicken-tenders.jpg",
    "tikka-samosa":         "snack range/chicken-tikka-samosa.jpg",
    "fajita-samosa":        "snack range/fajita-samosa",
    "punjabi-samosa":       "snack range/punjabi-samosa25pcs.png",
}


def key_white_on_white(im):
    """RGB pack shot on white -> RGBA cutout with a soft neutral shadow."""
    a = np.asarray(im.convert("RGB")).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    chroma = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)
    cand = (lum >= 200) & (chroma <= 22)
    lab, _ = ndimage.label(cand)
    edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    bg = np.isin(lab, edge[edge > 0])
    out = np.zeros(a.shape[:2] + (4,), np.uint8)
    out[..., :3] = a.astype(np.uint8)
    out[..., 3] = np.clip(np.round(np.where(bg, 255.0 - lum, 255.0)), 0, 255).astype(np.uint8)
    out[bg, :3] = 0
    return Image.fromarray(out, "RGBA")


def cutout(path):
    im = ImageOps.exif_transpose(Image.open(path))
    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA")
        alpha = np.asarray(im)[..., 3]
        if (alpha < 16).mean() > 0.02:
            return im
    return key_white_on_white(im.convert("RGB"))


def trim(im, margin=2):
    alpha = np.asarray(im)[..., 3]
    ys, xs = np.where(alpha >= TRIM_ALPHA)
    x0, x1 = max(0, xs.min() - margin), min(alpha.shape[1], xs.max() + 1 + margin)
    y0, y1 = max(0, ys.min() - margin), min(alpha.shape[0], ys.max() + 1 + margin)
    return im.crop((x0, y0, x1, y1))


def resize(im, side):
    w, h = im.size
    k = side / max(w, h)
    return im.resize((max(1, round(w * k)), max(1, round(h * k))), Image.LANCZOS)


def main(argv):
    root = argv[0] if argv else MOCKUP_DEFAULT
    only = set(argv[1:])
    for slug, rel in MOCKUPS.items():
        if only and slug not in only:
            continue
        cut = trim(cutout(os.path.join(root, rel)))
        big = resize(cut, MAX_SIDE)
        th = resize(cut, THUMB_SIDE)
        p1 = os.path.join(PACKS, slug + ".webp")
        p2 = os.path.join(PACKS, slug + "-t.webp")
        big.save(p1, "WEBP", quality=86, method=6)
        th.save(p2, "WEBP", quality=86, method=6)
        print("  %-22s <- %-40s %-10s -> %dx%d  (%.0f KB / %.0f KB)" % (
            slug, os.path.basename(rel), "%dx%d" % cut.size,
            big.size[0], big.size[1], os.path.getsize(p1) / 1024, os.path.getsize(p2) / 1024))
    print("done")


if __name__ == "__main__":
    main(sys.argv[1:])
