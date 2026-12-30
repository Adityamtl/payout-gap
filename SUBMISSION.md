# Payout Gap — Dev Winter of Creativity submission packet

Everything below is ready to paste into the hackathon submission form.

## Quick fields

- **Project title (43/60 chars):** Payout Gap — An X-ray for Climate Insurance
- **Elevator pitch (157/200 chars):** Climate insurance pays on rainfall, not harvests. See the bad years a policy misses across 35 real seasons — then redesign the trigger before farmers enroll.
- **Tagline:** When the rains fail, does the payout arrive?
- **Devpost thumbnail (3:2, 1200×800, JPG):** `screenshots/devpost-thumbnail.jpg`
- **Primary domain/category:** Financial Technology & Economics
- **Secondary domains:** Sustainability & Environmental Innovation; Data Science & Research; Social Impact & Public Innovation
- **Live demo:** https://adityamtl.github.io/payout-gap/
- **Source code:** https://github.com/Adityamtl/payout-gap
- **Demo video (3:10, 1080p, narrated):** https://youtu.be/7Vu1Mt6JNOo (unlisted) · in-repo copy: https://github.com/Adityamtl/payout-gap/blob/main/demo/payout-gap-demo.mp4
- **Screenshots:** `screenshots/01-hero.png` … `screenshots/06-barmer.png` (also embedded in the README)
- **Tech:** React 19, TypeScript, Vite, hand-rolled SVG charts, custom CSS, Node data pipeline, Vitest, Python/Pillow/ffmpeg for the walkthrough video. No backend, no accounts, no tracking, no runtime APIs.
- **About the project (paste-ready Markdown):** see `PROJECT_STORY.md`.
- **Built with tags:** React 19, TypeScript, Vite, custom SVG, CSS, Node.js, Open-Meteo API, ERA5-Land, Vitest, GitHub Pages, Python, Pillow, FFmpeg, edge-tts.
- **"Try it out" links:** live demo `https://adityamtl.github.io/payout-gap/` and source `https://github.com/Adityamtl/payout-gap`.
- **Image gallery (upload up to 15):** `screenshots/01-hero.png`, `02-studio-xray.png`, `03-year-verdict.png`, `04-autodesign.png`, `05-kolar-2001.png`, `06-barmer.jpg`, `devpost-thumbnail.jpg`.
- **Video demo link:** `https://youtu.be/7Vu1Mt6JNOo`.

## 30-word pitch

Payout Gap X-rays rainfall-index climate insurance against 35 years of real weather and a transparent crop-water model — showing the bad years a policy misses, then auto-designing a trigger that closes the gap.

## 100-word blurb

Climate insurance can pay farmers automatically when the rains fail — but many policies pay on a seasonal rainfall number, not on the harvest. When rain arrives at the wrong time (a dry spell at flowering under a near-normal total), the index pays nothing while the crop fails. Payout Gap makes that **basis risk** visible for five semi-arid Indian districts using 35 seasons (1990–2024) of real ERA5-Land weather, a transparent FAO-style soil-water model, and a plain-language Policy Studio. Users stress-test a trigger/exit/sum-insured design, click any year to see why it paid or missed, and run an auto-designer that trades premium for fewer missed disasters. Educational, open, and honest about its limits.

## Full project description

### 1. Project title and selected domain
**Payout Gap — An X-ray for Climate Insurance.** Primary: **Financial Technology & Economics**. Secondary: Sustainability & Environmental Innovation, Data Science & Research, Social Impact & Public Innovation.

### 2. Problem or opportunity
Index-based climate insurance is one of the most promising tools for getting money to smallholder farmers quickly after weather shocks: payouts depend on a measured index (here, seasonal rainfall) rather than a slow, costly loss assessment. Its known weakness is **basis risk** — the mismatch between what the index pays and what a farmer actually loses. A season can receive near-normal total rain yet still fail if a dry spell lands during flowering. A rainfall-total policy then pays ₹0 in a year the crop fails. Repeated experiences like this destroy trust and adoption. The opportunity is to let cooperatives, NGOs, insurers and students **stress-test index designs against real history before a single farmer enrols** — and to make the trade-offs visible in plain language.

### 3. Motivation
Parametric insurance is often presented as a simple, magical fix ("automatic payouts, no claim forms"). The harder and more important question is: *will it actually pay in the years that matter?* Designing for basis risk is usually locked inside actuarial models and specialist tools. We wanted a public, transparent, data-rich X-ray that any co-op board, agriculture extension officer, journalism student or policy designer can use — and a concrete demo of how a better trigger changes outcomes across 35 real seasons.

### 4. Intended users / target audience
- Farmer producer organisations, cooperatives and rural NGOs evaluating or explaining an index-insurance product.
- Insurers, reinsurers, agri-fintechs and policymakers who want a fast, explainable first-pass stress test.
- Students, educators and journalists who need an intuitive, evidence-based way to understand basis risk and climate adaptation.
- Anyone exploring climate finance tools: the app runs entirely in the browser with no login, no tracking and no runtime API calls.

