"""Generate the 1200x630 social preview card (public/og.jpg) from the live-site capture."""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "og.jpg"
STUDIO = ROOT / "screenshots" / "02-studio-xray.png"

W, H = 1200, 630
INK = "#0B1220"
INK2 = "#12203A"
TEAL = "#2DD4BF"
TEAL_D = "#0D9488"
AMBER = "#F2B04E"
WHITE = "#FFFFFF"
MUTED = "#A9BCD6"

F_DISPLAY = "C:/Windows/Fonts/georgiab.ttf"
F_BODY = "C:/Windows/Fonts/segoeui.ttf"
F_SEMI = "C:/Windows/Fonts/seguisb.ttf"
F_BOLD = "C:/Windows/Fonts/segoeuib.ttf"


def f(path: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(path, size)


def main() -> None:
    img = Image.new("RGB", (W, H), INK)
    px = img.load()
    top = (11, 18, 32)
    bot = (18, 32, 58)
    for y in range(H):
        k = y / (H - 1)
        for x in range(W):
            px[x, y] = tuple(int(top[i] + (bot[i] - top[i]) * k) for i in range(3))
    # glows
    glow = Image.new("RGB", (W, H), INK)
    gd = ImageDraw.Draw(glow)
    gd.ellipse([760, -220, 1420, 300], fill=(8, 84, 82))
    gd.ellipse([-260, 420, 500, 900], fill=(84, 52, 14))
    glow = glow.filter(ImageFilter.GaussianBlur(150))
    img = Image.blend(img, glow, 0.32)
    d = ImageDraw.Draw(img)

    # Brand
    d.rounded_rectangle([54, 46, 94, 86], radius=12, fill=TEAL_D)
    cx = 74
    d.polygon([(cx, 56), (63, 72), (85, 72)], fill=WHITE)
    d.ellipse([63, 64, 85, 82], fill=WHITE)
    d.ellipse([69, 69, 75, 77], fill=TEAL_D)
    d.text((108, 42), "Payout", font=f(F_DISPLAY, 36), fill=WHITE)
    w1 = d.textlength("Payout", font=f(F_DISPLAY, 36))
    d.text((108 + w1, 42), "Gap", font=f(F_DISPLAY, 36), fill=TEAL)
    d.text((110, 85), "AN X-RAY FOR CLIMATE INSURANCE", font=f(F_BOLD, 12), fill=MUTED)

    # Headline
    hf = f(F_DISPLAY, 54)
    y = 148
    for line, col in [("When the rains fail,", WHITE), ("does the payout", WHITE), ("arrive?", AMBER)]:
        d.text((54, y), line, font=hf, fill=col)
        y += 62

    d.text((56, 388), "See the years a rainfall policy misses", font=f(F_SEMI, 23), fill="#DCE7F7")
    d.text((56, 418), "farmers — then redesign the trigger.", font=f(F_SEMI, 23), fill="#DCE7F7")

    # Stat chips
    chips = [("35 seasons", 56), ("5 districts", 218), ("175 district-seasons", 372)]
    x = 56
    cf = f(F_BOLD, 17)
    for text, _ in chips:
        tw = d.textlength(text, font=cf)
        d.rounded_rectangle([x, 492, x + tw + 32, 534], radius=21, fill="#15243B", outline="#2F4567", width=1)
        d.text((x + 16, 502), text, font=cf, fill=TEAL)
        x += tw + 44
    d.text((56, 564), "Real ERA5 weather  ·  Transparent FAO-style model  ·  Open source", font=f(F_BODY, 17), fill=MUTED)

    # Right: live studio capture card
    card_x, card_y, card_w = 660, 176, 492
    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle([card_x + 4, card_y + 12, card_x + card_w + 4, card_y + card_w * 755 // 1690 + 12], radius=18, fill=(0, 0, 0, 150))
    shadow = shadow.filter(ImageFilter.GaussianBlur(22))
    img = Image.alpha_composite(img.convert("RGBA"), shadow).convert("RGB")
    d = ImageDraw.Draw(img)
    studio = Image.open(STUDIO).convert("RGB")
    h = round(studio.height * card_w / studio.width)
    im = studio.resize((card_w, h), Image.LANCZOS)
    mask = Image.new("L", (card_w, h), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, card_w - 1, h - 1], radius=18, fill=255)
    img.paste(im, (card_x, card_y), mask)
    d.rounded_rectangle([card_x, card_y, card_x + card_w, card_y + h], radius=18, outline="#33496B", width=2)

    # Under-card callout
    bx = card_x + 18
    by = card_y + h + 26
    d.text((bx, by), "KOLAR, DEFAULT POLICY", font=f(F_BOLD, 14), fill=AMBER)
    d.text((bx, by + 24), "4 of 6", font=f(F_DISPLAY, 46), fill="#F87171")
    d.text((bx + 160, by + 30), "severe-loss seasons", font=f(F_SEMI, 22), fill=WHITE)
    d.text((bx + 160, by + 58), "mostly missed by a rainfall trigger", font=f(F_BODY, 18), fill=MUTED)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    img.save(OUT, quality=88)
    print("wrote", OUT, img.size)


if __name__ == "__main__":
    main()
