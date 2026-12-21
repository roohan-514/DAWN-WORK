import io, os, subprocess, sys, tempfile
import cv2, numpy as np
from PIL import Image
from scipy import ndimage as ndi
from rembg import new_session, remove

FRAME_TIME = "14.3"                    # second where the About page sits still
CROP = (738, 222, 1725, 895)           # picture area in the 1920x1080 frame
# approx. boxes (x0,y0,x1,y1) of each floating piece, in crop coordinates
BOXES = {'a': (15, 38, 212, 190), 'b': (232, 80, 325, 200), 'c': (320, 58, 430, 190), 'd': (145, 210, 252, 350),
         'e': (425, 82, 482, 145), 'f': (490, 0, 645, 178), 'g': (588, 113, 682, 213), 'h': (442, 180, 540, 262),
         'i': (514, 238, 592, 316), 'j': (485, 355, 588, 460), 'l': (348, 507, 470, 640)}
K = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))

def main(video, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    with tempfile.TemporaryDirectory() as d:
        fr = os.path.join(d, "frame.png")
        subprocess.run(["ffmpeg", "-v", "error", "-ss", FRAME_TIME, "-i", video, "-frames:v", "1", fr], check=True)
        raw_im = Image.open(fr).convert("RGB").crop(CROP)
    raw = np.array(raw_im); RH, RW = raw.shape[:2]
    # shape of the photo (blob) -> solid convex region
    blob_a = np.array(remove(raw_im, session=new_session("u2net")))[:, :, 3] > 40
    a = blob_a.astype(np.uint8)
    op = cv2.morphologyEx(a, cv2.MORPH_OPEN, K(110))
    cs, _ = cv2.findContours(op, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    hull = np.zeros_like(a); cv2.fillPoly(hull, [cv2.convexHull(max(cs, key=cv2.contourArea))], 1); hull = cv2.erode(hull, K(2))
    sess = new_session("isnet-general-use")
    full = np.zeros((RH, RW), np.uint8); wide = full.copy(); pieces = []
    for idx, (k, (x0, y0, x1, y1)) in enumerate(BOXES.items(), 1):
        p = 16; box = (max(0, x0 - p), max(0, y0 - p), min(RW, x1 + p), min(RH, y1 + p))
        o = np.array(remove(raw_im.crop(box), session=sess, alpha_matting=True, alpha_matting_foreground_threshold=235,
                            alpha_matting_background_threshold=15, alpha_matting_erode_size=8))
        al = o[:, :, 3].astype(np.float32) / 255
        hsv = cv2.cvtColor(o[:, :, :3], cv2.COLOR_RGB2HSV)
        m0 = (al > .45) & (hsv[:, :, 0] >= 4) & (hsv[:, :, 0] <= 32) & (hsv[:, :, 1] > 60)
        m0 = cv2.morphologyEx(m0.astype(np.uint8), cv2.MORPH_OPEN, K(2))
        lab, n = ndi.label(m0)
        if n == 0: continue
        sz = ndi.sum(m0, lab, range(1, n + 1)); m = (lab == 1 + int(np.argmax(sz))).astype(np.uint8)
        m = ndi.binary_fill_holes(cv2.morphologyEx(m, cv2.MORPH_CLOSE, K(7))).astype(np.uint8)
        fa = np.clip(al * cv2.dilate(m, K(2)), 0, 1); fa = np.where(m > 0, np.maximum(fa, .98), fa)
        o[:, :, 3] = (cv2.GaussianBlur(fa, (0, 0), .7) * 255).astype(np.uint8)
        ys, xs = np.where(o[:, :, 3] > 8)
        px0, px1, py0, py1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        piece = Image.fromarray(o).crop((int(px0), int(py0), int(px1), int(py1)))
        gx, gy = int(box[0] + px0), int(box[1] + py0)
        piece.save(os.path.join(out_dir, f"nugget-{idx:02d}.webp"), "WEBP", quality=88, method=6)
        pieces.append((idx, gx, gy, piece.width))
        mm = np.zeros((RH, RW), np.uint8); mm[box[1]:box[1] + m.shape[0], box[0]:box[0] + m.shape[1]] = m[:RH - box[1], :RW - box[0]]
        full |= mm; wide |= cv2.dilate(mm, K(5))
    # fill the floor where the pieces were (texture-continuing inpainting)
    fd = cv2.dilate(full, K(7))
    inp = cv2.inpaint(raw, (fd * 255).astype(np.uint8), 9, cv2.INPAINT_TELEA)
    labf, nf = ndi.label(fd)
    for i in range(1, nf + 1):
        ys, xs = np.where(labf == i)
        if len(ys) < 400: continue
        y0, y1, x0, x1 = max(0, ys.min() - 40), min(RH, ys.max() + 41), max(0, xs.min() - 40), min(RW, xs.max() + 41)
        sub = np.ascontiguousarray(raw[y0:y1, x0:x1]); valid = (1 - (labf[y0:y1, x0:x1] == i)).astype(np.uint8) * 255
        res = np.zeros_like(sub); cv2.xphoto.inpaint(sub, valid, res, cv2.xphoto.INPAINT_FSR_FAST)
        reg = labf[y0:y1, x0:x1] == i; inp[y0:y1, x0:x1][reg] = res[reg]
    alpha = a.astype(np.float32); alpha[(wide > 0) & (hull == 0)] = 0; alpha[hull > 0] = 1
    alpha = cv2.GaussianBlur(alpha, (0, 0), .9)
    base = np.dstack([inp, np.clip(alpha * 255, 0, 255).astype(np.uint8)])
    Image.fromarray(base).save(os.path.join(out_dir, "about-base.webp"), "WEBP", quality=86, method=6)
    print(f"<!-- picture size {RW}x{RH}: update the aspect ratio in css (.bw) if it changed -->")
    for i, (idx, gx, gy, w) in enumerate(pieces):
        print(f'<img class="fp" style="left:{gx/RW*100:.2f}%;top:{gy/RH*100:.2f}%;width:{w/RW*100:.2f}%;'
              f'--d:{3+(i*37%23)/10:.1f}s;--l:-{(i*53%30)/10:.1f}s;--dx:{(10 if i%2 else -10)+(i%3)*3}px;--dy:{9+i%4*3}px;'
              f'--r:{(4 if i%2 else -4)+(i%3)}deg" src="assets/images/about/nugget-{idx:02d}.webp" alt="">')

if __name__ == "__main__":
    if len(sys.argv) < 2: sys.exit(__doc__)
    default = os.path.join(os.path.dirname(__file__), "..", "public", "assets", "images", "about")
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else default)
