import {
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { formatMessage, useLang } from '../../i18n/LanguageContext';
import { translateWeaponCategory } from '../../i18n/labels';
import type { StatMode, WeaponCategory } from '../../types/mw';
import { formatNumber } from '../../utils/calculations';

export interface CompareRow {
  label: string;
  a: number;
  b: number;
  unit: string;
  decimals?: number;
  lowerIsBetter: boolean;
}

export interface CompareTextRow {
  label: string;
  a: string;
  b: string;
}

export interface CompareRadarDatum {
  metric: string;
  A: number;
  B: number;
}

interface CompareResultsSectionProps {
  compareType: 'ships' | 'weapons';
  weaponCategory: WeaponCategory;
  statMode: StatMode;
  labelA: string;
  labelB: string;
  skillsCountA: number;
  skillsCountB: number;
  radarData: CompareRadarDatum[];
  rows: CompareRow[];
  textRows: CompareTextRow[];
}

export function CompareResultsSection({
  compareType,
  weaponCategory,
  statMode,
  labelA,
  labelB,
  skillsCountA,
  skillsCountB,
  radarData,
  rows,
  textRows,
}: CompareResultsSectionProps) {
  const { lang, t } = useLang();
  const scopeLabel =
    compareType === 'ships'
      ? t.compare.allShips
      : formatMessage(t.compare.peers, {
          category: translateWeaponCategory(weaponCategory, lang),
        });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-5 lg:sticky lg:top-20 bridge-panel rounded-xl p-5 flex flex-col justify-between">
        <div>
          <h3 className="text-lg font-semibold tracking-[-0.01em] text-ink">
            {t.compare.performanceProfile}
          </h3>
          <p className="text-xs text-ink-3 mt-0.5">
            {formatMessage(t.compare.normalizedDesc, {
              scope: scopeLabel,
              mode: statMode === 'max' ? t.common.max : t.common.base,
            })}
          </p>
        </div>

        <div className="h-72 w-full mt-3">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart cx="50%" cy="50%" outerRadius="72%" data={radarData}>
              <PolarGrid stroke="var(--c-line)" />
              <PolarAngleAxis
                dataKey="metric"
                tick={{ fill: 'var(--c-ink-2)', fontSize: 12, fontWeight: 500 }}
              />
              <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
              <Radar
                name={labelA}
                dataKey="A"
                stroke="var(--c-cobalt)"
                fill="var(--c-cobalt-solid)"
                fillOpacity={0.2}
                strokeWidth={2}
              />
              <Radar
                name={labelB}
                dataKey="B"
                stroke="var(--c-ink-2)"
                fill="var(--c-ink-3)"
                fillOpacity={0.16}
                strokeWidth={2}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--c-surface)',
                  borderColor: 'var(--c-line-strong)',
                  borderRadius: '8px',
                  fontSize: '12px',
                  color: 'var(--c-ink)',
                  boxShadow: 'var(--c-shadow-overlay)',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="lg:col-span-7 bridge-panel rounded-xl p-5 overflow-x-auto">
        <h3 className="text-lg font-semibold tracking-[-0.01em] text-ink mb-4">
          {t.compare.headToHeadSpecs}
        </h3>

        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-line text-xs text-ink-3">
              <th className="py-2.5 pr-3 font-medium">{t.compare.metric}</th>
              <th className="py-2.5 px-3 text-right font-medium text-cobalt">
                <span>{labelA}</span>
                {skillsCountA > 0 && (
                  <span className="ml-1.5 font-mono-stat text-[11px] text-ink-3">
                    {formatMessage(t.compare.skillsBadge, { count: skillsCountA })}
                  </span>
                )}
              </th>
              <th className="py-2.5 px-3 text-right font-medium text-ink">
                <span>{labelB}</span>
                {skillsCountB > 0 && (
                  <span className="ml-1.5 font-mono-stat text-[11px] text-ink-3">
                    {formatMessage(t.compare.skillsBadge, { count: skillsCountB })}
                  </span>
                )}
              </th>
              <th className="py-2.5 pl-3 text-right font-medium">{t.compare.delta}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line text-sm">
            {rows.map((row) => {
              const diff = row.a - row.b;
              const decimals = row.decimals ?? 0;
              const fmtVal = (v: number) =>
                decimals > 0 ? v.toFixed(decimals) : formatNumber(v);

              const isZero = Math.abs(diff) < 0.001;
              const isABetter = row.lowerIsBetter ? diff < 0 : diff > 0;
              const sign = diff > 0 ? '+' : '';

              return (
                <tr key={row.label} className="hover:bg-canvas/70 transition-colors">
                  <td className="py-2.5 pr-3 text-[13px] text-ink-2">{row.label}</td>
                  <td className="py-2.5 px-3 text-right font-mono-stat text-[13px] font-medium text-ink">
                    {fmtVal(row.a)}
                    {row.unit}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-stat text-[13px] text-ink-2">
                    {fmtVal(row.b)}
                    {row.unit}
                  </td>
                  <td className="py-2.5 pl-3 text-right font-mono-stat text-xs font-medium">
                    {isZero ? (
                      <span className="text-ink-3">0{row.unit}</span>
                    ) : (
                      <span className={isABetter ? 'text-pos' : 'text-neg'}>
                        {sign}
                        {fmtVal(diff)}
                        {row.unit}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}

            {textRows.map((tr) => (
              <tr key={tr.label} className="hover:bg-canvas/70 transition-colors">
                <td className="py-2.5 pr-3 text-[13px] text-ink-2">{tr.label}</td>
                <td className="py-2.5 px-3 text-right font-mono-stat text-[13px] font-medium text-ink">
                  {tr.a}
                </td>
                <td className="py-2.5 px-3 text-right font-mono-stat text-[13px] text-ink-2">
                  {tr.b}
                </td>
                <td className="py-2.5 pl-3 text-right text-xs text-ink-3">—</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
