import { useEffect, useMemo, useState } from 'react';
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
import { Anchor, ArrowLeftRight, Crosshair } from 'lucide-react';
import { SHIPS } from '../data/ships';
import { WEAPONS } from '../data/weapons';
import type { StatMode } from '../types/mw';
import {
  calculateLoadoutSummary,
  formatNumber,
  getDefaultLoadout,
} from '../utils/calculations';
import { CategoryBadge, RarityBadge } from './Badges';

interface CompareViewProps {
  statMode: StatMode;
  initialMode?: 'ships' | 'weapons';
  initialShipId?: string;
  initialWeaponId?: string;
}

export function CompareView({
  statMode,
  initialMode = 'ships',
  initialShipId,
  initialWeaponId,
}: CompareViewProps) {
  const [compareType, setCompareType] = useState<'ships' | 'weapons'>(initialMode);
  const [shipAId, setShipAId] = useState(initialShipId || SHIPS[0].id);
  const [shipBId, setShipBId] = useState(SHIPS[1].id);
  const [weaponAId, setWeaponAId] = useState(initialWeaponId || WEAPONS[0].id);
  const [weaponBId, setWeaponBId] = useState(WEAPONS[1].id);

  useEffect(() => {
    setCompareType(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (initialShipId) setShipAId(initialShipId);
  }, [initialShipId]);

  useEffect(() => {
    if (initialWeaponId) setWeaponAId(initialWeaponId);
  }, [initialWeaponId]);

  const shipA = useMemo(() => SHIPS.find((s) => s.id === shipAId) ?? SHIPS[0], [shipAId]);
  const shipB = useMemo(() => SHIPS.find((s) => s.id === shipBId) ?? SHIPS[1], [shipBId]);

  const weaponA = useMemo(
    () => WEAPONS.find((w) => w.id === weaponAId) ?? WEAPONS[0],
    [weaponAId]
  );
  const weaponB = useMemo(
    () => WEAPONS.find((w) => w.id === weaponBId) ?? WEAPONS[1],
    [weaponBId]
  );

  // Compute Ship Comparison Data
  const shipComparison = useMemo(() => {
    const sumA = calculateLoadoutSummary(shipA, getDefaultLoadout(shipA), statMode);
    const sumB = calculateLoadoutSummary(shipB, getDefaultLoadout(shipB), statMode);
    const stA = shipA.stats[statMode];
    const stB = shipB.stats[statMode];

    const maxHp = Math.max(...SHIPS.map((s) => s.stats[statMode].hp), 1);
    const maxSpeed = Math.max(...SHIPS.map((s) => s.stats[statMode].speed), 1);
    const maxRadar = Math.max(...SHIPS.map((s) => s.stats[statMode].radarRange), 1);

    const allShipSummaries = SHIPS.map((s) =>
      calculateLoadoutSummary(s, getDefaultLoadout(s), statMode)
    );
    const maxDpm = Math.max(...allShipSummaries.map((x) => x.totalDpm), 1);
    const maxBurst = Math.max(...allShipSummaries.map((x) => x.totalBurstDamage), 1);
    const maxAa = Math.max(...allShipSummaries.map((x) => x.antiAirDpm), 1);

    const radarData = [
      {
        metric: 'HP',
        A: Math.round((stA.hp / maxHp) * 100),
        B: Math.round((stB.hp / maxHp) * 100),
      },
      {
        metric: 'Speed',
        A: Math.round((stA.speed / maxSpeed) * 100),
        B: Math.round((stB.speed / maxSpeed) * 100),
      },
      {
        metric: 'DPM',
        A: Math.round((sumA.totalDpm / maxDpm) * 100),
        B: Math.round((sumB.totalDpm / maxDpm) * 100),
      },
      {
        metric: 'Burst',
        A: Math.round((sumA.totalBurstDamage / maxBurst) * 100),
        B: Math.round((sumB.totalBurstDamage / maxBurst) * 100),
      },
      {
        metric: 'AA',
        A: Math.round((sumA.antiAirDpm / maxAa) * 100),
        B: Math.round((sumB.antiAirDpm / maxAa) * 100),
      },
      {
        metric: 'Radar',
        A: Math.round((stA.radarRange / maxRadar) * 100),
        B: Math.round((stB.radarRange / maxRadar) * 100),
      },
    ];

    const rows = [
      { label: 'Hit Points (HP)', a: stA.hp, b: stB.hp, unit: '', lowerIsBetter: false },
      { label: 'Top Speed', a: stA.speed, b: stB.speed, unit: ' kts', decimals: 1, lowerIsBetter: false },
      { label: 'Maneuverability', a: stA.maneuverability, b: stB.maneuverability, unit: '', lowerIsBetter: false },
      { label: 'Stock Burst Damage', a: sumA.totalBurstDamage, b: sumB.totalBurstDamage, unit: '', lowerIsBetter: false },
      { label: 'Stock Sustained DPM', a: sumA.totalDpm, b: sumB.totalDpm, unit: '', lowerIsBetter: false },
      { label: 'Air Defense DPM', a: sumA.antiAirDpm, b: sumB.antiAirDpm, unit: '', lowerIsBetter: false },
      { label: 'Radar Range', a: stA.radarRange, b: stB.radarRange, unit: ' km', decimals: 1, lowerIsBetter: false },
      { label: 'Sonar Range', a: stA.sonarRange, b: stB.sonarRange, unit: ' km', decimals: 1, lowerIsBetter: false },
      { label: 'Stealth', a: stA.stealth, b: stB.stealth, unit: '%', lowerIsBetter: false },
    ];

    return { radarData, rows };
  }, [shipA, shipB, statMode]);

  // Compute Weapon Comparison Data
  const weaponComparison = useMemo(() => {
    const stA = weaponA.stats[statMode];
    const stB = weaponB.stats[statMode];

    const maxBurst = Math.max(...WEAPONS.map((w) => w.stats[statMode].burstDamage), 1);
    const maxDpm = Math.max(...WEAPONS.map((w) => w.stats[statMode].dpm), 1);
    const maxRange = Math.max(...WEAPONS.map((w) => w.stats[statMode].range), 1);
    const maxVel = Math.max(...WEAPONS.map((w) => w.stats[statMode].projectileSpeed), 1);
    const minReload = Math.min(...WEAPONS.map((w) => w.stats[statMode].reload));

    const radarData = [
      {
        metric: 'Burst',
        A: Math.round((stA.burstDamage / maxBurst) * 100),
        B: Math.round((stB.burstDamage / maxBurst) * 100),
      },
      {
        metric: 'DPM',
        A: Math.round((stA.dpm / maxDpm) * 100),
        B: Math.round((stB.dpm / maxDpm) * 100),
      },
      {
        metric: 'Range',
        A: Math.round((stA.range / maxRange) * 100),
        B: Math.round((stB.range / maxRange) * 100),
      },
      {
        metric: 'Velocity',
        A: Math.round((stA.projectileSpeed / maxVel) * 100),
        B: Math.round((stB.projectileSpeed / maxVel) * 100),
      },
      {
        metric: 'Cycle Speed',
        A: Math.round((minReload / Math.max(stA.reload, 0.1)) * 100),
        B: Math.round((minReload / Math.max(stB.reload, 0.1)) * 100),
      },
    ];

    const rows = [
      { label: 'Damage / Hit', a: stA.damage, b: stB.damage, unit: '', lowerIsBetter: false },
      { label: 'Burst Damage', a: stA.burstDamage, b: stB.burstDamage, unit: '', lowerIsBetter: false },
      { label: 'Sustained DPM', a: stA.dpm, b: stB.dpm, unit: '', lowerIsBetter: false },
      { label: 'Reload Time', a: stA.reload, b: stB.reload, unit: 's', decimals: 2, lowerIsBetter: true },
      { label: 'Effective Range', a: stA.range, b: stB.range, unit: ' km', decimals: 1, lowerIsBetter: false },
      { label: 'Projectile Speed', a: stA.projectileSpeed, b: stB.projectileSpeed, unit: ' kts', lowerIsBetter: false },
      { label: 'Projectiles / Salvo', a: stA.projectilesPerSalvo, b: stB.projectilesPerSalvo, unit: 'x', lowerIsBetter: false },
    ];

    return { radarData, rows };
  }, [weaponA, weaponB, statMode]);

  const activeRadar = compareType === 'ships' ? shipComparison.radarData : weaponComparison.radarData;
  const activeRows = compareType === 'ships' ? shipComparison.rows : weaponComparison.rows;
  const labelA = compareType === 'ships' ? shipA.name : weaponA.name;
  const labelB = compareType === 'ships' ? shipB.name : weaponB.name;

  const handleSwap = () => {
    if (compareType === 'ships') {
      setShipAId(shipBId);
      setShipBId(shipAId);
    } else {
      setWeaponAId(weaponBId);
      setWeaponBId(weaponAId);
    }
  };

  return (
    <div className="space-y-6">
      {/* Mode & Entity Selectors */}
      <div className="hud-panel rounded-xl p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="inline-flex rounded-lg bg-slate-900/90 p-1 border border-slate-800 self-start">
            <button
              type="button"
              onClick={() => setCompareType('ships')}
              className={`flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                compareType === 'ships'
                  ? 'bg-slate-800 text-slate-100 border border-slate-700'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Anchor className="w-3.5 h-3.5 text-sky-400" />
              Compare Ships
            </button>
            <button
              type="button"
              onClick={() => setCompareType('weapons')}
              className={`flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                compareType === 'weapons'
                  ? 'bg-slate-800 text-slate-100 border border-slate-700'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5 text-sky-400" />
              Compare Weapons
            </button>
          </div>

          <button
            type="button"
            onClick={handleSwap}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 transition-colors self-start sm:self-auto cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-cyan-400" />
            Swap A / B
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Unit A */}
          <div className="rounded-lg bg-slate-950/75 border border-cyan-500/30 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-400">
                Unit Alpha (A)
              </span>
              {compareType === 'ships' ? (
                <RarityBadge rarity={shipA.rarity} />
              ) : (
                <div className="flex items-center gap-1.5">
                  <CategoryBadge category={weaponA.category} />
                  <RarityBadge rarity={weaponA.rarity} />
                </div>
              )}
            </div>
            {compareType === 'ships' ? (
              <select
                value={shipAId}
                onChange={(e) => setShipAId(e.target.value)}
                aria-label="Select Ship A"
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-sm font-semibold text-slate-100 focus:outline-none focus:border-cyan-400"
              >
                {SHIPS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.shipClass})
                  </option>
                ))}
              </select>
            ) : (
              <select
                value={weaponAId}
                onChange={(e) => setWeaponAId(e.target.value)}
                aria-label="Select Weapon A"
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-sm font-semibold text-slate-100 focus:outline-none focus:border-cyan-400"
              >
                {WEAPONS.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.category})
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Unit B */}
          <div className="rounded-lg bg-slate-950/75 border border-amber-500/30 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                Unit Bravo (B)
              </span>
              {compareType === 'ships' ? (
                <RarityBadge rarity={shipB.rarity} />
              ) : (
                <div className="flex items-center gap-1.5">
                  <CategoryBadge category={weaponB.category} />
                  <RarityBadge rarity={weaponB.rarity} />
                </div>
              )}
            </div>
            {compareType === 'ships' ? (
              <select
                value={shipBId}
                onChange={(e) => setShipBId(e.target.value)}
                aria-label="Select Ship B"
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-sm font-semibold text-slate-100 focus:outline-none focus:border-amber-400"
              >
                {SHIPS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.shipClass})
                  </option>
                ))}
              </select>
            ) : (
              <select
                value={weaponBId}
                onChange={(e) => setWeaponBId(e.target.value)}
                aria-label="Select Weapon B"
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-sm font-semibold text-slate-100 focus:outline-none focus:border-amber-400"
              >
                {WEAPONS.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.category})
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>

      {/* Radar Chart + Delta Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Radar Chart */}
        <div className="lg:col-span-5 hud-panel rounded-xl p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-cyan-300">
              Tactical Radar Profile
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Normalized 0–100 index relative to Tier III peers ({statMode.toUpperCase()})
            </p>
          </div>

          <div className="h-80 w-full mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="72%" data={activeRadar}>
                <PolarGrid stroke="rgba(148, 163, 184, 0.2)" />
                <PolarAngleAxis
                  dataKey="metric"
                  tick={{ fill: '#cbd5e1', fontSize: 12, fontWeight: 600 }}
                />
                <PolarRadiusAxis
                  angle={30}
                  domain={[0, 100]}
                  tick={false}
                  axisLine={false}
                />
                <Radar
                  name={labelA}
                  dataKey="A"
                  stroke="#22d3ee"
                  fill="#22d3ee"
                  fillOpacity={0.28}
                  strokeWidth={2}
                />
                <Radar
                  name={labelB}
                  dataKey="B"
                  stroke="#f59e0b"
                  fill="#f59e0b"
                  fillOpacity={0.22}
                  strokeWidth={2}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#091322',
                    borderColor: 'rgba(34, 211, 238, 0.3)',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Side-by-Side Stat Table */}
        <div className="lg:col-span-7 hud-panel rounded-xl p-5 overflow-x-auto">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-200 mb-4">
            Head-to-Head Telemetry (A vs B)
          </h3>

          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-2.5 pr-3">Metric</th>
                <th className="py-2.5 px-3 text-right text-cyan-300">{labelA}</th>
                <th className="py-2.5 px-3 text-right text-amber-300">{labelB}</th>
                <th className="py-2.5 pl-3 text-right">Delta (A − B)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-sm">
              {activeRows.map((row) => {
                const diff = row.a - row.b;
                const decimals = row.decimals ?? 0;
                const fmtVal = (v: number) =>
                  decimals > 0 ? v.toFixed(decimals) : formatNumber(v);

                const isZero = Math.abs(diff) < 0.001;
                const isABetter = row.lowerIsBetter ? diff < 0 : diff > 0;
                const sign = diff > 0 ? '+' : '';

                return (
                  <tr key={row.label} className="hover:bg-slate-900/50 transition-colors">
                    <td className="py-3 pr-3 text-xs font-medium text-slate-300">
                      {row.label}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-stat font-semibold text-slate-100">
                      {fmtVal(row.a)}
                      {row.unit}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-stat font-semibold text-slate-300">
                      {fmtVal(row.b)}
                      {row.unit}
                    </td>
                    <td className="py-3 pl-3 text-right font-mono-stat text-xs font-bold">
                      {isZero ? (
                        <span className="text-slate-500">0{row.unit}</span>
                      ) : (
                        <span
                          className={`inline-flex items-center rounded px-2 py-0.5 ${
                            isABetter
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                              : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                          }`}
                        >
                          {sign}
                          {fmtVal(diff)}
                          {row.unit}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
