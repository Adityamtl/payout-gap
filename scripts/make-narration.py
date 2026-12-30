"""Generate per-segment narration MP3s for the demo video with edge-tts.

Usage: python scripts/make-narration.py [output_dir]
Default output: video/narration/seg1.mp3 ... seg6.mp3 (git-ignored intermediates).
Texts mirror VIDEO_SCRIPT.md — keep in sync.
"""
import asyncio
import sys
from pathlib import Path

import edge_tts

VOICE = "en-US-ChristopherNeural"
RATE = "+10%"

SEGMENTS = [
    """Every year, farmers across India pay for climate insurance that promises a payout when the rains fail. No claim forms. No waiting for a loss adjuster. But here's the catch: many of these policies don't pay on the harvest. They pay on a rainfall number. And in the years where that number and the farmer's reality disagree, farmers lose twice. That gap has a name. It's called basis risk. This is Payout Gap, an X-ray for climate insurance.""",
    """Payout Gap starts with real weather. Thirty-five seasons of daily rainfall and evapotranspiration, from the ERA5 reanalysis, for five semi-arid farming districts. A transparent soil-water model turns that weather into an estimated crop loss for every season. Then we replay a typical rainfall policy against all thirty-five years. Look at Kolar. In four of its six severe-loss years, the policy would have paid less than half the modelled loss. The red bars are the years the farmer needed help most, and got almost nothing.""",
    """Here's a year that breaks the policy's logic. Rain came in at a hundred and seventeen percent of normal, so a rainfall-total trigger pays exactly zero rupees. But timing is everything. Rain fell at the wrong moments, soil water crashed during flowering, and the modelled loss still reached twenty-five percent. The season's total looked fine. The crop didn't experience a total. It experienced timing.""",
    """This isn't one unlucky district. Switch to Barmer in the Thar desert, or Anantapur, or Rajkot, and the same story repeats in different accents. Across all five districts, our model flags forty-seven severe seasons in a hundred and seventy-five. A typical policy mostly misses fifteen of them. And in eight severe years, the rain total was at least eighty-five percent of normal, while the crop still failed.""",
    """So we fix the trigger before the season starts. The Auto-designer searches every trigger and exit combination against all thirty-five seasons, and scores each design on its average payout gap, plus a penalty for every severe year it misses. For Kolar, it settles on a trigger of eighty-five percent and an exit of forty. Premiums rise slightly, from about twelve hundred and seventy rupees to fifteen hundred and sixty-five, but severe years mostly missed drop from four to two. An honest trade-off, priced in the open. And notice what redesign cannot fix. Timing losses like two thousand and one remain invisible to any seasonal-total trigger. That residual gap is exactly why the daily soil-water view matters.""",
    """Everything here is transparent. Real ERA5 weather. An FAO-style soil-water bucket. The payout formula printed on the page. And the limits stated plainly. Modelled loss is a proxy, not a measured harvest. This is an educational stress test, not insurance advice. Payout Gap. When the rains fail, the payout should arrive. Now you can check, before the season starts.""",
]


async def main() -> None:
    out_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).parent.parent / "video" / "narration"
    out_dir.mkdir(parents=True, exist_ok=True)
    for i, text in enumerate(SEGMENTS, start=1):
        path = out_dir / f"seg{i}.mp3"
        await edge_tts.Communicate(text, VOICE, rate=RATE).save(str(path))
        print(f"wrote {path} ({len(text)} chars)")


if __name__ == "__main__":
    asyncio.run(main())
