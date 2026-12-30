import { clip, modelledLossInr, payoutInr, type PolicyTerms, type Season } from '../lib/model';

const AXIS = '#6E7973';
const GRID = '#E8E4DA';
const INK = '#17211C';
const FOREST = '#2A7A66';
const FOREST_SOFT = '#8FB8AD';
const CLAY = '#D2A27C';
const BRICK = '#B4472F';
const SOIL = '#A9633A';

/** Hero rain print: 35 seasons of rainfall (% of normal) for the selected district. */
export function RainPrint({
  seasons,
  triggerPct,
  selectedYear,
}: {
  seasons: Season[];
  triggerPct: number;
  selectedYear: number;
}) {
  const W = 560;
  const H = 280;
  const padL = 40;
  const padB = 32;
  const padT = 24;
  const padR = 6;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxPct = 180;
  const y = (v: number) => padT + plotH - (clip(v, 0, maxPct) / maxPct) * plotH;
  const bw = plotW / seasons.length;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart-svg" role="img"
      aria-label={`Seasonal rainfall as percentage of normal for each year, ${seasons[0]?.year} to ${seasons[seasons.length - 1]?.year}`}>
      {[0, 50, 100, 150].map((v) => (
        <g key={v}>
          <line x1={padL} x2={W - padR} y1={y(v)} y2={y(v)}
            stroke={v === 100 ? '#C9C3B5' : GRID} strokeDasharray={v === 100 ? '4 4' : undefined} strokeWidth="1" />
          <text x={padL - 8} y={y(v) + 4} textAnchor="end" fontSize="12" fill={AXIS} fontFamily="JetBrains Mono, ui-monospace, monospace">
            {v}%
          </text>
        </g>
      ))}
      <line x1={padL} x2={W - padR} y1={y(triggerPct)} y2={y(triggerPct)} stroke={FOREST} strokeWidth="1.4" strokeDasharray="5 4" />
      {seasons.map((s, i) => {
        const pays = s.rainPctOfNormal < triggerPct;
        const missed = s.lossPct >= 0.2 && s.rainPctOfNormal >= triggerPct;
        const x = padL + i * bw + 1.5;
        const h = Math.max(2, y(0) - y(s.rainPctOfNormal));
        const selected = s.year === selectedYear;
        return (
          <g key={s.year}>
            <rect x={x} y={y(s.rainPctOfNormal)} width={Math.max(2, bw - 3)} height={h} rx="2"
              fill={pays ? FOREST : missed ? '#F0DDD2' : '#D3DAD5'}
              stroke={missed ? BRICK : selected ? INK : 'none'} strokeWidth={missed ? 1.3 : selected ? 1 : 0}>
              <title>{`${s.year}: ${Math.round(s.rainPctOfNormal)}% of normal rain, modelled loss ${Math.round(s.lossPct * 100)}%`}</title>
            </rect>
            {selected && <circle cx={x + (bw - 3) / 2} cy={y(0) + 6} r="2.4" fill={INK} />}
            {s.year % 5 === seasons[0].year % 5 && (
              <text x={x + (bw - 3) / 2} y={H - 9} textAnchor="middle" fontSize="11.5" fill={AXIS} fontFamily="JetBrains Mono, ui-monospace, monospace">
                {s.year}
              </text>
            )}
          </g>
        );
      })}
      <text x={padL + 4} y={Math.max(y(triggerPct) - 7, 12)} fontSize="12" fontWeight="600" fill={FOREST}
        fontFamily="Geist, sans-serif" stroke="#FFFFFF" strokeWidth="3.5" paintOrder="stroke">
        trigger {triggerPct}%
      </text>
    </svg>
  );
}

