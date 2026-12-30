"""Draws assets/images/brush-stroke.png, the paint stroke on the mood graph.

It is a stencil: the stroke and the brush tip are see-through, everything around them is the
card color. The app puts the mood colors behind it, so they show through as paint.
Only needed to change the artwork: pip install numpy pillow scipy, then run this file.
"""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree

W, H = 1320, 520          # finished size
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


# The stroke: a rolling wave, thicker where the brush leans in.
def mid_at(px):
    return 318 - 66 * np.sin((px - 30) / 88 + 0.35 * np.sin(px / 210)) * (0.85 + 0.15 * np.sin(px / 300))


mid = mid_at(x)
slope = np.gradient(mid_at(np.arange(W, dtype=float)))
tilt = np.sqrt(1 + np.interp(x, np.arange(W), slope) ** 2)   # keeps the thickness even on steep parts
half = 74 + 12 * np.sin(x / 120 + 2.2) + 7 * np.interp(x, np.arange(W), noise1(W, 18))
half = half * (0.7 + 0.3 * smoothstep(START, START + 120, x))
v = (y - mid) / (half * tilt)   # -1 at the top edge, 1 at the bottom

# Bristles: long thin noise that follows the stroke.
bristles = gaussian_filter(rng.standard_normal((90, 60)), (0.7, 1.6), mode='nearest')
bristles /= bristles.std()
fine = gaussian_filter(rng.standard_normal((240, 40)), (0.8, 1.5), mode='nearest')
fine /= fine.std()


def along(field, stretch=1.2):
    r, c = field.shape
    return map_coordinates(field, [(v / stretch + 1) / 2 * (r - 1), x / W * (c - 1)], order=1, mode='nearest')


b, f = along(bristles), along(fine)
ragged = np.interp(x, np.arange(W), np.clip(noise1(W, 14), 0, 1))   # some stretches have a rougher edge
edge = 0.95 + (0.04 + 0.05 * ragged) * b + 0.05 * ragged * f
ink = 1 - smoothstep(edge - 0.03, edge + 0.03, np.abs(v))
# Uneven start: each bristle touches down at its own place.
ink *= smoothstep(0, 5, x - (START + 18 + 14 * b + 8 * f + 16 * v * v))
# The wet end sits under the pressed brush.
endcap = TIP + 32 - 46 * v * v + 5 * b
ink *= 1 - smoothstep(endcap - 3, endcap + 3, x)


def sweep(cx, cv, lx, lv):
    """A patch where the brush ran dry and the paper shows between the hairs."""
    return np.exp(-((x - cx) / lx) ** 2 - ((v - cv) / lv) ** 2)


dryness = 0.05 + 0.8 * np.abs(v) ** 3 + 0.7 * (1 - smoothstep(START, START + 170, x))
dryness += 2.3 * sweep(105, -0.45, 95, 0.30) + 2.3 * sweep(655, -0.5, 110, 0.28) + 1.7 * sweep(390, 0.55, 90, 0.22) + 1.6 * sweep(930, 0.6, 80, 0.2)
ink *= 1 - 0.95 * smoothstep(2.3, 2.7, f + 0.6 * b + dryness)

# Spatter: many specks thrown off the edges, thicker in a few places.
centers = np.array([60, 215, 420, 560, 770, 930])
for _ in range(620):
    if rng.random() < 0.7:
        cx = rng.choice(centers) + rng.normal(0, 38)
    else:
        cx = rng.uniform(START, TIP - 40)
    if not START - 10 < cx < TIP - 10:
        continue
    side = rng.choice([-1, 1])
    i = int(np.clip(cx, 0, W - 1))
    reach = 70 + rng.exponential(26)
    cy = mid_at(cx) + side * reach * np.sqrt(1 + slope[i] ** 2)
    r = min(0.7 + rng.exponential(0.75), 5)
    if not 8 < cy < H - 8:
        continue
    box = np.s_[int((cy - r - 2) * S):int((cy + r + 2) * S), max(0, int((cx - r - 2) * S)):int((cx + r + 2) * S)]
    dot = 1 - smoothstep(r - 0.6, r + 0.6, np.hypot(x[box] - cx, y[box] - cy))
    ink[box] = np.maximum(ink[box], dot)