### 5. Proposed solution and key objectives
Payout Gap is a browser-based **basis-risk X-ray and policy design lab** for rainfall-index crop insurance:
1. Start from **real weather** (Open-Meteo historical archive / ERA5-Land daily rainfall and FAO reference evapotranspiration, 1990–2024) for five semi-arid rainfed districts — Anantapur (groundnut), Barmer (bajra), Kolar (ragi), Rajkot (groundnut), Raichur (pigeon pea).
2. Convert weather into an **illustrative loss proxy** with a transparent daily soil-water balance (FAO-56 style crop coefficients, FAO-33 yield response, reproductive dry-spell penalty).
3. Replay a **rainfall-index policy** against all 35 seasons and expose the gap: modelled loss vs payout, year by year.
4. Let the user **redesign the policy** (trigger, exit, sum insured) and **auto-search** trigger×exit combinations to reduce missed severe years and average gap.
5. Keep every formula and limitation **in plain sight**.

Objectives: make basis risk concrete and visible; make the premium–protection trade-off explicit; deliver a complete, deployable, tested prototype within the hackathon; and be honest about what the model can and cannot claim.

### 6. Major features and functionality
- **Hero rain print:** live 35-season rainfall chart for the selected district as % of its 1990–2014 normal, with the user's trigger overlaid; severe-loss years hidden by the trigger are outlined in red.
- **Policy Studio:** district selector with crop/soil context; trigger slider (when payouts start), exit slider (full payout threshold), sum-insured slider; payout formula displayed verbatim; instant recomputation.
- **The X-ray:** 35-season paired-bar chart of modelled loss (amber) vs policy payout (teal); severe years mostly missed highlighted in red; click any year or use the season selector.
- **Live KPIs:** indicative premium (mean historical payout × 1.20 loading), severe-loss years mostly missed (payout < 50% of modelled loss), share of severe-year modelled loss recovered, share of payout money landing in near-lossless years, mean absolute basis gap.
- **Season deep-dive:** data-driven verdict, eight fact tiles (rain, % of normal, modelled loss, payout, dry spell at flowering, lowest soil water, water satisfaction index, uncovered gap), and a daily chart of rain bars, soil-water line, crop demand and the flowering window.
- **Auto-designer:** grid search over trigger (55–105%) × exit pairs, minimising `mean absolute basis gap + 0.10 × share of severe years missed` (documented in `optimizerScore`); shows before/after premium, missed severe years and gap; one click applies the result.
- **Outputs:** downloadable markdown stress-test brief and a print-ready one-page policy card (PDF via browser print).
- **Method & limits:** full model explanation, assumptions table per district, and an explicit "what this tool is — and is not" section.
- **Accessibility & polish:** responsive layout, keyboard-operable controls, ARIA labels/live regions, high contrast, reduced visual noise; works offline after load with all data baked in.

### 7. Technologies, tools, frameworks and methodologies
- **Frontend:** React 19 + TypeScript + Vite; custom SVG charts (no chart library); bespoke CSS design system (Fraunces/Inter/JetBrains Mono).
- **Model:** pure TypeScript module (`src/lib/model.ts`) — daily soil-water bucket, crop coefficient curve, stage-weighted Water Satisfaction Index, FAO-33 relative yield normalised to the district median, reproductive dry-spell penalty, linear trigger–exit payout, basis-risk metrics, grid-search optimizer; 16 Vitest unit tests.
- **Data:** Node pipeline (`scripts/fetch-data.mjs`) fetches Open-Meteo ERA5-Land daily precipitation + FAO ET₀ (1990–2024), computes seasons and writes a ~170 KB baked JSON; the app never calls an API at runtime.
- **Deliverables:** GitHub Pages deployment, README, screenshots, 3:10 narrated walkthrough MP4 generated from live-site captures with a scripted voiceover and ffmpeg edit.
- **Methodology:** transparent FAO-56/FAO-33-style agronomy, explicit normalisation, documented optimizer objective, sensitivity notes, and stated limitations rather than black-box precision.

### 8. How the project differs from existing approaches
- Generic parametric-insurance hackathon projects typically pitch a storefront or claims portal for one product. Payout Gap is **not selling insurance** — it is an **X-ray for the index itself**, designed around the core failure mode (basis risk) and the design decision (trigger/exit) that creates it.
- Specialist tools exist for catastrophe-risk modelling (e.g., Oasis Risk Explorer) and agentic or pricing engines (e.g., Veranico) aimed at analysts/insurers. Payout Gap is a **plain-language, no-login, fully client-side lab** for co-ops, NGOs, students and policymakers: it visualises individual missed seasons, explains each year in a sentence, and lets anyone run the trade-off in seconds.
- Unlike dashboards that treat "yield loss" as a given, it **generates a transparent weather-driven loss proxy from daily soil water**, so the timing risk that rainfall totals miss becomes visible (e.g., Kolar 2001: 117% of normal rain, a 14-day flowering dry spell, modelled loss 25%, payout ₹0).
- Full transparency: formulas, dataset generation script, tests, model limitations and optimizer score are all public in the repo. No fabricated data or hard-coded headline numbers.

