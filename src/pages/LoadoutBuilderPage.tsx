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
  getMaxActiveSkills,
  isEliteActive,
} from '../utils/specializations';
import { RarityBadge } from '../components/Badges';
import { formatMessage, useLang } from '../i18n/LanguageContext';
import { translateNation, translateShipClass, translateWeaponCategory } from '../i18n/labels';
import { HowToObtain } from '../components/HowToObtain';
import { CompareSlotSpecModal } from '../components/compare/CompareSlotSpecModal';
import { ShipPickerModal } from '../components/modals/ShipPickerModal';
import { ShipSpecModal } from '../components/modals/ShipSpecModal';
import { SaveBuildModal } from '../components/modals/SaveBuildModal';
import { SavedBuildsModal } from '../components/modals/SavedBuildsModal';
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
  initialSavedBuild?: SavedBuild | null;
  onSavedBuildConsumed?: () => void;
  onSharedBuildChange?: (encoded: string) => void;
  onSelectShip: (shipId: string) => void;
}

export function LoadoutBuilderPage({
  statMode,
  selectedShipId,
  sharedBuildParam,
  sharedCompactPayload,
  sharedCompactHash,
  initialSavedBuild,
  onSavedBuildConsumed,
  onSharedBuildChange,
  onSelectShip,
}: LoadoutBuilderViewProps) {
  const { lang, t } = useLang();
  const ship = useMemo(
    () => SHIPS.find((s) => s.id === selectedShipId) ?? SHIPS[0],
    [selectedShipId]
  );

  const [loadout, setLoadout] = useState<LoadoutSelection>(() => getDefaultLoadout(ship));
  const [shipSpec, setShipSpec] = useState<SpecializationSelection>(emptySpecializationSelection);
  const [showShipSpec, setShowShipSpec] = useState(false);
  const [slotWeaponSpecs, setSlotWeaponSpecs] = useState<Record<string, SpecializationSelection>>({});
  const [inspectSlot, setInspectSlot] = useState<{ slotId: string; weapon: Weapon } | null>(null);
  const [slotSpecTarget, setSlotSpecTarget] = useState<{ slot: WeaponSlot; weapon: Weapon } | null>(
    null
  );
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
    setSlotSpecTarget(null);
    window.history.pushState({ modal: 'weapon-stats' }, '');
    setInspectSlot({ slotId, weapon: w });
  };

  const openSlotSpec = (slot: WeaponSlot, w: Weapon) => {
    setInspectSlot(null);
    setSlotSpecTarget({ slot, weapon: w });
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
    if (initialSavedBuild && initialSavedBuild.shipId === ship.id) {
      applySavedBuildToState(initialSavedBuild, ship);
      onSavedBuildConsumed?.();
      return;
    }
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
  }, [ship, sharedBuildParam, sharedCompactHash, sharedCompactPayload, initialSavedBuild]);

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

  const baseModeShipStats = ship.stats[statMode];
  const shipStats = useMemo(
    () => applyShipSpecialization(ship.stats[statMode], shipSpecBonuses, ship.stats.base),
    [ship.stats, statMode, shipSpecBonuses]
  );
  const maxShipSkills = shipSpecDef ? getMaxActiveSkills(shipSpecDef) : 6;
  const shipEliteActive = shipSpecDef ? isEliteActive(shipSpecDef, shipSpec) : false;
  const isStatChanged = (a?: number, b?: number) =>
    a !== undefined && b !== undefined && Math.abs(a - b) > 0.001;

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
      currentSummary.breakdown.map((item) => {
        const translated = translateWeaponCategory(item.category, lang);
        const shortName =
          item.category === 'Grenade Launcher'
            ? lang === 'id'
              ? 'Granat'
              : 'GL'
            : translated;
        return {
          name: shortName,
          fullCategory: translated,
          dpm: Math.round(item.dpm),
          burst: Math.round(item.burstDamage),
          percentage: item.percentage,
          color: CATEGORY_COLORS[item.category],
        };
      }),
    [currentSummary.breakdown, lang]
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
                  T{ship.tier} · {ship.hullCode} · {translateShipClass(ship.shipClass, lang)}
                </div>
                <div className="text-lg font-semibold tracking-[-0.01em] text-ink truncate leading-snug">
                  {ship.name}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-[13px] text-ink-2 shrink-0">
              <Search className="size-4 text-ink-3" strokeWidth={1.5} />
              <span className="hidden sm:inline">{t.builder.changeShip}</span>
            </div>
          </button>

          <div className="flex items-center gap-3">
            <RarityBadge rarity={ship.rarity} />
            <span className="text-xs text-ink-3">{translateNation(ship.nation, lang)}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleAutoMaxDpm}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-cobalt-solid px-4 text-[13px] font-medium text-white shadow-[var(--c-shadow-card)] hover:bg-cobalt-hover transition-colors duration-150 cursor-pointer"
          >
            <Zap className="size-4" strokeWidth={1.5} />
            {t.builder.optimizeMaxDpm}
          </button>
          <button
            type="button"
            onClick={handleShareBuild}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-[13px] text-ink-2 hover:bg-raised hover:text-ink transition-colors duration-150 cursor-pointer"
          >
            {shareCopied ? (
              <>
                <Check className="size-4 text-pos" strokeWidth={1.8} />
                {t.builder.linkCopied}
              </>
            ) : (
              <>
                <Share2 className="size-4" strokeWidth={1.5} />
                {t.builder.shareBuild}
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowSaveModal(true)}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-[13px] text-ink-2 hover:bg-raised hover:text-ink transition-colors duration-150 cursor-pointer"
          >
            <BookmarkPlus className="size-4" strokeWidth={1.5} />
            {t.builder.saveBuild}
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
            {formatMessage(t.builder.savedBuilds, { count: savedBuilds.length })}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-[13px] text-ink-2 hover:bg-raised hover:text-ink transition-colors duration-150 cursor-pointer"
          >
            <RotateCcw className="size-4" strokeWidth={1.5} />
            {t.common.reset}
          </button>
        </div>
      </div>

      {/* KPI Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title={t.builder.sustainedDpm}
          value={formatNumber(currentSummary.totalDpm)}
          delta={dpmDelta}
          stockLabel={t.builder.stockBaseline}
          vsStockTemplate={t.builder.vsStock}
          highlight
        />
        <KpiCard
          title={t.builder.totalBurstDamage}
          value={formatNumber(currentSummary.totalBurstDamage)}
          delta={burstDelta}
          stockLabel={t.builder.stockBaseline}
          vsStockTemplate={t.builder.vsStock}
        />
        <KpiCard
          title={t.builder.airDefenseDpm}
          value={formatNumber(currentSummary.antiAirDpm)}
          delta={aaDelta}
          stockLabel={t.builder.stockBaseline}
          vsStockTemplate={t.builder.vsStock}
        />
        <div className="bridge-panel rounded-xl p-5 flex flex-col justify-between">
          <div className="text-xs text-ink-3">
            {formatMessage(t.builder.hullSurvivability, {
              mode: statMode === 'max' ? t.common.max : t.common.base,
            })}
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono-stat text-2xl leading-none font-semibold text-ink">
              {formatNumber(shipStats.hp)}
            </span>
            <span className="font-mono-stat text-xs text-ink-2">
              {shipStats.speed.toFixed(1)} kts
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs font-mono-stat text-ink-3">
            <span>{t.builder.radar} {shipStats.radarRange} km</span>
            <span>{t.builder.sonar} {shipStats.sonarRange} km</span>
            <span>{t.builder.stealth} {shipStats.stealth}</span>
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
                  {t.builder.vesselSpecifications}
                </h2>
                <div className="mt-1 flex items-center gap-2 flex-wrap text-xs text-ink-3">
                  <span>
                    {translateShipClass(ship.shipClass, lang)} · {translateNation(ship.nation, lang)}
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
                  onClick={() => setShowShipSpec(true)}
                  className={`inline-flex h-8 items-center gap-2 rounded-lg border px-3 text-xs transition-colors duration-150 cursor-pointer shrink-0 ${
                    shipSpec.skills.length > 0 || shipSpec.roles.length > 0
                      ? 'border-cobalt-border bg-cobalt-soft text-cobalt font-medium'
                      : 'border-line bg-canvas text-ink-2 hover:bg-raised hover:text-ink'
                  }`}
                >
                  <Sliders className="size-3.5 shrink-0" strokeWidth={1.5} />
                  <span>{t.builder.shipSkills}</span>
                  {shipEliteActive && (
                    <span className="font-mono-stat text-[11px] text-cobalt">
                      · {t.common.elite}
                    </span>
                  )}
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono-stat text-[11px] leading-none ${
                      shipSpec.skills.length > 0
                        ? 'bg-cobalt-solid text-white'
                        : 'bg-raised text-ink-3'
                    }`}
                  >
                    {shipSpec.skills.length}/{maxShipSkills}
                  </span>
                </button>
              )}
            </div>

            {/* Clean Compare-style vessel specifications table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-line text-xs text-ink-3">
                    <th className="py-2 pr-3 font-medium">{t.compare.metric}</th>
                    <th className="py-2 px-3 text-right font-medium text-ink">
                      {t.builder.colValue}
                    </th>
                    <th className="py-2 pl-3 text-right font-medium">{t.builder.colBonus}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  <SpecRow
                    label={t.stats.hp}
                    value={shipStats.hp}
                    baseValue={baseModeShipStats.hp}
                  />
                  <SpecRow
                    label={t.stats.topSpeed}
                    value={shipStats.speed}
                    baseValue={baseModeShipStats.speed}
                    unit=" kts"
                    decimals={2}
                  />
                  <SpecRow
                    label={t.stats.maneuverability}
                    value={shipStats.maneuverability}
                    baseValue={baseModeShipStats.maneuverability}
                    decimals={1}
                  />
                  <SpecRow
                    label={t.stats.radarRange}
                    value={shipStats.radarRange}
                    baseValue={baseModeShipStats.radarRange}
                    unit=" km"
                    decimals={2}
                  />
                  {(shipStats.surfaceVisibility !== undefined ||
                    baseModeShipStats.surfaceVisibility !== undefined) && (
                    <SpecRow
                      label={t.stats.surfaceVisibility}
                      value={shipStats.surfaceVisibility ?? 0}
                      baseValue={baseModeShipStats.surfaceVisibility ?? 0}
                      unit=" km"
                      decimals={2}
                      lowerIsBetter
                    />
                  )}
                  {(shipStats.aerialVisibility !== undefined ||
                    baseModeShipStats.aerialVisibility !== undefined) && (
                    <SpecRow
                      label={t.stats.aerialVisibility}
                      value={shipStats.aerialVisibility ?? 0}
                      baseValue={baseModeShipStats.aerialVisibility ?? 0}
                      unit=" km"
                      decimals={2}
                      lowerIsBetter
                    />
                  )}
                  <SpecRow
                    label={t.stats.underwaterSonar}
                    value={shipStats.underwaterVisibility ?? shipStats.sonarRange}
                    baseValue={
                      baseModeShipStats.underwaterVisibility ?? baseModeShipStats.sonarRange
                    }
                    unit=" km"
                    decimals={2}
                    lowerIsBetter
                  />
                  {(shipStats.reconData !== undefined ||
                    baseModeShipStats.reconData !== undefined) && (
                    <SpecRow
                      label={t.stats.reconData}
                      value={shipStats.reconData ?? 0}
                      baseValue={baseModeShipStats.reconData ?? 0}
                      unit={` ${t.common.sec}`}
                      decimals={1}
                    />
                  )}
                  {(shipStats.movementPenalty !== undefined ||
                    baseModeShipStats.movementPenalty !== undefined) && (
                    <SpecRow
                      label={t.stats.movementPenalty}
                      value={shipStats.movementPenalty ?? 0}
                      baseValue={baseModeShipStats.movementPenalty ?? 0}
                      unit="%"
                      decimals={1}
                      lowerIsBetter
                    />
                  )}
                  <SpecRow
                    label={t.compare.stealthRating}
                    value={shipStats.stealth}
                    baseValue={baseModeShipStats.stealth}
                  />
                  {(shipStats.oxygenCapacity ?? 0) > 0 && (
                    <SpecRow
                      label={t.compare.oxygenCapacity}
                      value={shipStats.oxygenCapacity ?? 0}
                      baseValue={baseModeShipStats.oxygenCapacity ?? 0}
                    />
                  )}
                </tbody>
              </table>
            </div>

            {shipStats.consumables && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line pt-3.5 text-xs text-ink-2">
                <span className="text-ink-3">{t.builder.consumables}</span>
                <span className="font-mono-stat">
                  {t.builder.repair}{' '}
                  <strong
                    className={`font-medium ${
                      isStatChanged(
                        shipStats.consumables.damageControl,
                        baseModeShipStats.consumables?.damageControl
                      )
                        ? 'text-cobalt'
                        : 'text-ink'
                    }`}
                  >
                    {shipStats.consumables.damageControl ?? 0}
                  </strong>
                </span>
                <span className="font-mono-stat">
                  {t.builder.flares}{' '}
                  <strong
                    className={`font-medium ${
                      isStatChanged(
                        shipStats.consumables.countermeasures,
                        baseModeShipStats.consumables?.countermeasures
                      )
                        ? 'text-cobalt'
                        : 'text-ink'
                    }`}
                  >
                    {shipStats.consumables.countermeasures ?? 0}
                  </strong>
                </span>
                <span className="font-mono-stat">
                  {t.builder.ammo}{' '}
                  <strong
                    className={`font-medium ${
                      isStatChanged(
                        shipStats.consumables.ammoReserve,
                        baseModeShipStats.consumables?.ammoReserve
                      )
                        ? 'text-cobalt'
                        : 'text-ink'
                    }`}
                  >
                    {shipStats.consumables.ammoReserve ?? 0}
                  </strong>
                </span>
                {(shipStats.consumables.smoke ?? 0) > 0 && (
                  <span className="font-mono-stat">
                    {t.builder.smoke}{' '}
                    <strong
                      className={`font-medium ${
                        isStatChanged(
                          shipStats.consumables.smoke,
                          baseModeShipStats.consumables?.smoke
                        )
                          ? 'text-cobalt'
                          : 'text-ink'
                      }`}
                    >
                      {shipStats.consumables.smoke}
                    </strong>
                  </span>
                )}
                {(shipStats.consumables.engineBoost ?? 0) > 0 && (
                  <span className="font-mono-stat">
                    {t.builder.boost}{' '}
                    <strong
                      className={`font-medium ${
                        isStatChanged(
                          shipStats.consumables.engineBoost,
                          baseModeShipStats.consumables?.engineBoost
                        )
                          ? 'text-cobalt'
                          : 'text-ink'
                      }`}
                    >
                      {shipStats.consumables.engineBoost}
                    </strong>
                  </span>
                )}
                {(shipStats.consumables.electronicWarfare ?? 0) > 0 && (
                  <span className="font-mono-stat">
                    {t.builder.ew}{' '}
                    <strong
                      className={`font-medium ${
                        isStatChanged(
                          shipStats.consumables.electronicWarfare,
                          baseModeShipStats.consumables?.electronicWarfare
                        )
                          ? 'text-cobalt'
                          : 'text-ink'
                      }`}
                    >
                      {shipStats.consumables.electronicWarfare}
                    </strong>
                  </span>
                )}
                {(shipStats.consumables.torpedoCountermeasures ?? 0) > 0 && (
                  <span className="font-mono-stat">
                    {t.builder.torpCm}{' '}
                    <strong className="font-medium text-ink">
                      {shipStats.consumables.torpedoCountermeasures}
                    </strong>
                  </span>
                )}
                {(shipStats.consumables.oxygenReserve ?? 0) > 0 && (
                  <span className="font-mono-stat">
                    {t.builder.oxygenReserve}{' '}
                    <strong
                      className={`font-medium ${
                        isStatChanged(
                          shipStats.consumables.oxygenReserve,
                          baseModeShipStats.consumables?.oxygenReserve
                        )
                          ? 'text-cobalt'
                          : 'text-ink'
                      }`}
                    >
                      {shipStats.consumables.oxygenReserve}
                    </strong>
                  </span>
                )}
              </div>
            )}
          </section>

          {/* Weapon Hardpoints */}
          <section className="space-y-3">
            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-semibold tracking-[-0.01em] text-ink">
                {t.builder.weaponHardpoints}
              </h2>
              <span className="font-mono-stat text-xs text-ink-3">
                {formatMessage(t.builder.groupsCount, { count: ship.slots.length })}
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
                const specCount = slotSpecSel?.skills.length ?? 0;
                const maxSlotSkills = weaponSpecDef ? getMaxActiveSkills(weaponSpecDef) : 4;

                return (
                  <div key={slot.id} className="bridge-panel rounded-xl p-4 space-y-3.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono-stat text-xs font-semibold text-ink">
                          {slot.count}×
                        </span>
                        <span className="text-[13px] font-medium text-ink">
                          {translateWeaponCategory(slot.category, lang)}
                        </span>
                        {slot.locked ? (
                          <span className="inline-flex items-center gap-1 text-xs text-ink-3">
                            <Lock className="size-3" strokeWidth={1.5} />
                            {t.common.locked}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-ink-3">
                            <Unlock className="size-3" strokeWidth={1.5} />
                            {t.common.custom}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 flex-1 sm:justify-end min-w-0">
                        {slot.locked ? (
                          <div className="flex items-center gap-2 rounded-lg bg-raised border border-line px-3 py-1.5 min-w-0 flex-1 sm:flex-initial">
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
                            className="flex items-center justify-between gap-2.5 rounded-lg bg-canvas hover:bg-raised border border-line px-3 py-1.5 text-left transition-colors duration-150 cursor-pointer flex-1 sm:flex-initial sm:min-w-[220px] max-w-full w-full sm:w-auto"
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
                          <div className="flex items-center gap-1.5 shrink-0">
                            {weaponSpecDef ? (
                              <button
                                type="button"
                                onClick={() => openSlotSpec(slot, weapon)}
                                title={formatMessage(t.compare.weaponSpecTooltip, {
                                  count: specCount,
                                  max: maxSlotSkills,
                                })}
                                className={`inline-flex h-8 min-w-[64px] items-center justify-center gap-1 rounded-lg border px-2.5 font-mono-stat text-xs transition-colors duration-150 cursor-pointer ${
                                  specCount > 0
                                    ? 'bg-cobalt-soft border-cobalt-border text-cobalt font-medium'
                                    : 'bg-surface hover:bg-raised border-line text-ink-2 hover:text-ink'
                                }`}
                              >
                                <Sliders className="size-3.5 shrink-0" strokeWidth={1.5} />
                                <span>
                                  {specCount}/{maxSlotSkills}
                                </span>
                              </button>
                            ) : (
                              <span
                                title={t.compare.noSpecData}
                                className="inline-flex h-8 min-w-[44px] items-center justify-center rounded-lg border border-line/60 px-2 font-mono-stat text-xs text-ink-3/50"
                              >
                                —
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => openWeaponStats(slot.id, weapon)}
                              title={t.builder.viewWeaponStatsTooltip}
                              className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-line bg-surface hover:bg-raised px-2.5 text-xs text-ink-2 hover:text-ink transition-colors duration-150 cursor-pointer"
                            >
                              <Eye className="size-3.5 shrink-0" strokeWidth={1.5} />
                              <span>{t.builder.stats}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {wStats && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-t border-line pt-3 text-xs">
                        <div>
                          <div className="text-ink-3">{t.builder.slotBurst}</div>
                          <div className="mt-0.5 font-mono-stat text-[13px] font-medium text-ink">
                            {formatNumber(wStats.burstDamage * slot.count)}
                          </div>
                        </div>
                        <div>
                          <div className="text-ink-3">{t.builder.slotDpm}</div>
                          <div className="mt-0.5 font-mono-stat text-[13px] font-semibold text-cobalt">
                            {formatNumber(wStats.dpm * slot.count)}
                          </div>
                        </div>
                        <div>
                          <div className="text-ink-3">{t.builder.reload}</div>
                          <div className="mt-0.5 font-mono-stat text-[13px] text-ink">
                            {wStats.reload.toFixed(2)} {t.common.sec}
                          </div>
                        </div>
                        <div>
                          <div className="text-ink-3">{t.builder.range}</div>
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
                {t.builder.dpmDistributionTitle}
              </h3>
              <p className="text-xs text-ink-3 mt-0.5">
                {t.builder.dpmDistributionDesc}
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
                    labelFormatter={(_label, payload) =>
                      payload?.[0]?.payload?.fullCategory ?? String(_label ?? '')
                    }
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
                  label={`${translateWeaponCategory(item.category, lang)} (${item.percentage}%)`}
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
              {t.builder.hullTacticalProfile}
            </h3>
            <div className="space-y-3">
              <StatBar
                label={t.builder.maneuverability}
                value={shipStats.maneuverability}
                maxValue={100}
                displayValue={`${shipStats.maneuverability} / 100`}
                accent="cyan"
                compact
              />
              <StatBar
                label={t.builder.stealthIndex}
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
        showSpecializations={false}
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

      <CompareSlotSpecModal
        target={slotSpecTarget}
        definition={
          slotSpecTarget
            ? findWeaponSpecialization(
                slotSpecTarget.weapon.id,
                slotSpecTarget.weapon.name,
                slotSpecTarget.weapon.category
              )
            : null
        }
        selection={
          slotSpecTarget
            ? slotWeaponSpecs[slotSpecTarget.slot.id] ?? emptySpecializationSelection()
            : emptySpecializationSelection()
        }
        onChange={(next) => {
          if (!slotSpecTarget) return;
          setSlotWeaponSpecs((prev) => ({ ...prev, [slotSpecTarget.slot.id]: next }));
        }}
        onClose={() => setSlotSpecTarget(null)}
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
        title={t.builder.selectActiveWarship}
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

      <ShipSpecModal
        isOpen={showShipSpec}
        ship={ship}
        definition={shipSpecDef}
        selection={shipSpec}
        onChange={setShipSpec}
        onClose={() => setShowShipSpec(false)}
      />
    </div>
  );
}

function SpecRow({
  label,
  value,
  baseValue,
  unit = '',
  decimals = 0,
  lowerIsBetter = false,
}: {
  label: string;
  value: number;
  baseValue: number;
  unit?: string;
  decimals?: number;
  lowerIsBetter?: boolean;
}) {
  const diff = value - baseValue;
  const hasBonus = Math.abs(diff) > 0.001;
  const isBetter = lowerIsBetter ? diff < 0 : diff > 0;
  const fmt = (v: number) => (decimals > 0 ? v.toFixed(decimals) : formatNumber(v));
  const sign = diff > 0 ? '+' : '';

  return (
    <tr className="hover:bg-canvas/70 transition-colors">
      <td className="py-2 pr-3 text-[13px] text-ink-2">{label}</td>
      <td
        className={`py-2 px-3 text-right font-mono-stat text-[13px] font-medium ${
          hasBonus ? 'text-cobalt' : 'text-ink'
        }`}
      >
        {fmt(value)}
        {unit}
      </td>
      <td className="py-2 pl-3 text-right font-mono-stat text-xs font-medium w-[100px]">
        {hasBonus ? (
          <span className={isBetter ? 'text-pos' : 'text-neg'}>
            {sign}
            {fmt(diff)}
            {unit}
          </span>
        ) : (
          <span className="text-ink-3">—</span>
        )}
      </td>
    </tr>
  );
}

function KpiCard({
  title,
  value,
  delta,
  stockLabel,
  vsStockTemplate,
  highlight = false,
}: {
  title: string;
  value: string;
  delta: number;
  stockLabel: string;
  vsStockTemplate: string;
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
          <span className="text-ink-3">{stockLabel}</span>
        ) : delta > 0 ? (
          <span className="text-pos">
            {formatMessage(vsStockTemplate, { delta: `+${formatNumber(delta)}` })}
          </span>
        ) : (
          <span className="text-neg">
            {formatMessage(vsStockTemplate, { delta: formatNumber(delta) })}
          </span>
        )}
      </div>
    </div>
  );
}

export default LoadoutBuilderPage;
