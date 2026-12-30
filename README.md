# Payout Gap — An X-ray for Climate Insurance

**When the rains fail, does the payout arrive?**

Climate (index) insurance promises to pay farmers when weather turns — no claim forms, no loss adjusters.
But many policies pay on a *rainfall number*, not on the harvest. In the years that mismatch hurts most,
it has a name: **basis risk**. Payout Gap X-rays 35 real seasons for a district, shows exactly which bad
years a rainfall policy would miss — then redesigns the trigger before the season starts.

- **Live demo:** https://adityamtl.github.io/payout-gap/
- **Demo video (3:10, 1080p, narrated):** https://youtu.be/7Vu1Mt6JNOo (unlisted) · also in [`demo/payout-gap-demo.mp4`](demo/payout-gap-demo.mp4)
- **Repository:** https://github.com/Adityamtl/payout-gap
- **Built for:** Dev Winter of Creativity (Financial Technology & Economics; also Sustainability + Data Science)
- **Data:** real ERA5-Land weather, 1990–2024, five semi-arid rainfed Indian districts — baked into the site, zero runtime APIs.

<p align="center">
  <img src="screenshots/02-studio-xray.png" alt="Payout Gap Policy Studio: Kolar's 35 seasons of modelled loss vs policy payout" width="820" />
</p>

| Hero & live rain print | Kolar's worst missed year (2002) | Auto-designer |
|---|---|---|
| ![Hero](screenshots/01-hero.png) | ![Kolar 2002 verdict](screenshots/03-year-verdict.png) | ![Auto-designer](screenshots/04-autodesign.png) |

More captures in `screenshots/`: `05-kolar-2001.png` (near-normal rain, ₹0 payout, 25% modelled loss + daily soil-water chart) and `06-barmer.png` (the same gap in the Thar desert).

## The problem, in numbers (computed from the app's own dataset)

- **47 of 175** district-seasons (5 districts × 35 years) are *severe* — modelled yield loss ≥ 20%.
- Under a typical default policy (pays below 80% of normal rain, full payout at 50%), **15 of those 47**
  severe seasons recover less than half their modelled loss.
- In **8 severe seasons, total rainfall was at least 85% of normal** — a seasonal-total trigger pays little
  or nothing while the crop fails on timing (e.g. a long dry spell at flowering).

Example — Kolar, 2002: 434 mm of rain (83% of normal), yet a 21-day dry spell at flowering drove soil
water to ~4 mm and modelled loss to 41% (₹8,100/ha). The default policy paid **₹0**.

## What it does

1. **Rain print** — 35 seasons of Kharif rainfall (% of normal) for the selected district, with your live trigger overlaid.
2. **Policy Studio** — pick a district (Anantapur groundnut, Barmer bajra, Kolar ragi, Rajkot groundnut,
   Raichur pigeon pea), slide **trigger**, **exit** and **sum insured**, and all 35 seasons re-price instantly.
3. **The X-ray** — modelled loss vs payout for every season, 1990–2024. Severe years the policy mostly
   misses are flagged red. Click any year for its story.
4. **Season deep-dive** — daily rainfall bars, soil-water line, crop demand and the flowering window, with a
   data-driven verdict ("plenty of rain on paper, failure in the field", false alarms, well-paid years…).
5. **Auto-designer** — grid-searches trigger×exit against all 35 seasons, minimising
   `mean |payout − loss| + 0.10 × share of severe years missed`, and shows before/after (premium, misses, gap).
6. **Stress-test outputs** — download a markdown brief or print a one-page policy card (PDF) for the current design.

Key metrics throughout: indicative premium (mean historical payout × 1.20 loading), severe years missed,
share of severe-year loss recovered, false-alarm share, and mean absolute basis gap.

## Try it in 60 seconds

1. Open the live demo — Kolar is preselected, with its worst-gap year (2002) already open.
2. Read the 2002 verdict, then look at its daily chart: normal-ish rain total, soil water near zero at flowering.
3. Drag the **trigger** slider up/down and watch the X-ray, KPIs and hero rain-print update.
4. Click **⚡ Auto-design for Kolar** → trigger 85% / exit 40%, severe misses **4 → 2**, premium ₹1,269 → ₹1,565/ha.
5. Download the stress-test brief or print the policy card.

## Demo video (3:10)

▶ **Watch:** https://youtu.be/7Vu1Mt6JNOo (unlisted) · [`demo/payout-gap-demo.mp4`](demo/payout-gap-demo.mp4) (39.6 MB, in-repo copy)

The video is a narrated walkthrough built entirely from captures of the live site plus real numbers computed by the app. It walks through: the problem → the 35-season X-ray → Kolar 2001 ("117% of normal rain, ₹0 payout, 25% modelled loss") → the same gap across districts (47 severe / 15 mostly missed / 8 normal-rain failures) → auto-design (Kolar 85/40: misses 4→2, premium ₹1,269→₹1,565) → method and limits.

- Script and shot list: [`VIDEO_SCRIPT.md`](VIDEO_SCRIPT.md)
- Rebuild: `python scripts/make-narration.py && python scripts/build_video.py` (needs `edge-tts`, `ffmpeg`, `Pillow`; captures in `video/src/`).
- Narration is synthetic (edge-tts, `en-US-ChristopherNeural`), generated from the script in this repo; no voice cloning or third-party music.

## Run locally

