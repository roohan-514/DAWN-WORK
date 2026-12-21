"""Build pack shots for the 18 new products + the two range card images."""
import os
from PIL import Image, ImageDraw, ImageFont

SRC = r'D:\DAWN\DFF mages'
PACKS = r'D:\DAWN\dawn-website\public\assets\images\packs'
CATS = r'D:\DAWN\dawn-website\public\assets\images\cats'
os.makedirs(CATS, exist_ok=True)

# category 0 products sit inside productArt[0] whose box is 480x400 -> 1.2
ASPECT = 480 / 400
BIG = (1200, int(round(1200 / ASPECT)))      # 1200 x 1000
THUMB = (360, int(round(360 / ASPECT)))       # 360 x 300

REAL = {
    'cheesy-bites':        ('cheese bite (9).jpeg', None),
    'chicken-fillet':      ('burger patty shoot (25).png', None),
    'royal-burger-patty':  ('burger patty shoot (13).png', None),
    'tikka-samosa':        ('chicken samosa 05-05-26 (9).png', None),
    'fajita-samosa':       ('Whisk_4697491c02.jpg', None),
    'punjabi-samosa':      ('1 DF-Range-New.jpg', None),
    'chicken-tenders':     ('download (7).png', None),
    # spring rolls sit on the pink plate at the left of this platter
    'spring-roll':         ('download (10).png', (40, 120, 430, 440)),
}

PLACEHOLDER = ['chatpatta', 'plain-paratha', 'whole-wheat-paratha', 'aloo-paratha',
               'lacha-paratha', 'chicken-paratha', 'whole-wheat-chappati',
               'lahori-kulcha', 'fajita-toppings', 'tikka-toppings']

RED = (200, 36, 43)
CREAM = (255, 246, 240)
FONT_DIR = r'C:\Windows\Fonts'


def cover_crop(im, box, aspect):
    """Crop `box` (or the whole image) to exactly `aspect` (w/h), then resize."""
    im = im.convert('RGB') if im.mode not in ('RGB',) else im
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0
    if w / h > aspect:                     # too wide -> trim sides
        nw = int(round(h * aspect))
        cx = (x0 + x1) // 2
        x0, x1 = cx - nw // 2, cx - nw // 2 + nw
    else:                                  # too tall -> trim top/bottom
        nh = int(round(w / aspect))
        cy = (y0 + y1) // 2
        y0, y1 = cy - nh // 2, cy - nh // 2 + nh
    return im.crop((x0, y0, x1, y1))


def save_pair(im, slug):
    big = im.resize(BIG, Image.LANCZOS)
    big.save(os.path.join(PACKS, slug + '.webp'), 'WEBP', quality=82, method=6)
    th = im.resize(THUMB, Image.LANCZOS)
    th.save(os.path.join(PACKS, slug + '-t.webp'), 'WEBP', quality=84, method=6)
    return big.size


def placeholder(name):
    """Dawn-red typographic tile - deliberately not a fake photograph."""
    im = Image.new('RGB', BIG, RED)
    d = ImageDraw.Draw(im)
    f_big = ImageFont.truetype(os.path.join(FONT_DIR, 'arialbd.ttf'), 96)
    f_sm = ImageFont.truetype(os.path.join(FONT_DIR, 'arialbd.ttf'), 40)

    words, lines, cur = name.split(), [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if d.textbbox((0, 0), t, font=f_big)[2] > BIG[0] * 0.82 and cur:
            lines.append(cur); cur = w
        else:
            cur = t
    if cur:
        lines.append(cur)

    total = sum(d.textbbox((0, 0), l, font=f_big)[3] for l in lines) + 34 * (len(lines) - 1)
    y = (BIG[1] - total) // 2
    for l in lines:
        bb = d.textbbox((0, 0), l, font=f_big)
        d.text(((BIG[0] - (bb[2] - bb[0])) // 2, y), l, font=f_big, fill=CREAM)
        y += (bb[3] - bb[1]) + 34

    mark = 'DAWN FOODS'
    bb = d.textbbox((0, 0), mark, font=f_sm)
    d.text(((BIG[0] - (bb[2] - bb[0])) // 2, BIG[1] - 96), mark, font=f_sm, fill=(255, 255, 255, 255))
    return im


print('--- new product pack shots ---')
for slug, (fn, box) in REAL.items():
    p = os.path.join(SRC, fn)
    im = Image.open(p)
    if box is None:
        box = (0, 0, im.size[0], im.size[1])
    out = save_pair(cover_crop(im, box, ASPECT), slug)
    print('  %-22s <- %-30s %s' % (slug, fn, out))

for slug in PLACEHOLDER:
    out = save_pair(placeholder(slug.replace('-', ' ').title()), slug)
    print('  %-22s <- PLACEHOLDER%s' % (slug, out))

print('--- range card images ---')
cards = {
    'ready-to-cook': ('download (10).png', None),
    'ready-to-eat':  ('new seekh kabab (1).png', None),
}
for slug, (fn, box) in cards.items():
    im = Image.open(os.path.join(SRC, fn))
    if box is None:
        box = (0, 0, im.size[0], im.size[1])
    out = cover_crop(im, box, 1.0).resize((1200, 1200), Image.LANCZOS)
    out.save(os.path.join(CATS, slug + '.webp'), 'WEBP', quality=82, method=6)
    print('  %-22s <- %-30s %s' % (slug, fn, out.size))
print('done')
