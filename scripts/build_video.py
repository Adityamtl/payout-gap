"""Compose the narrated Payout Gap walkthrough video.

Inputs:
  video/src/*.png|jpg        live-site captures (hero, studio, year 2001, Barmer, auto-design, after, method, problem)
  video/narration/seg1..6.mp3  from scripts/make-narration.py
Outputs:
  video/frames/*.png         1080p designed slides
  video/shots/*.mp4          per-shot clips with gentle Ken Burns zoom
  demo/payout-gap-demo.mp4   final narrated walkthrough (1080p, ~3:10)

Run: python scripts/build_video.py
"""
from __future__ import annotations

import json
import math
import shutil
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "video" / "src"
NARR = ROOT / "video" / "narration"
FRAMES = ROOT / "video" / "frames"
SHOTS = ROOT / "video" / "shots"
OUT = ROOT / "demo" / "payout-gap-demo.mp4"

W, H = 1920, 1080
FPS = 30

INK = "#0B1220"
INK2 = "#111C30"
PAPER = "#F6F2E7"
TEXT = "#16213A"
MUTED = "#5F6D84"
MUTED_D = "#9FB2CE"
TEAL = "#2DD4BF"
TEAL_D = "#0D9488"
AMBER = "#F2B04E"
AMBER_D = "#B45309"
RED = "#F87171"
RED_D = "#DC2626"
WHITE = "#FFFFFF"

FONT_FILES = {
    "display": "C:/Windows/Fonts/georgiab.ttf",
    "display_i": "C:/Windows/Fonts/georgiai.ttf",
    "body": "C:/Windows/Fonts/segoeui.ttf",
    "semi": "C:/Windows/Fonts/seguisb.ttf",
    "bold": "C:/Windows/Fonts/segoeuib.ttf",
    "mono": "C:/Windows/Fonts/consola.ttf",
    "monob": "C:/Windows/Fonts/consolab.ttf",
    "italic": "C:/Windows/Fonts/segoeuii.ttf",
    "symbol": "C:/Windows/Fonts/seguisym.ttf",
}
_font_cache: dict[tuple[str, int], ImageFont.FreeTypeFont] = {}


def font(kind: str, size: int) -> ImageFont.FreeTypeFont:
    key = (kind, size)
    if key not in _font_cache:
        path = FONT_FILES[kind]
        if not Path(path).exists():
            path = FONT_FILES["body"] if "display" not in kind else FONT_FILES["display"]
        _font_cache[key] = ImageFont.truetype(path, size)
    return _font_cache[key]


def hex_rgba(hex_color: str, alpha: int = 255) -> tuple[int, int, int, int]:
    h = hex_color.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), alpha)


def gradient(top: str, bottom: str) -> Image.Image:
    img = Image.new("RGB", (W, H), top)
    d = ImageDraw.Draw(img)
    t = hex_rgba(top)[:3]
    b = hex_rgba(bottom)[:3]
    for y in range(H):
        k = y / (H - 1)
        d.line([(0, y), (W, y)], fill=tuple(int(t[i] + (b[i] - t[i]) * k) for i in range(3)))
    return img.convert("RGBA")


def add_glow(img: Image.Image, cx: int, cy: int, rx: int, ry: int, color: str, alpha: int = 55) -> None:
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=hex_rgba(color, alpha))
    glow = glow.filter(ImageFilter.GaussianBlur(170))
    img.alpha_composite(glow)


def dark_bg(glow_teal: bool = True, glow_amber: bool = True) -> Image.Image:
    img = gradient("#0B1220", "#111D31")
    if glow_teal:
        add_glow(img, 1650, -40, 700, 380, TEAL, 42)
    if glow_amber:
        add_glow(img, 120, 1120, 620, 360, "#D97706", 36)
    return img


def paper_bg() -> Image.Image:
    img = gradient("#F8F4EA", "#EFE7D6")
    add_glow(img, 1900, 0, 520, 280, "#F2B04E", 40)
    add_glow(img, 0, 1080, 520, 300, "#2DD4BF", 26)
    return img


