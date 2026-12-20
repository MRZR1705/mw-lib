import { useEffect, useMemo, useRef, useState } from 'react';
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
  Bookmark,
  BookmarkPlus,
  Check,
  ChevronDown,
  Eye,
  Lock,
  RotateCcw,
  Search,
  Share2,
  Sliders,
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
import { RarityBadge } from '../components/Badges';
import { HowToObtain } from '../components/HowToObtain';
import { ShipPickerModal } from '../components/modals/ShipPickerModal';
import { SaveBuildModal } from '../components/modals/SaveBuildModal';
import { SavedBuildsModal } from '../components/modals/SavedBuildsModal';
import { SpecializationPanel } from '../components/SpecializationPanel';
import { StatBar } from '../components/StatBar';
import { WeaponDetailModal } from '../components/modals/WeaponDetailModal';
import { WeaponPickerModal } from '../components/modals/WeaponPickerModal';
import {
  buildShareUrl,
  createBuildSharePayload,
  decodeBuildPayload,
  type BuildSharePayload,
} from '../utils/buildShare';
import {
  decodeSpecSelection,
  deleteBuild,
  encodeSpecSelection,
  generateBuildId,
  getSavedBuilds,
  saveBuild,
  type SavedBuild,
} from '../utils/savedBuilds';

interface LoadoutBuilderViewProps {
  statMode: StatMode;
  selectedShipId: string;
  sharedBuildParam?: string;
  sharedCompactPayload?: BuildSharePayload | null;
  sharedCompactHash?: string;
  onSharedBuildChange?: (encoded: string) => void;
  onSelectShip: (shipId: string) => void;
}

