/**
 * Payout Gap — core model.
 *
 * Everything here is pure and unit-tested (src/lib/model.test.ts).
 * The data-generation script (scripts/fetch-data.mjs) mirrors
 * runWaterBalance / computeYieldFactor — keep the two in sync.
 *
 * Model in one paragraph:
 * A daily soil-water bucket (FAO-56 style) converts ERA5 daily rainfall and
 * reference evapotranspiration into a crop water-satisfaction index (WSI)
 * over a 100-day Kharif window starting 15 June. WSI is normalised by the
 * district's median-season WSI and combined with a reproductive-stage dry
 * spell penalty to give an illustrative yield-factor proxy. A rainfall-index
 * policy pays linearly between a trigger and an exit threshold (both as % of
 * the 1990–2014 normal seasonal rainfall). Basis risk is the gap between
 * modelled loss and payout in each historical season.
 */

export interface DistrictConfig {
  id: string;
  name: string;
  state: string;
  crop: string;
  cropNote: string;
  latitude: number;
  longitude: number;
  /** Total available soil water capacity (mm) — the bucket size. */
  tawMm: number;
  /** FAO-33 yield response factor. */
  ky: number;
  soilNote: string;
}

export interface DayInput {
  date: string; // YYYY-MM-DD
  rainMm: number;
  et0Mm: number;
}

export interface DaySim extends DayInput {
  dayIndex: number; // days since 15 June (0..99)
  kc: number;
  soilMm: number; // soil water at end of day
  etcMm: number; // crop water demand (ETc)
  etaMm: number; // actual evapotranspiration (ETa)
  stress: number; // 1 - Ks, 0 = no stress
}

export interface Season {
  year: number;
  /** Jun–Oct total rainfall (mm). */
  rainMm: number;
  /** Seasonal rainfall as % of the 1990–2014 normal. */
  rainPctOfNormal: number;
  wsi: number;
  /** Longest dry spell (days with <1mm) during days 35–79. */
  drySpellReproDays: number;
  /** Illustrative yield-factor proxy, 0.05..1 (1 = normal season). */
  yieldFactor: number;
  lossPct: number; // 1 - yieldFactor
  daily: DaySim[];
}

export interface DistrictData extends DistrictConfig {
  /** Mean Jun–Oct rainfall 1990–2014 (mm) — the policy index denominator. */
  rainNormalMm: number;
  wsiRef: number; // median WSI across all seasons
  source: string;
  seasons: Season[];
}

export interface PolicyTerms {
  /** Payout starts when seasonal rain falls below this % of normal. */
  triggerPct: number;
  /** Full payout at or below this % of normal. Must be < triggerPct. */
  exitPct: number;
  sumInsuredInr: number; // ₹ per hectare
}

export interface PolicyMetrics {
  terms: PolicyTerms;
  indicativePremiumInr: number; // mean historical payout × 1.20 loading
  meanPayoutInr: number;
  payoutYears: number; // seasons with any payout
  severeYears: number; // lossPct >= 0.20
  severeMissed: number; // severe years where payout < 50% of modelled loss
  /** Sum of payouts in severe years / sum of modelled losses in severe years. */
  severeRecoveredShare: number;
  /** Share of all payout money paid in years with lossPct < 0.10. */
  falseAlarmShare: number;
  /** Mean |payout fraction − loss fraction| across seasons (0..1). */
  meanAbsGap: number;
  worstGapYear: number | null;
  worstGapInr: number;
}

export const SEASON_DAYS = 100; // 15 Jun .. 22 Sep
export const SEVERE_LOSS_PCT = 0.2;
export const PREMIUM_LOADING = 1.2;

export function clip(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? (s[mid - 1] + s[mid]) / 2 : s[mid];
}

