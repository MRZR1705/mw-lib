import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ChevronDown,
  Eye,
  Flame,
  Lock,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  Unlock,
  Zap,
} from 'lucide-react';
import { SHIPS } from '../data/ships';
import { WEAPONS } from '../data/weapons';
import type {
  LoadoutSelection,
  SpecializationSelection,
  StatMode,
  Weapon,
  WeaponSlot,
} from '../types/mw';
import {
  calculateLoadoutSummary,
  CATEGORY_COLORS,
  formatCompact,
  formatNumber,
  getDefaultLoadout,
  getWeaponById,
} from '../utils/calculations';
import {
  applyShipSpecialization,
  applyWeaponSpecialization,
  computeSpecBonuses,
  emptySpecializationSelection,
  findShipSpecialization,
  findWeaponSpecialization,
} from '../utils/specializations';
import { CategoryBadge, RarityBadge } from './Badges';
import { HowToObtain } from './HowToObtain';
import { ShipPickerModal } from './ShipPickerModal';
import { SpecializationPanel } from './SpecializationPanel';
import { StatBar } from './StatBar';
import { WeaponDetailModal } from './WeaponDetailModal';
import { WeaponPickerModal } from './WeaponPickerModal';

interface LoadoutBuilderViewProps {
  statMode: StatMode;
  selectedShipId: string;
  onSelectShip: (shipId: string) => void;
}