export function LoadoutBuilderPage({
  statMode,
  selectedShipId,
  sharedBuildParam,
  sharedCompactPayload,
  sharedCompactHash,
  onSharedBuildChange,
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

  // Saved builds (My Hangar) state
  const [savedBuilds, setSavedBuilds] = useState<SavedBuild[]>(() => getSavedBuilds());
  const [activeBuildId, setActiveBuildId] = useState<string | null>(null);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [showSavedModal, setShowSavedModal] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const pendingLoadBuildRef = useRef<SavedBuild | null>(null);
  const lastAppliedSharedRef = useRef<string>('');
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const activeBuild = useMemo(
    () => (activeBuildId ? savedBuilds.find((b) => b.id === activeBuildId) ?? null : null),
    [activeBuildId, savedBuilds]
  );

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

  const applySavedBuildToState = (build: SavedBuild, targetShip: typeof ship) => {
    const defaults = getDefaultLoadout(targetShip);
    const mergedSlots: LoadoutSelection = { ...defaults };
    for (const slot of targetShip.slots) {
      if (slot.locked) {
        mergedSlots[slot.id] = slot.defaultWeaponId;
      } else if (build.slots[slot.id]) {
        mergedSlots[slot.id] = build.slots[slot.id];
      }
    }
    const nextWeaponSpecs: Record<string, SpecializationSelection> = {};
    for (const [slotId, codes] of Object.entries(build.weaponSpecs || {})) {
      const decoded = decodeSpecSelection(codes);
      if (decoded.skills.length > 0) nextWeaponSpecs[slotId] = decoded;
    }
    setLoadout(mergedSlots);
    setShipSpec(decodeSpecSelection(build.shipSpecs));
    setSlotWeaponSpecs(nextWeaponSpecs);
    setActiveBuildId(build.id);
    setShowShipSpec(false);
  };

  useEffect(() => {
    const pending = pendingLoadBuildRef.current;
    if (pending && pending.shipId === ship.id) {
      pendingLoadBuildRef.current = null;
      applySavedBuildToState(pending, ship);
      return;
    }
    if (sharedCompactHash && sharedCompactPayload && sharedCompactHash !== lastAppliedSharedRef.current) {
      lastAppliedSharedRef.current = sharedCompactHash;
      const defaults = getDefaultLoadout(ship);
      const mergedSlots: LoadoutSelection = { ...defaults, ...(sharedCompactPayload.w ?? {}) };
      const nextWeaponSpecs: Record<string, SpecializationSelection> = {};
      if (sharedCompactPayload.ws) {
        for (const [slotId, codes] of Object.entries(sharedCompactPayload.ws)) {
          const sel = decodeSpecSelection(codes);
          if (sel.skills.length > 0) nextWeaponSpecs[slotId] = sel;
        }
      }
      setLoadout(mergedSlots);
      setShipSpec(decodeSpecSelection(sharedCompactPayload.ss));
      setSlotWeaponSpecs(nextWeaponSpecs);
      setActiveBuildId(null);
      setShowShipSpec(false);
      return;
    }
    if (sharedBuildParam && sharedBuildParam !== lastAppliedSharedRef.current) {
      lastAppliedSharedRef.current = sharedBuildParam;
      const decoded = decodeBuildPayload(sharedBuildParam, ship.id);
      const defaults = getDefaultLoadout(ship);
      const mergedSlots: LoadoutSelection = { ...defaults, ...(decoded.w ?? {}) };
      const nextWeaponSpecs: Record<string, SpecializationSelection> = {};
      if (decoded.ws) {
        for (const [slotId, codes] of Object.entries(decoded.ws)) {
          const sel = decodeSpecSelection(codes);
          if (sel.skills.length > 0) nextWeaponSpecs[slotId] = sel;
        }
      }
      setLoadout(mergedSlots);
      setShipSpec(decodeSpecSelection(decoded.ss));
      setSlotWeaponSpecs(nextWeaponSpecs);
      setActiveBuildId(null);
      setShowShipSpec(false);
      return;
    }
    setLoadout(getDefaultLoadout(ship));
    setShipSpec(emptySpecializationSelection());
    setSlotWeaponSpecs({});
    setActiveBuildId(null);
    setShowShipSpec(false);
  }, [ship, sharedBuildParam, sharedCompactHash, sharedCompactPayload]);

  const serializeCurrentBuild = (id: string, name: string): SavedBuild => {
    const weaponSpecs: Record<string, number[]> = {};
    for (const [slotId, sel] of Object.entries(slotWeaponSpecs)) {
      const encoded = encodeSpecSelection(sel);
      if (encoded.length > 0) weaponSpecs[slotId] = encoded;
    }
    return {
      id,
      name,
      shipId: ship.id,
      slots: { ...loadout },
      shipSpecs: encodeSpecSelection(shipSpec),
      weaponSpecs,
      updatedAt: Date.now(),
    };
  };

  const handleSaveNewBuild = (name: string) => {
    const next = serializeCurrentBuild(generateBuildId(), name);
    setSavedBuilds(saveBuild(next));
    setActiveBuildId(next.id);
  };

  const handleUpdateExistingBuild = (name: string) => {
    const id = activeBuildId ?? generateBuildId();
    const next = serializeCurrentBuild(id, name);
    setSavedBuilds(saveBuild(next));
    setActiveBuildId(next.id);
  };

  const handleLoadSavedBuild = (build: SavedBuild) => {
    const targetShip = SHIPS.find((s) => s.id === build.shipId);
    if (!targetShip) return;
    if (targetShip.id === ship.id) {
      applySavedBuildToState(build, targetShip);
    } else {
      pendingLoadBuildRef.current = build;
      onSelectShip(targetShip.id);
    }
  };

  const handleDeleteSavedBuild = (id: string) => {
    setSavedBuilds(deleteBuild(id));
    if (activeBuildId === id) setActiveBuildId(null);
  };

  const handleShareBuild = async () => {
    const payload = createBuildSharePayload({
      ship,
      slots: loadout,
      shipSpec,
      weaponSpecs: slotWeaponSpecs,
    });
    const url = buildShareUrl({
      shipId: ship.id,
      statMode,
      payload,
    });
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setShareCopied(true);
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setShareCopied(false), 2000);
  };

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
    () => applyShipSpecialization(ship.stats[statMode], shipSpecBonuses, ship.stats.base),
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
    setActiveBuildId(null);
    onSharedBuildChange?.('');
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

  const maxChartDpm = useMemo(
    () => Math.max(...chartData.map((c) => c.dpm), 1),
    [chartData]
  );

  return (
    <div className="space-y-6">
      {/* Header: Ship Selector & Quick Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-line pb-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 flex-1 min-w-0">
          <button
            type="button"
            onClick={openShipPicker}
            className="bridge-panel bridge-panel-hover flex items-center justify-between gap-4 rounded-xl px-4 py-3 text-left cursor-pointer flex-1 max-w-lg min-w-0"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              {ship.imageUrl && (
                <img
                  src={ship.imageUrl}
                  alt={ship.name}
                  className="w-16 h-11 rounded-lg object-cover bg-raised border border-line shrink-0"
                />
              )}
              <div className="min-w-0">
                <div className="font-mono-stat text-xs text-ink-3 truncate">
                  T{ship.tier} · {ship.hullCode} · {ship.shipClass}
                </div>
                <div className="text-lg font-semibold tracking-[-0.01em] text-ink truncate leading-snug">
                  {ship.name}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-[13px] text-ink-2 shrink-0">
              <Search className="size-4 text-ink-3" strokeWidth={1.5} />
              <span className="hidden sm:inline">Change ship</span>
            </div>
          </button>

          <div className="flex items-center gap-3">
            <RarityBadge rarity={ship.rarity} />
            <span className="text-xs text-ink-3">{ship.nation}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleAutoMaxDpm}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-cobalt-solid px-4 text-[13px] font-medium text-white shadow-[var(--c-shadow-card)] hover:bg-cobalt-hover transition-colors duration-150 cursor-pointer"
          >
            <Zap className="size-4" strokeWidth={1.5} />
            Optimize max DPM
          </button>
          <button
            type="button"
            onClick={handleShareBuild}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-[13px] text-ink-2 hover:bg-raised hover:text-ink transition-colors duration-150 cursor-pointer"
          >
            {shareCopied ? (
              <>
                <Check className="size-4 text-pos" strokeWidth={1.8} />
                Link Copied!
              </>
            ) : (
              <>
                <Share2 className="size-4" strokeWidth={1.5} />
                Share Build
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowSaveModal(true)}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-[13px] text-ink-2 hover:bg-raised hover:text-ink transition-colors duration-150 cursor-pointer"
          >
            <BookmarkPlus className="size-4" strokeWidth={1.5} />
            Save Build
          </button>
          <button
            type="button"
            onClick={() => {
              setSavedBuilds(getSavedBuilds());
              setShowSavedModal(true);
            }}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-[13px] text-ink-2 hover:bg-raised hover:text-ink transition-colors duration-150 cursor-pointer"
          >
            <Bookmark className="size-4" strokeWidth={1.5} />
            Saved Builds ({savedBuilds.length})
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-[13px] text-ink-2 hover:bg-raised hover:text-ink transition-colors duration-150 cursor-pointer"
          >
            <RotateCcw className="size-4" strokeWidth={1.5} />
            Reset
          </button>
        </div>
      </div>

      {/* KPI Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="Sustained DPM"
          value={formatNumber(currentSummary.totalDpm)}
          delta={dpmDelta}
          highlight
        />
        <KpiCard
          title="Total burst damage"
          value={formatNumber(currentSummary.totalBurstDamage)}
          delta={burstDelta}
        />
        <KpiCard
          title="Air defense DPM"
          value={formatNumber(currentSummary.antiAirDpm)}
          delta={aaDelta}
        />
        <div className="bridge-panel rounded-xl p-5 flex flex-col justify-between">
          <div className="text-xs text-ink-3">Hull survivability ({statMode})</div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono-stat text-2xl leading-none font-semibold text-ink">
              {formatNumber(shipStats.hp)}
            </span>
            <span className="font-mono-stat text-xs text-ink-2">
              {shipStats.speed.toFixed(1)} kts
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs font-mono-stat text-ink-3">
            <span>Radar {shipStats.radarRange} km</span>
            <span>Sonar {shipStats.sonarRange} km</span>
            <span>Stealth {shipStats.stealth}</span>
          </div>
        </div>
      </div>

      {/* Asymmetric 2-Column Layout: Specs & Hardpoints (7) | Sticky Telemetry (5) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Vessel Specification Sheet */}
          <section className="bridge-panel rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line pb-4">
              <div>
                <h2 className="text-lg font-semibold tracking-[-0.01em] text-ink">
                  Vessel specifications
                </h2>
                <div className="mt-1 flex items-center gap-2 flex-wrap text-xs text-ink-3">
                  <span>
                    {ship.shipClass} · {ship.nation}
                    {ship.marketPriceAC ? ` · ${formatNumber(ship.marketPriceAC)} AC` : ''}
                  </span>
                  <HowToObtain
                    variant="inline"
                    obtain={ship.howToObtain ?? ship.obtain}
                    fallbackSource={ship.source}
                    marketPriceAC={ship.marketPriceAC}
                  />
                </div>
              </div>

              {shipSpecDef && (
                <button
                  type="button"
                  onClick={() => setShowShipSpec((prev) => !prev)}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs transition-colors duration-150 cursor-pointer ${
                    showShipSpec || shipSpec.skills.length > 0 || shipSpec.roles.length > 0
                      ? 'border-cobalt-border bg-cobalt-soft text-cobalt font-medium'
                      : 'border-line bg-canvas text-ink-2 hover:bg-raised hover:text-ink'
                  }`}
                >
                  <Sliders className="size-3.5" strokeWidth={1.5} />
                  Ship skills ({shipSpec.skills.length}/6)
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-x-4 gap-y-3.5">
              <SpecCell label="Health (HP)" value={formatNumber(shipStats.hp)} />
              <SpecCell label="Top speed" value={`${shipStats.speed.toFixed(2)} kts`} />
              <SpecCell label="Maneuvering" value={String(shipStats.maneuverability)} />
              <SpecCell label="Radar range" value={`${shipStats.radarRange} km`} />
              <SpecCell label="Stealth rating" value={String(shipStats.stealth)} />
              <SpecCell
                label="Surface visibility"
                value={
                  shipStats.surfaceVisibility !== undefined
                    ? `${shipStats.surfaceVisibility} km`
                    : '—'
                }
              />
              <SpecCell
                label="Aerial visibility"
                value={
                  shipStats.aerialVisibility !== undefined
                    ? `${shipStats.aerialVisibility} km`
                    : '—'
                }
              />
              <SpecCell
                label="Underwater / sonar"
                value={`${shipStats.underwaterVisibility ?? shipStats.sonarRange} km`}
              />
              <SpecCell
                label="Movement penalty"
                value={
                  shipStats.movementPenalty !== undefined
                    ? `${shipStats.movementPenalty}%`
                    : '—'
                }
              />
              <SpecCell
                label="Recon data"
                value={shipStats.reconData !== undefined ? `${shipStats.reconData} s` : '—'}
              />
              {shipStats.oxygenCapacity !== undefined && shipStats.oxygenCapacity > 0 && (
                <SpecCell label="Oxygen capacity" value={formatNumber(shipStats.oxygenCapacity)} />
              )}
              {shipStats.carrierDeckResources !== undefined &&
                shipStats.carrierDeckResources > 0 && (
                  <SpecCell
                    label="Deck resources"
                    value={formatNumber(shipStats.carrierDeckResources)}
                  />
                )}
              {shipStats.stealthRate !== undefined && shipStats.stealthRate > 0 && (
                <SpecCell label="Stealth rate" value={`${(shipStats.stealthRate * 100).toFixed(0)}%`} />
              )}
              {shipStats.totalDpmSurface !== undefined && (
                <SpecCell label="Stock DPM (surface)" value={formatNumber(shipStats.totalDpmSurface)} />
              )}
              {shipStats.totalDpmUnderwater !== undefined && shipStats.totalDpmUnderwater > 0 && (
                <SpecCell label="Stock DPM (sub)" value={formatNumber(shipStats.totalDpmUnderwater)} />
              )}
            </div>

            {shipStats.consumables && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line pt-3.5 text-xs text-ink-2">
                <span className="text-ink-3">Consumables</span>
                <span className="font-mono-stat">
                  Repair <strong className="font-medium text-ink">{shipStats.consumables.damageControl ?? 0}</strong>
                </span>
                <span className="font-mono-stat">
                  Flares <strong className="font-medium text-ink">{shipStats.consumables.countermeasures ?? 0}</strong>
                </span>
                <span className="font-mono-stat">
                  Ammo <strong className="font-medium text-ink">{shipStats.consumables.ammoReserve ?? 0}</strong>
                </span>
                {(shipStats.consumables.smoke ?? 0) > 0 && (
                  <span className="font-mono-stat">
                    Smoke <strong className="font-medium text-ink">{shipStats.consumables.smoke}</strong>
                  </span>
                )}
                {(shipStats.consumables.engineBoost ?? 0) > 0 && (
                  <span className="font-mono-stat">
                    Boost <strong className="font-medium text-ink">{shipStats.consumables.engineBoost}</strong>
                  </span>
                )}
                {(shipStats.consumables.electronicWarfare ?? 0) > 0 && (
                  <span className="font-mono-stat">
                    EW <strong className="font-medium text-ink">{shipStats.consumables.electronicWarfare}</strong>
                  </span>
                )}
                {(shipStats.consumables.torpedoCountermeasures ?? 0) > 0 && (
                  <span className="font-mono-stat">
                    Torp CM <strong className="font-medium text-ink">{shipStats.consumables.torpedoCountermeasures}</strong>
                  </span>
                )}
              </div>
            )}

            {shipSpecDef && showShipSpec && (
              <div className="pt-4 border-t border-line">
                <SpecializationPanel
                  kind="ship"
                  definition={shipSpecDef}
                  selection={shipSpec}
                  onChange={setShipSpec}
                  compact
                />
              </div>
            )}
          </section>

          {/* Weapon Hardpoints */}
          <section className="space-y-3">
            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-semibold tracking-[-0.01em] text-ink">
                Weapon hardpoints
              </h2>
              <span className="font-mono-stat text-xs text-ink-3">
                {ship.slots.length} groups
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
                  ? applyWeaponSpecialization(
                      weapon.stats[statMode],
                      weaponSpecBonuses,
                      weapon.stats.base
                    )
                  : undefined;
                const hasActiveWeaponSpec = Boolean(
                  slotSpecSel && (slotSpecSel.skills.length > 0 || slotSpecSel.roles.length > 0)
                );

                return (
                  <div key={slot.id} className="bridge-panel rounded-xl p-4 space-y-3.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono-stat text-xs font-semibold text-ink">
                          {slot.count}×
                        </span>
                        <span className="text-[13px] font-medium text-ink">{slot.category}</span>
                        {slot.locked ? (
                          <span className="inline-flex items-center gap-1 text-xs text-ink-3">
                            <Lock className="size-3" strokeWidth={1.5} />
                            Locked
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-ink-3">
                            <Unlock className="size-3" strokeWidth={1.5} />
                            Custom
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 flex-1 sm:justify-end min-w-0">
                        {slot.locked ? (
                          <div className="flex items-center gap-2 rounded-lg bg-raised border border-line px-3 py-1.5 min-w-0">
                            {weapon?.imageUrl && (
                              <img
                                src={weapon.imageUrl}
                                alt={weapon.name}
                                className="size-6 rounded object-cover shrink-0 bg-surface"
                              />
                            )}
                            <span className="text-[13px] font-medium text-ink truncate">
                              {weapon?.name ?? slot.defaultWeaponId}
                            </span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openWeaponPicker(slot)}
                            className="flex items-center justify-between gap-2.5 rounded-lg bg-canvas hover:bg-raised border border-line px-3 py-1.5 text-left transition-colors duration-150 cursor-pointer flex-1 sm:flex-initial sm:min-w-[240px] max-w-full"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              {weapon?.imageUrl && (
                                <img
                                  src={weapon.imageUrl}
                                  alt={weapon.name}
                                  className="size-6 rounded object-cover shrink-0 bg-surface border border-line"
                                />
                              )}
                              <span className="text-[13px] font-medium text-ink truncate">
                                {weapon?.name ?? activeWeaponId}
                              </span>
                            </div>
                            <ChevronDown className="size-4 text-ink-3 shrink-0" strokeWidth={1.5} />
                          </button>
                        )}
                        {weapon && (
                          <button
                            type="button"
                            onClick={() => openWeaponStats(slot.id, weapon)}
                            title="View full weapon stats & skills"
                            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs transition-colors duration-150 cursor-pointer shrink-0 ${
                              hasActiveWeaponSpec
                                ? 'bg-cobalt-soft border-cobalt-border text-cobalt font-medium'
                                : 'bg-surface hover:bg-raised border-line text-ink-2 hover:text-ink'
                            }`}
                          >
                            <Eye className="size-3.5" strokeWidth={1.5} />
                            {weaponSpecDef ? 'Stats / skills' : 'Stats'}
                          </button>
                        )}
                      </div>
                    </div>

                    {wStats && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-t border-line pt-3 text-xs">
                        <div>
                          <div className="text-ink-3">Slot burst</div>
                          <div className="mt-0.5 font-mono-stat text-[13px] font-medium text-ink">
                            {formatNumber(wStats.burstDamage * slot.count)}
                          </div>
                        </div>
                        <div>
                          <div className="text-ink-3">Slot DPM</div>
                          <div className="mt-0.5 font-mono-stat text-[13px] font-semibold text-cobalt">
                            {formatNumber(wStats.dpm * slot.count)}
                          </div>
                        </div>
                        <div>
                          <div className="text-ink-3">Reload</div>
                          <div className="mt-0.5 font-mono-stat text-[13px] text-ink">
                            {wStats.reload.toFixed(2)} s
                          </div>
                        </div>
                        <div>
                          <div className="text-ink-3">Range</div>
                          <div className="mt-0.5 font-mono-stat text-[13px] text-ink">
                            {wStats.range.toFixed(1)} km
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Sticky Right Column: DPM Distribution & Hull Profile */}
        <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-5">
          <div className="bridge-panel rounded-xl p-5 space-y-4">
            <div>
              <h3 className="text-lg font-semibold tracking-[-0.01em] text-ink">
                Offensive DPM distribution
              </h3>
              <p className="text-xs text-ink-3 mt-0.5">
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
                    stroke="var(--c-ink-3)"
                    fontSize={11}
                    tickLine={false}
                    axisLine={{ stroke: 'var(--c-line)' }}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={82}
                    stroke="var(--c-ink-2)"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'var(--c-cobalt-soft)' }}
                    contentStyle={{
                      backgroundColor: 'var(--c-surface)',
                      borderColor: 'var(--c-line-strong)',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: 'var(--c-ink)',
                      boxShadow: 'var(--c-shadow-overlay)',
                    }}
                    formatter={(value) => [formatNumber(Number(value ?? 0)), 'DPM']}
                  />
                  <Bar dataKey="dpm" radius={[0, 4, 4, 0]}>
                    {chartData.map((entry) => (
                      <Cell
                        key={entry.name}
                        fill={
                          entry.dpm === maxChartDpm
                            ? 'var(--c-cobalt-solid)'
                            : 'var(--c-ink-3)'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2.5 pt-3 border-t border-line">
              {currentSummary.breakdown.map((item) => (
                <StatBar
                  key={item.category}
                  label={`${item.category} (${item.percentage}%)`}
                  value={item.dpm}
                  maxValue={currentSummary.totalDpm}
                  displayValue={`${formatNumber(item.dpm)} DPM`}
                  accent={item.dpm === maxChartDpm ? 'amber' : 'cyan'}
                  compact
                />
              ))}
            </div>
          </div>

          <div className="bridge-panel rounded-xl p-5 space-y-3.5">
            <h3 className="text-base font-semibold tracking-[-0.01em] text-ink">
              Hull tactical profile
            </h3>
            <div className="space-y-3">
              <StatBar
                label="Maneuverability"
                value={shipStats.maneuverability}
                maxValue={100}
                displayValue={`${shipStats.maneuverability} / 100`}
                accent="cyan"
                compact
              />
              <StatBar
                label="Stealth index"
                value={shipStats.stealth}
                maxValue={100}
                displayValue={`${shipStats.stealth}%`}
                accent="cyan"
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
        title="Select active warship"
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

      <SaveBuildModal
        isOpen={showSaveModal}
        defaultName={`${ship.name} - Custom`}
        editingBuildName={activeBuild && activeBuild.shipId === ship.id ? activeBuild.name : null}
        onSaveNew={handleSaveNewBuild}
        onUpdateExisting={
          activeBuild && activeBuild.shipId === ship.id ? handleUpdateExistingBuild : undefined
        }
        onClose={() => setShowSaveModal(false)}
      />

      <SavedBuildsModal
        isOpen={showSavedModal}
        builds={savedBuilds}
        activeBuildId={activeBuildId}
        statMode={statMode}
        onLoad={handleLoadSavedBuild}
        onDelete={handleDeleteSavedBuild}
        onClose={() => setShowSavedModal(false)}
      />
    </div>
  );
}

function SpecCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <div className="text-xs text-ink-3">{label}</div>
      <div className="mt-0.5 font-mono-stat text-[13px] font-medium text-ink">{value}</div>
    </div>
  );
}

function KpiCard({
  title,
  value,
  delta,
  highlight = false,
}: {
  title: string;
  value: string;
  delta: number;
  highlight?: boolean;
}) {
  return (
    <div className="bridge-panel rounded-xl p-5 flex flex-col justify-between">
      <div className="text-xs text-ink-3">{title}</div>
      <div
        className={`mt-2 font-mono-stat text-2xl leading-none font-semibold ${
          highlight ? 'text-cobalt' : 'text-ink'
        }`}
      >
        {value}
      </div>
      <div className="mt-2 text-xs font-mono-stat">
        {delta === 0 ? (
          <span className="text-ink-3">Stock baseline</span>
        ) : delta > 0 ? (
          <span className="text-pos">+{formatNumber(delta)} vs stock</span>
        ) : (
          <span className="text-neg">{formatNumber(delta)} vs stock</span>
        )}
      </div>
    </div>
  );
}

export default LoadoutBuilderPage;