/** FAO-56 style single crop coefficient curve over the 100-day window. */
export function cropCoefficient(dayIndex: number): number {
  if (dayIndex < 15) return 0.4;
  if (dayIndex < 45) return 0.4 + ((dayIndex - 15) / 30) * 0.6;
  if (dayIndex < 80) return 1.0;
  return 1.0 - ((dayIndex - 80) / 20) * 0.4;
}

/** Stage weights: reproductive stage (days 35–74) counts most. */
export function stageWeight(dayIndex: number): number {
  if (dayIndex < 35) return 0.8;
  if (dayIndex < 75) return 1.4;
  return 0.9;
}

/**
 * Daily soil-water bucket.
 * - Bucket capacity = TAW; starts half full.
 * - Effective rainfall = 80% of rain (20% runoff / interception loss).
 * - Stress coefficient Ks falls linearly once soil drops below 50% of TAW.
 */
export function runWaterBalance(days: DayInput[], tawMm: number, sowingDate: string): DaySim[] {
  const sow = new Date(`${sowingDate}T00:00:00Z`).getTime();
  let soil = 0.5 * tawMm;
  const out: DaySim[] = [];
  for (const d of days) {
    const dayIndex = Math.round((new Date(`${d.date}T00:00:00Z`).getTime() - sow) / 864e5);
    if (dayIndex < 0 || dayIndex >= SEASON_DAYS) continue;
    const kc = cropCoefficient(dayIndex);
    const etc = d.et0Mm * kc;
    const ks = clip(soil / (0.5 * tawMm), 0, 1);
    const eta = etc * ks;
    soil = clip(soil + 0.8 * d.rainMm - eta, 0, tawMm);
    out.push({
      ...d,
      dayIndex,
      kc,
      soilMm: soil,
      etcMm: etc,
      etaMm: eta,
      stress: 1 - ks,
    });
  }
  return out.sort((a, b) => a.dayIndex - b.dayIndex);
}

/** Stage-weighted water satisfaction index from a simulated season. */
export function waterSatisfactionIndex(daily: DaySim[]): number {
  let num = 0;
  let den = 0;
  for (const d of daily) {
    const w = stageWeight(d.dayIndex);
    num += w * d.etaMm;
    den += w * d.etcMm;
  }
  return den > 0 ? num / den : 0;
}

/** Longest run of days with <1mm rain during the reproductive window. */
export function reproductiveDrySpell(daily: DaySim[]): number {
  let run = 0;
  let max = 0;
  for (const d of daily) {
    if (d.dayIndex < 35 || d.dayIndex > 79) continue;
    if (d.rainMm < 1) {
      run += 1;
      max = Math.max(max, run);
    } else {
      run = 0;
    }
  }
  return max;
}

/**
 * Illustrative yield-factor proxy.
 * FAO-33 relative yield (1 − Ky·(1−WSI)) normalised so the district's
 * median season = 1.0, then penalised for long reproductive dry spells
 * (timing risk that a seasonal-rainfall total cannot see).
 */
export function computeYieldFactor(wsi: number, wsiRef: number, drySpellDays: number, ky: number): number {
  const denom = 1 - ky * (1 - wsiRef);
  const base = denom > 0.15 ? (1 - ky * (1 - wsi)) / denom : wsi / Math.max(wsiRef, 0.01);
  const penalty = clip((drySpellDays - 14) * 0.01, 0, 0.3);
  return clip(base * (1 - penalty), 0.05, 1);
}

/** Rainfall-index payout fraction for a season (0..1). */
export function payoutFraction(rainPctOfNormal: number, triggerPct: number, exitPct: number): number {
  if (exitPct >= triggerPct) throw new RangeError('exitPct must be below triggerPct');
  return clip((triggerPct - rainPctOfNormal) / (triggerPct - exitPct), 0, 1);
}

export function payoutInr(season: Season, terms: PolicyTerms): number {
  return payoutFraction(season.rainPctOfNormal, terms.triggerPct, terms.exitPct) * terms.sumInsuredInr;
}

