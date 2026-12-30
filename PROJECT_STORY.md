# Payout Gap — Devpost "Project Story" copy

Paste the section below into Devpost's **About the project** field.

## Inspiration

Parametric climate insurance is usually pitched as a simple fix: when the rains fail, a payout arrives automatically — no claim forms, no loss adjusters. But the index pays on a rainfall number, not on the harvest. A season can receive near-normal total rain and still fail because the rain arrived at the wrong time. That mismatch has a name — basis risk — and it is where trust in index insurance is won or lost.

We wanted to make basis risk visible. Not as an aggregate statistic buried in an actuarial deck, but season by season, in plain language, with every formula in the open. Payout Gap is the tool we wished a cooperative, NGO or agriculture student could open before enrolling a single farmer.

## What it does

Payout Gap X-rays rainfall-index crop insurance for five rainfed Indian districts — Anantapur (groundnut), Barmer (bajra), Kolar (ragi), Rajkot (groundnut) and Raichur (pigeon pea) — across 35 real Kharif seasons each (1990–2024).

- **Rain print:** a live 35-season history shows each year's rainfall as a percentage of its 1990–2014 normal, with the user's trigger overlaid. Severe-loss years that sit above the trigger are outlined in red: rain fell, the crop still failed.
- **Policy Studio:** sliders for trigger (when payouts start), exit (full payout level) and sum insured re-price every season instantly. Five live metrics track the indicative premium, severe years mostly missed, severe loss recovered, false alarms and mean basis gap.
- **The X-ray:** all 35 seasons as paired bars — modelled crop loss against policy payout. Click any year and a data-driven verdict explains what happened, alongside rain, dry-spell and soil-water facts plus a daily trace of rain, soil moisture, crop demand and the flowering window.
- **Auto-design:** a grid search over 81 trigger × exit designs keeps the one with the lowest mean basis gap plus a penalty for severe years missed, then shows the trade-off against the current policy and applies it in one click.
- **Take it away:** download a Markdown stress-test brief or print a one-page policy card, with methods, assumptions and limits documented in the app.

Across the five districts under a default 80/50 policy, the model flags **47 severe seasons out of 175**; a typical rainfall trigger mostly misses **15** of them, and **8** severe seasons had total rainfall of at least 85% of normal. Kolar 2001 is the clearest story: 615 mm of rain (117% of normal), a 14-day dry spell inside flowering, a 25% modelled loss and **₹0 payout**. The auto-designer improves Kolar's default 80/50 design to 85/40, cutting severe years mostly missed from 4 of 6 to 2 of 6 (premium ₹1,269 → ₹1,565/ha, mean gap 8% → 7%). It also shows the limit honestly: no seasonal-total trigger can see a flowering dry spell under normal rain.

## How we built it

**Data.** A reproducible Node pipeline (`scripts/fetch-data.mjs`) pulls Open-Meteo's historical archive (ERA5-Land reanalysis): daily precipitation and FAO reference evapotranspiration for 1990–2024, at one coordinate per district. Seasons are baked once into a ~170 KB JSON file, so the site makes zero API calls at runtime and works offline after loading. No number is hard-coded in the UI.

**Model.** `src/lib/model.ts` is a pure, tested TypeScript module. A daily soil-water bucket (capacity = total available water) tracks moisture through a 100-day Kharif window from 15 June, with 80% effective rainfall and an FAO-56-style crop coefficient. A stage-weighted Water Satisfaction Index, with flowering weighted most heavily, feeds an FAO-33 relative yield normalised to the district's median season, plus a penalty for long dry spells at flowering. Payout is linear between trigger and exit; indicative premium is mean historical payout with a 20% loading. **16 Vitest unit tests** cover the water balance, yields, payouts, metrics and optimizer.

