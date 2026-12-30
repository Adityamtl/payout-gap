/**
 * Payout Gap — data pipeline.
 *
 * Fetches 35 years (1990–2024) of daily rainfall + FAO reference
 * evapotranspiration from the Open-Meteo historical archive (ERA5-Land
 * reanalysis) for five semi-arid rainfed Indian districts, runs the
 * soil-water model, and writes a compact baked dataset to
 * src/data/districts.json so the deployed site needs no runtime API.
 *
 * Run: npm run data
 *
 * NOTE: kc / stage weights / bucket / WSI / yield-factor below mirror
 * src/lib/model.ts — keep the two in sync (model.ts is pinned by unit tests).
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DISTRICTS = [
  {
    id: 'anantapur', name: 'Anantapur', state: 'Andhra Pradesh',
    crop: 'Groundnut', cropNote: 'Rainfed groundnut on sandy loams; among India\'s driest groundnut belts.',
    latitude: 14.6819, longitude: 77.6006, tawMm: 90, ky: 1.0,
    soilNote: 'Shallow sandy loam soils, low water-holding capacity (TAW ≈ 90 mm).',
  },
  {
    id: 'barmer', name: 'Barmer', state: 'Rajasthan',
    crop: 'Bajra (pearl millet)', cropNote: 'Bajra is the staple rainfed cereal of the Thar fringe.',
    latitude: 25.7521, longitude: 71.3964, tawMm: 70, ky: 1.0,
    soilNote: 'Arid sandy soils with very low water-holding capacity (TAW ≈ 70 mm).',
  },
  {
    id: 'kolar', name: 'Kolar', state: 'Karnataka',
    crop: 'Ragi (finger millet)', cropNote: 'Ragi grown rainfed on red sandy loams of the southern maidan.',
    latitude: 13.1357, longitude: 78.1325, tawMm: 90, ky: 1.0,
    soilNote: 'Red sandy loam soils (TAW ≈ 90 mm).',
  },
  {
    id: 'rajkot', name: 'Rajkot', state: 'Gujarat',
    crop: 'Groundnut', cropNote: 'Saurashtra groundnut belt, entirely rainfed in most blocks.',
    latitude: 22.3039, longitude: 70.8022, tawMm: 90, ky: 1.0,
    soilNote: 'Medium black and red soils (TAW ≈ 90 mm).',
  },
  {
    id: 'raichur', name: 'Raichur', state: 'Karnataka',
    crop: 'Pigeon pea (tur)', cropNote: 'Tur and other pulses grown rainfed across the Krishna basin drylands.',
    latitude: 16.2076, longitude: 77.35, tawMm: 90, ky: 1.0,
    soilNote: 'Black cotton soils, moderate depth (TAW ≈ 90 mm).',
  },
];

const YEARS = Array.from({ length: 35 }, (_, i) => 1990 + i); // 1990..2024
const NORMAL_YEARS = YEARS.filter((y) => y <= 2014);
const SEASON_DAYS = 100; // from 15 June
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clip = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;

function cropCoefficient(d) {
  if (d < 15) return 0.4;
  if (d < 45) return 0.4 + ((d - 15) / 30) * 0.6;
  if (d < 80) return 1.0;
  return 1.0 - ((d - 80) / 20) * 0.4;
}
function stageWeight(d) { return d < 35 ? 0.8 : d < 75 ? 1.4 : 0.9; }

function simulate(days, tawMm) {
  let soil = 0.5 * tawMm;
  const out = [];
  for (const x of days) {
    const kc = cropCoefficient(x.dayIndex);
    const etc = x.et0 * kc;
    const ks = clip(soil / (0.5 * tawMm), 0, 1);
    const eta = etc * ks;
    soil = clip(soil + 0.8 * x.rain - eta, 0, tawMm);
    out.push({ ...x, kc, etc, eta, soil });
  }
  let num = 0; let den = 0; let run = 0; let dryMax = 0;
  for (const d of out) {
    const w = stageWeight(d.dayIndex);
    num += w * d.eta; den += w * d.etc;
    if (d.dayIndex >= 35 && d.dayIndex <= 79) {
      if (d.rain < 1) { run += 1; dryMax = Math.max(dryMax, run); } else run = 0;
    }
  }
  return { daily: out, wsi: den > 0 ? num / den : 0, dryMax };
}

function yieldFactor(wsi, wsiRef, dryMax, ky) {
  const denom = 1 - ky * (1 - wsiRef);
  const base = denom > 0.15 ? (1 - ky * (1 - wsi)) / denom : wsi / Math.max(wsiRef, 0.01);
  const penalty = clip((dryMax - 14) * 0.01, 0, 0.3);
  return clip(base * (1 - penalty), 0.05, 1);
}

async function fetchWeather(lat, lon, name) {
  const url = `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}` +
    `&start_date=1990-06-01&end_date=2024-10-31&daily=precipitation_sum,et0_fao_evapotranspiration&timezone=Asia%2FKolkata`;
  for (let attempt = 0; attempt < 7; attempt++) {
    const res = await fetch(url);
    if (res.ok) return res.json();
    console.warn(`  ${name}: HTTP ${res.status} (attempt ${attempt + 1}/7), retrying…`);
    await sleep(1500 * (attempt + 1));
  }
  throw new Error(`Failed to fetch weather for ${name}`);
}

const districts = [];
for (const cfg of DISTRICTS) {
  console.log(`Fetching ${cfg.name}…`);
  const res = await fetchWeather(cfg.latitude, cfg.longitude, cfg.name);
  const d = res.daily;
  const byYear = new Map();
  for (let i = 0; i < d.time.length; i++) {
    const date = d.time[i];
    const y = +date.slice(0, 4);
    const m = +date.slice(5, 7);
    if (m < 6 || m > 10) continue;
    if (!byYear.has(y)) byYear.set(y, []);
    byYear.get(y).push({ date, rain: d.precipitation_sum[i] ?? 0, et0: d.et0_fao_evapotranspiration[i] ?? 0 });
  }

  const raw = YEARS.map((year) => {
    const all = byYear.get(year) ?? [];
    const seasonRain = all.reduce((a, x) => a + x.rain, 0); // Jun–Oct total
    const sow = new Date(`${year}-06-15T00:00:00Z`).getTime();
    const window = all
      .map((x) => ({ ...x, dayIndex: Math.round((new Date(`${x.date}T00:00:00Z`).getTime() - sow) / 864e5) }))
      .filter((x) => x.dayIndex >= 0 && x.dayIndex < SEASON_DAYS)
      .sort((a, b) => a.dayIndex - b.dayIndex);
    const sim = simulate(window, cfg.tawMm);
    return { year, seasonRain, ...sim };
  });

  const rainNormalMm = mean(raw.filter((s) => NORMAL_YEARS.includes(s.year)).map((s) => s.seasonRain));
  const wsiRef = median(raw.map((s) => s.wsi));

  const seasons = raw.map((s) => {
    const yf = yieldFactor(s.wsi, wsiRef, s.dryMax, cfg.ky);
    return {
      year: s.year,
      rainMm: r2(s.seasonRain),
      rainPctOfNormal: r2((s.seasonRain / rainNormalMm) * 100),
      wsi: r3(s.wsi),
      drySpellReproDays: s.dryMax,
      yieldFactor: r3(yf),
      lossPct: r3(1 - yf),
      rain: s.daily.map((x) => r2(x.rain)),
      et0: s.daily.map((x) => r2(x.et0)),
    };
  });

  const bad = seasons.filter((s) => s.yieldFactor < 0.8);
  console.log(`  ${cfg.name}: normal=${rainNormalMm.toFixed(0)}mm wsiRef=${wsiRef.toFixed(2)} severeYears=${bad.length}`);

  districts.push({
    ...cfg,
    rainNormalMm: Math.round(rainNormalMm),
    wsiRef: r3(wsiRef),
    source: 'Open-Meteo historical archive (ERA5-Land reanalysis), daily precipitation + FAO ET0, Asia/Kolkata',
    seasons,
  });
  await sleep(900);
}

const payload = {
  generatedAt: new Date().toISOString(),
  normalPeriod: '1990–2014 (mean Jun–Oct rainfall)',
  seasonWindow: '15 June + 100 days (Kharif crop window)',
  districts,
};

const outPath = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'districts.json');
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(payload));
console.log(`Wrote ${outPath} (${(JSON.stringify(payload).length / 1024).toFixed(0)} KB)`);
