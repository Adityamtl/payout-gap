import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { DISTRICTS, GENERATED_AT, getDistrict, NORMAL_PERIOD } from './lib/data';
import {
  evaluatePolicy,
  formatINR,
  formatPct,
  modelledLossInr,
  optimizePolicy,
  payoutInr,
  type PolicyMetrics,
  type PolicyTerms,
  type Season,
} from './lib/model';
import { RainPrint, XrayChart, YearChart } from './components/charts';
import {
  ArrowDownIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  CheckIcon,
  DownloadIcon,
  DropIcon,
  GitHubIcon,
  PrintIcon,
  SigmaIcon,
  SlidersIcon,
  SproutIcon,
} from './components/icons';

const DEFAULT_TERMS: PolicyTerms = { triggerPct: 80, exitPct: 50, sumInsuredInr: 20000 };

const REPO_URL = 'https://github.com/Adityamtl/payout-gap';
const VIDEO_URL = 'https://youtu.be/7Vu1Mt6JNOo';

const C = {
  forest: '#2A7A66',
  clay: '#D2A27C',
  brick: '#B4472F',
  soil: '#A9633A',
  rain: '#8FB8AD',
  demand: '#98A19C',
  flower: '#F6EEE5',
};

// Portfolio-wide headline numbers, computed from the baked dataset with a
// typical default policy (trigger 80% / exit 50%) across all five districts.
const PORTFOLIO = (() => {
  let severe = 0;
  let missed = 0;
  let timingStories = 0;
  for (const d of DISTRICTS) {
    const m = evaluatePolicy(d.seasons, DEFAULT_TERMS);
    severe += m.severeYears;
    missed += m.severeMissed;
    for (const s of d.seasons) {
      if (s.lossPct >= 0.2 && s.rainPctOfNormal >= 85) timingStories += 1;
    }
  }
  return { severe, missed, timingStories, seasons: DISTRICTS.length * 35 };
})();

function worstGapYear(districtId: string, terms: PolicyTerms): number {
  const d = getDistrict(districtId);
  return evaluatePolicy(d.seasons, terms).worstGapYear ?? d.seasons[0].year;
}

function verdictFor(season: Season, terms: PolicyTerms, minSoilFlowering: number): {
  tone: 'bad' | 'warn' | 'good';
  label: string;
  title: string;
  body: string;
} {
  const loss = modelledLossInr(season, terms);
  const pay = payoutInr(season, terms);
  const severe = season.lossPct >= 0.2;
  const missed = severe && pay < 0.5 * loss;
  const rainWord = `${season.rainMm.toFixed(0)} mm — ${Math.round(season.rainPctOfNormal)}% of normal`;
  const timing = `The longest rainless spell inside the flowering window was ${season.drySpellReproDays} days, and soil water fell to ${Math.round(minSoilFlowering)} mm.`;
  if (missed && season.rainPctOfNormal >= 85) {
    return {
      tone: 'bad',
      label: 'Basis gap · timing',
      title: `${season.year}: plenty of rain on paper, failure in the field`,
      body: `Seasonal rain looks deceptively normal (${rainWord}), so a rainfall-total policy pays ₹0–${formatINR(pay)}. But the crop didn't experience a seasonal total — it experienced timing. ${timing} The water-balance model puts the loss at ${Math.round(season.lossPct * 100)}% (${formatINR(loss)}/ha). This is basis risk: the gap between what the index measured and what the farmer lost.`,
    };
  }
  if (missed) {
    return {
      tone: 'bad',
      label: 'Basis gap · missed',
      title: `${season.year}: a bad year the policy mostly slept through`,
      body: `Rain fell short (${rainWord}) and the crop-model loss reached ${Math.round(season.lossPct * 100)}% (${formatINR(loss)}/ha) — yet this policy paid only ${formatINR(pay)}/ha. ${timing} Raise the trigger (or narrow the trigger–exit band) in the Studio and watch ${season.year} change colour.`,
    };
  }
  if (severe) {
    return {
      tone: 'good',
      label: 'Severe year · covered',
      title: `${season.year}: a severe year — and the policy showed up`,
      body: `Rain came in at ${rainWord}. The model estimates a ${Math.round(season.lossPct * 100)}% loss (${formatINR(loss)}/ha) and the policy paid ${formatINR(pay)}/ha automatically, with no claim form and no loss adjuster. Covering ${Math.round((pay / Math.max(loss, 1)) * 100)}% of the modelled loss is what basis risk looks like when it is small.`,
    };
  }
  if (pay > 0 && season.lossPct < 0.1) {
    return {
      tone: 'warn',
      label: 'False alarm',
      title: `${season.year}: the policy paid, though the crop was mostly fine`,
      body: `Rain was low (${rainWord}) so the index triggered a ${formatINR(pay)}/ha payout — but the modelled loss was only ${Math.round(season.lossPct * 100)}% (${formatINR(loss)}/ha). These false alarms are the premium's other leak: money paid in good years is money loaded into next year's premium.`,
    };
  }
  return {
    tone: 'good',
    label: 'Ordinary season',
    title: `${season.year}: an ordinary season, correctly left alone`,
    body: `Rainfall was ${rainWord} and the modelled loss was small (${Math.round(season.lossPct * 100)}%, ${formatINR(loss)}/ha). The policy paid ${formatINR(pay)}/ha. ${timing} Most seasons should look like this — the test of an index policy is what happens in the red years above.`,
  };
}