**Product.** React 19, TypeScript and Vite, with hand-rolled SVG charts (no chart library) and a custom CSS design system built around a warm paper palette, tabular numerals and one signal colour. The final UI went through a deliberate redesign: one cohesive palette, line icons, aligned full-width bands, no dark blocks mid-page, and a clearer auto-design flow where applying terms keeps the comparison on screen.

**Video and assets.** A 3:10 narrated walkthrough was produced from live-site captures with a scripted narration, Pillow and ffmpeg; social card and 3:2 thumbnail were composed from the same palette.

## Challenges we ran into

- **Turning rainfall into a believable loss proxy without pretending it is yield.** Real farm losses depend on sowing date, soil depth, pests and management. We kept the agronomy simple, FAO-style and documented, calibrated yield to each district's median season, and wrote the limitations prominently rather than presenting false precision.
- **Picking districts where basis risk actually shows up.** Earlier exploration found wet districts with almost no severe seasons under the model. We chose five semi-arid districts where both rainfall deficits and timing failures produce meaningful, contrasting stories.
- **Stopping the optimizer from gaming the average.** A pure mean-gap objective picked cheap triggers that looked fine on average while missing disasters. We changed the objective to mean absolute basis gap plus 0.10 × the share of severe years missed, and documented the formula in the app and code.
- **Making uncertainty legible.** A single "trigger" number is easy to read and easy to misread. Overlaying the trigger on the rain print, labelling "mostly missed" with an explicit threshold, and explaining each year in a sentence made the trade-off concrete.
- **Interaction details.** A "Re-run" button after applying the optimum did nothing visible because the search is deterministic. We replaced it with a completion status and a live "this is now your policy" state, so no button is ever a dead end.

## What we learned

- Basis risk is a timing problem as much as a rainfall problem. The most persuasive examples are not the driest years, but the years with near-normal rain and a failed crop.
- Optimisation is a policy choice, not a technical one. Which design is "best" depends on how much weight you put on missing a disaster versus paying more premium in normal years; the tool's job is to make that choice explicit.
- Transparency is a feature. Showing the payout rule verbatim, naming the data source and writing down what the model is not made the project stronger than a polished black box would have been.

## What's next

The current model is an educational proxy, not an actuarial product. Next steps: validate against real crop-cut yields and farm-level rain gauges; add more districts, Rabi seasons and other indices such as soil moisture, satellite vegetation and heat stress; add sensitivity controls for soil and crop parameters; explore hybrid or audited indices for timing risk; add Hindi and regional-language interfaces; and pilot the Policy Studio with a cooperative or extension officer.

## Built with

React 19, TypeScript, Vite, custom SVG, CSS, Node.js, Open-Meteo API, ERA5-Land, Vitest, GitHub Pages, Python, Pillow, FFmpeg, edge-tts.

## Data, attribution and AI disclosure

- **Weather data:** Open-Meteo historical archive (ERA5-Land reanalysis, Copernicus Climate Change Service), 1990–2024. Attribution: "Weather data: Open-Meteo / ERA5-Land (Copernicus)".
- **Method references:** FAO-56 crop evapotranspiration and FAO-33 yield response, simplified and coded from scratch. This is not an official FAO product; no crop-yield data was downloaded or fabricated.
- **Original work:** concept, product design, model, UI, copy and tests were created for this project in a new repository (`Adityamtl/payout-gap`).
- **Libraries and tools:** React, Vite, TypeScript, Vitest, Pillow, ffmpeg, edge-tts; Geist and JetBrains Mono via Google Fonts. No proprietary templates.
- **AI assistance:** AI coding assistants helped write code, tests, documentation and scripts; the video narration is synthetic speech generated from the script in the repo. All numbers in the app are computed by the tested model from the ERA5 dataset.
- **Disclaimer:** Payout Gap is an educational stress-test tool, not insurance advice, a premium quote or a rate filing. Modelled loss is a transparent water-balance proxy, not measured farm yield, and historical backtests do not guarantee future payouts.