/** X-ray: modelled loss vs payout for every season. */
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
  const H = 372;
  const padL = 58;
  const padR = 14;
  const padT = 34;
  const padB = 38;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const groupW = plotW / seasons.length;
  const barW = Math.max(4, groupW * 0.30);
  const y = (v: number) => padT + plotH - clip(v / terms.sumInsuredInr, 0, 1) * plotH;
  const fmtK = (v: number) => `₹${Math.round(v / 1000)}k`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart-svg" role="img"
      aria-label="Grouped bar chart comparing modelled crop loss in clay with policy payout in green for each season. Red bars mark severe-loss years the policy mostly missed.">
      <text x={padL} y={14} fontSize="11" fill={AXIS} fontFamily="Geist, sans-serif">₹ per hectare, per season</text>
      {[0, 0.25, 0.5, 0.75, 1].map((f) => (
        <g key={f}>
          <line x1={padL} x2={W - padR} y1={y(f * terms.sumInsuredInr)} y2={y(f * terms.sumInsuredInr)} stroke={f === 0 ? '#C9C3B5' : GRID} strokeWidth="1" />
          <text x={padL - 10} y={y(f * terms.sumInsuredInr) + 4} textAnchor="end" fontSize="11.5" fill={AXIS} fontFamily="JetBrains Mono, ui-monospace, monospace">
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
          <g key={s.year} className="year-group" tabIndex={0} role="button"
            aria-pressed={selected}
            aria-label={`${s.year}: modelled loss ₹${Math.round(loss)}, payout ₹${Math.round(pay)}${missed ? ', severe year mostly missed' : ''}`}
            onClick={() => onSelectYear(s.year)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectYear(s.year);
              }
            }}>
            <title>{`${s.year} — modelled loss ₹${Math.round(loss).toLocaleString('en-IN')} · payout ₹${Math.round(pay).toLocaleString('en-IN')}${missed ? ' · mostly missed' : ''}`}</title>
            <rect className="bar-loss" x={cx - barW - 1.5} y={y(loss)} width={barW}
              height={Math.max(loss > 0 ? 2 : 0, y(0) - y(loss))} rx="2"
              fill={missed ? BRICK : CLAY}
              stroke={selected ? INK : 'none'} strokeWidth={selected ? 1.1 : 0} />
            <rect className="bar-pay" x={cx + 1.5} y={y(pay)} width={barW}
              height={Math.max(pay > 0 ? 2 : 0, y(0) - y(pay))} rx="2" fill={FOREST}
              stroke={selected ? INK : 'none'} strokeWidth={selected ? 1.1 : 0} />
            {selected && <circle cx={cx} cy={padT + plotH + 8} r="2.6" fill={INK} />}
            {(s.year % 5 === 0 || s.year === seasons[0].year) && (
              <text x={cx} y={H - 12} textAnchor="middle" fontSize="11.5"
                fill={selected ? INK : AXIS} fontWeight={selected ? 600 : 400}
                fontFamily="JetBrains Mono, ui-monospace, monospace">
                {s.year}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** One season deep-dive: daily rain bars, soil-water line, crop demand, flowering window. */
export function YearChart({ season, tawMm }: { season: Season; tawMm: number }) {
  const W = 1160;
  const H = 326;
  const padL = 54;
  const padR = 58;
  const padT = 40;
  const padB = 36;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const n = season.daily.length;
  const x = (i: number) => padL + (i / Math.max(n - 1, 1)) * plotW;
  const maxRain = Math.max(20, ...season.daily.map((d) => d.rainMm));
  const rainY = (v: number) => padT + plotH - (v / maxRain) * plotH;
  const soilY = (v: number) => padT + plotH - (v / tawMm) * plotH;
  const bw = Math.max(2, plotW / n - 1.2);
  const soilLine = season.daily.map((d, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${soilY(d.soilMm).toFixed(1)}`).join(' ');
  const etcLine = season.daily.map((d, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${soilY(d.etcMm).toFixed(1)}`).join(' ');

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart-svg" role="img"
      aria-label={`Daily rainfall and soil water for ${season.year}. The shaded band is the flowering window, days 35 to 79 after sowing.`}>
      <rect x={x(35)} y={padT} width={x(79) - x(35)} height={plotH} fill="#F6EEE5" />
      <text x={x(35) + 10} y={padT + 17} fontSize="11.5" fontWeight="600" fill="#8A552C" fontFamily="Geist, sans-serif">
        Flowering window · days 35–79
      </text>
      {[0, 0.5, 1].map((f) => (
        <g key={f}>
          <line x1={padL} x2={W - padR} y1={soilY(f * tawMm)} y2={soilY(f * tawMm)} stroke={f === 0 ? '#C9C3B5' : GRID} strokeWidth="1" />
          <text x={padL - 8} y={soilY(f * tawMm) + 4} textAnchor="end" fontSize="11" fill={AXIS} fontFamily="JetBrains Mono, ui-monospace, monospace">
            {Math.round(f * maxRain)} mm
          </text>
          <text x={W - padR + 8} y={soilY(f * tawMm) + 4} fontSize="11" fill="#9A6A45" fontFamily="JetBrains Mono, ui-monospace, monospace">
            {Math.round(f * tawMm)} mm
          </text>
        </g>
      ))}
      {season.daily.map((d, i) => (
        <rect key={d.date} x={x(i) - bw / 2} y={rainY(d.rainMm)} width={bw}
          height={Math.max(d.rainMm > 0 ? 1.8 : 0, rainY(0) - rainY(d.rainMm))} rx="1.2" fill={FOREST_SOFT}>
          <title>{`${d.date}: ${d.rainMm.toFixed(1)} mm rain · soil water ${d.soilMm.toFixed(0)} mm`}</title>
        </rect>
      ))}
      <path d={etcLine} fill="none" stroke="#98A19C" strokeWidth="1.4" strokeDasharray="5 4" />
      <path d={soilLine} fill="none" stroke={SOIL} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
      {[0, 20, 40, 60, 79, 99].map((day) => (
        <text key={day} x={x(Math.min(day, n - 1))} y={H - 10} textAnchor="middle" fontSize="11" fill={AXIS} fontFamily="JetBrains Mono, ui-monospace, monospace">
          day {day}
        </text>
      ))}
      <text x={padL} y={16} fontSize="11" fill={AXIS} fontFamily="Geist, sans-serif">Daily rainfall · left axis</text>
      <text x={W - padR} y={16} textAnchor="end" fontSize="11" fill="#8A552C" fontFamily="Geist, sans-serif">Soil water · right axis</text>
    </svg>
  );
}