### 9. Potential applications and real-world relevance
- **Co-op/NGO policy design:** test whether a proposed rainfall trigger protects members in the worst historical years before signing up farmers; compare designs at different premiums.
- **Climate-finance education:** teach basis risk, index triggers, loading and the protection–cost trade-off with real data and memorable stories.
- **Rapid prototyping for insurers/agri-fintechs:** a first-pass explainable screen for trigger design; the same framework extends to other regions, crops and indices (soil moisture, satellite greenness, heat).
- **Climate adaptation policy:** make the case for combining faster rainfall triggers with better data (gauge networks, soil-moisture indices, remote sensing) to reduce the residual gap.
- Relevant to India's rainfed drylands and to global index-insurance debates around basis risk, climate adaptation finance and smallholder resilience.

### 10. Current development status and future improvements
**Status: complete, deployed, tested working prototype.**
- Live on GitHub Pages; 16/16 unit tests passing; production build ~90 KB gzipped JS + 13.5 KB CSS; no backend or API keys.
- 5 districts × 35 seasons (175 district-seasons) baked from ERA5-Land; all app numbers computed live from that dataset.
- Headline findings from the current dataset under a default 80/50 policy: **47 severe seasons**, **15 mostly missed**, **8 severe years with rainfall ≥ 85% of normal**; Kolar auto-design moves 80/50 → 85/40, reducing severe misses from 4/6 to 2/6 (premium ₹1,269 → ₹1,565/ha).
- 3:10 narrated walkthrough video and submission packet included.

**Future improvements (explicitly not claimed as done):**
- Calibrate/validate against real crop-cut yield and farm-level rainfall/soil data; replace the stylised water balance with locally validated crop models.
- Add more districts, crops, Kharif/Rabi windows and other indices (soil moisture, satellite vegetation, heat stress), plus a farmer-facing co-op portfolio view and sensitivity controls for TAW/Kc/Ky.
- Explore hybrid/audited indices to reduce timing basis risk and estimator uncertainty (block bootstrap / trend-aware pricing beyond historical mean payout).
- Partner with a cooperative or insurer for field piloting and user testing with farmers and extension officers.
- Multilingual UI (Hindi and regional languages) and offline PWA packaging.

### 11. Links and supporting materials
- Live demo: https://adityamtl.github.io/payout-gap/
- GitHub repo: https://github.com/Adityamtl/payout-gap
- Video: https://youtu.be/7Vu1Mt6JNOo (unlisted, 3:10, 1080p, narrated) and `demo/payout-gap-demo.mp4`
- Screenshots: `screenshots/` (hero, Studio/X-ray, Kolar verdict, auto-designer, Kolar 2001, Barmer)
- Script/shot list: `VIDEO_SCRIPT.md`
- Data + methods: `README.md`, `scripts/fetch-data.mjs`, `src/lib/model.ts`, `src/lib/model.test.ts`

### 12. Originality, external resources and AI disclosure
- **Original work:** concept, product design, data selection, model implementation, UI, copy and tests were created for this hackathon in a new repository (`Adityamtl/payout-gap`). Earlier projects by the author were not reused.
- **Weather data:** Open-Meteo historical archive (ERA5-Land reanalysis, Copernicus Climate Change Service), free for non-commercial use with attribution; fetched via public API for 1990–2024. Full source string is stored in the dataset and app. Attribution: "Weather data: Open-Meteo / ERA5-Land (Copernicus)".
- **Method references:** FAO-56 (crop evapotranspiration, single crop coefficient) and FAO-33 (yield response factor) — simplified, coded from scratch, documented; this is not an official FAO product. No crop-yield data was downloaded or fabricated.
- **Libraries/fonts:** React, Vite, TypeScript, Vitest, Pillow, ffmpeg, edge-tts; Google Fonts (Fraunces, Inter, JetBrains Mono) loaded via CSS. No proprietary templates.
- **AI tools:** AI coding assistants were used to help write code, tests, documentation and copy/scripts; narration is synthetic speech (edge-tts, `en-US-ChristopherNeural`) generated from the script in the repo. No AI-generated data or results: every number in the app is computed by the tested model from the ERA5 dataset, and all AI assistance is disclosed in the README.

## Final submission checklist
- [x] Project title, primary category and description ready
- [x] Problem, motivation, target users, solution and features explained
- [x] Live URL, GitHub repo, video and screenshots included
- [x] Real data source and licenses/attributions acknowledged
- [x] AI tools and external libraries disclosed
- [x] Limitations and "educational, not insurance advice" disclaimer stated in app and docs
- [x] Tested: 16 unit tests pass, production build passes, live site loads with 200, mobile + desktop layouts checked, console clean (extension-only messages)
- [ ] Paste description into the hackathon submission form and submit before the 03:30 IST deadline
