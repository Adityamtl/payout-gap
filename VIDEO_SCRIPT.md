# Payout Gap — demo video (3:10, 1080p)

**Watch:** https://youtu.be/7Vu1Mt6JNOo (unlisted) · **file:** [`demo/payout-gap-demo.mp4`](demo/payout-gap-demo.mp4) — live-site captures composed into a narrated product walkthrough.

- Narration: `scripts/make-narration.py` (edge-tts, `en-US-ChristopherNeural`, +10% rate).
- Frames + edit: `scripts/build_video.py` (Pillow frames, subtle Ken Burns zoom, ffmpeg mux).
- Source captures: `video/src/` (from the live GitHub Pages site).
- Narration 185.7 s + 4 s end card = **189.6 s**.

## Shots and narration

| Shot | Time | On screen | Narration (segment) |
|---|---|---|---|
| 1A | 0:00–0:15 | Hero + live 35-season rain print; "35 seasons · 5 districts · 0 runtime APIs" | **1 — The problem.** Climate insurance promises a payout when the rains fail — but many policies pay on a rainfall number, not the harvest. When the number and the farmer's reality disagree, farmers lose twice. That gap has a name: basis risk. |
| 1B | 0:15–0:31 | "The gap, in numbers": 47 severe seasons · 15 mostly missed · 8 normal-rain failures | Same segment: introduces Payout Gap as an X-ray for climate insurance. |
| 2A | 0:31–0:46 | Policy Studio, Kolar: KPIs (₹1,269 premium, 4 of 6 missed) + full X-ray | **2 — The X-ray.** 35 seasons of real ERA5 rainfall + ET₀ for five semi-arid districts; transparent soil-water model; replay a typical rainfall policy. In 4 of Kolar's 6 severe years it pays under half the modelled loss. |
| 2B | 0:46–1:04 | X-ray close-up: amber loss vs teal payout, red missed years | Same segment: the red bars are the years the farmer needed help most and got almost nothing. |
| 3 | 1:04–1:30 | Kolar 2001: 117% of normal rain, ₹0 payout, 25% modelled loss; daily soil-water chart and verdict | **3 — Timing breaks the trigger.** Rain came in at 117% of normal, so a rainfall-total trigger pays zero. Rain fell at the wrong moments; soil water crashed at flowering; modelled loss reached 25%. The crop experienced timing. |
| 4 | 1:30–1:55 | Barmer X-ray + portfolio cards 47 / 15 / 8 | **4 — Not one district.** Barmer, Rajkot, Anantapur, Raichur repeat the gap. 47 severe seasons in 175; 15 mostly missed; 8 with ≥85% of normal rain. |
| 5A | 1:55–2:15 | Auto-design card + 80/50 → 85/40: misses 4→2, premium ₹1,269→₹1,565, gap 8%→7% | **5 — Auto-design.** Grid search over trigger×exit scoring mean payout gap + penalty for missed severe years. Kolar: 85/40; misses 4→2 for a slightly higher premium. Timing losses like 2001 remain. |
| 5B | 2:15–2:37 | After apply: KPIs 2 of 6, ₹1,565, 70%, 19%, 7%; "What no seasonal trigger can see" | Same segment: the residual gap is why the daily soil-water view matters. |
| 6A | 2:37–2:51 | Method & limits: ERA5, FAO-style bucket, formula in plain sight, "what it is not" | **6 — Close.** Real weather; FAO-style bucket; formula printed; limits stated plainly. Modelled loss is a proxy, not a measured harvest; educational stress test, not insurance advice. |
| 6B | 2:51–3:10 | Closing brand card + URL + 35 / 5 / 175 / 16 | Same segment ends; 4 s music-free end card. |

## Rebuild from scratch

```bash
npm run data                      # refresh ERA5 dataset (optional)
python scripts/make-narration.py  # segments → video/narration/seg1..6.mp3
python scripts/build_video.py     # frames + shots + final mp4
```