export default function App() {
  const [districtId, setDistrictId] = useState('kolar');
  const [terms, setTerms] = useState<PolicyTerms>(DEFAULT_TERMS);
  const [selectedYear, setSelectedYear] = useState<number>(() => worstGapYear('kolar', DEFAULT_TERMS));
  const [autoResult, setAutoResult] = useState<PolicyMetrics | null>(null);

  const district = getDistrict(districtId);
  const metrics = useMemo(() => evaluatePolicy(district.seasons, terms), [district, terms]);
  const season =
    district.seasons.find((s) => s.year === selectedYear) ?? district.seasons[district.seasons.length - 1];

  useEffect(() => {
    setSelectedYear(worstGapYear(districtId, DEFAULT_TERMS));
    setAutoResult(null);
  }, [districtId]);

  const lossInr = modelledLossInr(season, terms);
  const payInr = payoutInr(season, terms);
  const minSoilFlowering = useMemo(() => {
    const soils = season.daily.filter((d) => d.dayIndex >= 35 && d.dayIndex <= 79).map((d) => d.soilMm);
    return soils.length ? Math.min(...soils) : 0;
  }, [season]);
  const verdict = verdictFor(season, terms, minSoilFlowering);
  const worstMissed = useMemo(
    () =>
      [...district.seasons]
        .map((s) => ({ s, gap: modelledLossInr(s, terms) - payoutInr(s, terms) }))
        .filter(({ s, gap }) => s.lossPct >= 0.2 && gap > 0)
        .sort((a, b) => b.gap - a.gap)
        .slice(0, 5),
    [district, terms],
  );

  const setTrigger = (v: number) =>
    setTerms((t) => ({ ...t, triggerPct: v, exitPct: Math.min(t.exitPct, v - 10) }));
  const setExit = (v: number) => setTerms((t) => ({ ...t, exitPct: Math.min(v, t.triggerPct - 10) }));

  const runAutoDesign = () => setAutoResult(optimizePolicy(district.seasons, terms.sumInsuredInr));
  const matchesOptimum = autoResult !== null
    && autoResult.terms.triggerPct === terms.triggerPct
    && autoResult.terms.exitPct === terms.exitPct;

  const downloadBrief = () => {
    const md = `# Payout Gap — policy stress-test brief

**District:** ${district.name}, ${district.state} (${district.crop})
**Data:** 35 seasons, 1990–2024 · Open-Meteo ERA5-Land daily rainfall + FAO ET0 · generated ${GENERATED_AT.slice(0, 10)}
**Rainfall normal:** ${district.rainNormalMm} mm (${NORMAL_PERIOD})

## Policy terms
- Trigger: ${terms.triggerPct}% of normal seasonal rainfall
- Exit: ${terms.exitPct}% of normal (full payout at/below)
- Sum insured: ${formatINR(terms.sumInsuredInr)}/ha

## Historical performance (modelled, 1990–2024)
- Indicative seasonal premium (mean payout + 20% loading): ${formatINR(metrics.indicativePremiumInr)}/ha
- Severe-loss years (modelled loss ≥ 20%): ${metrics.severeYears} — of which mostly missed: ${metrics.severeMissed}
- Share of severe-year modelled loss recovered: ${formatPct(metrics.severeRecoveredShare)}
- Share of payout money landing in near-lossless years: ${formatPct(metrics.falseAlarmShare)}
- Mean absolute basis gap: ${formatPct(metrics.meanAbsGap)} of sum insured

## Worst missed severe years
${worstMissed.map(({ s, gap }) => `- ${s.year}: rain ${Math.round(s.rainPctOfNormal)}% of normal, modelled loss ${Math.round(s.lossPct * 100)}%, payout ${formatINR(payoutInr(s, terms))}, gap ${formatINR(Math.max(gap, 0))}`).join('\n')}

## Focus season: ${season.year}
${verdict.title} — ${verdict.body}

---
Educational stress-test tool. Modelled loss is a transparent water-balance *proxy*, not measured farm yield. Gridded reanalysis rainfall is not a farm rain gauge. This is not insurance advice or a rate filing.
Method, data and limits: ${REPO_URL}
`;
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `payout-gap-${district.id}-brief.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const sliderFill = (v: number, min: number, max: number): CSSProperties =>
    ({ '--fill': `${((v - min) / (max - min)) * 100}%` }) as CSSProperties;

  return (
    <>
      <div className="app-shell">
        <header className="site-header">
          <div className="wrap header-inner">
            <a className="brand" href="#top" aria-label="Payout Gap — home">
              <svg className="brand-mark" viewBox="0 0 28 28" aria-hidden="true">
                <rect width="28" height="28" rx="7" fill="#1F6B58" />
                <rect x="7" y="7.4" width="14" height="3.4" rx="1.3" fill="#F6F4EE" />
                <rect x="7" y="12.3" width="5.5" height="3.4" rx="1.1" fill="#D2A27C" />
                <rect x="7" y="17.2" width="9.5" height="3.4" rx="1.3" fill="#F6F4EE" />
              </svg>
              <span className="brand-name">Payout Gap</span>
              <span className="brand-tag">Climate insurance stress-test</span>
            </a>
            <nav className="site-nav" aria-label="Sections">
              <a href="#problem">The problem</a>
              <a href="#studio">Policy Studio</a>
              <a href="#method">Method &amp; limits</a>
            </nav>
            <a className="header-link" href={REPO_URL} target="_blank" rel="noreferrer">
              <GitHubIcon size={17} />
              <span>Source</span>
            </a>
          </div>
        </header>

        <main id="top">
          {/* ---------- Hero ---------- */}
          <section className="hero">
            <div className="wrap hero-grid">
              <div className="hero-copy">
                <p className="eyebrow"><span className="eyebrow-dot" />Parametric insurance · India · 1990–2024</p>
                <h1>When the rains fail, <br />does the <span className="hl">payout</span> arrive?</h1>
                <p className="hero-lede">
                  Climate insurance promises to pay farmers when the weather turns — no claim forms, no loss
                  adjusters. But many policies pay on a <strong>rainfall number</strong>, not on the harvest.
                  The years that mismatch hurts most have a name: <strong>basis risk</strong>. Payout Gap
                  X-rays 35 real seasons for a district, shows exactly which bad years a policy would miss,
                  then redesigns the trigger before the season starts.
                </p>
                <div className="hero-cta">
                  <a className="btn btn-primary" href="#studio">Open the Policy Studio <ArrowDownIcon size={16} /></a>
                  <a className="btn btn-quiet" href="#method">How the model works <ArrowRightIcon size={16} /></a>
                </div>
                <div className="hero-stats">
                  <div><b>35</b><span>seasons per district</span></div>
                  <div><b>5</b><span>semi-arid districts</span></div>
                  <div><b>1990–2024</b><span>ERA5-Land weather</span></div>
                  <div><b>0</b><span>runtime APIs</span></div>
                </div>
              </div>

              <aside className="panel hero-chart" aria-label="Seasonal rainfall history">
                <div className="panel-head">
                  <div>
                    <p className="micro">Rainfall history · {district.name}</p>
                    <h2 className="panel-title">35 seasons of rain</h2>
                  </div>
                  <span className="chip">{district.crop}</span>
                </div>
                <p className="panel-sub">
                  Kharif rain as % of the {NORMAL_PERIOD.split(' ')[0]} normal ({district.rainNormalMm} mm).
                  The dashed line is your trigger from the Studio.
                </p>
                <div className="chart-scroll rain">
                  <RainPrint seasons={district.seasons} triggerPct={terms.triggerPct} selectedYear={selectedYear} />
                </div>
                <div className="legend hero-legend">
                  <span><i style={{ background: C.forest }} />policy pays</span>
                  <span><i style={{ background: '#D3DAD5' }} />no payout</span>
                  <span><i className="swatch-outline" style={{ borderColor: C.brick, background: '#F0DDD2' }} />severe loss, rain above trigger</span>
                </div>
              </aside>
            </div>
          </section>

          {/* ---------- Problem ---------- */}
          <section className="section" id="problem">
            <div className="wrap">
              <div className="section-split">
                <div className="section-head">
                  <p className="eyebrow"><span className="eyebrow-index">01</span>The problem</p>
                  <h2>Insurance that pays on weather, not on harvests.</h2>
                </div>
                <p className="section-aside">
                  Index insurance is a brilliant idea with a known flaw: the index can look fine while the crop
                  fails — rain that arrives too late, a dry spell at flowering, a seasonal total that hides
                  terrible timing. Farmers who paid premiums and got nothing stop trusting the product.
                  Payout Gap makes that gap visible, season by season, district by district.
                </p>
              </div>

              <div className="finding-grid">
                <article className="finding">
                  <p className="finding-num">{PORTFOLIO.severe}<span> / {PORTFOLIO.seasons}</span></p>
                  <h3>Severe-loss seasons in 35 years across five districts</h3>
                  <p>
                    A transparent soil-water model flags {PORTFOLIO.severe} of {PORTFOLIO.seasons} district-seasons
                    (1990–2024) with a modelled loss of 20% or more for rainfed groundnut, bajra, ragi and tur.
                  </p>
                </article>
                <article className="finding">
                  <p className="finding-num finding-brick">{PORTFOLIO.missed}<span> severe years</span></p>
                  <h3>A typical policy mostly misses them</h3>
                  <p>
                    Under a common default design — pays below 80% of normal rain, full payout at 50% —{' '}
                    {PORTFOLIO.missed} severe seasons recover less than half their modelled loss, computed live
                    from the same dataset you are about to explore.
                  </p>
                </article>
                <article className="finding">
                  <p className="finding-num finding-clay">{PORTFOLIO.timingStories}<span> seasons</span></p>
                  <h3>“Normal rain, failed crop” years</h3>
                  <p>
                    In {PORTFOLIO.timingStories} severe seasons, total rainfall was at least 85% of normal. A
                    seasonal-total trigger cannot see them coming. Timing can — if you model the water, not just
                    the total.
                  </p>
                </article>
              </div>
            </div>
          </section>

          {/* ---------- Studio ---------- */}
          <section className="section section-band" id="studio">
            <div className="wrap">
              <div className="section-head">
                <p className="eyebrow"><span className="eyebrow-index">02</span>Policy Studio</p>
                <h2>Design the policy. Watch 35 seasons answer.</h2>
                <p>
                  Pick a district, slide the trigger and exit, and every season from 1990 to 2024 is re-priced
                  instantly against modelled crop loss. Click any year to see <em>why</em> the payout did or
                  didn’t arrive.
                </p>
              </div>

              <div className="studio-grid">
                <aside className="panel controls" aria-label="Policy controls">
                  <div className="control-block">
                    <div className="step-head">
                      <span className="step-no">1</span>
                      <h3>Choose a district</h3>
                    </div>
                    <p className="hint">{district.cropNote}</p>
                    <div className="district-list" role="group" aria-label="District">
                      {DISTRICTS.map((d) => {
                        const active = d.id === districtId;
                        return (
                          <button key={d.id} type="button" className="district-btn"
                            aria-pressed={active} onClick={() => setDistrictId(d.id)}>
                            <span className="district-main">
                              <span className="d-name">
                                {d.name}
                                {active && <CheckIcon size={14} />}
                              </span>
                              <span className="d-meta">{d.state} · {d.crop}</span>
                            </span>
                            <span className="d-rain">
                              <b>{d.rainNormalMm} mm</b>
                              <span>normal</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="control-block">
                    <div className="step-head">
                      <span className="step-no">2</span>
                      <h3>Set the rainfall trigger</h3>
                    </div>
                    <p className="hint">Percent of normal ({NORMAL_PERIOD}) Kharif rainfall.</p>
                    <div className="control">
                      <div className="control-head">
                        <label htmlFor="trigger">Trigger — payouts start below</label>
                        <output htmlFor="trigger" className="control-value">{terms.triggerPct}%</output>
                      </div>
                      <input id="trigger" type="range" min={55} max={105} step={1} value={terms.triggerPct}
                        style={sliderFill(terms.triggerPct, 55, 105)}
                        onChange={(e) => setTrigger(Number(e.target.value))} />
                      <p className="help">Higher trigger = pays more often (and costs more). Lower = cheaper, but misses more bad years.</p>
                    </div>
                    <div className="control">
                      <div className="control-head">
                        <label htmlFor="exit">Exit — full payout at or below</label>
                        <output htmlFor="exit" className="control-value">{terms.exitPct}%</output>
                      </div>
                      <input id="exit" type="range" min={10} max={95} step={1} value={terms.exitPct}
                        style={sliderFill(terms.exitPct, 10, 95)}
                        onChange={(e) => setExit(Number(e.target.value))} />
                      <p className="help">The trigger → exit band controls how fast payouts ramp up as rain fails.</p>
                    </div>
                    <div className="control">
                      <div className="control-head">
                        <label htmlFor="sum">Sum insured</label>
                        <output htmlFor="sum" className="control-value">{formatINR(terms.sumInsuredInr)}/ha</output>
                      </div>
                      <input id="sum" type="range" min={5000} max={60000} step={1000} value={terms.sumInsuredInr}
                        style={sliderFill(terms.sumInsuredInr, 5000, 60000)}
                        onChange={(e) => setTerms((t) => ({ ...t, sumInsuredInr: Number(e.target.value) }))} />
                      <p className="help">Roughly the value of the crop at risk per hectare.</p>
                    </div>
                  </div>

                  <div className="formula-box">
                    <p className="micro">The payout rule, in plain sight</p>
                    <code>payout = sum insured ×<br />clip((trigger − rain%) ÷ (trigger − exit), 0, 1)</code>
                    <p>
                      No adjuster. No claim form. The season’s rain total alone decides — that simplicity is
                      both the product’s strength and its blind spot.
                    </p>
                  </div>
                </aside>

                <div className="studio-main">
                  <div className="metric-strip" aria-live="polite">
                    <div className="metric">
                      <span className="metric-label">Indicative premium</span>
                      <b>{formatINR(metrics.indicativePremiumInr)}</b>
                      <span className="metric-note">per season · mean payout + 20% loading</span>
                    </div>
                    <div className={`metric ${metrics.severeMissed > 0 ? 'is-brick' : 'is-forest'}`}>
                      <span className="metric-label">Severe years missed</span>
                      <b>{metrics.severeMissed} of {metrics.severeYears}</b>
                      <span className="metric-note">payout below 50% of modelled loss</span>
                    </div>
                    <div className="metric is-forest">
                      <span className="metric-label">Loss recovered</span>
                      <b>{formatPct(metrics.severeRecoveredShare)}</b>
                      <span className="metric-note">of severe-year modelled loss</span>
                    </div>
                    <div className="metric is-clay">
                      <span className="metric-label">False alarms</span>
                      <b>{formatPct(metrics.falseAlarmShare)}</b>
                      <span className="metric-note">of payout money, near-lossless years</span>
                    </div>
                    <div className="metric">
                      <span className="metric-label">Mean basis gap</span>
                      <b>{formatPct(metrics.meanAbsGap)}</b>
                      <span className="metric-note">of sum insured, per season</span>
                    </div>
                  </div>

                  <div className="panel chart-panel">
                    <div className="panel-head chart-head">
                      <div>
                        <p className="micro">X-ray · {district.name}, {district.state}</p>
                        <h3 className="panel-title">Modelled loss vs payout, 1990–2024</h3>
                        <p className="panel-sub">
                          Each season compares the modelled crop loss with what this policy pays. Click any
                          year for its story.
                        </p>
                      </div>
                      <label className="select-wrap">
                        <span>Season</span>
                        <select className="year-select" value={selectedYear}
                          onChange={(e) => setSelectedYear(Number(e.target.value))}
                          aria-label="Select season to inspect">
                          {district.seasons.map((s) => (
                            <option key={s.year} value={s.year}>{s.year}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <div className="chart-scroll">
                      <XrayChart seasons={district.seasons} terms={terms} selectedYear={selectedYear} onSelectYear={setSelectedYear} />
                    </div>
                    <div className="chart-foot">
                      <p className="chart-note">
                        {metrics.severeMissed > 0 ? (
                          <>Under these terms, <strong>{metrics.severeMissed} of {metrics.severeYears} severe seasons</strong> in {district.name} recover less than half their modelled loss. That shortfall is the basis gap.</>
                        ) : (
                          <>Under these terms, no severe season in {district.name} is mostly missed. Check the premium — closing the gap always costs something.</>
                        )}
                      </p>
                      <div className="legend">
                        <span><i style={{ background: C.clay }} />modelled loss</span>
                        <span><i style={{ background: C.brick }} />severe year mostly missed</span>
                        <span><i style={{ background: C.forest }} />payout</span>
                      </div>
                    </div>
                  </div>

                  {/* Year deep-dive */}
                  <div className="panel year-panel">
                    <div className={`verdict verdict-${verdict.tone}`}>
                      <p className="verdict-label"><span className="verdict-dot" />{verdict.label} · {season.year}</p>
                      <h4>{verdict.title}</h4>
                      <p>{verdict.body}</p>
                    </div>

                    <div className="fact-grid">
                      <div className="fact"><b>{season.rainMm.toFixed(0)} mm</b><span>Jun–Oct rain ({Math.round(season.rainPctOfNormal)}% of normal)</span></div>
                      <div className="fact"><b className={season.lossPct >= 0.2 ? 'neg' : undefined}>{Math.round(season.lossPct * 100)}%</b><span>modelled yield loss</span></div>
                      <div className="fact"><b>{formatINR(lossInr)}</b><span>modelled loss / ha</span></div>
                      <div className="fact"><b className={payInr > 0 ? 'pos' : 'neg'}>{formatINR(payInr)}</b><span>policy payout / ha</span></div>
                      <div className="fact"><b>{season.drySpellReproDays} days</b><span>longest dry spell at flowering</span></div>
                      <div className="fact"><b>{Math.round(minSoilFlowering)} mm</b><span>lowest soil water at flowering</span></div>
                      <div className="fact"><b>{season.wsi.toFixed(2)}</b><span>water satisfaction index (0–1)</span></div>
                      <div className="fact"><b>{formatINR(Math.max(lossInr - payInr, 0))}</b><span>uncovered gap / ha</span></div>
                    </div>

                    <div className="trace-head">
                      <p className="micro">Season trace · {season.year} · daily water balance</p>
                      <div className="legend">
                        <span><i style={{ background: C.rain }} />daily rain</span>
                        <span><i style={{ background: C.soil }} />soil water</span>
                        <span><i style={{ background: C.demand }} />crop demand (dashed)</span>
                        <span><i style={{ background: C.flower, border: '1px solid #EBD9C7' }} />flowering window</span>
                      </div>
                    </div>
                    <div className="chart-scroll">
                      <YearChart season={season} tawMm={district.tawMm} />
                    </div>
                    <p className="chart-note">
                      Sown 15 June; the 100-day window is the Kharif crop season. Soil bucket capacity for{' '}
                      {district.name} is {district.tawMm} mm ({district.soilNote}).
                    </p>
                  </div>
                </div>
              </div>

              {/* Auto-design — full-width band below the Studio grid */}
              <div className="panel autodesign">
                <div className="autodesign-copy">
                  <div className="step-head">
                    <span className="step-no">3</span>
                    <h3>Auto-design the trigger</h3>
                  </div>
                  <p className="autodesign-lede">
                    Grid-search {`trigger × exit`} combinations against all 35 seasons and keep the design
                    minimising a blended score: mean basis gap <strong>plus</strong> a penalty for severe years
                    missed. Cheap triggers can look good on average while missing disasters — the penalty
                    stops that.
                  </p>
                  <p className="autodesign-lede">
                    This is the step a cooperative, NGO or insurer would run <em>before</em> enrolling a single
                    farmer.
                  </p>
                  <div className="autodesign-actions">
                    {autoResult ? (
                      <p className="autodesign-status">
                        <CheckIcon size={15} />
                        <span>
                          Search complete — 81 designs checked across 35 seasons. Best fit for {district.name}:{' '}
                          <strong>{autoResult.terms.triggerPct}% trigger / {autoResult.terms.exitPct}% exit</strong>.
                          Move a slider to compare a different design, or switch district for a fresh search.
                        </span>
                      </p>
                    ) : (
                      <button type="button" className="btn btn-primary" onClick={runAutoDesign}>
                        <SlidersIcon size={16} /> Auto-design for {district.name}
                      </button>
                    )}
                    {worstMissed.length > 0 && (
                      <p className="worst-note">
                        Worst uncovered severe years here: {worstMissed.map(({ s }) => String(s.year)).join(' · ')}.
                      </p>
                    )}
                  </div>
                </div>

                <div className="autodesign-result">
                  {autoResult ? (
                    <>
                      {matchesOptimum && (
                        <p className="autodesign-match">
                          <CheckIcon size={15} />
                          <span>This is now your live policy — it matches the auto-designed optimum for {district.name} on all 35 seasons. Move a slider to explore a different design; the comparison updates live.</span>
                        </p>
                      )}
                      <div className="table-scroll" style={{ width: '100%' }}>
                        <table className="compare-table">
                          <thead>
                            <tr>
                              <th>Design</th>
                              <th>Trigger</th>
                              <th>Exit</th>
                              <th>Premium</th>
                              <th>Severe missed</th>
                              <th>Mean gap</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr>
                              <td>Your current design</td>
                              <td>{terms.triggerPct}%</td>
                              <td>{terms.exitPct}%</td>
                              <td>{formatINR(metrics.indicativePremiumInr)}</td>
                              <td>{metrics.severeMissed} of {metrics.severeYears}</td>
                              <td>{formatPct(metrics.meanAbsGap)}</td>
                            </tr>
                            <tr className="row-highlight">
                              <td>Auto-designed</td>
                              <td>{autoResult.terms.triggerPct}%</td>
                              <td>{autoResult.terms.exitPct}%</td>
                              <td>{formatINR(autoResult.indicativePremiumInr)}</td>
                              <td className={autoResult.severeMissed <= metrics.severeMissed ? 'win' : 'lose'}>
                                {autoResult.severeMissed} of {autoResult.severeYears}
                              </td>
                              <td className={autoResult.meanAbsGap <= metrics.meanAbsGap ? 'win' : 'lose'}>
                                {formatPct(autoResult.meanAbsGap)}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                      <p className="autodesign-note">
                        Reading it honestly: no trigger redesign eliminates basis risk. Timing losses — a dry
                        spell at flowering under a near-normal rain total — are invisible to <em>any</em>{' '}
                        seasonal-total trigger. The auto-design prices the trade-off between premium, average gap
                        and missed disasters in the open. Choosing the weights is a policy decision; Payout Gap
                        gives you 35 seasons of evidence to make it with.
                      </p>
                      {!matchesOptimum && (
                        <button type="button" className="btn btn-secondary"
                          onClick={() => {
                            setTerms({ ...autoResult.terms, sumInsuredInr: terms.sumInsuredInr });
                          }}>
                          Apply auto-designed terms <ArrowUpIcon size={15} />
                        </button>
                      )}
                    </>
                  ) : (
                    <div className="spec-list">
                      <div className="spec-row">
                        <span className="micro">Search space</span>
                        <p>81 designs — trigger 55–105% × exit 10–95% of normal rainfall</p>
                      </div>
                      <div className="spec-row">
                        <span className="micro">Objective</span>
                        <p>Mean |payout − loss| + 0.10 × share of severe years mostly missed</p>
                      </div>
                      <div className="spec-row">
                        <span className="micro">Output</span>
                        <p>Trigger, exit, indicative premium, severe years missed and mean gap — side by side with your current design</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="studio-actions">
                <div className="brief-actions">
                  <button type="button" className="btn btn-secondary" onClick={downloadBrief}>
                    <DownloadIcon size={16} /> Download stress-test brief <span className="btn-ext">.md</span>
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
                    <PrintIcon size={16} /> Print policy card <span className="btn-ext">PDF</span>
                  </button>
                </div>
                <p className="studio-actions-note">
                  Numbers update live from the baked 1990–2024 dataset — no server, no tracking.
                </p>
              </div>
            </div>
          </section>

          {/* ---------- Method ---------- */}
          <section className="section" id="method">
            <div className="wrap">
              <div className="section-head">
                <p className="eyebrow"><span className="eyebrow-index">03</span>Method &amp; limits</p>
                <h2>Transparent model, honest limits.</h2>
                <p>
                  No black box. Every number on this page comes from the equations below, run on real weather.
                  Where the model is a proxy, it says so.
                </p>
              </div>

              <div className="method-grid">
                <article className="method-card">
                  <span className="method-icon"><DropIcon size={19} /></span>
                  <h3>Real weather, baked in</h3>
                  <ul>
                    <li>Open-Meteo historical archive (ERA5-Land reanalysis): daily rainfall and FAO reference evapotranspiration, 1990–2024.</li>
                    <li>Season rainfall is the June–October total; <code>normal</code> is the mean 1990–2014 season rain for each district.</li>
                    <li>The dataset is generated once by <code>scripts/fetch-data.mjs</code> and baked into the site — reproducible, and works offline.</li>
                  </ul>
                </article>
                <article className="method-card">
                  <span className="method-icon"><SproutIcon size={19} /></span>
                  <h3>Crop-water model (FAO-style)</h3>
                  <ul>
                    <li>A daily soil-water bucket (capacity = TAW) tracks soil moisture through a 100-day window from 15 June; 80% of rain is effective.</li>
                    <li>Crop demand follows an FAO-56 style <code>Kc</code> curve; stress begins below half-full soil.</li>
                    <li>Stage-weighted Water Satisfaction Index (flowering counts most) drives an FAO-33 relative yield, normalised to the district’s median season, plus a penalty for long dry spells at flowering.</li>
                  </ul>
                </article>
                <article className="method-card">
                  <span className="method-icon"><SigmaIcon size={19} /></span>
                  <h3>Policy &amp; basis-risk math</h3>
                  <ul>
                    <li>Payout fraction is linear between trigger and exit (% of normal rain) — shown verbatim in the Studio.</li>
                    <li><strong>Severe year</strong> means modelled loss of 20% or more. <strong>Missed</strong> means payout covers under 50% of the modelled loss.</li>
                    <li>Indicative premium is mean historical payout × 1.20 loading. Auto-design minimises mean |payout − loss| + 0.10 × (share of severe years missed) over a trigger × exit grid — see <code>optimizerScore</code> in <code>src/lib/model.ts</code>.</li>
                  </ul>
                </article>
              </div>

              <div className="limits-box">
                <div className="limits-head">
                  <p className="micro">Read this before quoting a number</p>
                  <h3>What this tool is — and is not</h3>
                </div>
                <p>
                  Payout Gap’s “modelled loss” is an <strong>illustrative water-balance proxy</strong>, not measured
                  farm yield: real losses also depend on sowing dates, seed, pests, soil depth and management,
                  simplified here to published FAO-style coefficients. ERA5-Land is a roughly 9 km reanalysis grid,
                  not a rain gauge on a specific farm — that measurement gap is itself part of basis risk.
                  Thirty-five seasons of history describe the past climate, not a guarantee about the next one.
                  Nothing here is insurance advice, a premium quote, or a rate filing. It is an educational
                  stress-test that shows <em>how</em> to interrogate an index product before trusting it.
                </p>
              </div>

              <div className="table-block">
                <div className="table-head">
                  <h3>Model assumptions by district</h3>
                  <span className="micro">Table 1 · baked inputs</span>
                </div>
                <div className="table-scroll">
                  <table className="assumptions-table">
                    <thead>
                      <tr>
                        <th>District</th><th>Crop</th><th>Normal rain</th><th>Soil bucket (TAW)</th><th>Yield factor Ky</th><th>Median WSI</th><th>Soil note</th>
                      </tr>
                    </thead>
                    <tbody>
                      {DISTRICTS.map((d) => (
                        <tr key={d.id}>
                          <td><strong>{d.name}</strong>, {d.state}</td>
                          <td>{d.crop}</td>
                          <td>{d.rainNormalMm} mm</td>
                          <td>{d.tawMm} mm</td>
                          <td>{d.ky.toFixed(1)}</td>
                          <td>{d.wsiRef.toFixed(2)}</td>
                          <td>{d.soilNote}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </section>
        </main>

        <footer className="site-footer">
          <div className="wrap footer-grid">
            <div className="footer-brand">
              <a className="brand brand-footer" href="#top">
                <svg className="brand-mark" viewBox="0 0 28 28" aria-hidden="true">
                  <rect width="28" height="28" rx="7" fill="#2A7A66" />
                  <rect x="7" y="7.4" width="14" height="3.4" rx="1.3" fill="#F6F4EE" />
                  <rect x="7" y="12.3" width="5.5" height="3.4" rx="1.1" fill="#D2A27C" />
                  <rect x="7" y="17.2" width="9.5" height="3.4" rx="1.3" fill="#F6F4EE" />
                </svg>
                <span className="brand-name">Payout Gap</span>
              </a>
              <p>
                An X-ray for climate insurance: 35 seasons of real weather, a transparent crop-water model, and
                the policy math in plain sight — so the years a rainfall policy would miss can be seen (and
                fixed) before farmers pay a premium.
              </p>
            </div>
            <div className="footer-col">
              <h4>Data &amp; methods</h4>
              <p>
                Weather: <a href="https://open-meteo.com/en/docs/historical-weather-api" target="_blank" rel="noreferrer">Open-Meteo historical archive</a>{' '}
                (ERA5-Land, Copernicus). Methods: FAO-56 crop evapotranspiration and FAO-33 yield response,
                simplified as documented above and in the repository.
              </p>
            </div>
            <div className="footer-col">
              <h4>Project</h4>
              <ul className="footer-links">
                <li><a href={REPO_URL} target="_blank" rel="noreferrer">Source code on GitHub <ArrowRightIcon size={13} /></a></li>
                <li><a href={VIDEO_URL} target="_blank" rel="noreferrer">Demo walkthrough on YouTube <ArrowRightIcon size={13} /></a></li>
                <li><a href="#studio">Open the Policy Studio <ArrowRightIcon size={13} /></a></li>
                <li><a href="#method">Model assumptions &amp; limits <ArrowRightIcon size={13} /></a></li>
              </ul>
            </div>
          </div>
          <div className="wrap footer-bottom">
            <p>
              Educational tool, not insurance advice. Modelled loss is a water-balance proxy calibrated to
              published FAO-style coefficients, not observed farm yields; gridded reanalysis rainfall is not a
              farm rain gauge. Historical backtests do not guarantee future payouts. Dataset generated{' '}
              {GENERATED_AT.slice(0, 10)} · {NORMAL_PERIOD} rainfall normal · {DISTRICTS.length} districts × 35 seasons.
              AI coding assistance was used during development and is disclosed in the README.
            </p>
            <p className="footer-meta">MIT licensed · Data: Open-Meteo / ERA5-Land (Copernicus)</p>
          </div>
        </footer>
      </div>

      {/* Print-only policy card */}
      <div className="print-area" aria-hidden="true">
        <h1>Payout Gap — Policy Stress-Test Card</h1>
        <p>{district.name}, {district.state} · {district.crop} · 35 seasons (1990–2024) · {GENERATED_AT.slice(0, 10)}</p>
        <h2>Terms</h2>
        <table>
          <tbody>
            <tr><th>Trigger (payouts start below)</th><td>{terms.triggerPct}% of normal rain ({district.rainNormalMm} mm, {NORMAL_PERIOD})</td></tr>
            <tr><th>Exit (full payout at/below)</th><td>{terms.exitPct}% of normal rain</td></tr>
            <tr><th>Sum insured</th><td>{formatINR(terms.sumInsuredInr)}/ha</td></tr>
            <tr><th>Indicative premium</th><td>{formatINR(metrics.indicativePremiumInr)}/ha/season (mean payout + 20% loading)</td></tr>
          </tbody>
        </table>
        <h2>Historical performance (modelled)</h2>
        <table>
          <tbody>
            <tr><th>Severe-loss years (≥20% modelled loss)</th><td>{metrics.severeYears} of 35</td></tr>
            <tr><th>Severe years mostly missed</th><td>{metrics.severeMissed}</td></tr>
            <tr><th>Severe-year loss recovered</th><td>{formatPct(metrics.severeRecoveredShare)}</td></tr>
            <tr><th>False-alarm share of payouts</th><td>{formatPct(metrics.falseAlarmShare)}</td></tr>
            <tr><th>Mean absolute basis gap</th><td>{formatPct(metrics.meanAbsGap)} of sum insured</td></tr>
          </tbody>
        </table>
        <h2>Worst uncovered severe years</h2>
        <table>
          <thead><tr><th>Year</th><th>Rain (% normal)</th><th>Modelled loss</th><th>Payout</th><th>Gap</th></tr></thead>
          <tbody>
            {worstMissed.map(({ s, gap }) => (
              <tr key={s.year}>
                <td>{s.year}</td><td>{Math.round(s.rainPctOfNormal)}%</td>
                <td>{formatINR(modelledLossInr(s, terms))}</td>
                <td>{formatINR(payoutInr(s, terms))}</td>
                <td>{formatINR(Math.max(gap, 0))}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="fineprint">
          Educational stress-test only — not insurance advice or a premium quote. Modelled loss is a transparent
          FAO-style water-balance proxy, not measured yield. Weather data: Open-Meteo / ERA5-Land (Copernicus),
          1990–2024. Full methods and limitations: {REPO_URL}
        </p>
      </div>
    </>
  );
}