def draw_droplet(draw: ImageDraw.ImageDraw, x: int, y: int, size: int) -> None:
    # Simple teal rounded mark with a white drop
    draw.rounded_rectangle([x, y, x + size, y + size], radius=int(size * 0.28), fill=TEAL_D)
    cx = x + size * 0.5
    draw.polygon([(cx, y + size * 0.18), (x + size * 0.27, y + size * 0.58), (x + size * 0.73, y + size * 0.58)], fill=WHITE)
    draw.ellipse([x + size * 0.27, y + size * 0.42, x + size * 0.73, y + size * 0.82], fill=WHITE)
    draw.ellipse([x + size * 0.42, y + size * 0.58, x + size * 0.52, y + size * 0.70], fill=TEAL)


def header(img: Image.Image, section: str, dark: bool = True) -> None:
    d = ImageDraw.Draw(img)
    draw_droplet(d, 64, 34, 40)
    f = font("display", 27)
    d.text((116, 28), "Payout", font=f, fill=WHITE if dark else INK)
    w1 = d.textlength("Payout", font=f)
    d.text((116 + w1, 28), "Gap", font=f, fill=TEAL if dark else TEAL_D)
    sub = font("semi", 11)
    sub_text = "AN X-RAY FOR CLIMATE INSURANCE"
    x = 117
    for ch in sub_text:
        d.text((x, 62), ch, font=sub, fill=MUTED_D if dark else MUTED)
        x += d.textlength(ch, font=sub) + 0.8
    # right side: section + chip
    chip_text = "DEV WINTER OF CREATIVITY"
    cf = font("bold", 13)
    cw = d.textlength(chip_text, font=cf)
    chip_x = W - 64 - cw - 32
    d.rounded_rectangle([chip_x, 32, W - 64, 68], radius=18, fill=AMBER)
    d.text((chip_x + 16, 41), chip_text, font=cf, fill=INK)
    sf = font("bold", 13)
    if section:
        sw = d.textlength(section, font=sf)
        d.text((chip_x - 26 - sw, 41), section, font=sf, fill=MUTED_D if dark else MUTED)
    d.line([(64, 86), (W - 64, 86)], fill=(255, 255, 255, 28) if dark else (22, 33, 58, 35), width=1)


def draw_spaced(draw: ImageDraw.ImageDraw, xy: tuple[int, int], text: str, f, fill, spacing: float = 1.4) -> None:
    x, y = xy
    for ch in text:
        draw.text((x, y), ch, font=f, fill=fill)
        x += draw.textlength(ch, font=f) + spacing


def kicker(img: Image.Image, text: str, x: int, y: int, color: str = AMBER, size: int = 15) -> None:
    draw_spaced(ImageDraw.Draw(img), (x, y), text.upper(), font("bold", size), color, 1.8)


def wrap(draw: ImageDraw.ImageDraw, text: str, f, max_width: int) -> list[str]:
    words = text.split()
    lines: list[str] = []
    cur = ""
    for w in words:
        test = (cur + " " + w).strip()
        if draw.textlength(test, font=f) <= max_width:
            cur = test
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def para(draw: ImageDraw.ImageDraw, xy: tuple[int, int], text: str, f, fill, max_width: int, line_h: int) -> int:
    x, y = xy
    for line in wrap(draw, text, f, max_width):
        draw.text((x, y), line, font=f, fill=fill)
        y += line_h
    return y


def caption(img: Image.Image, text: str, dark: bool = True, y: int = 1014) -> None:
    d = ImageDraw.Draw(img)
    f = font("semi", 26)
    lines = wrap(d, text, f, W - 190)
    if len(lines) > 1:
        f = font("semi", 23)
        lines = wrap(d, text, f, W - 190)
        y = 1002
    d.rounded_rectangle([64, y - 4, 71, y + 34], radius=3, fill=AMBER if dark else AMBER_D)
    d.text((88, y), lines[0], font=f, fill="#EEF4FC" if dark else TEXT)
    if len(lines) > 1:
        d.text((88, y + 30), lines[1], font=f, fill="#EEF4FC" if dark else TEXT)


def rounded(img: Image.Image, radius: int) -> Image.Image:
    img = img.convert("RGBA")
    mask = Image.new("L", img.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, img.size[0] - 1, img.size[1] - 1], radius=radius, fill=255)
    img.putalpha(mask)
    return img


