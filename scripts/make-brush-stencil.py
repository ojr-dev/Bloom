"""Draws assets/images/brush-stroke.png, the paint stroke on the mood graph.

It is a stencil: the stroke and the brush tip are see-through, everything around them is the
card color. The app puts the mood colors behind it, so they show through as paint.
Only needed to change the artwork: pip install numpy pillow scipy, then run this file.
"""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

W, H = 1320, 480          # finished size
S = 2                     # drawn larger, then shrunk, for smooth edges
START, TIP = 20, 1070     # the stroke runs between these; keep in step with STROKE in BrushStroke.tsx
CARD = (0xFF, 0xFD, 0xF9)  # colors.card
rng = np.random.default_rng(11)

y, x = np.mgrid[0:H * S, 0:W * S].astype(np.float32) / S


def noise1(n, smooth):
    a = gaussian_filter(rng.standard_normal(n), smooth, mode='nearest')
    return a / np.abs(a).max()


def smoothstep(a, b, t):
    t = np.clip((t - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# The stroke: a wavy middle line and a width that changes with pressure.
mid = 318 + 20 * np.sin(x / 235 + 0.6) + 7 * np.sin(x / 90)
half = 78 + 9 * np.sin(x / 170 + 2) + 4 * np.interp(x, np.arange(W), noise1(W, 25))
half = half * (0.72 + 0.28 * smoothstep(START, START + 110, x)) * (1 - 0.45 * smoothstep(TIP - 170, TIP + 10, x))
v = (y - mid) / half      # -1 at the top edge, 1 at the bottom

# Bristles: long thin noise that follows the stroke.
bristles = gaussian_filter(rng.standard_normal((90, 60)), (0.7, 1.6), mode='nearest')
bristles /= bristles.std()
fine = gaussian_filter(rng.standard_normal((240, 40)), (0.8, 1.5), mode='nearest')
fine /= fine.std()


def along(field, stretch=1.2):
    r, c = field.shape
    return map_coordinates(field, [(v / stretch + 1) / 2 * (r - 1), x / W * (c - 1)], order=1, mode='nearest')


b, f = along(bristles), along(fine)
edge = 0.97 + 0.045 * b
ink = 1 - smoothstep(edge - 0.03, edge + 0.03, np.abs(v))
# Uneven ends: each bristle starts at its own place.
ink *= smoothstep(0, 5, x - (START + 16 + 13 * b + 7 * f + 16 * v * v))
# The wet end is rounded and sits under the brush.
endcap = TIP + 34 - 30 * v * v + 5 * b
ink *= 1 - smoothstep(endcap - 3, endcap + 3, x)
# Dry gaps, mostly near the edges and where the stroke begins.
dryness = 0.10 + 0.9 * np.abs(v) ** 3 + 0.8 * (1 - smoothstep(START, START + 230, x))
gaps = smoothstep(2.35, 2.75, f + 0.5 * b + dryness)
ink *= 1 - 0.9 * gaps

# Small drops of paint.
for cx, cy, r in [(58, 190, 6), (92, 172, 3), (330, 442, 5), (352, 456, 3), (690, 196, 4), (715, 184, 2.5), (905, 428, 4)]:
    ink = np.maximum(ink, 1 - smoothstep(r - 0.7, r + 0.7, np.hypot(x - cx, (y - cy) * 1.1)))

# Light and dark streaks, so flat color looks like paint.
shade = np.clip(0.075 * f + 0.05 * b + 0.10 * v, -0.2, 0.24) * ink   # above 0 darkens, below 0 lightens

# Start with card color everywhere the paint isn't.
alpha = 1 - ink
rgb = np.ones((H * S, W * S, 3), np.float32) * np.array(CARD, np.float32) / 255


def over(color, a):
    """Paints color on top with opacity a."""
    global rgb, alpha
    a = np.clip(a, 0, 1)
    out = a + alpha * (1 - a)
    safe = np.maximum(out, 1e-6)[..., None]
    rgb = (np.asarray(color, np.float32) * a[..., None] + rgb * (alpha * (1 - a))[..., None]) / safe
    alpha = out


over((0.16, 0.10, 0.09), np.maximum(shade, 0))
over((1, 1, 1), np.maximum(-shade, 0) * 1.3)

# The brush, leaning up and to the right. d runs along it from the tip, s across it.
tip_x, tip_y = TIP + 2, 338
ang = np.deg2rad(50)
dx, dy = x - tip_x, y - tip_y
d = dx * np.cos(ang) - dy * np.sin(ang)
s = dx * np.sin(ang) + dy * np.cos(ang)
s_hair = s - 20 * (1 - np.clip(d / 130, 0, 1)) ** 2 + 20   # the hairs bend where they touch the page
s_hair = s_hair - 20 * np.clip(d / 130, 0, 1) ** 0.5


def part(width, lo, hi, side=s):
    aa = 0.8
    return (1 - smoothstep(width - aa, width + aa, np.abs(side))) * smoothstep(lo - aa, lo + aa, d) * (1 - smoothstep(hi - aa, hi + aa, d))


t = np.clip(d / 150, 0, 1)
hair_w = 40 * np.sin(np.pi * np.clip(t * 0.62 + 0.02, 0, 1)) ** 0.8 * (1 - 0.35 * smoothstep(0.6, 1, t))
hair = part(hair_w, 0, 150, s_hair)
# Cut the hairs out of the card so the newest mood shows as wet paint, then darken toward the metal.
alpha = alpha * (1 - hair)
hair_lines = np.interp(s_hair / np.maximum(hair_w, 1), np.linspace(-1, 1, 60), noise1(60, 0.8))
over((0.23, 0.16, 0.13), hair * (0.10 + 0.78 * smoothstep(0.42, 0.98, t + 0.10 * hair_lines) + 0.12 * hair_lines))
over((1, 1, 1), hair * 0.22 * np.exp(-((s_hair + hair_w * 0.4) / 5) ** 2) * (1 - t))


def rounded(width, base, light, dark):
    """Shades a round rod: light on one side, dark on the other."""
    u = np.clip(s / np.maximum(width, 1), -1, 1)
    c = np.array(base, np.float32) / 255
    k = (np.exp(-((u + 0.45) / 0.22) ** 2) * light - np.clip(u, 0, 1) ** 2 * dark)[..., None]
    return np.clip(c + k, 0, 1)


fw = 27 - 5 * np.clip((d - 146) / 74, 0, 1)
over(rounded(fw, (0xD2, 0xAE, 0x72), 0.28, 0.32), part(fw, 146, 220))
for ring in (160, 170, 208):
    over((0.42, 0.30, 0.16), part(fw, ring, ring + 2.5) * 0.55)
u = np.clip((d - 218) / 300, 0, 1)
hw = 21 + 6 * np.sin(np.pi * np.clip(u * 1.5, 0, 1)) - 9 * u
over(rounded(hw, (0xA8, 0x44, 0x5F), 0.30, 0.26), part(hw, 218, 900))   # colors.accent

# Shrink with premultiplied color, so edges don't get a halo.
pre = np.dstack([rgb * alpha[..., None], alpha])
small = pre.reshape(H, S, W, S, 4).mean(axis=(1, 3))
a = small[..., 3:]
out = np.dstack([small[..., :3] / np.maximum(a, 1e-6), a])
path = Path(__file__).parent.parent / 'assets/images/brush-stroke.png'
Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA').save(path, optimize=True)
print(path, path.stat().st_size // 1024, 'KB')
