import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Wrench, X } from 'lucide-react';
import type { Ship, SpecializationSelection, StatMode } from '../../types/mw';
import { formatNumber } from '../../utils/calculations';
import {
  applyShipSpecialization,
  computeSpecBonuses,
  emptySpecializationSelection,
  findShipSpecialization,
} from '../../utils/specializations';
import { RarityBadge } from '../Badges';
import { HowToObtain } from '../HowToObtain';
import { SpecializationPanel } from '../SpecializationPanel';
import { useLang } from '../../i18n/LanguageContext';
import { translateNation, translateShipClass } from '../../i18n/labels';

interface ShipDetailModalProps {
  ship: Ship | null;
  statMode: StatMode;
  onClose: () => void;
  onOpenInBuilder?: (shipId: string) => void;
}

export function ShipDetailModal({
  ship,
  statMode,
  onClose,
  onOpenInBuilder,
}: ShipDetailModalProps) {
  const { lang, t } = useLang();
  const [specSelection, setSpecSelection] = useState<SpecializationSelection>(
    emptySpecializationSelection
  );

  useEffect(() => {
    setSpecSelection(emptySpecializationSelection());
  }, [ship?.id]);

  useEffect(() => {
    if (!ship) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [ship, onClose]);

  const specDef = useMemo(
    () => (ship ? findShipSpecialization(ship.id, ship.name, ship.shipClass) : null),
    [ship]
  );

  const specBonuses = useMemo(
    () => computeSpecBonuses(specDef, specSelection),
    [specDef, specSelection]
  );

  const boostedStats = useMemo(() => {
    if (!ship) return null;
    return {
      base: applyShipSpecialization(ship.stats.base, specBonuses, ship.stats.base),
      max: applyShipSpecialization(ship.stats.max, specBonuses, ship.stats.base),
    };
  }, [ship, specBonuses]);

  return (
    <AnimatePresence>
      {ship && boostedStats && (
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
            className="bridge-panel w-full max-w-5xl max-h-[90vh] flex flex-col rounded-2xl overflow-hidden shadow-2xl"
          >
            {/* Header */}
            <div className="shrink-0 flex items-start justify-between gap-4 border-b border-line px-5 sm:px-6 py-4 bg-surface">
              <div className="flex items-start gap-4 min-w-0">
                {ship.imageUrl && (
                  <img
                    src={ship.imageUrl}
                    alt={ship.name}
                    className="w-24 h-16 rounded-lg object-cover bg-raised border border-line shrink-0"
                  />
                )}
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="font-mono-stat text-xs text-ink-2">
                      T{ship.tier} · {ship.hullCode}
                    </span>
                    <RarityBadge rarity={ship.rarity} />
                  </div>
                  <h2 className="text-xl font-semibold tracking-[-0.01em] text-ink leading-snug">
                    {ship.name}
                  </h2>
                  <p className="text-xs text-ink-3">
                    {translateShipClass(ship.shipClass, lang)} · {translateNation(ship.nation, lang)}
                    {ship.marketPriceAC ? ` · ${formatNumber(ship.marketPriceAC)} AC` : ''}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label={t.modals.closeShipModal}
                className="inline-flex size-8 items-center justify-center rounded-lg border border-line bg-canvas text-ink-3 hover:bg-raised hover:text-ink transition-colors duration-150 cursor-pointer shrink-0"
              >
                <X className="size-4" strokeWidth={1.5} />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto modal-scrollbar p-5 sm:p-6 space-y-5">
            <p className="text-sm text-ink-2 leading-relaxed">{ship.description}</p>

            {/* How to obtain */}
            <HowToObtain
              obtain={ship.howToObtain ?? ship.obtain}
              fallbackSource={ship.source}
              marketPriceAC={ship.marketPriceAC}
            />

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
                  <Row
                    label={t.stats.hp}
                    base={formatNumber(boostedStats.base.hp)}
                    max={formatNumber(boostedStats.max.hp)}
                    statMode={statMode}
                  />
                  <Row
                    label={t.stats.topSpeed}
                    base={`${boostedStats.base.speed.toFixed(2)} kts`}
                    max={`${boostedStats.max.speed.toFixed(2)} kts`}
                    statMode={statMode}
                  />
                  <Row
                    label={t.stats.maneuverability}
                    base={`${boostedStats.base.maneuverability}`}
                    max={`${boostedStats.max.maneuverability}`}
                    statMode={statMode}
                  />
                  <Row
                    label={t.stats.radarRange}
                    base={`${boostedStats.base.radarRange} km`}
                    max={`${boostedStats.max.radarRange} km`}
                    statMode={statMode}
                  />
                  {boostedStats.base.surfaceVisibility !== undefined && (
                    <Row
                      label={t.stats.surfaceVisibility}
                      base={`${boostedStats.base.surfaceVisibility} km`}
                      max={`${boostedStats.max.surfaceVisibility ?? boostedStats.base.surfaceVisibility} km`}
                      statMode={statMode}
                    />
                  )}
                  {boostedStats.base.aerialVisibility !== undefined && (
                    <Row
                      label={t.stats.aerialVisibility}
                      base={`${boostedStats.base.aerialVisibility} km`}
                      max={`${boostedStats.max.aerialVisibility ?? boostedStats.base.aerialVisibility} km`}
                      statMode={statMode}
                    />
                  )}
                  <Row
                    label={t.stats.underwaterSonar}
                    base={`${boostedStats.base.underwaterVisibility ?? boostedStats.base.sonarRange} km`}
                    max={`${boostedStats.max.underwaterVisibility ?? boostedStats.max.sonarRange} km`}
                    statMode={statMode}
                  />
                  {boostedStats.base.reconData !== undefined && (
                    <Row
                      label={t.stats.reconData}
                      base={`${boostedStats.base.reconData} ${t.common.sec}`}
                      max={`${boostedStats.max.reconData ?? boostedStats.base.reconData} ${t.common.sec}`}
                      statMode={statMode}
                    />
                  )}
                  {boostedStats.base.movementPenalty !== undefined && (
                    <Row
                      label={t.stats.movementPenalty}
                      base={`${boostedStats.base.movementPenalty}%`}
                      max={`${boostedStats.max.movementPenalty ?? boostedStats.base.movementPenalty}%`}
                      statMode={statMode}
                    />
                  )}
                  {boostedStats.base.consumables && (
                    <>
                      <Row
                        label={t.stats.repairKit}
                        base={`${boostedStats.base.consumables.damageControl ?? 0}`}
                        max={`${boostedStats.max.consumables?.damageControl ?? 0}`}
                        statMode={statMode}
                      />
                      <Row
                        label={t.stats.missileDecoy}
                        base={`${boostedStats.base.consumables.countermeasures ?? 0}`}
                        max={`${boostedStats.max.consumables?.countermeasures ?? 0}`}
                        statMode={statMode}
                      />
                      <Row
                        label={t.stats.ammoReserve}
                        base={`${boostedStats.base.consumables.ammoReserve ?? 0}`}
                        max={`${boostedStats.max.consumables?.ammoReserve ?? 0}`}
                        statMode={statMode}
                      />
                      {(boostedStats.max.consumables?.electronicWarfare ?? 0) > 0 && (
                        <Row
                          label={t.stats.electronicWarfare}
                          base={`${boostedStats.base.consumables.electronicWarfare ?? 0}`}
                          max={`${boostedStats.max.consumables?.electronicWarfare ?? 0}`}
                          statMode={statMode}
                        />
                      )}
                    </>
                  )}
                </tbody>
              </table>
            </div>

            {/* Ship Specializations */}
            {specDef && (
              <div className="pt-2 border-t border-line">
                <SpecializationPanel
                  kind="ship"
                  definition={specDef}
                  selection={specSelection}
                  onChange={setSpecSelection}
                />
              </div>
            )}

            {onOpenInBuilder && (
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenInBuilder(ship.id);
                  }}
                  className="inline-flex h-9 items-center gap-2 rounded-lg bg-cobalt-solid px-4 text-[13px] font-medium text-white hover:bg-cobalt-hover transition-colors duration-150 cursor-pointer"
                >
                  <Wrench className="size-4" strokeWidth={1.5} />
                  {t.modals.openInBuilder}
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

function Row({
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