def paste_shot(canvas: Image.Image, img: Image.Image, x: int, y: int, width: int | None = None, height: int | None = None,
               radius: int = 18, shadow: bool = True, border: str | None = None) -> tuple[int, int]:
    """Resize preserving aspect, add soft shadow, paste at x,y. Returns (w, h)."""
    iw, ih = img.size
    if width is not None and height is None:
        h = round(ih * width / iw)
        w = width
    elif height is not None and width is None:
        w = round(iw * height / ih)
        h = height
    else:
        w = width or iw
        h = height or ih
    im = img.convert("RGBA").resize((w, h), Image.LANCZOS)
    im = rounded(im, radius)
    if border:
        bd = ImageDraw.Draw(im)
        bd.rounded_rectangle([0, 0, w - 1, h - 1], radius=radius, outline=border, width=2)
    if shadow:
        sh = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
        sd = ImageDraw.Draw(sh)
        sd.rounded_rectangle([x + 6, y + 18, x + w + 6, y + h + 18], radius=radius, fill=(0, 0, 0, 120 if canvas.getpixel((5, 5))[0] < 128 else 55))
        sh = sh.filter(ImageFilter.GaussianBlur(26))
        canvas.alpha_composite(sh)
    canvas.alpha_composite(im, (x, y))
    return w, h


def pill(draw: ImageDraw.ImageDraw, x: int, y: int, text: str, fg: str, bg: str, f=None, pad_x: int = 18, pad_y: int = 10, border: str | None = None) -> int:
    f = f or font("bold", 17)
    tw = draw.textlength(text, font=f)
    th = f.size
    draw.rounded_rectangle([x, y, x + tw + 2 * pad_x, y + th + 2 * pad_y + 2], radius=(th + 2 * pad_y + 2) // 2, fill=bg,
                           outline=border, width=2 if border else 0)
    draw.text((x + pad_x, y + pad_y - 1), text, font=f, fill=fg)
    return int(tw + 2 * pad_x)


def stat_card(draw: ImageDraw.ImageDraw, x: int, y: int, w: int, h: int, value: str, label: str, dark: bool = True,
              accent: str | None = None, value_size: int = 40, vkind: str = "display") -> None:
    # Solid fills only: this canvas is RGB, so alpha fills would flatten.
    bg = "#15243B" if dark else "#FFFDF7"
    outline = "#2F4567" if dark else "#DDD5C2"
    draw.rounded_rectangle([x, y, x + w, y + h], radius=18, fill=bg, outline=outline, width=1)
    draw.text((x + 20, y + 12), value, font=font(vkind, value_size), fill=accent or (WHITE if dark else TEXT))
    para(draw, (x + 20, y + 12 + value_size + 8), label, font("body", 15), "#A9BCD6" if dark else MUTED, w - 40, 20)


# ---------------------------------------------------------------- frames


def frame_1a() -> Image.Image:
    img = dark_bg()
    header(img, "01 · THE PROBLEM", dark=True)
    paste_shot(img, Image.open(SRC / "hero.png"), 160, 112, width=1600, radius=20, border="#2A3A56")
    d = ImageDraw.Draw(img)
    stats = [("35", "seasons per district"), ("5", "semi-arid districts"), ("0", "APIs at runtime — data baked in"), ("1990–2024", "real ERA5 weather")]
    for i, (v, l) in enumerate(stats):
        x = 160 + i * 405
        stat_card(d, x, 876, 384, 94, v, l, dark=True, accent=TEAL if i < 3 else AMBER, value_size=30)
    caption(img, "When the rains fail, does the payout arrive?", dark=True)
    return img


def frame_1b() -> Image.Image:
    img = paper_bg()
    header(img, "01 · THE PROBLEM", dark=False)
    d = ImageDraw.Draw(img)
    kicker(img, "Computed live from 175 district-seasons", 80, 118, AMBER_D)
    d.text((80, 144), "The gap, in numbers.", font=font("display", 58), fill=TEXT)
    paste_shot(img, Image.open(SRC / "problem.png"), 100, 242, width=1720, radius=20, border="#DDD5C2")
    defs = [
        ("SEVERE YEAR", "Modelled yield loss of 20% or more in the soil-water model.", RED_D),
        ("MOSTLY MISSED", "Policy payout covers less than half of that modelled loss.", AMBER_D),
        ("NORMAL-RAIN FAILURE", "Severe loss despite rainfall at or above 85% of normal.", TEAL_D),
    ]
    for i, (t, body, col) in enumerate(defs):
        x = 100 + i * 580
        d.rounded_rectangle([x, 692, x + 8, 852], radius=4, fill=col)
        d.text((x + 26, 692), t, font=font("bold", 15), fill=col)
        para(d, (x + 26, 722), body, font("body", 21), TEXT, 500, 29)
    caption(img, "47 severe seasons · 15 mostly missed by a typical policy · 8 with ≥85% of normal rain.", dark=False)
    return img


