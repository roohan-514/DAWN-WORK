"""Builds public/assets/video/home-clips.mp4 (+ home-clips-poster.jpg).

Merges the best product shots of the five opening-frame films (Nuggets,
Burger Patties, Chapli Kabab, Kofta, Seekh Kabab) into one reel that loops
inside the hero blob ("GOOD").

The blob is 935:692, so every shot is cropped to 1460x1080 (the widest crop
of a 1920x1080 source that fills the blob without letterboxing).  Pack
shots are cropped right, the two table shots that carry their pack on the
left are cropped left, everything else is centred.  Cut times sit on
verified shot boundaries (scene detection + frame inspection), 0.02-0.08 s
inside the clean footage.

Output: 25 fps, H.264 High, yuv420p, no audio, faststart.

Usage:
  python tools/build_home_clips.py ["path/to/Opening frame"] [--crf 26]
Needs: ffmpeg / ffprobe on PATH
"""
import glob, os, shutil, subprocess, sys, tempfile

FPS = 25
CW, CH = 1460, 1080
CROPS = {"c": 230, "r": 460, "l": 0}
SRC_DEFAULT = r"D:\DAWN\New Data\Opening frame"
HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(HERE, "..", "public", "assets", "video")
OUT_MP4 = os.path.join(OUT_DIR, "home-clips.mp4")
OUT_JPG = os.path.join(OUT_DIR, "home-clips-poster.jpg")
KEYS = {"nuggets": "nug", "burger": "bur", "chapli": "cha",
        "kofta": "kof", "seekh": "see"}

# (film, start s, end s, crop) in playback order
SEGMENTS = [
    ("nug",  2.50,  4.15, "c"),   # 1  nuggets falling - hook
    ("bur",  2.30,  3.95, "r"),   # 2  burger patties pack + raw patties
    ("cha",  2.30,  3.80, "r"),   # 3  chapli kabab pack + raw patties
    ("kof",  2.30,  3.76, "r"),   # 4  kofta pack pouring
    ("see",  2.30,  3.62, "r"),   # 5  seekh kabab pack pouring
    ("bur",  5.50,  7.20, "c"),   # 6  patty into the oil
    ("cha",  4.50,  6.20, "c"),   # 7  chapli on the grill
    ("kof",  4.10,  5.52, "c"),   # 8  kofta in the pan
    ("nug",  4.80,  6.70, "c"),   # 9  nuggets in the oil
    ("bur",  7.52,  8.50, "c"),   # 10 crispy patty over lettuce
    ("cha",  7.10,  8.80, "c"),   # 11 plated chapli
    ("kof",  5.80,  7.70, "c"),   # 12 kofta pasta bowl
    ("see",  7.60,  8.86, "l"),   # 13 seekh pack + steaming plate
    ("nug", 11.10, 13.50, "c"),   # 14 nuggets flying
    ("nug", 25.30, 27.20, "c"),   # 15 nuggets plate
    ("bur", 12.40, 14.20, "l"),   # 16 burger table (pack on the left)
    ("see", 11.40, 13.40, "c"),   # 17 seekh pack + plate
    ("cha", 11.30, 13.00, "l"),   # 18 chapli table (pack on the left)
    ("kof",  9.90, 11.70, "c"),   # 19 kofta table spread
    ("nug", 21.10, 22.90, "c"),   # 20 nuggets bowl
]


def run(cmd, capture=True):
    r = subprocess.run(cmd, capture_output=capture, text=True)
    if r.returncode:
        sys.stderr.write((r.stderr or "")[-4000:])
        sys.exit(f"ffmpeg failed ({r.returncode}): {' '.join(cmd[:6])} ...")
    return r


def find_sources(folder):
    out = {}
    for p in glob.glob(os.path.join(folder, "*.mp4")):
        low = os.path.basename(p).lower()
        for word, key in KEYS.items():
            if word in low:
                out[key] = p
    missing = [k for k in KEYS.values() if k not in out]
    if missing:
        sys.exit(f"missing films for: {missing} in {folder}")
    return out


def frames(path):
    r = run(["ffprobe", "-v", "error", "-count_frames", "-select_streams", "v:0",
             "-show_entries", "stream=nb_read_frames", "-of", "csv=p=0", path])
    return int(r.stdout.strip().split(",")[0])


def main(argv):
    crf = 26
    args = list(argv)
    if "--crf" in args:
        i = args.index("--crf")
        crf = int(args[i + 1])
        del args[i:i + 2]
    folder = args[0] if args else SRC_DEFAULT
    src = find_sources(folder)
    tmp = tempfile.mkdtemp(prefix="homeclips_")
    try:
        parts = []
        total = 0.0
        for n, (key, a, b, crop) in enumerate(SEGMENTS, 1):
            dur = round(b - a, 3)
            want = round(dur * FPS)
            dst = os.path.join(tmp, f"seg_{n:02d}.mp4")
            vf = (f"fps={FPS},crop={CW}:{CH}:{CROPS[crop]}:0,"
                  f"setsar=1,format=yuv420p")
            run(["ffmpeg", "-y", "-v", "error", "-ss", f"{a:.3f}", "-i", src[key],
                 "-t", f"{dur:.3f}", "-an", "-vf", vf,
                 "-c:v", "libx264", "-preset", "fast", "-crf", "10", dst])
            got = frames(dst)
            if abs(got - want) > 1:
                sys.exit(f"segment {n} ({key} {a}-{b}): {got} frames, expected {want}")
            parts.append(dst)
            total += dur
            print(f"  {n:02d} {key} {a:5.2f}-{b:5.2f} crop={crop}  {dur:4.2f}s  {got} frames")
        lst = os.path.join(tmp, "list.txt")
        with open(lst, "w", encoding="utf-8") as f:
            for p in parts:
                f.write("file '" + p.replace("\\", "/") + "'\n")
        os.makedirs(OUT_DIR, exist_ok=True)
        run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", lst,
             "-an", "-c:v", "libx264", "-preset", "slow", "-crf", str(crf),
             "-profile:v", "high", "-level", "4.0", "-pix_fmt", "yuv420p",
             "-g", "50", "-bf", "2", "-movflags", "+faststart", OUT_MP4])
        run(["ffmpeg", "-y", "-v", "error", "-i", OUT_MP4, "-frames:v", "1",
             "-vf", "scale=1095:810:flags=lanczos", "-q:v", "4", OUT_JPG])
        r = run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                 "stream=width,height,r_frame_rate,nb_frames:format=duration,size,bit_rate",
                 "-of", "default=nw=1", OUT_MP4])
        print(f"segments: {len(parts)}   planned {total:.2f}s")
        print(r.stdout.strip())
        print(f"wrote {os.path.normpath(OUT_MP4)}")
        print(f"wrote {os.path.normpath(OUT_JPG)}")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main(sys.argv[1:])
