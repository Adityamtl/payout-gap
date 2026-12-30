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

const DEFAULT_TERMS: PolicyTerms = { triggerPct: 80, exitPct: 50, sumInsuredInr: 20000 };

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
      title: `${season.year}: plenty of rain on paper, failure in the field`,
      body: `Seasonal rain looks deceptively normal (${rainWord}), so a rainfall-total policy pays ₹0–${formatINR(pay)}. But the crop didn't experience a seasonal total — it experienced timing. ${timing} The water-balance model puts the loss at ${Math.round(season.lossPct * 100)}% (${formatINR(loss)}/ha). This is basis risk: the gap between what the index measured and what the farmer lost.`,
    };
  }
  if (missed) {
    return {
      tone: 'bad',
      title: `${season.year}: a bad year the policy mostly slept through`,
      body: `Rain fell short (${rainWord}) and the crop-model loss reached ${Math.round(season.lossPct * 100)}% (${formatINR(loss)}/ha) — yet this policy paid only ${formatINR(pay)}/ha. ${timing} Raise the trigger (or narrow the trigger–exit band) in the Studio and watch ${season.year} change colour.`,
    };
  }
  if (severe) {
    return {
      tone: 'good',
      title: `${season.year}: a severe year — and the policy showed up`,
      body: `Rain came in at ${rainWord}. The model estimates a ${Math.round(season.lossPct * 100)}% loss (${formatINR(loss)}/ha) and the policy paid ${formatINR(pay)}/ha automatically, with no claim form and no loss adjuster. Covering ${Math.round((pay / Math.max(loss, 1)) * 100)}% of the modelled loss is what basis risk looks like when it is small.`,
    };
  }
  if (pay > 0 && season.lossPct < 0.1) {
    return {
      tone: 'warn',
      title: `${season.year}: the policy paid, though the crop was mostly fine`,
      body: `Rain was low (${rainWord}) so the index triggered a ${formatINR(pay)}/ha payout — but the modelled loss was only ${Math.round(season.lossPct * 100)}% (${formatINR(loss)}/ha). These false alarms are the premium's other leak: money paid in good years is money loaded into next year's premium.`,
    };
  }
  return {
    tone: 'good',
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
Built for Dev Winter of Creativity. Data: Open-Meteo / ERA5-Land (Copernicus). Methods and limits: see the project README.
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
          <div className="wrap">
            <a className="brand" href="#top">
              <span className="brand-mark" aria-hidden="true">💧</span>
              <span>
                <span className="brand-name">Payout<span>Gap</span></span>
                <span className="brand-sub" style={{ display: 'block' }}>An X-ray for climate insurance</span>
              </span>
            </a>
            <nav className="site-nav" aria-label="Sections">
              <a href="#problem">The problem</a>
              <a href="#studio">Policy Studio</a>
              <a href="#method">Method &amp; limits</a>
            </nav>
            <span className="hackathon-chip">Dev Winter of Creativity</span>
          </div>
        </header>

        <main id="top">
          {/* ---------- Hero ---------- */}
          <section className="hero">
            <div className="wrap hero-grid">
              <div>
                <span className="hero-eyebrow">🌧️ Parametric insurance · climate risk · fintech</span>
                <h1>When the rains fail, does the <span className="hl">payout</span> arrive?</h1>
                <p className="hero-lede">
                  Climate insurance promises to pay farmers when the weather turns — no claim forms, no loss
                  adjusters. But many policies pay on a <strong>rainfall number</strong>, not on the harvest.
                  In the years that mismatch hurts most, it has a name: <strong>basis risk</strong>.
                  Payout Gap X-rays 35 real seasons for a district, shows exactly which bad years a policy
                  would miss — then redesigns the trigger before the season starts.
                </p>
                <div className="hero-cta">
                  <a className="btn btn-primary" href="#studio">X-ray a policy ↓</a>
                  <a className="btn btn-ghost" href="#method">How the model works</a>
                </div>
                <div className="hero-stats">
                  <div className="hero-stat"><b>35</b><span>seasons per district</span></div>
                  <div className="hero-stat"><b>5</b><span>semi-arid districts</span></div>
                  <div className="hero-stat"><b>1990–2024</b><span>real ERA5 weather</span></div>
                  <div className="hero-stat"><b>0</b><span>APIs at runtime — baked data</span></div>
                </div>
              </div>
              <div className="rainprint-card">
                <h3>{district.name} — 35 seasons of rain</h3>
                <p className="rainprint-sub">
                  Kharif rainfall as % of the {NORMAL_PERIOD.split(' ')[0]} normal ({district.rainNormalMm} mm).
                  The dashed line is <em>your</em> trigger from the Studio below.
                </p>
                <RainPrint seasons={district.seasons} triggerPct={terms.triggerPct} selectedYear={selectedYear} />
                <div className="rainprint-legend">
                  <span><i style={{ background: '#2dd4bf' }} />policy would pay</span>
                  <span><i style={{ background: '#6483ad' }} />no payout</span>
                  <span><i style={{ background: 'transparent', border: '2px solid #f87171' }} />severe loss despite rain at/above trigger</span>
                </div>
              </div>
            </div>
          </section>

          {/* ---------- Problem ---------- */}
          <section className="section" id="problem">
            <div className="wrap">
              <div className="section-head">
                <span className="kicker">The problem</span>
                <h2>Insurance that pays on weather, <span className="accent">not on harvests</span></h2>
                <p>
                  Index insurance is a brilliant idea with a known flaw: the index can look fine while the crop
                  fails — rain that arrives too late, a dry spell at flowering, a total that hides terrible
                  timing. Farmers who paid premiums and got nothing stop trusting the product. Payout Gap makes
                  that gap visible, season by season, district by district.
                </p>
              </div>
              <div className="problem-strip">
                <article className="problem-card">
                  <span className="num">{PORTFOLIO.severe}</span>
                  <h3>severe-loss seasons in 35 years × 5 districts</h3>
                  <p>
                    Our transparent soil-water model flags {PORTFOLIO.severe} of {PORTFOLIO.seasons} seasons
                    (1990–2024) with a modelled loss of 20% or more for rainfed groundnut, bajra, ragi and tur.
                  </p>
                </article>
                <article className="problem-card">
                  <span className="num">{PORTFOLIO.missed}</span>
                  <h3>of them a typical policy mostly misses</h3>
                  <p>
                    Under a common default design (pays below 80% of normal rain, full payout at 50%),{' '}
                    {PORTFOLIO.missed} severe seasons recover less than half their modelled loss — computed live
                    from the same dataset you are about to explore.
                  </p>
                </article>
                <article className="problem-card">
                  <span className="num">{PORTFOLIO.timingStories}</span>
                  <h3>“normal rain, failed crop” years</h3>
                  <p>
                    In {PORTFOLIO.timingStories} severe seasons, total rainfall was at least 85% of normal. A
                    seasonal-total trigger cannot see them coming. Timing can — if you model the water, not
                    just the total.
                  </p>
                </article>
              </div>
            </div>
          </section>

          {/* ---------- Studio ---------- */}
          <section className="section" id="studio" style={{ background: 'var(--paper-2)', paddingTop: 20 }}>
            <div className="wrap">
              <div className="section-head">
                <span className="kicker">Policy Studio</span>
                <h2>Design the policy, <span className="accent">watch 35 seasons answer</span></h2>
                <p>
                  Pick a district, slide the trigger and exit, and every season from 1990 to 2024 is re-priced
                  instantly against modelled crop loss. Click any year to see <em>why</em> the payout did or
                  didn’t arrive.
                </p>
              </div>

              <div className="studio-grid">
                <div className="panel" aria-label="Policy controls">
                  <h3>1 · Choose a district</h3>
                  <p className="hint">{district.cropNote}</p>
                  <div className="district-list" role="group" aria-label="District">
                    {DISTRICTS.map((d) => (
                      <button key={d.id} type="button" className="district-btn"
                        aria-pressed={d.id === districtId} onClick={() => setDistrictId(d.id)}>
                        <span>
                          <span className="d-name">{d.name}</span>
                          <span className="d-meta">{d.state} · {d.crop}</span>
                        </span>
                        <span className="d-rain">
                          <b>{d.rainNormalMm} mm</b>
                          <span>normal rain</span>
                        </span>
                      </button>
                    ))}
                  </div>

                  <h3>2 · Set the rainfall trigger</h3>
                  <p className="hint">Percent of normal ({NORMAL_PERIOD}) Kharif rainfall.</p>
                  <div className="control">
                    <div className="control-head">
                      <label htmlFor="trigger">Trigger — payouts start below</label>
                      <span className="control-value">{terms.triggerPct}%</span>
                    </div>
                    <input id="trigger" type="range" min={55} max={105} step={1} value={terms.triggerPct}
                      style={sliderFill(terms.triggerPct, 55, 105)}
                      onChange={(e) => setTrigger(Number(e.target.value))} />
                    <p className="help">Higher trigger = pays more often (and costs more). Lower = cheaper, but misses more bad years.</p>
                  </div>
                  <div className="control">
                    <div className="control-head">
                      <label htmlFor="exit">Exit — full payout at/below</label>
                      <span className="control-value">{terms.exitPct}%</span>
                    </div>
                    <input id="exit" type="range" min={10} max={95} step={1} value={terms.exitPct}
                      style={sliderFill(terms.exitPct, 10, 95)}
                      onChange={(e) => setExit(Number(e.target.value))} />
                    <p className="help">The trigger→exit band controls how fast payouts ramp up as rain fails.</p>
                  </div>
                  <div className="control">
                    <div className="control-head">
                      <label htmlFor="sum">Sum insured</label>
                      <span className="control-value">{formatINR(terms.sumInsuredInr)}/ha</span>
                    </div>
                    <input id="sum" type="range" min={5000} max={60000} step={1000} value={terms.sumInsuredInr}
                      style={sliderFill(terms.sumInsuredInr, 5000, 60000)}
                      onChange={(e) => setTerms((t) => ({ ...t, sumInsuredInr: Number(e.target.value) }))} />
                    <p className="help">Roughly the value of the crop at risk per hectare.</p>
                  </div>

                  <div className="formula-box">
                    <p className="f-title">The payout rule, in plain sight</p>
                    <code>payout = sum insured × clip((trigger − rain%) ÷ (trigger − exit), 0, 1)</code>
                    <p style={{ marginTop: 8 }}>
                      No adjuster. No claim form. The season’s rain total alone decides — that simplicity is
                      both the product’s genius and its blind spot.
                    </p>
                  </div>
                </div>

                <div>
                  <div className="kpi-row" aria-live="polite">
                    <div className="kpi">
                      <b>{formatINR(metrics.indicativePremiumInr)}</b>
                      <span>indicative premium / season (mean payout + 20% loading)</span>
                    </div>
                    <div className={`kpi ${metrics.severeMissed > 0 ? 'alert' : 'good'}`}>
                      <b>{metrics.severeMissed} of {metrics.severeYears}</b>
                      <span>severe-loss years mostly missed (payout &lt; 50% of loss)</span>
                    </div>
                    <div className="kpi good">
                      <b>{formatPct(metrics.severeRecoveredShare)}</b>
                      <span>of severe-year modelled loss recovered by payouts</span>
                    </div>
                    <div className="kpi warn">
                      <b>{formatPct(metrics.falseAlarmShare)}</b>
                      <span>of payout money lands in near-lossless years</span>
                    </div>
                    <div className="kpi">
                      <b>{formatPct(metrics.meanAbsGap)}</b>
                      <span>mean basis gap, as % of sum insured, per season</span>
                    </div>
                  </div>

                  <div className="panel">
                    <div className="chart-head">
                      <div>
                        <p className="chart-title">{district.name}: modelled loss vs payout, 1990–2024</p>
                        <p className="chart-sub">
                          Amber = modelled crop loss. Teal = what this policy pays. Red = a severe year the
                          policy mostly missed. Click any year for its story.
                        </p>
                      </div>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700, fontSize: 14 }}>
                        Season
                        <select className="year-select" value={selectedYear}
                          onChange={(e) => setSelectedYear(Number(e.target.value))}
                          aria-label="Select season to inspect">
                          {district.seasons.map((s) => (
                            <option key={s.year} value={s.year}>{s.year}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <XrayChart seasons={district.seasons} terms={terms} selectedYear={selectedYear} onSelectYear={setSelectedYear} />
                    <p className="chart-note">
                      {metrics.severeMissed > 0 ? (
                        <>Under these terms, <strong>{metrics.severeMissed} of {metrics.severeYears} severe seasons</strong> in {district.name} recover less than half their modelled loss. That shortfall is the basis gap.</>
                      ) : (
                        <>Under these terms, no severe season in {district.name} is mostly missed. Check the premium — closing the gap always costs something.</>
                      )}
                    </p>
                    <div className="legend" style={{ marginTop: 8 }}>
                      <span><i style={{ background: '#d97706' }} />modelled loss</span>
                      <span><i style={{ background: '#dc2626' }} />severe year mostly missed</span>
                      <span><i style={{ background: '#0d9488' }} />payout</span>
                    </div>
                  </div>

                  {/* Year deep-dive */}
                  <div className="panel year-detail">
                    <div className={`verdict ${verdict.tone}`}>
                      <h4>{verdict.title}</h4>
                      <p>{verdict.body}</p>
                    </div>
                    <div className="fact-grid">
                      <div className="fact"><b>{season.rainMm.toFixed(0)} mm</b><span>Jun–Oct rain ({Math.round(season.rainPctOfNormal)}% of normal)</span></div>
                      <div className="fact"><b className={season.lossPct >= 0.2 ? 'neg' : undefined}>{Math.round(season.lossPct * 100)}%</b><span>modelled yield loss</span></div>
                      <div className="fact"><b className="neg">{formatINR(lossInr)}</b><span>modelled loss / ha</span></div>
                      <div className="fact"><b className={payInr > 0 ? 'pos' : 'neg'}>{formatINR(payInr)}</b><span>policy payout / ha</span></div>
                      <div className="fact"><b>{season.drySpellReproDays} days</b><span>longest dry spell at flowering</span></div>
                      <div className="fact"><b>{Math.round(minSoilFlowering)} mm</b><span>lowest soil water at flowering</span></div>
                      <div className="fact"><b>{season.wsi.toFixed(2)}</b><span>water satisfaction index (0–1)</span></div>
                      <div className="fact"><b>{formatINR(Math.max(lossInr - payInr, 0))}</b><span>uncovered gap / ha</span></div>
                    </div>
                    <YearChart season={season} tawMm={district.tawMm} />
                    <div className="legend" style={{ marginTop: 10 }}>
                      <span><i style={{ background: '#0d9488' }} />daily rain</span>
                      <span><i style={{ background: '#d97706' }} />soil water in bucket</span>
                      <span><i style={{ background: '#94a3b8', borderRadius: 2 }} />crop water demand (dashed)</span>
                      <span><i style={{ background: 'rgba(217,119,6,0.25)' }} />flowering window</span>
                    </div>
                    <p className="chart-note">
                      Sown 15 June; the 100-day window is the Kharif crop season. Soil bucket capacity for{' '}
                      {district.name} is {district.tawMm} mm ({district.soilNote}).
                    </p>
                  </div>

                  {/* Auto-design */}
                  <div className="autodesign">
                    <h3>3 · Let the data redesign the trigger</h3>
                    <p>
                      Grid-search {`trigger × exit`} combinations against all 35 seasons and keep the design
                      minimising a blended score: mean basis gap <strong>plus</strong> a penalty for severe
                      years missed (cheap triggers can look good on average while missing disasters). This is
                      the moment a cooperative, NGO or insurer would run <em>before</em> enrolling a single farmer.
                    </p>
                    <button type="button" className="btn btn-amber" onClick={runAutoDesign}>
                      ⚡ Auto-design for {district.name}
                    </button>
                    {autoResult && (
                      <>
                        <table className="compare-table">
                          <thead>
                            <tr><th>Design</th><th>Trigger / Exit</th><th>Premium</th><th>Severe missed</th><th>Mean gap</th></tr>
                          </thead>
                          <tbody>
                            <tr>
                              <td>Your current design</td>
                              <td>{terms.triggerPct}% / {terms.exitPct}%</td>
                              <td>{formatINR(metrics.indicativePremiumInr)}</td>
                              <td>{metrics.severeMissed} of {metrics.severeYears}</td>
                              <td>{formatPct(metrics.meanAbsGap)}</td>
                            </tr>
                            <tr>
                              <td>Auto-designed</td>
                              <td>{autoResult.terms.triggerPct}% / {autoResult.terms.exitPct}%</td>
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
                        <p style={{ marginTop: 14 }}>
                          Reading it honestly: no trigger redesign eliminates basis risk — timing losses (like a
                          dry spell at flowering under a near-normal rain total) are invisible to <em>any</em>{' '}
                          seasonal-total trigger. The auto-design prices the trade-off between premium, average
                          gap and missed disasters in the open; choosing the weights is a policy decision, and
                          Payout Gap gives you 35 seasons of evidence to make it with.
                        </p>
                        <button type="button" className="btn btn-primary"
                          onClick={() => { setTerms({ ...autoResult.terms, sumInsuredInr: terms.sumInsuredInr }); setAutoResult(null); }}>
                          Apply auto-designed terms ↑
                        </button>
                      </>
                    )}
                  </div>

                  <div className="brief-actions">
                    <button type="button" className="btn btn-outline" onClick={downloadBrief}>
                      ⬇ Download stress-test brief (.md)
                    </button>
                    <button type="button" className="btn btn-outline" onClick={() => window.print()}>
                      🖨 Print policy card (PDF)
                    </button>
                  </div>
                  {worstMissed.length > 0 && (
                    <p className="chart-note" style={{ marginTop: 14 }}>
                      Worst uncovered severe years here: {worstMissed.map(({ s }) => String(s.year)).join(' · ')}.
                      Select any of them above for the full story.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* ---------- Method ---------- */}
          <section className="section" id="method">
            <div className="wrap">
              <div className="section-head">
                <span className="kicker">Method &amp; limits</span>
                <h2>Transparent model, <span className="accent">honest limits</span></h2>
                <p>
                  No black box. Every number on this page comes from the equations below, run on real weather.
                  Where the model is a proxy, it says so.
                </p>
              </div>
              <div className="method-grid">
                <article className="method-card">
                  <h3>🌦️ Real weather, baked in</h3>
                  <ul>
                    <li>Open-Meteo historical archive (ERA5-Land reanalysis): daily rainfall + FAO reference evapotranspiration, 1990–2024.</li>
                    <li>Season rainfall = June–October total; <code>normal</code> = mean 1990–2014 season rain per district.</li>
                    <li>The dataset is generated once by <code>scripts/fetch-data.mjs</code> and baked into the site — reproducible, and works offline.</li>
                  </ul>
                </article>
                <article className="method-card">
                  <h3>🌱 Crop-water model (FAO-style)</h3>
                  <ul>
                    <li>A daily soil-water bucket (capacity = TAW) tracks soil moisture through a 100-day window from 15 June; 80% of rain is effective.</li>
                    <li>Crop demand follows an FAO-56 style <code>Kc</code> curve; stress begins below half-full soil.</li>
                    <li>Stage-weighted Water Satisfaction Index (flowering counts most) → FAO-33 relative yield, normalised to the district’s median season, plus a penalty for long dry spells at flowering.</li>
                  </ul>
                </article>
                <article className="method-card">
                  <h3>📐 Policy &amp; basis-risk math</h3>
                  <ul>
                    <li>Payout fraction is linear between trigger and exit (% of normal rain) — shown verbatim in the Studio.</li>
                    <li><strong>Severe year</strong> = modelled loss ≥ 20%. <strong>Missed</strong> = payout covers &lt; 50% of modelled loss.</li>
                    <li>Indicative premium = mean historical payout × 1.20 loading. The optimizer minimises mean |payout − loss| + 0.10 × (share of severe years missed) over a trigger×exit grid — documented in <code>optimizerScore</code>.</li>
                  </ul>
                </article>
              </div>

              <div className="limits-box">
                <h3>⚠️ What this tool is — and is not</h3>
                <p>
                  Payout Gap’s “modelled loss” is an <strong>illustrative water-balance proxy</strong>, not measured
                  farm yield: real losses also depend on sowing dates, seed, pests, soil depth and management,
                  simplified here to published FAO-style coefficients. ERA5-Land is a ~9 km reanalysis grid, not a
                  rain gauge on a specific farm — that measurement gap is itself part of basis risk. Thirty-five
                  seasons of history describe the past climate, not a guarantee about the next one. Nothing here
                  is insurance advice, a premium quote, or a rate filing; it is an educational stress-test that
                  shows <em>how</em> to interrogate an index product before trusting it.
                </p>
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
          </section>
        </main>

        <footer className="site-footer">
          <div className="wrap">
            <div>
              <h4>Payout Gap</h4>
              <p>
                An X-ray for climate insurance: 35 seasons of real weather, a transparent crop-water model,
                and the policy math in plain sight — so the years a rainfall policy would miss can be seen
                (and fixed) before farmers pay a premium.
              </p>
            </div>
            <div>
              <h4>Data &amp; methods</h4>
              <p>
                Weather: <a href="https://open-meteo.com/en/docs/historical-weather-api" target="_blank" rel="noreferrer">Open-Meteo historical archive</a>{' '}
                (ERA5-Land, Copernicus). Methods: FAO-56 crop evapotranspiration &amp; FAO-33 yield response,
                simplified as documented on this page and in the repository.
              </p>
            </div>
            <div>
              <h4>Built for</h4>
              <p>
                Dev Winter of Creativity — a global multidisciplinary innovation hackathon.
                Financial Technology &amp; Economics track, with Sustainability and Data Science.
              </p>
            </div>
          </div>
          <div className="wrap">
            <p className="disclaimer">
              ⚠️ Educational tool, not insurance advice. Modelled loss is a water-balance proxy calibrated to
              published FAO-style coefficients, not observed farm yields; gridded reanalysis rainfall is not a
              farm rain gauge. Historical backtests do not guarantee future payouts. Dataset generated{' '}
              {GENERATED_AT.slice(0, 10)} · {NORMAL_PERIOD} rainfall normal · {DISTRICTS.length} districts × 35 seasons.
              AI coding assistance was used during development and is disclosed in the repository README.
            </p>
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
          1990–2024. Full methods and limitations: Payout Gap project page.
        </p>
      </div>
    </>
  );
}
