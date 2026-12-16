"""Tạo icon và ảnh mở app cho iOS từ public/icons/pwa-512.png.

Chạy từ gốc repo:  python ios/tools/generate-assets.py   (cần Pillow: pip install pillow)

- AppIcon: 1024x1024, RGB (App Store từ chối icon có kênh alpha), nền kem của icon maskable.
- Splash: 2732x2732, nền #f7f4ee (trùng backgroundColor trong capacitor.config.ts), tô mì ở giữa.
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "public" / "icons" / "pwa-512.png"
ASSETS = ROOT / "ios" / "App" / "App" / "Assets.xcassets"

ICON_BG = (255, 246, 229)    # #fff6e5, nền của pwa-maskable-512.png
SPLASH_BG = (247, 244, 238)  # #f7f4ee


def compose(size: int, art_size: int, background: tuple[int, int, int]) -> Image.Image:
    art = Image.open(SOURCE).convert("RGBA").resize((art_size, art_size), Image.LANCZOS)
    canvas = Image.new("RGBA", (size, size), background + (255,))
    offset = (size - art_size) // 2
    canvas.alpha_composite(art, (offset, offset))
    flat = canvas.convert("RGB")  # bỏ kênh alpha
    assert flat.mode == "RGB" and flat.size == (size, size)
    return flat


icon = compose(1024, 800, ICON_BG)
icon.save(ASSETS / "AppIcon.appiconset" / "AppIcon-512@2x.png", optimize=True)

splash = compose(2732, 560, SPLASH_BG)
for name in ("splash-2732x2732.png", "splash-2732x2732-1.png", "splash-2732x2732-2.png"):
    splash.save(ASSETS / "Splash.imageset" / name, optimize=True)

print("Da tao AppIcon 1024px (RGB) va Splash 2732px")
