import { clip, modelledLossInr, payoutInr, type PolicyTerms, type Season } from '../lib/model';

const DARK_AXIS = '#7d90ad';
const LIGHT_AXIS = '#8296b3';

/** Hero "rain print": 35 seasons of rainfall (% of normal) for the selected district. */
export function RainPrint({
  seasons,
  triggerPct,
  selectedYear,
}: {
  seasons: Season[];
  triggerPct: number;
  selectedYear: number;
}) {
  const W = 640;
  const H = 300;
  const padL = 44;
  const padB = 34;
  const padT = 18;
  const plotW = W - padL - 12;
  const plotH = H - padT - padB;
  const maxPct = 180;
  const y = (v: number) => padT + plotH - (clip(v, 0, maxPct) / maxPct) * plotH;
  const bw = plotW / seasons.length;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart-svg" role="img"
      aria-label={`Rainfall as percentage of normal for each season, ${seasons[0]?.year} to ${seasons[seasons.length - 1]?.year}`}>
      {[0, 50, 100, 150].map((v) => (
        <g key={v}>
          <line x1={padL} x2={W - 12} y1={y(v)} y2={y(v)}
            stroke={v === 100 ? '#5b7ba6' : 'rgba(255,255,255,0.08)'}
            strokeDasharray={v === 100 ? '5 5' : undefined} strokeWidth="1" />
          <text x={padL - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill={DARK_AXIS}>{v}%</text>
        </g>
      ))}
      <line x1={padL} x2={W - 12} y1={y(triggerPct)} y2={y(triggerPct)}
        stroke="#f2b04e" strokeWidth="1.6" strokeDasharray="7 4" />
      <text x={W - 14} y={y(triggerPct) - 6} textAnchor="end" fontSize="11.5" fontWeight="700" fill="#f2b04e">
        trigger {triggerPct}%
      </text>
      {seasons.map((s, i) => {
        const pays = s.rainPctOfNormal < triggerPct;
        const missed = s.lossPct >= 0.2 && s.rainPctOfNormal >= triggerPct;
        const x = padL + i * bw + 1.5;
        const h = Math.max(2, y(0) - y(s.rainPctOfNormal));
        return (
          <g key={s.year}>
            <rect x={x} y={y(s.rainPctOfNormal)} width={bw - 3} height={h} rx="2.5"
              fill={pays ? '#2dd4bf' : '#6483ad'}
              stroke={missed ? '#f87171' : 'none'} strokeWidth={missed ? 2 : 0}
              opacity={s.year === selectedYear ? 1 : 0.88}>
              <title>{`${s.year}: ${Math.round(s.rainPctOfNormal)}% of normal rain, modelled loss ${Math.round(s.lossPct * 100)}%`}</title>
            </rect>
            {s.year % 5 === seasons[0].year % 5 && (
              <text x={x + (bw - 3) / 2} y={H - 12} textAnchor="middle" fontSize="11" fill={DARK_AXIS}>{s.year}</text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** The X-ray: modelled loss vs payout for every season. */
export function XrayChart({
  seasons,
  terms,
  selectedYear,
  onSelectYear,
}: {
  seasons: Season[];
  terms: PolicyTerms;
  selectedYear: number;
  onSelectYear: (year: number) => void;
}) {
  const W = 980;
  const H = 380;
  const padL = 64;
  const padR = 14;
  const padT = 16;
  const padB = 40;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const groupW = plotW / seasons.length;
  const barW = Math.max(4, groupW * 0.34);
  const y = (v: number) => padT + plotH - clip(v / terms.sumInsuredInr, 0, 1) * plotH;
  const fmtK = (v: number) => `₹${Math.round(v / 1000)}k`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart-svg" role="img"
      aria-label="Bar chart comparing modelled crop loss in amber with policy payout in teal for each season. Red outlines mark severe-loss years the policy mostly missed.">
      {[0, 0.25, 0.5, 0.75, 1].map((f) => (
        <g key={f}>
          <line x1={padL} x2={W - padR} y1={y(f * terms.sumInsuredInr)} y2={y(f * terms.sumInsuredInr)}
            stroke="#e7dfca" strokeWidth="1" />
          <text x={padL - 10} y={y(f * terms.sumInsuredInr) + 4} textAnchor="end" fontSize="12" fill={LIGHT_AXIS}>
            {fmtK(f * terms.sumInsuredInr)}
          </text>
        </g>
      ))}
      {seasons.map((s, i) => {
        const loss = modelledLossInr(s, terms);
        const pay = payoutInr(s, terms);
        const missed = s.lossPct >= 0.2 && pay < 0.5 * loss;
        const gx = padL + i * groupW;
        const cx = gx + groupW / 2;
        const selected = s.year === selectedYear;
        return (
          <g key={s.year} className="year-group" role="button" tabIndex={-1}
            aria-label={`${s.year}: modelled loss ₹${Math.round(loss)}, payout ₹${Math.round(pay)}${missed ? ', severe year mostly missed' : ''}`}
            onClick={() => onSelectYear(s.year)}>
            <title>{`${s.year} — loss ₹${Math.round(loss).toLocaleString('en-IN')} · payout ₹${Math.round(pay).toLocaleString('en-IN')}${missed ? ' · MISSED' : ''}`}</title>
            {selected && (
              <rect x={gx + 1.5} y={padT - 4} width={groupW - 3} height={plotH + 8} rx="6"
                fill="rgba(217,119,6,0.10)" stroke="#d97706" strokeWidth="1.4" />
            )}
            <rect className="bar-loss" x={cx - barW - 1.5} y={y(loss)} width={barW}
              height={Math.max(loss > 0 ? 2 : 0, y(0) - y(loss))} rx="2.5"
              fill={missed ? '#dc2626' : '#d97706'}
              stroke={missed ? '#7f1d1d' : 'none'} strokeWidth="1.2" />
            <rect className="bar-pay" x={cx + 1.5} y={y(pay)} width={barW}
              height={Math.max(pay > 0 ? 2 : 0, y(0) - y(pay))} rx="2.5" fill="#0d9488" />
            {s.year % 5 === 0 && (
              <text x={cx} y={H - 14} textAnchor="middle" fontSize="12" fill={LIGHT_AXIS}>{s.year}</text>
            )}
            {s.year === seasons[0].year && (
              <text x={cx} y={H - 14} textAnchor="middle" fontSize="12" fill={LIGHT_AXIS}>{s.year}</text>
            )}
          </g>
        );
      })}
      <text x={padL} y={padT - 2} fontSize="12" fill={LIGHT_AXIS}>₹ / hectare per season</text>
    </svg>
  );
}

/** One season deep-dive: daily rain bars, soil-water line, crop demand, flowering shade. */
export function YearChart({ season, tawMm }: { season: Season; tawMm: number }) {
  const W = 980;
  const H = 360;
  const padL = 56;
  const padR = 64;
  const padT = 18;
  const padB = 42;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const n = season.daily.length;
  const x = (i: number) => padL + (i / Math.max(n - 1, 1)) * plotW;
  const maxRain = Math.max(20, ...season.daily.map((d) => d.rainMm));
  const rainY = (v: number) => padT + plotH - (v / maxRain) * plotH;
  const soilY = (v: number) => padT + plotH - (v / tawMm) * plotH;
  const bw = Math.max(2, plotW / n - 1);
  const soilLine = season.daily.map((d, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${soilY(d.soilMm).toFixed(1)}`).join(' ');
  const etcLine = season.daily.map((d, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${soilY(d.etcMm).toFixed(1)}`).join(' ');

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart-svg" role="img"
      aria-label={`Daily rainfall and soil moisture for ${season.year}. Shaded band is the flowering window, days 35 to 79 after sowing.`}>
      <rect x={x(35)} y={padT} width={x(79) - x(35)} height={plotH} fill="rgba(217,119,6,0.09)" />
      <text x={x(35) + 8} y={padT + 16} fontSize="12.5" fontWeight="700" fill="#b45309">
        flowering window (days 35–79)
      </text>
      {[0, 0.5, 1].map((f) => (
        <g key={f}>
          <line x1={padL} x2={W - padR} y1={soilY(f * tawMm)} y2={soilY(f * tawMm)} stroke="#e7dfca" strokeWidth="1" />
          <text x={padL - 10} y={soilY(f * tawMm) + 4} textAnchor="end" fontSize="12" fill={LIGHT_AXIS}>
            {Math.round(f * maxRain)}mm
          </text>
          <text x={W - padR + 10} y={soilY(f * tawMm) + 4} fontSize="12" fill="#b45309">
            {Math.round(f * tawMm)}mm
          </text>
        </g>
      ))}
      {season.daily.map((d, i) => (
        <rect key={d.date} x={x(i) - bw / 2} y={rainY(d.rainMm)} width={bw}
          height={Math.max(d.rainMm > 0 ? 2 : 0, rainY(0) - rainY(d.rainMm))} rx="1.5" fill="#0d9488" opacity="0.85">
          <title>{`${d.date}: ${d.rainMm.toFixed(1)} mm rain · soil ${d.soilMm.toFixed(0)} mm`}</title>
        </rect>
      ))}
      <path d={etcLine} fill="none" stroke="#94a3b8" strokeWidth="1.6" strokeDasharray="6 5" />
      <path d={soilLine} fill="none" stroke="#d97706" strokeWidth="2.6" strokeLinejoin="round" />
      {[0, 20, 40, 60, 79, 99].map((day) => (
        <text key={day} x={x(Math.min(day, n - 1))} y={H - 16} textAnchor="middle" fontSize="12" fill={LIGHT_AXIS}>
          day {day}
        </text>
      ))}
      <text x={padL} y={padT - 4} fontSize="12" fill={LIGHT_AXIS}>daily rain (left axis)</text>
      <text x={W - padR} y={padT - 4} textAnchor="end" fontSize="12" fill="#b45309">soil water (right axis)</text>
    </svg>
  );
}