```bash
npm install
npm run dev        # dev server
npm run build      # production build to dist/
npm run preview    # preview the production build
npm test           # 16 unit tests (vitest) for the model library
npm run data       # regenerate src/data/districts.json from Open-Meteo (needs network)
npx gh-pages -d dist   # deploy dist/ to GitHub Pages (gh-pages branch)
```

## How the data is made

`scripts/fetch-data.mjs` fetches daily precipitation + FAO reference evapotranspiration (ET₀) from the
Open-Meteo historical archive (ERA5-Land reanalysis) for 1990–2024 (Jun–Oct, Asia/Kolkata), runs the
soil-water model, and writes a compact baked dataset (`src/data/districts.json`, ~170 KB). The deployed
site therefore needs no API keys and works offline.

Per district: seasonal rain, % of the 1990–2014 normal (mean Jun–Oct rain), stage-weighted Water
Satisfaction Index (WSI), longest reproductive-stage dry spell, and the yield-factor loss proxy.

| District | Crop | Normal rain | Soil bucket (TAW) | Ky |
|---|---|---|---|---|
| Anantapur, AP | Groundnut | 430 mm | 90 mm | 1.0 |
| Barmer, RJ | Bajra | 238 mm | 70 mm | 1.0 |
| Kolar, KA | Ragi | 524 mm | 90 mm | 1.0 |
| Rajkot, GJ | Groundnut | 616 mm | 90 mm | 1.0 |
| Raichur, KA | Pigeon pea | 618 mm | 90 mm | 1.0 |

## Model in brief

Pure, unit-tested functions live in `src/lib/model.ts` (the data script mirrors them):

- **Soil-water bucket (FAO-56 style):** 100-day window from 15 June; bucket capacity = TAW, starts half
  full; 80% of rain is effective; crop demand = ET₀ × Kc (0.4 → 1.0 → 0.6 curve); stress coefficient Ks
  declines linearly below half-full soil.
- **Loss proxy:** stage-weighted WSI (flowering weighted 1.4×) → FAO-33 relative yield
  `1 − Ky·(1 − WSI)`, normalised so the district's median season = 1.0, then penalised by
  `clip((drySpell − 14) × 0.01, 0, 0.30)` for long flowering dry spells. Yield factor ∈ [0.05, 1].
- **Policy:** `payout = sum insured × clip((trigger − rain%) / (trigger − exit), 0, 1)`.
- **Basis risk:** severe = loss ≥ 20%; missed = payout < 50% of modelled loss; gap = |payout − loss|.
- **Optimizer:** trigger 55–105% × exit grid, minimising `meanAbsGap + 0.10 × severeMissRate`
  (tie-break: lower premium). The penalty stops the search from "improving" average gap by missing
  more disasters with a cheap narrow trigger.

## Honest limits

- Modelled loss is an **illustrative water-balance proxy**, not measured farm yield. Real losses also
  depend on sowing dates, seed/variety, pests, soil depth and management, simplified here to published
  FAO-style coefficients. Normalising to each district's median season makes districts comparable in
  *relative* terms; it is not a calibrated yield model for any specific block.
- ERA5-Land is a ~9 km reanalysis grid, not a farm rain gauge — that measurement gap is itself part of
  basis risk in real products.
- A 35-season backtest describes the past climate; it does not guarantee future payouts.
- Premiums shown are indicative (historical mean payout + 20% loading) for education and comparison —
  **not insurance advice, quotes, or rate filings**.

## Tech stack

React 19 + TypeScript + Vite, hand-rolled SVG charts, custom CSS. No backend, no accounts, no tracking.
Deployed on GitHub Pages (`gh-pages` branch, relative asset paths).

## Repository layout

```
payout-gap/
├── index.html                 # entry + meta / Open Graph
├── scripts/
│   ├── fetch-data.mjs         # reproducible ERA5 → districts.json pipeline
│   ├── make-narration.py      # demo video narration (edge-tts)
│   ├── build_video.py         # composed 1080p walkthrough from live-site captures
│   └── make_og.py             # social preview card (public/og.jpg)
├── src/
│   ├── App.tsx                # studio, X-ray, verdicts, auto-designer, brief/print
│   ├── components/charts.tsx  # RainPrint, XrayChart, YearChart (SVG)
│   ├── lib/model.ts           # water balance, payout, metrics, optimizer (pure)
│   ├── lib/model.test.ts      # 16 unit tests
│   ├── lib/data.ts            # typed loader over the baked dataset
│   └── data/districts.json    # GENERATED baked dataset (npm run data)
├── public/og.jpg              # 1200×630 social card
├── demo/payout-gap-demo.mp4   # 3:10 narrated walkthrough (39.6 MB)
├── video/                     # local build intermediates (git-ignored)
├── screenshots/               # submission screenshots
├── VIDEO_SCRIPT.md            # shot list + narration
└── SUBMISSION.md              # ready-to-paste hackathon submission packet
```

## Disclosure & credits

- Weather data: Open-Meteo historical archive / ERA5-Land (Copernicus Climate Change Service), CC BY 4.0.
  Attribution shows in-app and in the generated dataset (`source` per district).
- Methods adapted from FAO-56 (crop evapotranspiration) and FAO-33 (yield response), simplified and
  documented above — this is an educational stress-test tool, not an official FAO product.
- AI coding assistance was used during development (code, tests, copy drafting); the author directed the
  concept, data choices and review. No insurance, agronomy or climate data was fabricated: every number
  in the app is computed from the cited ERA5 dataset by the tested model code.
