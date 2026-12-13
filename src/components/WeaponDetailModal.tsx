import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Crosshair, Lock, ShieldAlert, Sparkles, X } from 'lucide-react';
import type { SpecializationSelection, StatMode, Weapon } from '../types/mw';
import { formatNumber } from '../utils/calculations';
import {
  applyWeaponSpecialization,
  computeSpecBonuses,
  emptySpecializationSelection,
  findWeaponSpecialization,
} from '../utils/specializations';
import { CategoryBadge, RarityBadge } from './Badges';
import { HowToObtain } from './HowToObtain';
import { SpecializationPanel } from './SpecializationPanel';

interface WeaponDetailModalProps {
  weapon: Weapon | null;
  statMode: StatMode;
  onClose: () => void;
  onCompare?: (weaponId: string) => void;
  specSelection?: SpecializationSelection;
  onSpecChange?: (next: SpecializationSelection) => void;
}

export function WeaponDetailModal({
  weapon,
  statMode,
  onClose,
  onCompare,
  specSelection,
  onSpecChange,
}: WeaponDetailModalProps) {
  const [selectedSubIdx, setSelectedSubIdx] = useState<number>(0);
  const [localSpec, setLocalSpec] = useState<SpecializationSelection>(emptySpecializationSelection);

  useEffect(() => {
    setSelectedSubIdx(0);
    setLocalSpec(emptySpecializationSelection());
  }, [weapon?.id]);

  const activeSpec = specSelection ?? localSpec;
  const handleSpecChange = onSpecChange ?? setLocalSpec;

  const specDef = useMemo(
    () => (weapon ? findWeaponSpecialization(weapon.id, weapon.name, weapon.category) : null),
    [weapon]
  );

  const specBonuses = useMemo(
    () => computeSpecBonuses(specDef, activeSpec),
    [specDef, activeSpec]
  );

  useEffect(() => {
    if (!weapon) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [weapon, onClose]);

  const hasSubWeapons = Boolean(weapon?.subWeapons && weapon.subWeapons.length > 1);
  const rawActiveStats =
    weapon && hasSubWeapons && weapon.subWeapons![selectedSubIdx]
      ? weapon.subWeapons![selectedSubIdx]
      : weapon?.stats;

  const activeStats = rawActiveStats
    ? {
        base: applyWeaponSpecialization(rawActiveStats.base, specBonuses),
        max: applyWeaponSpecialization(rawActiveStats.max, specBonuses),
      }
    : undefined;

  return (
    <AnimatePresence>
      {weapon && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="hud-panel w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-md p-4 sm:p-5 space-y-4"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div className="flex items-start gap-4 min-w-0">
                {weapon.imageUrl && (
                  <img
                    src={weapon.imageUrl}
                    alt={weapon.name}
                    className="w-16 h-16 rounded-xl object-cover bg-slate-900 border border-slate-800 shrink-0"
                  />
                )}
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <CategoryBadge category={weapon.category} />
                    <RarityBadge rarity={weapon.rarity} />
                    <span className="font-mono-stat text-[11px] text-slate-300 bg-slate-800 border border-slate-700 px-1.5 py-0.5 rounded">
                      T{weapon.tier}
                    </span>
                    {weapon.isLockedExclusive && (
                      <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium bg-amber-500/10 text-amber-300 border border-amber-500/25">
                        <Lock className="w-2.5 h-2.5" />
                        Ship Locked
                      </span>
                    )}
                  </div>
                  <h2 className="text-xl font-semibold text-slate-100">{weapon.name}</h2>
                  <p className="text-xs text-slate-400">
                    {weapon.nation}
                    {weapon.marketPriceAC ? ` • ${formatNumber(weapon.marketPriceAC)} AC` : ''}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="rounded-lg bg-slate-800/80 hover:bg-slate-800 border border-slate-700 p-2 text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Description */}
            <p className="text-xs text-slate-300 leading-relaxed">{weapon.description}</p>

            {/* How to obtain */}
            <HowToObtain
              obtain={weapon.howToObtain ?? weapon.obtain}
              fallbackSource={weapon.source}
              marketPriceAC={weapon.marketPriceAC}
              isLockedExclusive={weapon.isLockedExclusive}
            />

            {/* Tactical Flags */}
            <div className="flex flex-wrap gap-2">
              {weapon.stats[statMode].guided !== undefined && (
                <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-900/80 border border-slate-800 px-2.5 py-1 text-xs text-slate-300">
                  <Sparkles className="w-3.5 h-3.5 text-sky-400" />
                  Guidance: <strong>{weapon.stats[statMode].guided ? 'Yes' : 'No'}</strong>
                </span>
              )}
              {weapon.stats[statMode].susceptibleToCountermeasures !== undefined && (
                <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-900/80 border border-slate-800 px-2.5 py-1 text-xs text-slate-300">
                  <ShieldAlert
                    className={`w-3.5 h-3.5 ${
                      weapon.stats[statMode].susceptibleToCountermeasures
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                    }`}
                  />
                  Flare Bait:{' '}
                  <strong>
                    {weapon.stats[statMode].susceptibleToCountermeasures ? 'Yes' : 'Immune'}
                  </strong>
                </span>
              )}
            </div>

            {/* Sub-weapon / Multi-mode selector (e.g. SY-400, hybrid AA) */}
            {hasSubWeapons && weapon.subWeapons && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] uppercase tracking-wider text-slate-400 mr-1">
                  Weapon Mode:
                </span>
                {weapon.subWeapons.map((sw, idx) => (
                  <button
                    key={sw.label}
                    type="button"
                    onClick={() => setSelectedSubIdx(idx)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      selectedSubIdx === idx
                        ? 'bg-sky-500/15 text-sky-200 border border-sky-500/35'
                        : 'bg-slate-900/70 text-slate-400 border border-slate-800 hover:text-slate-200'
                    }`}
                  >
                    {sw.label}
                  </button>
                ))}
              </div>
            )}

            {/* Base vs Max Stats Table */}
            <div className="rounded-xl bg-slate-900/60 border border-slate-800 overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/90 text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="py-2.5 px-4">Statistic</th>
                    <th
                      className={`py-2.5 px-4 text-right ${
                        statMode === 'base' ? 'text-sky-300' : ''
                      }`}
                    >
                      Base
                    </th>
                    <th
                      className={`py-2.5 px-4 text-right ${
                        statMode === 'max' ? 'text-emerald-300' : ''
                      }`}
                    >
                      Max Upgrade
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  <StatRow
                    label="Damage / Hit"
                    base={formatNumber(activeStats!.base.damage)}
                    max={formatNumber(activeStats!.max.damage)}
                    statMode={statMode}
                  />
                  <StatRow
                    label="Burst Damage"
                    base={formatNumber(activeStats!.base.burstDamage)}
                    max={formatNumber(activeStats!.max.burstDamage)}
                    statMode={statMode}
                  />
                  <StatRow
                    label="Sustained DPM"
                    base={formatNumber(activeStats!.base.dpm)}
                    max={formatNumber(activeStats!.max.dpm)}
                    statMode={statMode}
                  />
                  <StatRow
                    label="Reload Time"
                    base={`${activeStats!.base.reload.toFixed(2)} s`}
                    max={`${activeStats!.max.reload.toFixed(2)} s`}
                    statMode={statMode}
                  />
                  <StatRow
                    label="Effective Range"
                    base={`${activeStats!.base.range.toFixed(2)} km`}
                    max={`${activeStats!.max.range.toFixed(2)} km`}
                    statMode={statMode}
                  />
                  {activeStats!.base.minRange !== undefined && activeStats!.base.minRange > 0 && (
                    <StatRow
                      label="Min Firing Range"
                      base={`${activeStats!.base.minRange.toFixed(2)} km`}
                      max={`${(activeStats!.max.minRange ?? activeStats!.base.minRange).toFixed(2)} km`}
                      statMode={statMode}
                    />
                  )}
                  <StatRow
                    label="Projectiles / Salvo"
                    base={`${activeStats!.base.projectilesPerSalvo}x`}
                    max={`${activeStats!.max.projectilesPerSalvo}x`}
                    statMode={statMode}
                  />
                  <StatRow
                    label="Max Projectile Speed"
                    base={`${activeStats!.base.projectileSpeed} kts`}
                    max={`${activeStats!.max.projectileSpeed} kts`}
                    statMode={statMode}
                  />
                  {activeStats!.base.projectileStartSpeed !== undefined && (
                    <StatRow
                      label="Initial Launch Speed"
                      base={`${activeStats!.base.projectileStartSpeed} kts`}
                      max={`${activeStats!.max.projectileStartSpeed ?? activeStats!.base.projectileStartSpeed} kts`}
                      statMode={statMode}
                    />
                  )}
                  {activeStats!.base.projectileAcceleration !== undefined && (
                    <StatRow
                      label="Acceleration"
                      base={`${activeStats!.base.projectileAcceleration}`}
                      max={`${activeStats!.max.projectileAcceleration ?? activeStats!.base.projectileAcceleration}`}
                      statMode={statMode}
                    />
                  )}
                  {activeStats!.base.projectileHealth !== undefined && (
                    <StatRow
                      label="Projectile HP (Durability)"
                      base={formatNumber(activeStats!.base.projectileHealth)}
                      max={formatNumber(
                        activeStats!.max.projectileHealth ?? activeStats!.base.projectileHealth
                      )}
                      statMode={statMode}
                    />
                  )}
                  {activeStats!.base.lockTime !== undefined && (
                    <StatRow
                      label="Lock-on Time"
                      base={`${activeStats!.base.lockTime.toFixed(2)} s`}
                      max={`${(activeStats!.max.lockTime ?? activeStats!.base.lockTime).toFixed(2)} s`}
                      statMode={statMode}
                    />
                  )}
                  {activeStats!.base.ammoCount !== undefined && (
                    <StatRow
                      label="Ammo Reserve"
                      base={formatNumber(activeStats!.base.ammoCount)}
                      max={formatNumber(activeStats!.max.ammoCount ?? activeStats!.base.ammoCount)}
                      statMode={statMode}
                    />
                  )}
                  {activeStats!.base.clipSize !== undefined && (
                    <StatRow
                      label="Clip Size"
                      base={formatNumber(activeStats!.base.clipSize)}
                      max={formatNumber(activeStats!.max.clipSize ?? activeStats!.base.clipSize)}
                      statMode={statMode}
                    />
                  )}
                  {activeStats!.base.totalDamage !== undefined && (
                    <StatRow
                      label="Total Potential Damage"
                      base={formatNumber(activeStats!.base.totalDamage)}
                      max={formatNumber(
                        activeStats!.max.totalDamage ?? activeStats!.base.totalDamage
                      )}
                      statMode={statMode}
                    />
                  )}
                  {activeStats!.base.aoeDamage !== undefined && activeStats!.base.aoeDamage > 0 && (
                    <StatRow
                      label="AoE Splash Damage"
                      base={`${formatNumber(activeStats!.base.aoeDamage)} (${activeStats!.base.aoeRadius ?? 0} km)`}
                      max={`${formatNumber(activeStats!.max.aoeDamage ?? activeStats!.base.aoeDamage)} (${activeStats!.max.aoeRadius ?? activeStats!.base.aoeRadius ?? 0} km)`}
                      statMode={statMode}
                    />
                  )}
                  {activeStats!.base.criticalChance !== undefined &&
                    activeStats!.base.criticalChance > 0 && (
                      <StatRow
                        label="Critical Chance"
                        base={`${activeStats!.base.criticalChance}%`}
                        max={`${activeStats!.max.criticalChance ?? activeStats!.base.criticalChance}%`}
                        statMode={statMode}
                      />
                    )}
                  {activeStats!.base.damageWithCrit !== undefined &&
                    activeStats!.base.damageWithCrit > activeStats!.base.damage && (
                      <StatRow
                        label="Damage (with Crit)"
                        base={formatNumber(activeStats!.base.damageWithCrit)}
                        max={formatNumber(
                          activeStats!.max.damageWithCrit ?? activeStats!.base.damageWithCrit
                        )}
                        statMode={statMode}
                      />
                    )}
                  {activeStats!.base.fireRate !== undefined && activeStats!.base.fireRate > 0 && (
                    <StatRow
                      label="Fire Rate"
                      base={`${activeStats!.base.fireRate}`}
                      max={`${activeStats!.max.fireRate ?? activeStats!.base.fireRate}`}
                      statMode={statMode}
                    />
                  )}
                  {activeStats!.base.accuracy !== undefined && activeStats!.base.accuracy > 0 && (
                    <StatRow
                      label="Accuracy"
                      base={`${activeStats!.base.accuracy}`}
                      max={`${activeStats!.max.accuracy ?? activeStats!.base.accuracy}`}
                      statMode={statMode}
                    />
                  )}
                  {activeStats!.base.recoil !== undefined && activeStats!.base.recoil > 0 && (
                    <StatRow
                      label="Recoil"
                      base={`${activeStats!.base.recoil}`}
                      max={`${activeStats!.max.recoil ?? activeStats!.base.recoil}`}
                      statMode={statMode}
                    />
                  )}
                  {activeStats!.base.projectileSpread !== undefined &&
                    activeStats!.base.projectileSpread > 0 && (
                      <StatRow
                        label="Projectile Spread"
                        base={`${activeStats!.base.projectileSpread}`}
                        max={`${activeStats!.max.projectileSpread ?? activeStats!.base.projectileSpread}`}
                        statMode={statMode}
                      />
                    )}
                  {activeStats!.base.shotsInVolley !== undefined &&
                    activeStats!.base.shotsInVolley > 1 && (
                      <StatRow
                        label="Shots in Volley"
                        base={`${activeStats!.base.shotsInVolley}`}
                        max={`${activeStats!.max.shotsInVolley ?? activeStats!.base.shotsInVolley}`}
                        statMode={statMode}
                      />
                    )}
                  {activeStats!.base.launchDelay !== undefined &&
                    activeStats!.base.launchDelay > 0 && (
                      <StatRow
                        label="Delay Between Shots"
                        base={`${activeStats!.base.launchDelay.toFixed(2)} s`}
                        max={`${(activeStats!.max.launchDelay ?? activeStats!.base.launchDelay).toFixed(2)} s`}
                        statMode={statMode}
                      />
                    )}
                  {activeStats!.base.prepDelay !== undefined &&
                    activeStats!.base.prepDelay > 0 && (
                      <StatRow
                        label="Delay Before Firing"
                        base={`${activeStats!.base.prepDelay.toFixed(2)} s`}
                        max={`${(activeStats!.max.prepDelay ?? activeStats!.base.prepDelay).toFixed(2)} s`}
                        statMode={statMode}
                      />
                    )}
                  {activeStats!.base.flightAltitude !== undefined &&
                    activeStats!.base.flightAltitude > 0 && (
                      <StatRow
                        label="Flight Altitude"
                        base={`${activeStats!.base.flightAltitude}`}
                        max={`${activeStats!.max.flightAltitude ?? activeStats!.base.flightAltitude}`}
                        statMode={statMode}
                      />
                    )}
                  {activeStats!.base.ricochet !== undefined && (
                    <StatRow
                      label="Can Ricochet"
                      base={activeStats!.base.ricochet ? 'Yes' : 'No'}
                      max={
                        (activeStats!.max.ricochet ?? activeStats!.base.ricochet) ? 'Yes' : 'No'
                      }
                      statMode={statMode}
                    />
                  )}
                  {activeStats!.base.unitHp !== undefined && activeStats!.base.unitHp > 0 && (
                    <StatRow
                      label="Unit Health (HP)"
                      base={formatNumber(activeStats!.base.unitHp)}
                      max={formatNumber(activeStats!.max.unitHp ?? activeStats!.base.unitHp)}
                      statMode={statMode}
                    />
                  )}
                  {activeStats!.base.afterburnerSpeed !== undefined &&
                    activeStats!.base.afterburnerSpeed > 0 && (
                      <StatRow
                        label="Afterburner Speed"
                        base={`${activeStats!.base.afterburnerSpeed} kts`}
                        max={`${activeStats!.max.afterburnerSpeed ?? activeStats!.base.afterburnerSpeed} kts`}
                        statMode={statMode}
                      />
                    )}
                  {activeStats!.base.maneuverability !== undefined &&
                    activeStats!.base.maneuverability > 0 && (
                      <StatRow
                        label="Maneuvering"
                        base={`${activeStats!.base.maneuverability}`}
                        max={`${activeStats!.max.maneuverability ?? activeStats!.base.maneuverability}`}
                        statMode={statMode}
                      />
                    )}
                  {activeStats!.base.squadronSize !== undefined &&
                    activeStats!.base.squadronSize > 0 && (
                      <StatRow
                        label="Squadron Size"
                        base={`${activeStats!.base.squadronSize}`}
                        max={`${activeStats!.max.squadronSize ?? activeStats!.base.squadronSize}`}
                        statMode={statMode}
                      />
                    )}
                  {activeStats!.base.aviationReserve !== undefined &&
                    activeStats!.base.aviationReserve > 0 && (
                      <StatRow
                        label="Aviation Reserve"
                        base={`${activeStats!.base.aviationReserve}`}
                        max={`${activeStats!.max.aviationReserve ?? activeStats!.base.aviationReserve}`}
                        statMode={statMode}
                      />
                    )}
                </tbody>
              </table>
            </div>

            {/* Weapon Specializations // Roles & Skills */}
            {specDef && (
              <div className="pt-2 border-t border-slate-800">
                <SpecializationPanel
                  kind="weapon"
                  definition={specDef}
                  selection={activeSpec}
                  onChange={handleSpecChange}
                />
              </div>
            )}

            {/* Footer Actions */}
            {onCompare && (
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onCompare(weapon.id);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 px-3.5 py-1.5 text-xs font-mono-stat uppercase text-amber-300 transition-colors cursor-pointer"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  Compare Weapon
                </button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function StatRow({
  label,
  base,
  max,
  statMode,
}: {
  label: string;
  base: string;
  max: string;
  statMode: StatMode;
}) {
  return (
    <tr className="hover:bg-slate-800/40 transition-colors">
      <td className="py-2.5 px-4 text-slate-300 font-medium">{label}</td>
      <td
        className={`py-2.5 px-4 text-right font-mono-stat ${
          statMode === 'base' ? 'text-sky-300 font-semibold' : 'text-slate-400'
        }`}
      >
        {base}
      </td>
      <td
        className={`py-2.5 px-4 text-right font-mono-stat ${
          statMode === 'max' ? 'text-emerald-300 font-semibold' : 'text-slate-400'
        }`}
      >
        {max}
      </td>
    </tr>
  );
}