# Light and dark streaks, so flat color looks like paint.
shade = np.clip(0.075 * f + 0.05 * b + 0.10 * np.clip(v, -1, 1), -0.2, 0.24) * ink   # above 0 darkens, below 0 lightens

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

# The brush, pressed down: the hairs leave the metal, hit the paper, spread out and trail behind
# along the stroke. `spine` is the line through their middle, from the metal to the trailing end.
ang = np.deg2rad(63)
axis = np.array([np.cos(ang), -np.sin(ang)])
ferrule = np.array([1158.0, mid_at(TIP) - 118])
trail = np.array([TIP - 105.0, mid_at(TIP - 105.0)])
p0, p1, p2, p3 = ferrule, ferrule - 95 * axis, np.array([TIP + 28.0, mid_at(TIP) + 26]), trail
q = np.linspace(0, 1, 600)[:, None]
spine = (1 - q) ** 3 * p0 + 3 * (1 - q) ** 2 * q * p1 + 3 * (1 - q) * q ** 2 * p2 + q ** 3 * p3
tangent = np.gradient(spine, axis=0)
tangent /= np.linalg.norm(tangent, axis=1)[:, None]
points = np.stack([x.ravel(), y.ravel()], 1)
_, near = cKDTree(spine).query(points, distance_upper_bound=110)
hit = near < 600
near = np.minimum(near, 599)
off = points - spine[near]
s_hair = (tangent[near, 0] * off[:, 1] - tangent[near, 1] * off[:, 0]).reshape(x.shape).astype(np.float32)
t = q[near, 0].reshape(x.shape).astype(np.float32)
d = (x - ferrule[0]) * axis[0] + (y - ferrule[1]) * axis[1] + 150   # along the handle; the metal starts at 146
hit = hit.reshape(x.shape) & (d < 156)

hair_w = np.interp(t, [0, 0.2, 0.42, 0.62, 0.8, 1], [24, 36, 50, 66, 70, 66])
# On the inside of the bend the hairs stay within the stroke.
hair_w = np.where(s_hair > 0, np.interp(t, [0, 0.2, 0.42, 0.62, 1], [24, 33, 38, 40, 40]), hair_w)
u = s_hair / hair_w
lines = np.interp(u, np.linspace(-1, 1, 90), noise1(90, 0.7))
wide = np.interp(u, np.linspace(-1, 1, 26), noise1(26, 0.8))
splay = 1 + 0.10 * lines * smoothstep(0.3, 0.6, t)           # hair ends poke out unevenly
hair = hit * (1 - smoothstep(splay - 0.025, splay + 0.025, np.abs(u)))
fade = 1 - smoothstep(0.68, 0.94, t + 0.07 * wide)           # the trailing ends melt into the stroke

# Soft shadow and a little pushed-up paint where the hairs meet the paper.
touch = np.exp(-((x - (TIP + 22)) / 62) ** 2 - ((y - (mid_at(TIP) + 52)) / 17) ** 2)
over((0.23, 0.18, 0.16), 0.30 * touch * (1 - hair))
# Cut the hairs out of the card so the newest mood shows as wet paint.
alpha = alpha * (1 - hair * fade)
dry = 1 - smoothstep(0.10, 0.42, t + 0.06 * lines)           # dark, unpainted hair near the metal
over((0.23, 0.16, 0.13), hair * fade * np.clip(0.06 + 0.80 * dry + 0.22 * lines + 0.10 * wide + 0.20 * np.clip(u, 0, 1) ** 2, 0, 1))
bend = np.exp(-((t - 0.52) / 0.13) ** 2)
over((0.20, 0.12, 0.12), hair * fade * 0.10 * bend * smoothstep(-0.1, 0.9, u))   # the fold where they bend
over((1, 1, 1), hair * fade * np.clip(0.30 * np.exp(-((u - 0.35) / 0.16) ** 2) * (1 - dry) + 0.16 * np.clip(-lines, 0, 1), 0, 1))

s = (x - ferrule[0]) * -axis[1] + (y - ferrule[1]) * axis[0]


def part(width, lo, hi):
    aa = 0.8
    return (1 - smoothstep(width - aa, width + aa, np.abs(s))) * smoothstep(lo - aa, lo + aa, d) * (1 - smoothstep(hi - aa, hi + aa, d))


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
