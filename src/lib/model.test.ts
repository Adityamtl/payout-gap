import { describe, expect, it } from 'vitest';
import {
  computeYieldFactor,
  cropCoefficient,
  evaluatePolicy,
  median,
  optimizePolicy,
  optimizerScore,
  payoutFraction,
  reproductiveDrySpell,
  runWaterBalance,
  stageWeight,
  waterSatisfactionIndex,
  type DayInput,
  type Season,
} from './model';

function makeDays(rainFor: (day: number) => number, count = 100): DayInput[] {
  const start = new Date('2016-06-15T00:00:00Z');
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(start.getTime() + i * 864e5);
    return {
      date: d.toISOString().slice(0, 10),
      rainMm: rainFor(i),
      et0Mm: 5,
    };
  });
}

function fakeSeason(year: number, rainPct: number, lossPct: number): Season {
  return {
    year,
    rainMm: rainPct * 4,
    rainPctOfNormal: rainPct,
    wsi: 1 - lossPct,
    drySpellReproDays: 0,
    yieldFactor: 1 - lossPct,
    lossPct,
    daily: [],
  };
}

describe('cropCoefficient', () => {
  it('follows the FAO-style curve', () => {
    expect(cropCoefficient(0)).toBeCloseTo(0.4);
    expect(cropCoefficient(30)).toBeCloseTo(0.7);
    expect(cropCoefficient(45)).toBeCloseTo(1.0);
    expect(cropCoefficient(60)).toBeCloseTo(1.0);
    expect(cropCoefficient(99)).toBeCloseTo(0.62);
  });
});

describe('stageWeight', () => {
  it('weights the reproductive stage highest', () => {
    expect(stageWeight(10)).toBeLessThan(stageWeight(50));
    expect(stageWeight(50)).toBeGreaterThan(stageWeight(90));
  });
});

describe('runWaterBalance', () => {
  it('keeps soil within bounds and drains a dry season', () => {
    const dry = runWaterBalance(makeDays(() => 0), 100, '2016-06-15');
    expect(dry).toHaveLength(100);
    expect(dry[99].soilMm).toBeGreaterThanOrEqual(0);
    expect(waterSatisfactionIndex(dry)).toBeLessThan(0.6);
  });

  it('a wet season has WSI near 1', () => {
    const wet = runWaterBalance(makeDays(() => 8), 100, '2016-06-15');
    expect(waterSatisfactionIndex(wet)).toBeGreaterThan(0.9);
  });

  it('ignores days outside the 100-day window', () => {
    const days = [...makeDays(() => 5, 10), ...makeDays(() => 5, 10)];
    const sim = runWaterBalance(days, 100, '2016-06-15');
    expect(sim.length).toBeLessThanOrEqual(20);
  });
});

describe('reproductiveDrySpell', () => {
  it('counts the longest dry run inside days 35-79 only', () => {
    const daily = runWaterBalance(
      makeDays((d) => (d >= 40 && d < 62 ? 0 : 3)),
      100,
      '2016-06-15',
    );
    expect(reproductiveDrySpell(daily)).toBe(22);
  });
});

describe('computeYieldFactor', () => {
  it('median season maps to ~1 before dry-spell penalty', () => {
    expect(computeYieldFactor(0.7, 0.7, 10, 1.0)).toBeCloseTo(1.0);
  });

  it('worse WSI lowers the factor; long dry spells penalise further', () => {
    const a = computeYieldFactor(0.4, 0.7, 10, 1.0);
    const b = computeYieldFactor(0.4, 0.7, 35, 1.0);
    expect(a).toBeLessThan(0.8);
    expect(b).toBeLessThan(a);
  });

  it('never exceeds 1 or drops below 0.05', () => {
    expect(computeYieldFactor(1, 0.5, 0, 1.0)).toBeLessThanOrEqual(1);
    expect(computeYieldFactor(0, 0.9, 60, 1.3)).toBeGreaterThanOrEqual(0.05);
  });
});

describe('payoutFraction', () => {
  it('pays 0% above trigger, 100% at/below exit, linear between', () => {
    expect(payoutFraction(90, 80, 50)).toBe(0);
    expect(payoutFraction(80, 80, 50)).toBe(0);
    expect(payoutFraction(65, 80, 50)).toBeCloseTo(0.5);
    expect(payoutFraction(50, 80, 50)).toBe(1);
    expect(payoutFraction(20, 80, 50)).toBe(1);
  });

  it('rejects inverted terms', () => {
    expect(() => payoutFraction(60, 50, 80)).toThrow(RangeError);
  });
});

describe('evaluatePolicy', () => {
  const seasons = [
    fakeSeason(2000, 100, 0.05),
    fakeSeason(2001, 45, 0.55), // severe, well paid
    fakeSeason(2002, 95, 0.45), // severe but missed (timing loss)
    fakeSeason(2003, 60, 0.1), // mild loss, pays — false-alarm-ish
    fakeSeason(2004, 110, 0.02),
  ];
  const terms = { triggerPct: 80, exitPct: 50, sumInsuredInr: 20000 };

  it('counts severe years and misses', () => {
    const m = evaluatePolicy(seasons, terms);
    expect(m.severeYears).toBe(2);
    expect(m.severeMissed).toBe(1);
    expect(m.worstGapYear).toBe(2002);
  });

  it('premium is mean payout with loading', () => {
    const m = evaluatePolicy(seasons, terms);
    expect(m.indicativePremiumInr).toBeCloseTo(m.meanPayoutInr * 1.2);
    expect(m.meanAbsGap).toBeGreaterThan(0);
  });
});

describe('optimizePolicy', () => {
  it('finds a policy whose blended score beats the default design', () => {
    const seasons = Array.from({ length: 20 }, (_, i) =>
      fakeSeason(2000 + i, 55 + ((i * 37) % 70), 0.1 + ((i * 29) % 50) / 100),
    );
    const best = optimizePolicy(seasons, 20000);
    const fallback = evaluatePolicy(seasons, { triggerPct: 80, exitPct: 50, sumInsuredInr: 20000 });
    expect(optimizerScore(best)).toBeLessThanOrEqual(optimizerScore(fallback) + 1e-9);
    expect(best.terms.exitPct).toBeLessThan(best.terms.triggerPct);
  });

  it('penalises missed severe years in the score', () => {
    const base = evaluatePolicy([fakeSeason(2000, 60, 0.4)], { triggerPct: 80, exitPct: 50, sumInsuredInr: 20000 });
    const missedAll = evaluatePolicy([fakeSeason(2000, 95, 0.4)], { triggerPct: 80, exitPct: 50, sumInsuredInr: 20000 });
    expect(missedAll.severeMissed).toBe(1);
    expect(optimizerScore(missedAll)).toBeGreaterThan(optimizerScore(base));
  });
});

describe('median', () => {
  it('handles odd and even counts', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBe(0);
  });
});