def frame_2a() -> Image.Image:
    img = dark_bg()
    header(img, "02 · POLICY STUDIO · KOLAR", dark=True)
    paste_shot(img, Image.open(SRC / "studio.png"), 150, 108, width=1620, radius=18, border="#2A3A56")
    d = ImageDraw.Draw(img)
    chips = [("₹1,269", "indicative premium / season"), ("4 of 6", "severe years mostly missed"), ("67%", "of severe-year loss recovered")]
    for i, (v, l) in enumerate(chips):
        x = 150 + i * 548
        stat_card(d, x, 874, 520, 94, v, l, dark=True, accent=(RED if i == 1 else (TEAL if i == 2 else AMBER)), value_size=31)
    caption(img, "Kolar: the default policy mostly misses 4 of its 6 severe-loss seasons.", dark=True)
    return img


def frame_2b() -> Image.Image:
    img = paper_bg()
    header(img, "02 · THE X-RAY", dark=False)
    d = ImageDraw.Draw(img)
    kicker(img, "Each pair of bars is one season, 1990–2024", 80, 112, AMBER_D)
    d.text((80, 138), "Modelled loss vs payout, season by season.", font=font("display", 50), fill=TEXT)
    d.text((80, 204), "Amber = modelled loss.  Teal = what the policy pays.  Red = a severe year the policy mostly missed. Click any year to read its story.", font=font("body", 20), fill=MUTED)
    studio = Image.open(SRC / "studio.png").convert("RGB")
    crop = studio.crop((606, 290, 1464, 755))
    paste_shot(img, crop, 270, 248, width=1380, radius=18, border="#DDD5C2")
    caption(img, "Four red seasons in Kolar — each one a year the farmer needed help most.", dark=False)
    return img


def frame_3() -> Image.Image:
    img = dark_bg()
    header(img, "03 · ONE SEASON · KOLAR 2001", dark=True)
    d = ImageDraw.Draw(img)
    kicker(img, "Normal rain. Failed crop.", 84, 130, AMBER)
    d.text((84, 158), "The season total looked fine.", font=font("display", 48), fill=WHITE)
    d.text((84, 218), "The crop lived through timing.", font=font("display", 48), fill=AMBER)
    rows = [
        ("117%", "of normal seasonal rain — 615 mm", TEAL),
        ("₹0", "payout from a rainfall-total trigger", RED),
        ("25%", "modelled yield loss — ₹4,980/ha", AMBER),
    ]
    y = 318
    for v, l, col in rows:
        d.text((84, y), v, font=font("display", 68), fill=col)
        d.text((300, y + 24), l, font=font("semi", 25), fill="#E6EEF9")
        y += 104
    d.line([(84, 648), (900, 648)], fill=(255, 255, 255, 40), width=1)
    para(d, (84, 672), "A 14-day dry spell inside the flowering window pulled soil water down to 6 mm. Rain fell later — after flowering — and the seasonal total recovered. The crop never did.",
         font("body", 24), "#B9C7DE", 800, 35)
    para(d, (84, 824), "No claim form. No adjuster. A simple rainfall index paid nothing in the year a modelled quarter of the crop was lost.",
         font("italic", 21), MUTED_D, 800, 30)
    paste_shot(img, Image.open(SRC / "year2001.png"), 978, 112, height=880, radius=20, border="#2A3A56")
    caption(img, "Basis risk: the index measured rain. The farmer experienced timing.", dark=True)
    return img


def frame_4() -> Image.Image:
    img = dark_bg()
    header(img, "04 · NOT ONE UNLUCKY DISTRICT", dark=True)
    paste_shot(img, Image.open(SRC / "barmer.jpg"), 140, 106, width=1640, radius=18, border="#2A3A56")
    d = ImageDraw.Draw(img)
    chips = [("47 severe seasons", "across 5 districts, 1990–2024"), ("15 mostly missed", "under the default 80/50 policy"), ("8 normal-rain failures", "severe loss with ≥85% of normal rain")]
    for i, (v, l) in enumerate(chips):
        x = 140 + i * 554
        stat_card(d, x, 874, 526, 94, v, l, dark=True, accent=(AMBER if i == 0 else (RED if i == 1 else TEAL)), value_size=27)
    caption(img, "Barmer, Rajkot, Anantapur, Raichur: the same gap in different rainfall regimes.", dark=True)
    return img


