import raw from '../data/districts.json';
import {
  runWaterBalance,
  type DayInput,
  type DistrictData,
  type Season,
} from './model';

interface RawSeason {
  year: number;
  rainMm: number;
  rainPctOfNormal: number;
  wsi: number;
  drySpellReproDays: number;
  yieldFactor: number;
  lossPct: number;
  rain: number[];
  et0: number[];
}

interface RawDistrict {
  id: string;
  name: string;
  state: string;
  crop: string;
  cropNote: string;
  latitude: number;
  longitude: number;
  tawMm: number;
  ky: number;
  soilNote: string;
  rainNormalMm: number;
  wsiRef: number;
  source: string;
  seasons: RawSeason[];
}

interface RawPayload {
  generatedAt: string;
  normalPeriod: string;
  seasonWindow: string;
  districts: RawDistrict[];
}

const payload = raw as unknown as RawPayload;

function dateFor(year: number, offsetDays: number): string {
  const d = new Date(Date.UTC(year, 5, 15) + offsetDays * 864e5);
  return d.toISOString().slice(0, 10);
}

function toSeason(s: RawSeason, tawMm: number): Season {
  const days: DayInput[] = s.rain.map((rainMm, i) => ({
    date: dateFor(s.year, i),
    rainMm,
    et0Mm: s.et0[i] ?? 0,
  }));
  return {
    year: s.year,
    rainMm: s.rainMm,
    rainPctOfNormal: s.rainPctOfNormal,
    wsi: s.wsi,
    drySpellReproDays: s.drySpellReproDays,
    yieldFactor: s.yieldFactor,
    lossPct: s.lossPct,
    // Re-run the tested bucket so the UI chart always matches the baked WSI story.
    daily: runWaterBalance(days, tawMm, `${s.year}-06-15`),
  };
}

export const GENERATED_AT = payload.generatedAt;
export const NORMAL_PERIOD = payload.normalPeriod;
export const SEASON_WINDOW = payload.seasonWindow;

export const DISTRICTS: DistrictData[] = payload.districts.map((d) => ({
  id: d.id,
  name: d.name,
  state: d.state,
  crop: d.crop,
  cropNote: d.cropNote,
  latitude: d.latitude,
  longitude: d.longitude,
  tawMm: d.tawMm,
  ky: d.ky,
  soilNote: d.soilNote,
  rainNormalMm: d.rainNormalMm,
  wsiRef: d.wsiRef,
  source: d.source,
  seasons: d.seasons.map((s) => toSeason(s, d.tawMm)),
}));

export function getDistrict(id: string): DistrictData {
  return DISTRICTS.find((d) => d.id === id) ?? DISTRICTS[0];
}