export function modelledLossInr(season: Season, terms: PolicyTerms): number {
  return season.lossPct * terms.sumInsuredInr;
}

export function evaluatePolicy(seasons: Season[], terms: PolicyTerms): PolicyMetrics {
  let totalPayout = 0;
  let payoutYears = 0;
  let severeYears = 0;
  let severeMissed = 0;
  let severePayoutSum = 0;
  let severeLossSum = 0;
  let falseAlarmPayout = 0;
  let gapSum = 0;
  let worstGapYear: number | null = null;
  let worstGapInr = 0;

  for (const s of seasons) {
    const pay = payoutInr(s, terms);
    const loss = modelledLossInr(s, terms);
    totalPayout += pay;
    if (pay > 0) payoutYears += 1;
    if (s.lossPct >= SEVERE_LOSS_PCT) {
      severeYears += 1;
      severePayoutSum += pay;
      severeLossSum += loss;
      if (pay < 0.5 * loss) severeMissed += 1;
    }
    if (s.lossPct < 0.1) falseAlarmPayout += pay;
    gapSum += Math.abs(pay - loss) / terms.sumInsuredInr;
    const gap = loss - pay;
    if (gap > worstGapInr) {
      worstGapInr = gap;
      worstGapYear = s.year;
    }
  }

  const n = Math.max(seasons.length, 1);
  const meanPayout = totalPayout / n;
  return {
    terms,
    indicativePremiumInr: meanPayout * PREMIUM_LOADING,
    meanPayoutInr: meanPayout,
    payoutYears,
    severeYears,
    severeMissed,
    severeRecoveredShare: severeLossSum > 0 ? severePayoutSum / severeLossSum : 0,
    falseAlarmShare: totalPayout > 0 ? falseAlarmPayout / totalPayout : 0,
    meanAbsGap: gapSum / n,
    worstGapYear,
    worstGapInr,
  };
}

/**
 * Optimizer objective: mean absolute basis gap plus a penalty on the share
 * of severe-loss years mostly missed. Minimising the average gap alone can
 * "improve" a policy while missing more disasters (it favours cheap, narrow
 * triggers) — the blend prices missed disasters into the search.
 * Weight 0.10: missing every severe year adds 0.10, comparable to the full
 * range of mean gaps (roughly 0.05–0.20) seen across candidate designs.
 */
export function optimizerScore(m: PolicyMetrics): number {
  const missRate = m.severeYears > 0 ? m.severeMissed / m.severeYears : 0;
  return m.meanAbsGap + 0.1 * missRate;
}

/**
 * Grid-search trigger/exit minimising optimizerScore.
 * Tie-break: lower indicative premium, then fewer missed severe years.
 */
export function optimizePolicy(seasons: Season[], sumInsuredInr: number): PolicyMetrics {
  let best: PolicyMetrics | null = null;
  let bestScore = Infinity;
  for (let trigger = 55; trigger <= 105; trigger += 5) {
    for (let exit = Math.max(10, trigger - 45); exit <= trigger - 10; exit += 5) {
      const m = evaluatePolicy(seasons, { triggerPct: trigger, exitPct: exit, sumInsuredInr });
      const score = optimizerScore(m);
      if (
        best === null ||
        score < bestScore - 1e-9 ||
        (Math.abs(score - bestScore) <= 1e-9 &&
          (m.indicativePremiumInr < best.indicativePremiumInr ||
            (m.indicativePremiumInr === best.indicativePremiumInr && m.severeMissed < best.severeMissed)))
      ) {
        best = m;
        bestScore = score;
      }
    }
  }
  if (best === null) throw new Error('optimizer found no candidate policy');
  return best;
}

export function formatINR(value: number): string {
  return '₹' + Math.round(value).toLocaleString('en-IN');
}

export function formatPct(fraction: number, digits = 0): string {
  return `${(fraction * 100).toFixed(digits)}%`;
}