def frame_5a() -> Image.Image:
    img = dark_bg(glow_teal=True, glow_amber=False)
    header(img, "05 · AUTO-DESIGN", dark=True)
    d = ImageDraw.Draw(img)
    paste_shot(img, Image.open(SRC / "autodesign.png"), 64, 150, width=1010, radius=22, border="#2A3A56")
    x = 1130
    kicker(img, "The data redesigns the trigger", x, 154, AMBER)
    big = font("display", 58)
    sym = font("symbol", 46)
    d.text((x, 186), "80 / 50", font=big, fill="#7E93B3")
    ax = x + d.textlength("80 / 50", font=big) + 18
    d.text((ax, 194), "→", font=sym, fill=AMBER)
    bx = ax + d.textlength("→", font=sym) + 18
    d.text((bx, 186), "85 / 40", font=big, fill=TEAL)
    d.text((x, 262), "trigger % of normal  /  exit % of normal", font=font("body", 19), fill=MUTED_D)
    d.line([(x, 310), (1840, 310)], fill=(255, 255, 255, 36), width=1)
    rows = [
        ("Severe years missed", "4 of 6", "2 of 6", TEAL),
        ("Indicative premium", "₹1,269", "₹1,565", WHITE),
        ("Mean basis gap", "8%", "7%", TEAL),
    ]
    y = 338
    rf = font("display", 40)
    rsym = font("symbol", 32)
    for label, left, right, rcol in rows:
        d.text((x, y), label.upper(), font=font("bold", 14), fill=MUTED_D)
        d.text((x, y + 22), left, font=rf, fill="#8FA3C0")
        ax = x + d.textlength(left, font=rf) + 20
        d.text((ax, y + 28), "→", font=rsym, fill=AMBER)
        bx = ax + d.textlength("→", font=rsym) + 20
        d.text((bx, y + 22), right, font=rf, fill=rcol)
        y += 102
    para(d, (x, 654), "The optimizer scores each trigger×exit design on mean payout gap plus a penalty for severe years missed, so cheap triggers can’t win by quietly missing disasters.",
         font("body", 21), "#B9C7DE", 700, 30)
    para(d, (x, 790), "What redesign cannot fix: timing losses like Kolar 2001 stay invisible to any seasonal-total trigger. That residual gap is why the daily soil-water view matters.",
         font("italic", 21), MUTED_D, 700, 30)
    caption(img, "Kolar: two fewer missed severe years, for a slightly higher — honestly priced — premium.", dark=True)
    return img


def frame_5b() -> Image.Image:
    img = paper_bg()
    header(img, "05 · AFTER APPLY · KOLAR", dark=False)
    d = ImageDraw.Draw(img)
    kicker(img, "Same 35 seasons, re-priced", 80, 120, AMBER_D)
    d.text((80, 148), "Two fewer missed", font=font("display", 50), fill=TEXT)
    d.text((80, 206), "severe years.", font=font("display", 50), fill=TEXT)
    blocks = [
        ("2 of 6", "severe years mostly missed — down from 4 of 6", RED_D),
        ("₹1,565", "indicative premium / season — up from ₹1,269", TEAL_D),
        ("19%", "of payout money lands in near-lossless years", AMBER_D),
    ]
    y = 318
    for v, l, col in blocks:
        d.text((80, y), v, font=font("display", 48), fill=col)
        para(d, (80, y + 58), l, font("body", 20), TEXT, 380, 27)
        y += 150
    para(d, (80, 790), "Still red: 2002 and one other severe season remain under-covered. The X-ray keeps the residual risk in plain sight.",
         font("italic", 20), MUTED, 450, 29)
    after = Image.open(SRC / "after-kpis.jpg").convert("RGB")
    crop = after.crop((610, 238, 1460, 535))
    paste_shot(img, crop, 590, 160, width=1220, radius=18, border="#DDD5C2")
    # Callout under the KPI crop: what the redesign cannot fix.
    d.rounded_rectangle([590, 618, 1810, 732], radius=18, fill="#FFF7E6", outline="#F2B04E", width=2)
    d.text((616, 634), "WHAT NO SEASONAL TRIGGER CAN SEE", font=font("bold", 14), fill=AMBER_D)
    para(d, (616, 662), "Kolar 2001: 117% of normal rain, a 14-day flowering dry spell, ₹0 payout and a 25% modelled loss. Timing losses remain in red.", font("body", 21), TEXT, 1170, 29)
    d.text((590, 760), "After applying 85 / 40:", font=font("bold", 18), fill=TEXT)
    para(d, (590, 792), "Severe misses fall from 4 of 6 to 2 of 6. The indicative premium rises from ₹1,269 to ₹1,565 per season. Mean absolute basis gap improves from 8% to 7% of sum insured.", font("body", 20), MUTED, 660, 28)
    para(d, (1290, 792), "Payouts in near-lossless years rise to 19% of all payout money — the price of a higher trigger.", font("body", 20), MUTED, 510, 28)
    caption(img, "Kolar after auto-design: severe misses halve, premium rises 23%, and timing risk stays visible.", dark=False)
    return img


