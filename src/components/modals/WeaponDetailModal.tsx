import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { GitCompareArrows, Lock, Navigation, ShieldAlert, X } from 'lucide-react';
import type { SpecializationSelection, StatMode, Weapon } from '../../types/mw';
import { formatNumber } from '../../utils/calculations';
import {
  applyWeaponSpecialization,
  computeSpecBonuses,
  emptySpecializationSelection,
  findWeaponSpecialization,
} from '../../utils/specializations';
import { CategoryBadge, RarityBadge } from '../Badges';
import { HowToObtain } from '../HowToObtain';
import { SpecializationPanel } from '../SpecializationPanel';
import { useLang } from '../../i18n/LanguageContext';
import { translateNation } from '../../i18n/labels';

interface WeaponDetailModalProps {
  weapon: Weapon | null;
  statMode: StatMode;
  onClose: () => void;
  onCompare?: (weaponId: string) => void;
  specSelection?: SpecializationSelection;
  onSpecChange?: (next: SpecializationSelection) => void;
  showSpecializations?: boolean;
}

export function WeaponDetailModal({
  weapon,
  statMode,
  onClose,
  onCompare,
  specSelection,
  onSpecChange,
  showSpecializations = true,
}: WeaponDetailModalProps) {
  const { lang, t } = useLang();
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
        base: applyWeaponSpecialization(rawActiveStats.base, specBonuses, rawActiveStats.base),
        max: applyWeaponSpecialization(rawActiveStats.max, specBonuses, rawActiveStats.base),
      }
    : undefined;

  return (
    <AnimatePresence>
      {weapon && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--c-backdrop)] backdrop-blur-[2px] p-4"
        >
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className={`bridge-panel w-full ${
              showSpecializations ? 'max-w-5xl' : 'max-w-2xl'
            } max-h-[90vh] flex flex-col rounded-2xl overflow-hidden shadow-2xl`}
          >
            {/* Header */}
            <div className="shrink-0 flex items-start justify-between gap-4 border-b border-line px-5 sm:px-6 py-4 bg-surface">
              <div className="flex items-start gap-4 min-w-0">
                {weapon.imageUrl && (
                  <img
                    src={weapon.imageUrl}
                    alt={weapon.name}
                    className="size-16 rounded-lg object-cover bg-raised border border-line shrink-0"
                  />
                )}
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <CategoryBadge category={weapon.category} />
                    <RarityBadge rarity={weapon.rarity} />
                    <span className="font-mono-stat text-xs text-ink-3">T{weapon.tier}</span>
                    {weapon.isLockedExclusive && (
                      <span className="inline-flex items-center gap-1 text-xs text-ink-3">
                        <Lock className="size-3" strokeWidth={1.5} />
                        {t.catalog.shipLocked}
                      </span>
                    )}
                  </div>
                  <h2 className="text-xl font-semibold tracking-[-0.01em] text-ink leading-snug">
                    {weapon.name}
                  </h2>
                  <p className="text-xs text-ink-3">
                    {translateNation(weapon.nation, lang)}
                    {weapon.marketPriceAC ? ` · ${formatNumber(weapon.marketPriceAC)} AC` : ''}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label={t.modals.closeWeaponModal}
                className="inline-flex size-8 items-center justify-center rounded-lg border border-line bg-canvas text-ink-3 hover:bg-raised hover:text-ink transition-colors duration-150 cursor-pointer shrink-0"
              >
                <X className="size-4" strokeWidth={1.5} />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto modal-scrollbar p-5 sm:p-6 space-y-5">
            {/* Description */}
            <p className="text-sm text-ink-2 leading-relaxed">{weapon.description}</p>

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
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-raised border border-line px-3 py-1 text-xs text-ink-2">
                  <Navigation className="size-3.5 text-ink-3" strokeWidth={1.5} />
                  {t.modals.guidance}:{' '}
                  <span className="font-medium text-ink">
                    {weapon.stats[statMode].guided ? t.common.yes : t.common.no}
                  </span>
                </span>
              )}
              {weapon.stats[statMode].susceptibleToCountermeasures !== undefined && (
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-raised border border-line px-3 py-1 text-xs text-ink-2">
                  <ShieldAlert className="size-3.5 text-ink-3" strokeWidth={1.5} />
                  {t.modals.flareBait}:{' '}
                  <span className="font-medium text-ink">
                    {weapon.stats[statMode].susceptibleToCountermeasures ? t.common.yes : t.common.immune}
                  </span>
                </span>
              )}
            </div>

            {/* Sub-weapon / Multi-mode selector (e.g. SY-400, hybrid AA) */}
            {hasSubWeapons && weapon.subWeapons && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-ink-3 mr-1">{t.modals.weaponMode}</span>
                {weapon.subWeapons.map((sw, idx) => (
                  <button
                    key={sw.label}
                    type="button"
                    onClick={() => setSelectedSubIdx(idx)}
                    className={`rounded-lg px-3 py-1 text-xs border transition-colors duration-150 cursor-pointer ${
                      selectedSubIdx === idx
                        ? 'bg-cobalt-solid text-white border-cobalt-solid font-medium'
                        : 'bg-surface text-ink-2 border-line hover:bg-raised hover:text-ink'
                    }`}
                  >
                    {sw.label}
                  </button>
                ))}
              </div>
            )}

            {/* Base vs Max Stats Table */}
            <div className="rounded-xl bg-canvas border border-line overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-line bg-raised/70 text-xs text-ink-3">
                    <th className="py-2.5 px-4 font-medium">{t.common.statistic}</th>
                    <th
                      className={`py-2.5 px-4 text-right font-medium ${
                        statMode === 'base' ? 'text-cobalt' : ''
                      }`}
                    >
                      {t.common.base}
                    </th>
                    <th
                      className={`py-2.5 px-4 text-right font-medium ${
                        statMode === 'max' ? 'text-cobalt' : ''
                      }`}
                    >
                      {t.common.maxUpgrade}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line bg-surface">
                  <StatRow
                    label={t.stats.damagePerHit}
                    base={formatNumber(activeStats!.base.damage)}
                    max={formatNumber(activeStats!.max.damage)}
                    statMode={statMode}
                  />
                  <StatRow
                    label={t.stats.burstDamage}
                    base={formatNumber(activeStats!.base.burstDamage)}
                    max={formatNumber(activeStats!.max.burstDamage)}
                    statMode={statMode}
                  />
                  <StatRow
                    label={t.stats.sustainedDpm}
                    base={formatNumber(activeStats!.base.dpm)}
                    max={formatNumber(activeStats!.max.dpm)}
                    statMode={statMode}
                  />
                  <StatRow
                    label={t.stats.reloadTime}
                    base={`${activeStats!.base.reload.toFixed(2)} ${t.common.sec}`}
                    max={`${activeStats!.max.reload.toFixed(2)} ${t.common.sec}`}
                    statMode={statMode}
                  />
                  <StatRow
                    label={t.stats.effectiveRange}
                    base={`${activeStats!.base.range.toFixed(2)} km`}
                    max={`${activeStats!.max.range.toFixed(2)} km`}
                    statMode={statMode}
                  />
                  {activeStats!.base.minRange !== undefined && activeStats!.base.minRange > 0 && (
                    <StatRow
                      label={t.stats.minFiringRange}
                      base={`${activeStats!.base.minRange.toFixed(2)} km`}
                      max={`${(activeStats!.max.minRange ?? activeStats!.base.minRange).toFixed(2)} km`}
                      statMode={statMode}
                    />
                  )}
                  <StatRow
                    label={t.stats.projectilesPerSalvo}
                    base={`${activeStats!.base.projectilesPerSalvo}x`}
                    max={`${activeStats!.max.projectilesPerSalvo}x`}
                    statMode={statMode}
                  />
                  <StatRow
                    label={t.stats.maxProjectileSpeed}
                    base={`${activeStats!.base.projectileSpeed} kts`}
                    max={`${activeStats!.max.projectileSpeed} kts`}
                    statMode={statMode}
                  />
                  {activeStats!.base.projectileStartSpeed !== undefined && (
                    <StatRow
                      label={t.stats.initialLaunchSpeed}
                      base={`${activeStats!.base.projectileStartSpeed} kts`}
                      max={`${activeStats!.max.projectileStartSpeed ?? activeStats!.base.projectileStartSpeed} kts`}
                      statMode={statMode}
                    />
                  )}
                  {activeStats!.base.projectileAcceleration !== undefined && (
                    <StatRow
                      label={t.stats.acceleration}
                      base={`${activeStats!.base.projectileAcceleration}`}
                      max={`${activeStats!.max.projectileAcceleration ?? activeStats!.base.projectileAcceleration}`}
                      statMode={statMode}
                    />
                  )}
                  {activeStats!.base.projectileHealth !== undefined && (
                    <StatRow
                      label={t.stats.projectileHp}
                      base={formatNumber(activeStats!.base.projectileHealth)}
                      max={formatNumber(
                        activeStats!.max.projectileHealth ?? activeStats!.base.projectileHealth
                      )}
                      statMode={statMode}
                    />
                  )}
                  {activeStats!.base.lockTime !== undefined && (
                    <StatRow
                      label={t.stats.lockOnTime}
                      base={`${activeStats!.base.lockTime.toFixed(2)} ${t.common.sec}`}
                      max={`${(activeStats!.max.lockTime ?? activeStats!.base.lockTime).toFixed(2)} ${t.common.sec}`}
                      statMode={statMode}
                    />
                  )}
                  {activeStats!.base.ammoCount !== undefined && (
                    <StatRow
                      label={t.stats.ammoReserve}
                      base={formatNumber(activeStats!.base.ammoCount)}
                      max={formatNumber(activeStats!.max.ammoCount ?? activeStats!.base.ammoCount)}
                      statMode={statMode}
                    />
                  )}
                  {activeStats!.base.clipSize !== undefined && (
                    <StatRow
                      label={t.stats.clipSize}
                      base={formatNumber(activeStats!.base.clipSize)}
                      max={formatNumber(activeStats!.max.clipSize ?? activeStats!.base.clipSize)}
                      statMode={statMode}
                    />
                  )}
                  {activeStats!.base.totalDamage !== undefined && (
                    <StatRow
                      label={t.stats.totalPotentialDamage}
                      base={formatNumber(activeStats!.base.totalDamage)}
                      max={formatNumber(
                        activeStats!.max.totalDamage ?? activeStats!.base.totalDamage
                      )}
                      statMode={statMode}
                    />
                  )}
                  {activeStats!.base.aoeDamage !== undefined && activeStats!.base.aoeDamage > 0 && (
                    <StatRow
                      label={t.stats.aoeSplashDamage}
                      base={`${formatNumber(activeStats!.base.aoeDamage)} (${activeStats!.base.aoeRadius ?? 0} km)`}
                      max={`${formatNumber(activeStats!.max.aoeDamage ?? activeStats!.base.aoeDamage)} (${activeStats!.max.aoeRadius ?? activeStats!.base.aoeRadius ?? 0} km)`}
                      statMode={statMode}
                    />
                  )}
                  {activeStats!.base.criticalChance !== undefined &&
                    activeStats!.base.criticalChance > 0 && (
                      <StatRow
                        label={t.stats.criticalChance}
                        base={`${activeStats!.base.criticalChance}%`}
                        max={`${activeStats!.max.criticalChance ?? activeStats!.base.criticalChance}%`}
                        statMode={statMode}
                      />
                    )}
                  {activeStats!.base.damageWithCrit !== undefined &&
                    activeStats!.base.damageWithCrit > activeStats!.base.damage && (
                      <StatRow
                        label={t.stats.damageWithCrit}
                        base={formatNumber(activeStats!.base.damageWithCrit)}
                        max={formatNumber(
                          activeStats!.max.damageWithCrit ?? activeStats!.base.damageWithCrit
                        )}
                        statMode={statMode}
                      />
                    )}
                  {activeStats!.base.fireRate !== undefined && activeStats!.base.fireRate > 0 && (
                    <StatRow
                      label={t.stats.fireRate}
                      base={`${activeStats!.base.fireRate}`}
                      max={`${activeStats!.max.fireRate ?? activeStats!.base.fireRate}`}
                      statMode={statMode}
                    />
                  )}
                  {activeStats!.base.accuracy !== undefined && activeStats!.base.accuracy > 0 && (
                    <StatRow
                      label={t.stats.accuracy}
                      base={`${activeStats!.base.accuracy}`}
                      max={`${activeStats!.max.accuracy ?? activeStats!.base.accuracy}`}
                      statMode={statMode}
                    />
                  )}
                  {activeStats!.base.recoil !== undefined && activeStats!.base.recoil > 0 && (
                    <StatRow
                      label={t.stats.recoil}
                      base={`${activeStats!.base.recoil}`}
                      max={`${activeStats!.max.recoil ?? activeStats!.base.recoil}`}
                      statMode={statMode}
                    />
                  )}
                  {activeStats!.base.projectileSpread !== undefined &&
                    activeStats!.base.projectileSpread > 0 && (
                      <StatRow
                        label={t.stats.projectileSpread}
                        base={`${activeStats!.base.projectileSpread}`}
                        max={`${activeStats!.max.projectileSpread ?? activeStats!.base.projectileSpread}`}
                        statMode={statMode}
                      />
                    )}
                  {activeStats!.base.shotsInVolley !== undefined &&
                    activeStats!.base.shotsInVolley > 1 && (
                      <StatRow
                        label={t.stats.projectilesPerSalvo}
                        base={`${activeStats!.base.shotsInVolley}`}
                        max={`${activeStats!.max.shotsInVolley ?? activeStats!.base.shotsInVolley}`}
                        statMode={statMode}
                      />
                    )}
                  {activeStats!.base.launchDelay !== undefined &&
                    activeStats!.base.launchDelay > 0 && (
                      <StatRow
                        label={t.stats.delayBetweenShots}
                        base={`${activeStats!.base.launchDelay.toFixed(2)} ${t.common.sec}`}
                        max={`${(activeStats!.max.launchDelay ?? activeStats!.base.launchDelay).toFixed(2)} ${t.common.sec}`}
                        statMode={statMode}
                      />
                    )}
                  {activeStats!.base.prepDelay !== undefined &&
                    activeStats!.base.prepDelay > 0 && (
                      <StatRow
                        label={t.stats.delayBeforeFiring}
                        base={`${activeStats!.base.prepDelay.toFixed(2)} ${t.common.sec}`}
                        max={`${(activeStats!.max.prepDelay ?? activeStats!.base.prepDelay).toFixed(2)} ${t.common.sec}`}
                        statMode={statMode}
                      />
                    )}
                  {activeStats!.base.flightAltitude !== undefined &&
                    activeStats!.base.flightAltitude > 0 && (
                      <StatRow
                        label={t.stats.flightAltitude}
                        base={`${activeStats!.base.flightAltitude}`}
                        max={`${activeStats!.max.flightAltitude ?? activeStats!.base.flightAltitude}`}
                        statMode={statMode}
                      />
                    )}
                  {activeStats!.base.ricochet !== undefined && (
                    <StatRow
                      label={t.stats.canRicochet}
                      base={activeStats!.base.ricochet ? t.common.yes : t.common.no}
                      max={
                        (activeStats!.max.ricochet ?? activeStats!.base.ricochet) ? t.common.yes : t.common.no
                      }
                      statMode={statMode}
                    />
                  )}
                  {activeStats!.base.unitHp !== undefined && activeStats!.base.unitHp > 0 && (
                    <StatRow
                      label={t.stats.unitHp}
                      base={formatNumber(activeStats!.base.unitHp)}
                      max={formatNumber(activeStats!.max.unitHp ?? activeStats!.base.unitHp)}
                      statMode={statMode}
                    />
                  )}
                  {activeStats!.base.afterburnerSpeed !== undefined &&
                    activeStats!.base.afterburnerSpeed > 0 && (
                      <StatRow
                        label={t.stats.afterburnerSpeed}
                        base={`${activeStats!.base.afterburnerSpeed} kts`}
                        max={`${activeStats!.max.afterburnerSpeed ?? activeStats!.base.afterburnerSpeed} kts`}
                        statMode={statMode}
                      />
                    )}
                  {activeStats!.base.maneuverability !== undefined &&
                    activeStats!.base.maneuverability > 0 && (
                      <StatRow
                        label={t.stats.maneuvering}
                        base={`${activeStats!.base.maneuverability}`}
                        max={`${activeStats!.max.maneuverability ?? activeStats!.base.maneuverability}`}
                        statMode={statMode}
                      />
                    )}
                  {activeStats!.base.squadronSize !== undefined &&
                    activeStats!.base.squadronSize > 0 && (
                      <StatRow
                        label={t.stats.squadronSize}
                        base={`${activeStats!.base.squadronSize}`}
                        max={`${activeStats!.max.squadronSize ?? activeStats!.base.squadronSize}`}
                        statMode={statMode}
                      />
                    )}
                  {activeStats!.base.aviationReserve !== undefined &&
                    activeStats!.base.aviationReserve > 0 && (
                      <StatRow
                        label={t.stats.aviationReserve}
                        base={`${activeStats!.base.aviationReserve}`}
                        max={`${activeStats!.max.aviationReserve ?? activeStats!.base.aviationReserve}`}
                        statMode={statMode}
                      />
                    )}
                </tbody>
              </table>
            </div>

            {/* Weapon Specializations */}
            {showSpecializations && specDef && (
              <div className="pt-2 border-t border-line">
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
                  className="inline-flex h-9 items-center gap-2 rounded-lg bg-cobalt-solid px-4 text-[13px] font-medium text-white hover:bg-cobalt-hover transition-colors duration-150 cursor-pointer"
                >
                  <GitCompareArrows className="size-4" strokeWidth={1.5} />
                  {t.modals.compareWeapon}
                </button>
              </div>
            )}
            </div>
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
    <tr className="hover:bg-canvas/70 transition-colors">
      <td className="py-2.5 px-4 text-[13px] text-ink-2">{label}</td>
      <td
        className={`py-2.5 px-4 text-right font-mono-stat text-[13px] ${
          statMode === 'base' ? 'text-ink font-medium' : 'text-ink-3'
        }`}
      >
        {base}
      </td>
      <td
        className={`py-2.5 px-4 text-right font-mono-stat text-[13px] ${
          statMode === 'max' ? 'text-ink font-medium' : 'text-ink-3'
        }`}
      >
        {max}
      </td>
    </tr>
  );
}
