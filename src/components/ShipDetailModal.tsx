import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Wrench, X } from 'lucide-react';
import type { Ship, SpecializationSelection, StatMode } from '../types/mw';
import { formatNumber } from '../utils/calculations';
import {
  applyShipSpecialization,
  computeSpecBonuses,
  emptySpecializationSelection,
  findShipSpecialization,
} from '../utils/specializations';
import { RarityBadge } from './Badges';
import { HowToObtain } from './HowToObtain';
import { SpecializationPanel } from './SpecializationPanel';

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
      base: applyShipSpecialization(ship.stats.base, specBonuses),
      max: applyShipSpecialization(ship.stats.max, specBonuses),
    };
  }, [ship, specBonuses]);

  return (
    <AnimatePresence>
      {ship && boostedStats && (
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
                {ship.imageUrl && (
                  <img
                    src={ship.imageUrl}
                    alt={ship.name}
                    className="w-20 h-14 rounded-xl object-cover bg-slate-900 border border-slate-800 shrink-0"
                  />
                )}
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono-stat text-[11px] text-slate-300 bg-slate-800 border border-slate-700 px-1.5 py-0.5 rounded">
                      T{ship.tier} • {ship.hullCode}
                    </span>
                    <RarityBadge rarity={ship.rarity} />
                  </div>
                  <h2 className="text-xl font-semibold text-slate-100">{ship.name}</h2>
                  <p className="text-xs text-slate-400">
                    {ship.shipClass} • {ship.nation}
                    {ship.marketPriceAC ? ` • ${formatNumber(ship.marketPriceAC)} AC` : ''}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close ship modal"
                className="rounded-lg bg-slate-800/80 hover:bg-slate-800 border border-slate-700 p-2 text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">{ship.description}</p>

            {/* How to obtain */}
            <HowToObtain
              obtain={ship.howToObtain ?? ship.obtain}
              fallbackSource={ship.source}
              marketPriceAC={ship.marketPriceAC}
            />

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
                  <Row
                    label="Health (HP)"
                    base={formatNumber(boostedStats.base.hp)}
                    max={formatNumber(boostedStats.max.hp)}
                    statMode={statMode}
                  />
                  <Row
                    label="Top Speed"
                    base={`${boostedStats.base.speed.toFixed(2)} kts`}
                    max={`${boostedStats.max.speed.toFixed(2)} kts`}
                    statMode={statMode}
                  />
                  <Row
                    label="Maneuverability"
                    base={`${boostedStats.base.maneuverability}`}
                    max={`${boostedStats.max.maneuverability}`}
                    statMode={statMode}
                  />
                  <Row
                    label="View / Radar Range"
                    base={`${boostedStats.base.radarRange} km`}
                    max={`${boostedStats.max.radarRange} km`}
                    statMode={statMode}
                  />
                  {boostedStats.base.surfaceVisibility !== undefined && (
                    <Row
                      label="Surface Visibility"
                      base={`${boostedStats.base.surfaceVisibility} km`}
                      max={`${boostedStats.max.surfaceVisibility ?? boostedStats.base.surfaceVisibility} km`}
                      statMode={statMode}
                    />
                  )}
                  {boostedStats.base.aerialVisibility !== undefined && (
                    <Row
                      label="Aerial Visibility"
                      base={`${boostedStats.base.aerialVisibility} km`}
                      max={`${boostedStats.max.aerialVisibility ?? boostedStats.base.aerialVisibility} km`}
                      statMode={statMode}
                    />
                  )}
                  <Row
                    label="Underwater / Sonar"
                    base={`${boostedStats.base.underwaterVisibility ?? boostedStats.base.sonarRange} km`}
                    max={`${boostedStats.max.underwaterVisibility ?? boostedStats.max.sonarRange} km`}
                    statMode={statMode}
                  />
                  {boostedStats.base.reconData !== undefined && (
                    <Row
                      label="Recon Data"
                      base={`${boostedStats.base.reconData} s`}
                      max={`${boostedStats.max.reconData ?? boostedStats.base.reconData} s`}
                      statMode={statMode}
                    />
                  )}
                  {boostedStats.base.movementPenalty !== undefined && (
                    <Row
                      label="Movement Penalty"
                      base={`${boostedStats.base.movementPenalty}%`}
                      max={`${boostedStats.max.movementPenalty ?? boostedStats.base.movementPenalty}%`}
                      statMode={statMode}
                    />
                  )}
                  {boostedStats.base.consumables && (
                    <>
                      <Row
                        label="Repair Kit"
                        base={`${boostedStats.base.consumables.damageControl ?? 0}`}
                        max={`${boostedStats.max.consumables?.damageControl ?? 0}`}
                        statMode={statMode}
                      />
                      <Row
                        label="Missile Decoy (Flares)"
                        base={`${boostedStats.base.consumables.countermeasures ?? 0}`}
                        max={`${boostedStats.max.consumables?.countermeasures ?? 0}`}
                        statMode={statMode}
                      />
                      <Row
                        label="Ammunition Reserve"
                        base={`${boostedStats.base.consumables.ammoReserve ?? 0}`}
                        max={`${boostedStats.max.consumables?.ammoReserve ?? 0}`}
                        statMode={statMode}
                      />
                      {(boostedStats.max.consumables?.electronicWarfare ?? 0) > 0 && (
                        <Row
                          label="Electronic Warfare"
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

            {/* Ship Specializations // Roles & Skills */}
            {specDef && (
              <div className="pt-2 border-t border-slate-800">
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
                  className="inline-flex items-center gap-1.5 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 px-3.5 py-1.5 text-xs font-mono-stat uppercase text-amber-300 transition-colors cursor-pointer"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  Open in Loadout Builder
                </button>
              </div>
            )}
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
    <tr className="hover:bg-slate-800/40 transition-colors">
      <td className="py-2 px-4 text-slate-300 font-medium">{label}</td>
      <td
        className={`py-2 px-4 text-right font-mono-stat ${
          statMode === 'base' ? 'text-sky-300 font-semibold' : 'text-slate-400'
        }`}
      >
        {base}
      </td>
      <td
        className={`py-2 px-4 text-right font-mono-stat ${
          statMode === 'max' ? 'text-emerald-300 font-semibold' : 'text-slate-400'
        }`}
      >
        {max}
      </td>
    </tr>
  );
}