def frame_6a() -> Image.Image:
    img = dark_bg(glow_teal=True, glow_amber=True)
    header(img, "06 · METHOD & LIMITS", dark=True)
    d = ImageDraw.Draw(img)
    kicker(img, "No black box", 80, 122, AMBER)
    d.text((80, 150), "Transparent model.", font=font("display", 54), fill=WHITE)
    d.text((80, 212), "Honest limits.", font=font("display", 54), fill=TEAL)
    bullets = [
        ("Real weather, baked in", "Open-Meteo / ERA5-Land daily rainfall + FAO ET₀, 1990–2024. 35 seasons × 5 districts, reproducible from one script."),
        ("FAO-style soil-water bucket", "Crop demand and water stress day by day; stage-weighted water satisfaction → illustrative yield-loss proxy."),
        ("Policy math in plain sight", "Payout rule, severe-year and missed-year definitions, and the optimizer score are printed in the app and the repo."),
    ]
    y = 312
    for head, body in bullets:
        d.ellipse([82, y + 9, 96, y + 23], fill=TEAL)
        d.text((112, y), head, font=font("bold", 23), fill=WHITE)
        y = para(d, (112, y + 32), body, font("body", 19), "#B9C7DE", 730, 27) + 22
    d.rounded_rectangle([80, 804, 920, 944], radius=18, fill=hex_rgba("#F2B04E", 22), outline=hex_rgba("#F2B04E", 120), width=2)
    d.text((102, 820), "What it is not", font=font("bold", 18), fill=AMBER)
    para(d, (102, 850), "Modelled loss is a transparent water-balance proxy, not measured farm yield. Gridded reanalysis is not a farm rain gauge. Educational stress test — not insurance advice.",
         font("body", 18), "#F5E6C8", 800, 25)
    paste_shot(img, Image.open(SRC / "method.png"), 982, 108, height=880, radius=18, border="#2A3A56")
    caption(img, "Every number comes from equations on the page, run on real weather.", dark=True)
    return img


def frame_6b() -> Image.Image:
    img = dark_bg(glow_teal=True, glow_amber=True)
    header(img, "", dark=True)
    d = ImageDraw.Draw(img)
    cx = W // 2
    def center(text: str, y: int, f, fill: str) -> None:
        tw = d.textlength(text, font=f)
        d.text((cx - tw / 2, y), text, font=f, fill=fill)

    center("DEV WINTER OF CREATIVITY  ·  FINANCIAL TECHNOLOGY & ECONOMICS", 196, font("bold", 17), AMBER)
    # wordmark
    f = font("display", 126)
    w1 = d.textlength("Payout", font=f)
    w2 = d.textlength("Gap", font=f)
    total = w1 + w2
    d.text((cx - total / 2, 236), "Payout", font=f, fill=WHITE)
    d.text((cx - total / 2 + w1, 236), "Gap", font=f, fill=TEAL)
    center("When the rains fail, does the payout arrive?", 412, font("display_i", 40), "#E6EEF9")
    # URL pill
    url = "adityamtl.github.io/payout-gap"
    uf = font("monob", 26)
    uw = d.textlength(url, font=uf)
    d.rounded_rectangle([cx - uw / 2 - 30, 506, cx + uw / 2 + 30, 568], radius=31, fill=TEAL)
    d.text((cx - uw / 2, 520), url, font=uf, fill=INK)
    # stat row
    stats = [("35", "seasons per district"), ("5", "semi-arid districts"), ("175", "district-seasons X-rayed"), ("16", "unit tests on the model")]
    for i, (v, l) in enumerate(stats):
        x = 240 + i * 370
        stat_card(d, x, 648, 340, 112, v, l, dark=True, accent=AMBER if i == 3 else TEAL, value_size=38)
    center("Real ERA5 data  ·  Transparent FAO-style model  ·  Open source  ·  No runtime APIs", 826, font("body", 22), MUTED_D)
    center("Check the gap before the season starts.", 900, font("display_i", 36), WHITE)
    d.line([(64, 992), (W - 64, 992)], fill=(255, 255, 255, 28), width=1)
    center("Built by Aditya Mittal  ·  github.com/Adityamtl/payout-gap", 1012, font("body", 19), MUTED_D)
    return img


