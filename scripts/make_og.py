"""Generate the 1200x630 social preview card (public/og.jpg) from the live-site capture.

Palette matches the site: paper #F6F4EE, ink #17211C, forest #1F6B58,
clay #C4845C, brick #A73E2C.
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "og.jpg"
STUDIO = ROOT / "screenshots" / "02-studio-xray.png"

W, H = 1200, 630
PAPER = "#F6F4EE"
CARD = "#FFFFFF"
INK = "#17211C"
MUTED = "#5C6862"
LINE = "#DAD4C6"
FOREST = "#1F6B58"
FOREST_DARK = "#174F42"
CLAY = "#B4703F"
BRICK = "#A73E2C"

F_BODY = "C:/Windows/Fonts/segoeui.ttf"
F_SEMI = "C:/Windows/Fonts/seguisb.ttf"
F_BOLD = "C:/Windows/Fonts/segoeuib.ttf"


def f(path: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(path, size)


def main() -> None:
    img = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(img)

    # Brand mark: forest rounded square with three bars (site logo)
    d.rounded_rectangle([54, 44, 94, 84], radius=11, fill=FOREST)
    d.rounded_rectangle([64, 53, 84, 60], radius=3, fill=PAPER)
    d.rounded_rectangle([64, 63, 74, 70], radius=3, fill="#D2A27C")
    d.rounded_rectangle([64, 73, 80, 80], radius=3, fill=PAPER)
    d.text((108, 42), "Payout", font=f(F_BOLD, 34), fill=INK)
    w1 = d.textlength("Payout", font=f(F_BOLD, 34))
    d.text((108 + w1 + 2, 42), "Gap", font=f(F_BOLD, 34), fill=FOREST)
    d.text((110, 84), "AN X-RAY FOR CLIMATE INSURANCE", font=f(F_BOLD, 12), fill=MUTED)

    # Headline
    hf = f(F_SEMI, 52)
    y = 150
    for line in ["When the rains fail,", "does the payout"]:
        d.text((54, y), line, font=hf, fill=INK)
        y += 60
    d.text((54, y), "arrive?", font=hf, fill=FOREST)

    d.text((56, 392), "See the years a rainfall policy misses", font=f(F_SEMI, 23), fill="#33413A")
    d.text((56, 422), "farmers — then redesign the trigger.", font=f(F_SEMI, 23), fill="#33413A")

    # Stat chips
    chips = ["35 seasons", "5 districts", "175 district-seasons"]
    x = 56
    cf = f(F_BOLD, 17)
    for text in chips:
        tw = d.textlength(text, font=cf)
        d.rounded_rectangle([x, 486, x + tw + 32, 528], radius=21, fill=CARD, outline=LINE, width=1)
        d.text((x + 16, 496), text, font=cf, fill=FOREST_DARK)
        x += tw + 44
    d.text((56, 556), "Real ERA5 weather  ·  Transparent FAO-style model  ·  Open source", font=f(F_BODY, 17), fill=MUTED)

    # Right: live studio capture card with soft shadow
    card_x, card_y, card_w = 652, 150, 496
    studio = Image.open(STUDIO).convert("RGB")
    h = round(studio.height * card_w / studio.width)
    im = studio.resize((card_w, h), Image.LANCZOS)

    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle([card_x + 2, card_y + 14, card_x + card_w + 2, card_y + h + 14], radius=18, fill=(23, 33, 28, 70))
    shadow = shadow.filter(ImageFilter.GaussianBlur(20))
    img = Image.alpha_composite(img.convert("RGBA"), shadow).convert("RGB")
    d = ImageDraw.Draw(img)

    mask = Image.new("L", (card_w, h), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, card_w - 1, h - 1], radius=14, fill=255)
    img.paste(im, (card_x, card_y), mask)
    d.rounded_rectangle([card_x, card_y, card_x + card_w, card_y + h], radius=14, outline=LINE, width=2)

    # Under-card callout
    bx = card_x + 6
    by = card_y + h + 24
    d.text((bx, by), "KOLAR, DEFAULT POLICY", font=f(F_BOLD, 14), fill=CLAY)
    d.text((bx, by + 24), "4 of 6", font=f(F_BOLD, 46), fill=BRICK)
    d.text((bx + 168, by + 32), "severe-loss seasons", font=f(F_SEMI, 22), fill=INK)
    d.text((bx + 168, by + 60), "mostly missed by a rainfall trigger", font=f(F_BODY, 18), fill=MUTED)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    img.save(OUT, quality=88)
    print("wrote", OUT, img.size)


if __name__ == "__main__":
    main()
