"""Generate the app icons.

- app/icon.png (80x80) and app/largeIcon.png (130x130): webOS launcher icons.
- assets/icon160.png (160x160): icon for the Homebrew Channel listing.

Usage: python3 scripts/make-icons.py   (needs Pillow)
"""
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SCALE = 8  # draw large, then downsample for smooth edges


def lerp(a, b, t):
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


def draw_icon(size: int) -> Image.Image:
    s = size * SCALE
    grad = Image.new("RGBA", (s, s))
    px = grad.load()
    top, bottom = (31, 143, 255), (10, 36, 64)
    for y in range(s):
        for x in range(s):
            px[x, y] = lerp(top, bottom, (x * 0.4 + y) / (1.4 * s)) + (255,)
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    mask = Image.new("L", (s, s), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, s - 1, s - 1), radius=s // 5, fill=255)
    img.paste(grad, (0, 0), mask)
    d = ImageDraw.Draw(img)

    # TV screen with a play triangle.
    m = s * 0.17
    screen = (m, s * 0.2, s - m, s * 0.72)
    d.rounded_rectangle(screen, radius=s * 0.06, fill=(255, 255, 255, 255))
    d.rectangle((s * 0.36, s * 0.75, s * 0.64, s * 0.79), fill=(255, 255, 255, 255))
    cx, cy = (screen[0] + screen[2]) / 2, (screen[1] + screen[3]) / 2
    r = s * 0.13
    d.polygon([(cx - r * 0.7, cy - r), (cx - r * 0.7, cy + r), (cx + r, cy)], fill=(31, 143, 255, 255))

    return img.resize((size, size), Image.LANCZOS)


if __name__ == "__main__":
    (ROOT / "app").mkdir(exist_ok=True)
    (ROOT / "assets").mkdir(exist_ok=True)
    draw_icon(80).save(ROOT / "app" / "icon.png")
    draw_icon(130).save(ROOT / "app" / "largeIcon.png")
    draw_icon(160).save(ROOT / "assets" / "icon160.png")
    print("Icons written")