# ---------------------------------------------------------------- assemble

def audio_duration(path: Path) -> float:
    out = subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", str(path)
    ])
    return float(json.loads(out)["format"]["duration"])


def run(cmd: list[str]) -> None:
    print("$", " ".join(cmd[:8]), "…" if len(cmd) > 8 else "")
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)


def main() -> None:
    FRAMES.mkdir(parents=True, exist_ok=True)
    SHOTS.mkdir(parents=True, exist_ok=True)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    d = [audio_duration(NARR / f"seg{i}.mp3") for i in range(1, 7)]
    print("audio durations:", [round(x, 2) for x in d], "sum", round(sum(d), 2))
    tail = 4.0
    # (name, frame builder, duration)
    plan: list[tuple[str, callable, float]] = [
        ("01a_hero", frame_1a, d[0] * 0.50),
        ("01b_numbers", frame_1b, d[0] * 0.50),
        ("02a_studio", frame_2a, d[1] * 0.46),
        ("02b_xray", frame_2b, d[1] * 0.54),
        ("03_year2001", frame_3, d[2]),
        ("04_barmer", frame_4, d[3]),
        ("05a_autodesign", frame_5a, d[4] * 0.48),
        ("05b_after", frame_5b, d[4] * 0.52),
        ("06a_method", frame_6a, 13.5),
        ("06b_close", frame_6b, d[5] - 13.5 + tail),
    ]
    builders = {name: fn for name, fn, _ in plan}
    for name, _, dur in plan:
        p = FRAMES / f"{name}.png"
        builders[name]().convert("RGB").save(p)
        print("frame", name, f"{dur:.2f}s")

    # Build per-shot clips with gentle zoom on the full composed slide.
    entries = []
    for name, _, dur in plan:
        frames = max(1, round(dur * FPS))
        inc = 0.036 / frames
        out = SHOTS / f"{name}.mp4"
        vf = (
            "scale=3840:2160,"
            f"zoompan=z='min(zoom+{inc:.6f},1.036)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'"
            f":d={frames}:s=1920x1080:fps={FPS},format=yuv420p"
        )
        run([
            "ffmpeg", "-y", "-v", "error", "-i", str(FRAMES / f"{name}.png"),
            "-vf", vf, "-frames:v", str(frames),
            "-c:v", "libx264", "-preset", "medium", "-crf", "21", "-pix_fmt", "yuv420p", str(out),
        ])
        entries.append(f"file '{out.as_posix()}'")
    concat_txt = SHOTS / "concat.txt"
    concat_txt.write_text("\n".join(entries), encoding="utf-8")
    video_only = SHOTS / "video-only.mp4"
    run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(concat_txt), "-c", "copy", str(video_only)])

    # Audio: concatenate the six narration segments + 4s tail silence.
    audio_wav = SHOTS / "narration.wav"
    cmd = ["ffmpeg", "-y", "-v", "error"]
    for i in range(1, 7):
        cmd += ["-i", str(NARR / f"seg{i}.mp3")]
    cmd += ["-f", "lavfi", "-t", str(tail), "-i", "anullsrc=r=24000:cl=mono"]
    cmd += [
        "-filter_complex", "[0:a][1:a][2:a][3:a][4:a][5:a][6:a]concat=n=7:v=0:a=1[a]",
        "-map", "[a]", "-ar", "44100", "-ac", "2", str(audio_wav),
    ]
    run(cmd)

    run([
        "ffmpeg", "-y", "-v", "error", "-i", str(video_only), "-i", str(audio_wav),
        "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", str(OUT),
    ])
    size_mb = OUT.stat().st_size / (1024 * 1024)
    vdur = subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(OUT)]).decode().strip()
    print(f"wrote {OUT} ({size_mb:.1f} MB, {float(vdur):.1f}s)")


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as e:
        sys.stderr.write(e.stderr.decode(errors="replace"))
        raise