export function LoadoutBuilderView({
  statMode,
  selectedShipId,
  onSelectShip,
}: LoadoutBuilderViewProps) {
  const ship = useMemo(
    () => SHIPS.find((s) => s.id === selectedShipId) ?? SHIPS[0],
    [selectedShipId]
  );

  const [loadout, setLoadout] = useState<LoadoutSelection>(() => getDefaultLoadout(ship));
  const [shipSpec, setShipSpec] = useState<SpecializationSelection>(emptySpecializationSelection);
  const [showShipSpec, setShowShipSpec] = useState(false);
  const [slotWeaponSpecs, setSlotWeaponSpecs] = useState<Record<string, SpecializationSelection>>({});
  const [inspectSlot, setInspectSlot] = useState<{ slotId: string; weapon: Weapon } | null>(null);
  const [pickerSlot, setPickerSlot] = useState<WeaponSlot | null>(null);
  const [showShipPicker, setShowShipPicker] = useState(false);

  useEffect(() => {
    const onPopState = () => {
      setInspectSlot(null);
      setPickerSlot(null);
      setShowShipPicker(false);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const openShipPicker = () => {
    window.history.pushState({ modal: 'ship-picker' }, '');
    setShowShipPicker(true);
  };

  const openWeaponStats = (slotId: string, w: Weapon) => {
    window.history.pushState({ modal: 'weapon-stats' }, '');
    setInspectSlot({ slotId, weapon: w });
  };

  const openWeaponPicker = (slot: WeaponSlot) => {
    window.history.pushState({ modal: 'weapon-picker' }, '');
    setPickerSlot(slot);
  };

  useEffect(() => {
    setLoadout(getDefaultLoadout(ship));
    setShipSpec(emptySpecializationSelection());
    setSlotWeaponSpecs({});
    setShowShipSpec(false);
  }, [ship]);

  const shipSpecDef = useMemo(
    () => findShipSpecialization(ship.id, ship.name, ship.shipClass),
    [ship.id, ship.name, ship.shipClass]
  );

  const shipSpecBonuses = useMemo(
    () => computeSpecBonuses(shipSpecDef, shipSpec),
    [shipSpecDef, shipSpec]
  );

  const stockSummary = useMemo(
    () => calculateLoadoutSummary(ship, getDefaultLoadout(ship), statMode),
    [ship, statMode]
  );

  const currentSummary = useMemo(
    () => calculateLoadoutSummary(ship, loadout, statMode, false, slotWeaponSpecs),
    [ship, loadout, statMode, slotWeaponSpecs]
  );

  const burstDelta = currentSummary.totalBurstDamage - stockSummary.totalBurstDamage;
  const dpmDelta = currentSummary.totalDpm - stockSummary.totalDpm;
  const aaDelta = currentSummary.antiAirDpm - stockSummary.antiAirDpm;

  const shipStats = useMemo(
    () => applyShipSpecialization(ship.stats[statMode], shipSpecBonuses),
    [ship.stats, statMode, shipSpecBonuses]
  );

  const handleSlotChange = (slotId: string, weaponId: string) => {
    setLoadout((prev) => ({ ...prev, [slotId]: weaponId }));
    setSlotWeaponSpecs((prev) => {
      const next = { ...prev };
      delete next[slotId];
      return next;
    });
  };

  const handleReset = () => {
    setLoadout(getDefaultLoadout(ship));
    setShipSpec(emptySpecializationSelection());
    setSlotWeaponSpecs({});
  };

  const handleAutoMaxDpm = () => {
    const next: LoadoutSelection = {};
    for (const slot of ship.slots) {
      if (slot.locked) {
        next[slot.id] = slot.defaultWeaponId;
        continue;
      }
      const candidates = WEAPONS.filter(
        (w) => w.category === slot.category && !w.isLockedExclusive
      );
      candidates.sort((a, b) => b.stats[statMode].dpm - a.stats[statMode].dpm);
      next[slot.id] = candidates[0]?.id ?? slot.defaultWeaponId;
    }
    setLoadout(next);
  };

  const chartData = useMemo(
    () =>
      currentSummary.breakdown.map((item) => ({
        name: item.category === 'Grenade Launcher' ? 'GL' : item.category,
        fullCategory: item.category,
        dpm: Math.round(item.dpm),
        burst: Math.round(item.burstDamage),
        percentage: item.percentage,
        color: CATEGORY_COLORS[item.category],
      })),
    [currentSummary.breakdown]
  );

  return (
    <div className="space-y-4">
      {/* Top Ship Selector & Quick Actions */}
      <div className="hud-panel rounded-md p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 min-w-0">
          <button
            type="button"
            onClick={openShipPicker}
            className="flex items-center justify-between gap-3 rounded-md bg-slate-950 hover:bg-slate-800 border border-slate-800 px-3 py-1.5 text-left transition-colors cursor-pointer flex-1 max-w-md min-w-0"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {ship.imageUrl && (
                <img
                  src={ship.imageUrl}
                  alt={ship.name}
                  className="w-11 h-8 rounded-sm object-cover bg-slate-950 border border-slate-800 shrink-0"
                />
              )}
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-100 truncate">{ship.name}</div>
                <div className="font-mono-stat text-[11px] text-slate-400 truncate">
                  T{ship.tier} • {ship.shipClass} • {ship.hullCode}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 text-xs font-mono-stat text-amber-400 shrink-0">
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Search</span>
            </div>
          </button>
          <div className="flex items-center gap-2">
            <RarityBadge rarity={ship.rarity} />
            <span className="text-xs font-mono-stat text-slate-400">{ship.nation}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleAutoMaxDpm}
            className="flex items-center gap-1.5 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 px-3 py-1.5 text-xs font-mono-stat uppercase text-amber-300 transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Max DPM
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-1.5 rounded-md bg-slate-950 hover:bg-slate-800 border border-slate-800 px-3 py-1.5 text-xs font-mono-stat uppercase text-slate-300 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          title="Total Burst Damage"
          value={formatNumber(currentSummary.totalBurstDamage)}
          delta={burstDelta}
          icon={<Flame className="w-4 h-4 text-amber-500" />}
          accent="amber"
        />
        <KpiCard
          title="Sustained DPM"
          value={formatNumber(currentSummary.totalDpm)}
          delta={dpmDelta}
          icon={<Zap className="w-4 h-4 text-amber-500" />}
          accent="amber"
        />
        <KpiCard
          title="Air Defense DPM"
          value={formatNumber(currentSummary.antiAirDpm)}
          delta={aaDelta}
          icon={<ShieldAlert className="w-4 h-4 text-slate-400" />}
          accent="cyan"
        />
        <div className="hud-panel rounded-md p-3.5 flex flex-col justify-between">
          <div className="text-[10px] font-mono-stat uppercase tracking-wider text-slate-400 font-semibold">
            Hull Survivability ({statMode.toUpperCase()})
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="font-mono-stat text-xl font-bold text-amber-400">
              {formatNumber(shipStats.hp)}
            </span>
            <span className="text-xs text-slate-300 font-mono-stat">
              {shipStats.speed.toFixed(1)} kts
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono-stat text-slate-500">
            <span>RDR {shipStats.radarRange}km</span>
            <span>SNR {shipStats.sonarRange}km</span>
            <span>STL {shipStats.stealth}</span>
          </div>
        </div>
      </div>

      {/* Ship Tactical Stats Panel (Above Weapon Hardpoints) */}
      <div className="hud-panel rounded-md p-3.5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
          <div className="flex items-center gap-3">
            {ship.imageUrl && (
              <img
                src={ship.imageUrl}
                alt={ship.name}
                className="w-16 h-11 rounded-lg object-cover bg-slate-900 border border-slate-800 shrink-0"
              />
            )}
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-100">
                  Ship Specifications — {ship.name}
                </h2>
                <span className="font-mono-stat text-[11px] text-slate-300 bg-slate-800 border border-slate-700 px-1.5 py-0.5 rounded">
                  T{ship.tier} • {ship.hullCode}
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap mt-0.5">
                <p className="text-xs text-slate-400">
                  {ship.shipClass} • {ship.nation}
                  {ship.marketPriceAC ? ` (${formatNumber(ship.marketPriceAC)} AC)` : ''}
                </p>
                <HowToObtain
                  variant="inline"
                  obtain={ship.howToObtain ?? ship.obtain}
                  fallbackSource={ship.source}
                  marketPriceAC={ship.marketPriceAC}
                />
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {shipSpecDef && (
              <button
                type="button"
                onClick={() => setShowShipSpec((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-mono-stat uppercase border transition-colors cursor-pointer ${
                  showShipSpec || shipSpec.skills.length > 0 || shipSpec.roles.length > 0
                    ? 'bg-amber-500/15 text-amber-400 border-amber-500/40'
                    : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-600'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                Ship Skills ({shipSpec.skills.length}/6)
              </button>
            )}
            <span className="text-xs font-mono-stat text-slate-500">
              MODE: <strong className="text-amber-400 uppercase">{statMode}</strong>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 text-xs">
          <div className="rounded-lg bg-slate-900/70 border border-slate-800/90 px-3 py-2">
            <div className="text-[11px] text-slate-400">Health (HP)</div>
            <div className="font-mono-stat text-sm font-semibold text-emerald-300">
              {formatNumber(shipStats.hp)}
            </div>
          </div>
          <div className="rounded-lg bg-slate-900/70 border border-slate-800/90 px-3 py-2">
            <div className="text-[11px] text-slate-400">Top Speed</div>
            <div className="font-mono-stat text-sm font-semibold text-sky-300">
              {shipStats.speed.toFixed(2)} kts
            </div>
          </div>
          <div className="rounded-lg bg-slate-900/70 border border-slate-800/90 px-3 py-2">
            <div className="text-[11px] text-slate-400">Maneuvering</div>
            <div className="font-mono-stat text-sm font-semibold text-slate-100">
              {shipStats.maneuverability}
            </div>
          </div>
          <div className="rounded-lg bg-slate-900/70 border border-slate-800/90 px-3 py-2">
            <div className="text-[11px] text-slate-400">Radar / View Range</div>
            <div className="font-mono-stat text-sm font-semibold text-slate-100">
              {shipStats.radarRange} km
            </div>
          </div>
          <div className="rounded-lg bg-slate-900/70 border border-slate-800/90 px-3 py-2">
            <div className="text-[11px] text-slate-400">Stealth Rating</div>
            <div className="font-mono-stat text-sm font-semibold text-slate-100">
              {shipStats.stealth}
            </div>
          </div>
          <div className="rounded-lg bg-slate-900/70 border border-slate-800/90 px-3 py-2">
            <div className="text-[11px] text-slate-400">Surface Visibility</div>
            <div className="font-mono-stat text-sm font-semibold text-slate-200">
              {shipStats.surfaceVisibility !== undefined
                ? `${shipStats.surfaceVisibility} km`
                : '—'}
            </div>
          </div>
          <div className="rounded-lg bg-slate-900/70 border border-slate-800/90 px-3 py-2">
            <div className="text-[11px] text-slate-400">Aerial Visibility</div>
            <div className="font-mono-stat text-sm font-semibold text-slate-200">
              {shipStats.aerialVisibility !== undefined
                ? `${shipStats.aerialVisibility} km`
                : '—'}
            </div>
          </div>
          <div className="rounded-lg bg-slate-900/70 border border-slate-800/90 px-3 py-2">
            <div className="text-[11px] text-slate-400">Underwater / Sonar</div>
            <div className="font-mono-stat text-sm font-semibold text-slate-200">
              {shipStats.underwaterVisibility ?? shipStats.sonarRange} km
            </div>
          </div>
          <div className="rounded-lg bg-slate-900/70 border border-slate-800/90 px-3 py-2">
            <div className="text-[11px] text-slate-400">Movement Penalty</div>
            <div className="font-mono-stat text-sm font-semibold text-slate-200">
              {shipStats.movementPenalty !== undefined ? `${shipStats.movementPenalty}%` : '—'}
            </div>
          </div>
          <div className="rounded-lg bg-slate-900/70 border border-slate-800/90 px-3 py-2">
            <div className="text-[11px] text-slate-400">Recon Data</div>
            <div className="font-mono-stat text-sm font-semibold text-slate-200">
              {shipStats.reconData !== undefined ? `${shipStats.reconData} s` : '—'}
            </div>
          </div>
          {shipStats.oxygenCapacity !== undefined && shipStats.oxygenCapacity > 0 && (
            <div className="rounded-lg bg-slate-900/70 border border-slate-800/90 px-3 py-2">
              <div className="text-[11px] text-slate-400">Oxygen Capacity</div>
              <div className="font-mono-stat text-sm font-semibold text-sky-300">
                {formatNumber(shipStats.oxygenCapacity)}
              </div>
            </div>
          )}
          {shipStats.carrierDeckResources !== undefined && shipStats.carrierDeckResources > 0 && (
            <div className="rounded-lg bg-slate-900/70 border border-slate-800/90 px-3 py-2">
              <div className="text-[11px] text-slate-400">Deck Resources</div>
              <div className="font-mono-stat text-sm font-semibold text-amber-300">
                {formatNumber(shipStats.carrierDeckResources)}
              </div>
            </div>
          )}
          {shipStats.stealthRate !== undefined && shipStats.stealthRate > 0 && (
            <div className="rounded-lg bg-slate-900/70 border border-slate-800/90 px-3 py-2">
              <div className="text-[11px] text-slate-400">Stealth Rate</div>
              <div className="font-mono-stat text-sm font-semibold text-emerald-300">
                {(shipStats.stealthRate * 100).toFixed(0)}%
              </div>
            </div>
          )}
          {shipStats.totalDpmSurface !== undefined && (
            <div className="rounded-lg bg-slate-900/70 border border-slate-800/90 px-3 py-2">
              <div className="text-[11px] text-slate-400">Stock DPM (Surface)</div>
              <div className="font-mono-stat text-sm font-semibold text-slate-200">
                {formatCompact(shipStats.totalDpmSurface)}
              </div>
            </div>
          )}
          {shipStats.totalDpmUnderwater !== undefined && shipStats.totalDpmUnderwater > 0 && (
            <div className="rounded-lg bg-slate-900/70 border border-slate-800/90 px-3 py-2">
              <div className="text-[11px] text-slate-400">Stock DPM (Sub)</div>
              <div className="font-mono-stat text-sm font-semibold text-slate-200">
                {formatCompact(shipStats.totalDpmUnderwater)}
              </div>
            </div>
          )}
        </div>

        {shipStats.consumables && (
          <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-slate-300">
            <span className="text-slate-400 font-medium mr-1">Consumables:</span>
            <span className="rounded bg-slate-900 border border-slate-800 px-2 py-0.5 font-mono-stat">
              Repair: {shipStats.consumables.damageControl ?? 0}
            </span>
            <span className="rounded bg-slate-900 border border-slate-800 px-2 py-0.5 font-mono-stat">
              Flares: {shipStats.consumables.countermeasures ?? 0}
            </span>
            <span className="rounded bg-slate-900 border border-slate-800 px-2 py-0.5 font-mono-stat">
              Ammo: {shipStats.consumables.ammoReserve ?? 0}
            </span>
            {(shipStats.consumables.smoke ?? 0) > 0 && (
              <span className="rounded bg-slate-900 border border-slate-800 px-2 py-0.5 font-mono-stat">
                Smoke: {shipStats.consumables.smoke}
              </span>
            )}
            {(shipStats.consumables.engineBoost ?? 0) > 0 && (
              <span className="rounded bg-slate-900 border border-slate-800 px-2 py-0.5 font-mono-stat">
                Engine Boost: {shipStats.consumables.engineBoost}
              </span>
            )}
            {(shipStats.consumables.electronicWarfare ?? 0) > 0 && (
              <span className="rounded bg-slate-900 border border-slate-800 px-2 py-0.5 font-mono-stat">
                EW: {shipStats.consumables.electronicWarfare}
              </span>
            )}
            {(shipStats.consumables.torpedoCountermeasures ?? 0) > 0 && (
              <span className="rounded bg-slate-900 border border-slate-800 px-2 py-0.5 font-mono-stat">
                Torp CM: {shipStats.consumables.torpedoCountermeasures}
              </span>
            )}
          </div>
        )}

        {/* Ship Specialization Panel (Collapsible) */}
        {shipSpecDef && showShipSpec && (
          <div className="pt-4 border-t border-slate-800/80">
            <SpecializationPanel
              kind="ship"
              definition={shipSpecDef}
              selection={shipSpec}
              onChange={setShipSpec}
              compact
            />
          </div>
        )}
      </div>

      {/* Main Builder Grid: Slots on Left, Damage Distribution on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Weapon Slots */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-cyan-300">
              Weapon Hardpoints ({ship.slots.length} Groups)
            </h2>
            <span className="text-xs text-slate-400">
              Mode: <strong className="text-cyan-300 uppercase">{statMode}</strong>
            </span>
          </div>

          <div className="space-y-3">
            {ship.slots.map((slot) => {
              const activeWeaponId = slot.locked
                ? slot.defaultWeaponId
                : loadout[slot.id] || slot.defaultWeaponId;
              const weapon = getWeaponById(activeWeaponId);
              const slotSpecSel = slotWeaponSpecs[slot.id];
              const weaponSpecDef = weapon
                ? findWeaponSpecialization(weapon.id, weapon.name, weapon.category)
                : null;
              const weaponSpecBonuses =
                weaponSpecDef && slotSpecSel
                  ? computeSpecBonuses(weaponSpecDef, slotSpecSel)
                  : {};
              const wStats = weapon
                ? applyWeaponSpecialization(weapon.stats[statMode], weaponSpecBonuses)
                : undefined;
              const hasActiveWeaponSpec =
                Boolean(slotSpecSel && (slotSpecSel.skills.length > 0 || slotSpecSel.roles.length > 0));

              return (
                <motion.div
                  key={slot.id}
                  layout
                  className={`hud-panel rounded-xl p-4 space-y-3 ${
                    slot.locked ? 'border-amber-500/25' : ''
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono-stat text-xs font-semibold px-2 py-1 rounded-md bg-slate-800 text-slate-100 border border-slate-700">
                        {slot.count}x
                      </span>
                      <CategoryBadge category={slot.category} />
                      {slot.locked ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-300/90 bg-amber-500/10 border border-amber-500/25 px-2 py-0.5 rounded">
                          <Lock className="w-3 h-3" />
                          Locked
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                          <Unlock className="w-3 h-3 text-slate-500" />
                          Custom
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 flex-1 sm:justify-end min-w-0">
                      {slot.locked ? (
                        <div className="flex items-center gap-2 rounded-lg bg-slate-900/70 border border-amber-500/25 px-3 py-1.5 min-w-0">
                          {weapon?.imageUrl && (
                            <img
                              src={weapon.imageUrl}
                              alt={weapon.name}
                              className="w-6 h-6 rounded object-cover shrink-0"
                            />
                          )}
                          <span className="text-xs font-semibold text-amber-200 truncate">
                            {weapon?.name ?? slot.defaultWeaponId}
                          </span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openWeaponPicker(slot)}
                          className="flex items-center justify-between gap-2.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 px-3 py-1.5 text-left transition-colors cursor-pointer flex-1 sm:flex-initial sm:min-w-[230px] max-w-full"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {weapon?.imageUrl && (
                              <img
                                src={weapon.imageUrl}
                                alt={weapon.name}
                                className="w-6 h-6 rounded object-cover shrink-0 bg-slate-950"
                              />
                            )}
                            <span className="text-xs font-medium text-slate-100 truncate">
                              {weapon?.name ?? activeWeaponId}
                            </span>
                          </div>
                          <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        </button>
                      )}
                      {weapon && (
                        <button
                          type="button"
                          onClick={() => openWeaponStats(slot.id, weapon)}
                          title="View full weapon stats & skills"
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer shrink-0 ${
                            hasActiveWeaponSpec
                              ? 'bg-sky-500/15 border-sky-500/35 text-sky-200'
                              : 'bg-slate-800/90 hover:bg-slate-800 border-slate-700 text-slate-200'
                          }`}
                        >
                          <Eye className="w-3.5 h-3.5 text-sky-400" />
                          {weaponSpecDef ? 'Stats / Skills' : 'Stats'}
                        </button>
                      )}
                    </div>
                  </div>

                  {wStats && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs">
                      <div className="rounded-lg bg-slate-900/70 border border-slate-800/90 px-2.5 py-1.5">
                        <div className="text-[11px] text-slate-400">Slot Burst</div>
                        <div className="font-mono-stat font-semibold text-slate-100">
                          {formatNumber(wStats.burstDamage * slot.count)}
                        </div>
                      </div>
                      <div className="rounded-lg bg-slate-900/70 border border-slate-800/90 px-2.5 py-1.5">
                        <div className="text-[11px] text-slate-400">Slot DPM</div>
                        <div className="font-mono-stat font-semibold text-sky-300">
                          {formatNumber(wStats.dpm * slot.count)}
                        </div>
                      </div>
                      <div className="rounded-lg bg-slate-900/70 border border-slate-800/90 px-2.5 py-1.5">
                        <div className="text-[11px] text-slate-400">Reload</div>
                        <div className="font-mono-stat font-semibold text-slate-200">
                          {wStats.reload.toFixed(2)}s
                        </div>
                      </div>
                      <div className="rounded-lg bg-slate-900/70 border border-slate-800/90 px-2.5 py-1.5">
                        <div className="text-[11px] text-slate-400">Range</div>
                        <div className="font-mono-stat font-semibold text-slate-200">
                          {wStats.range.toFixed(1)} km
                        </div>
                      </div>
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Damage Distribution & Telemetry */}
        <div className="lg:col-span-5 space-y-4">
          <div className="hud-panel rounded-xl p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-cyan-300">
                Offensive DPM Distribution
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Sustained damage output per weapon category (excludes Air Defense)
              </p>
            </div>

            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
                >
                  <XAxis
                    type="number"
                    tickFormatter={(v) => formatCompact(Number(v))}
                    stroke="#64748b"
                    fontSize={11}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={78}
                    stroke="#94a3b8"
                    fontSize={11}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(34, 211, 238, 0.06)' }}
                    contentStyle={{
                      backgroundColor: '#091322',
                      borderColor: 'rgba(34, 211, 238, 0.3)',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                    formatter={(value) => [formatNumber(Number(value ?? 0)), 'DPM']}
                  />
                  <Bar dataKey="dpm" radius={[0, 6, 6, 0]}>
                    {chartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-slate-800/80">
              {currentSummary.breakdown.map((item) => (
                <StatBar
                  key={item.category}
                  label={`${item.category} (${item.percentage}%)`}
                  value={item.dpm}
                  maxValue={currentSummary.totalDpm}
                  displayValue={`${formatCompact(item.dpm)} DPM`}
                  accent={
                    item.category === 'Missile'
                      ? 'cyan'
                      : item.category === 'Torpedo'
                        ? 'emerald'
                        : item.category === 'Grenade Launcher'
                          ? 'rose'
                          : 'amber'
                  }
                  compact
                />
              ))}
            </div>
          </div>

          <div className="hud-panel rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-200">
              Hull Tactical Profile
            </h3>
            <div className="space-y-2.5">
              <StatBar
                label="Maneuverability"
                value={shipStats.maneuverability}
                maxValue={100}
                displayValue={`${shipStats.maneuverability} / 100`}
                accent="cyan"
                compact
              />
              <StatBar
                label="Stealth Index"
                value={shipStats.stealth}
                maxValue={100}
                displayValue={`${shipStats.stealth}%`}
                accent="emerald"
                compact
              />
            </div>
          </div>
        </div>
      </div>

      <WeaponDetailModal
        weapon={inspectSlot?.weapon ?? null}
        statMode={statMode}
        specSelection={
          inspectSlot
            ? slotWeaponSpecs[inspectSlot.slotId] ?? emptySpecializationSelection()
            : undefined
        }
        onSpecChange={(next) => {
          if (!inspectSlot) return;
          setSlotWeaponSpecs((prev) => ({ ...prev, [inspectSlot.slotId]: next }));
        }}
        onClose={() => {
          if (window.history.state?.modal === 'weapon-stats') {
            window.history.back();
          } else {
            setInspectSlot(null);
          }
        }}
      />

      <WeaponPickerModal
        isOpen={Boolean(pickerSlot)}
        category={pickerSlot?.category ?? null}
        slotCount={pickerSlot?.count ?? 1}
        currentWeaponId={
          pickerSlot ? loadout[pickerSlot.id] || pickerSlot.defaultWeaponId : ''
        }
        weapons={
          pickerSlot
            ? WEAPONS.filter((w) => w.category === pickerSlot.category && !w.isLockedExclusive)
            : []
        }
        statMode={statMode}
        onSelect={(weaponId) => {
          if (pickerSlot) handleSlotChange(pickerSlot.id, weaponId);
        }}
        onClose={() => {
          if (window.history.state?.modal === 'weapon-picker') {
            window.history.back();
          } else {
            setPickerSlot(null);
          }
        }}
      />

      <ShipPickerModal
        isOpen={showShipPicker}
        title="Select Active Warship"
        currentShipId={ship.id}
        ships={SHIPS}
        statMode={statMode}
        onSelect={onSelectShip}
        onClose={() => {
          if (window.history.state?.modal === 'ship-picker') {
            window.history.back();
          } else {
            setShowShipPicker(false);
          }
        }}
      />
    </div>
  );
}

function KpiCard({
  title,
  value,
  delta,
  icon,
  accent,
}: {
  title: string;
  value: string;
  delta: number;
  icon: React.ReactNode;
  accent: 'amber' | 'cyan' | 'violet';
}) {
  const valueColor =
    accent === 'amber'
      ? 'text-amber-400'
      : accent === 'cyan'
        ? 'text-slate-100'
        : 'text-slate-200';

  return (
    <div className="hud-panel rounded-md p-3.5 flex flex-col justify-between">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-mono-stat uppercase tracking-wider text-slate-400 font-semibold">
          {title}
        </span>
        {icon}
      </div>
      <div className={`mt-1.5 font-mono-stat text-xl font-bold ${valueColor}`}>{value}</div>
      <div className="mt-1 text-[11px] font-mono-stat">
        {delta === 0 ? (
          <span className="text-slate-500">Stock baseline</span>
        ) : delta > 0 ? (
          <span className="text-amber-400">+{formatNumber(delta)} vs stock</span>
        ) : (
          <span className="text-rose-400">{formatNumber(delta)} vs stock</span>
        )}
      </div>
    </div>
  );
}
