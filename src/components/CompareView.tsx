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
import { Anchor, ArrowLeftRight, Award, ChevronDown, ChevronUp, Crosshair, Search } from 'lucide-react';
import { SHIPS } from '../data/ships';
import { WEAPONS } from '../data/weapons';
import type { SpecializationSelection, StatMode, WeaponCategory } from '../types/mw';
import {
  calculateLoadoutSummary,
  formatNumber,
  getDefaultLoadout,
  WEAPON_CATEGORIES,
} from '../utils/calculations';
import {
  applyWeaponSpecialization,
  computeSpecBonuses,
  emptySpecializationSelection,
  findWeaponSpecialization,
  getMaxActiveSkills,
  isEliteActive,
} from '../utils/specializations';
import { CategoryBadge, RarityBadge } from './Badges';
import { ShipPickerModal } from './ShipPickerModal';
import { SpecializationPanel } from './SpecializationPanel';
import { WeaponPickerModal } from './WeaponPickerModal';

interface CompareViewProps {
  statMode: StatMode;
  initialMode?: 'ships' | 'weapons';
  initialShipId?: string;
  initialShipBId?: string;
  initialWeaponId?: string;
  initialWeaponBId?: string;
  initialWeaponCategory?: WeaponCategory;
  onSyncState?: (state: {
    mode: 'ships' | 'weapons';
    shipAId: string;
    shipBId: string;
    weaponAId: string;
    weaponBId: string;
    weaponCategory: WeaponCategory;
  }) => void;
}

interface CompareRow {
  label: string;
  a: number;
  b: number;
  unit: string;
  decimals?: number;
  lowerIsBetter: boolean;
}

interface CompareTextRow {
  label: string;
  a: string;
  b: string;
}

export function CompareView({
  statMode,
  initialMode = 'ships',
  initialShipId,
  initialShipBId,
  initialWeaponId,
  initialWeaponBId,
  initialWeaponCategory,
  onSyncState,
}: CompareViewProps) {
  const [compareType, setCompareType] = useState<'ships' | 'weapons'>(initialMode);
  const [shipAId, setShipAId] = useState(initialShipId || SHIPS[0].id);
  const [shipBId, setShipBId] = useState(initialShipBId || SHIPS[1]?.id || SHIPS[0].id);

  const initialWeaponObj = useMemo(
    () => WEAPONS.find((w) => w.id === initialWeaponId) ?? WEAPONS[0],
    [initialWeaponId]
  );

  const [weaponCategory, setWeaponCategory] = useState<WeaponCategory>(
    initialWeaponCategory || initialWeaponObj.category
  );
  const [weaponAId, setWeaponAId] = useState(initialWeaponObj.id);
  const [weaponBId, setWeaponBId] = useState(() => {
    if (
      initialWeaponBId &&
      WEAPONS.some(
        (w) =>
          w.id === initialWeaponBId &&
          w.category === (initialWeaponCategory || initialWeaponObj.category)
      )
    ) {
      return initialWeaponBId;
    }
    const peers = WEAPONS.filter(
      (w) =>
        w.category === (initialWeaponCategory || initialWeaponObj.category) &&
        w.id !== initialWeaponObj.id
    );
    return peers[0]?.id ?? initialWeaponObj.id;
  });

  useEffect(() => {
    onSyncState?.({
      mode: compareType,
      shipAId,
      shipBId,
      weaponAId,
      weaponBId,
      weaponCategory,
    });
  }, [compareType, shipAId, shipBId, weaponAId, weaponBId, weaponCategory]);

  const [pickerTarget, setPickerTarget] = useState<'shipA' | 'shipB' | 'weaponA' | 'weaponB' | null>(
    null
  );
  const [weaponSpecMapA, setWeaponSpecMapA] = useState<Record<string, SpecializationSelection>>({});
  const [weaponSpecMapB, setWeaponSpecMapB] = useState<Record<string, SpecializationSelection>>({});
  const [showSpecA, setShowSpecA] = useState(false);
  const [showSpecB, setShowSpecB] = useState(false);

  useEffect(() => {
    setCompareType(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (initialShipId) setShipAId(initialShipId);
  }, [initialShipId]);

  useEffect(() => {
    if (initialWeaponId) {
      const found = WEAPONS.find((w) => w.id === initialWeaponId);
      if (found) {
        setWeaponCategory(found.category);
        setWeaponAId(found.id);
        setWeaponBId((prevB) => {
          const validPrev = WEAPONS.some((w) => w.id === prevB && w.category === found.category);
          if (validPrev) return prevB;
          const peer = WEAPONS.find((w) => w.category === found.category && w.id !== found.id);
          return peer?.id ?? found.id;
        });
      }
    }
  }, [initialWeaponId]);

  useEffect(() => {
    const onPopState = () => setPickerTarget(null);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const openPicker = (target: 'shipA' | 'shipB' | 'weaponA' | 'weaponB') => {
    window.history.pushState({ modal: `compare-${target}` }, '');
    setPickerTarget(target);
  };

  const closePicker = () => {
    if (window.history.state?.modal?.startsWith('compare-')) {
      window.history.back();
    } else {
      setPickerTarget(null);
    }
  };

  const handleCategoryChange = (cat: WeaponCategory) => {
    setWeaponCategory(cat);
    const list = WEAPONS.filter((w) => w.category === cat);
    if (list.length > 0) {
      setWeaponAId(list[0].id);
      setWeaponBId(list[1]?.id ?? list[0].id);
    }
  };

  const sameCategoryWeapons = useMemo(
    () => WEAPONS.filter((w) => w.category === weaponCategory),
    [weaponCategory]
  );

  const shipA = useMemo(() => SHIPS.find((s) => s.id === shipAId) ?? SHIPS[0], [shipAId]);
  const shipB = useMemo(() => SHIPS.find((s) => s.id === shipBId) ?? SHIPS[1] ?? SHIPS[0], [shipBId]);

  const weaponA = useMemo(
    () => sameCategoryWeapons.find((w) => w.id === weaponAId) ?? sameCategoryWeapons[0] ?? WEAPONS[0],
    [sameCategoryWeapons, weaponAId]
  );
  const weaponB = useMemo(
    () =>
      sameCategoryWeapons.find((w) => w.id === weaponBId) ??
      sameCategoryWeapons[1] ??
      sameCategoryWeapons[0] ??
      WEAPONS[0],
    [sameCategoryWeapons, weaponBId]
  );

  const isMissileCompare = compareType === 'weapons' && weaponCategory === 'Missile';

  const weaponSpecDefA = useMemo(
    () =>
      isMissileCompare
        ? findWeaponSpecialization(weaponA.id, weaponA.name, weaponA.category)
        : null,
    [isMissileCompare, weaponA]
  );
  const weaponSpecDefB = useMemo(
    () =>
      isMissileCompare
        ? findWeaponSpecialization(weaponB.id, weaponB.name, weaponB.category)
        : null,
    [isMissileCompare, weaponB]
  );

  const weaponSpecA = useMemo(
    () => weaponSpecMapA[weaponA.id] ?? emptySpecializationSelection(),
    [weaponSpecMapA, weaponA.id]
  );
  const weaponSpecB = useMemo(
    () => weaponSpecMapB[weaponB.id] ?? emptySpecializationSelection(),
    [weaponSpecMapB, weaponB.id]
  );

  const weaponSpecBonusesA = useMemo(
    () => (isMissileCompare ? computeSpecBonuses(weaponSpecDefA, weaponSpecA) : {}),
    [isMissileCompare, weaponSpecDefA, weaponSpecA]
  );
  const weaponSpecBonusesB = useMemo(
    () => (isMissileCompare ? computeSpecBonuses(weaponSpecDefB, weaponSpecB) : {}),
    [isMissileCompare, weaponSpecDefB, weaponSpecB]
  );

  const setWeaponSpecA = (next: SpecializationSelection) => {
    setWeaponSpecMapA((prev) => ({ ...prev, [weaponA.id]: next }));
  };
  const setWeaponSpecB = (next: SpecializationSelection) => {
    setWeaponSpecMapB((prev) => ({ ...prev, [weaponB.id]: next }));
  };

  // Compute Ship Comparison Data (Full in-game specs)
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

    const rows: CompareRow[] = [
      { label: 'Health (HP)', a: stA.hp, b: stB.hp, unit: '', lowerIsBetter: false },
      { label: 'Top Speed', a: stA.speed, b: stB.speed, unit: ' kts', decimals: 2, lowerIsBetter: false },
      { label: 'Maneuverability', a: stA.maneuverability, b: stB.maneuverability, unit: '', decimals: 1, lowerIsBetter: false },
      { label: 'Stock Burst Damage', a: sumA.totalBurstDamage, b: sumB.totalBurstDamage, unit: '', lowerIsBetter: false },
      { label: 'Stock Sustained DPM', a: sumA.totalDpm, b: sumB.totalDpm, unit: '', lowerIsBetter: false },
      { label: 'Air Defense DPM', a: sumA.antiAirDpm, b: sumB.antiAirDpm, unit: '', lowerIsBetter: false },
      { label: 'View / Radar Range', a: stA.radarRange, b: stB.radarRange, unit: ' km', decimals: 2, lowerIsBetter: false },
    ];

    if (stA.surfaceVisibility !== undefined || stB.surfaceVisibility !== undefined) {
      rows.push({
        label: 'Surface Visibility',
        a: stA.surfaceVisibility ?? 0,
        b: stB.surfaceVisibility ?? 0,
        unit: ' km',
        decimals: 2,
        lowerIsBetter: true,
      });
    }
    if (stA.aerialVisibility !== undefined || stB.aerialVisibility !== undefined) {
      rows.push({
        label: 'Aerial Visibility',
        a: stA.aerialVisibility ?? 0,
        b: stB.aerialVisibility ?? 0,
        unit: ' km',
        decimals: 2,
        lowerIsBetter: true,
      });
    }
    rows.push({
      label: 'Underwater / Sonar Visibility',
      a: stA.underwaterVisibility ?? stA.sonarRange,
      b: stB.underwaterVisibility ?? stB.sonarRange,
      unit: ' km',
      decimals: 2,
      lowerIsBetter: true,
    });
    if (stA.reconData !== undefined || stB.reconData !== undefined) {
      rows.push({
        label: 'Recon Data',
        a: stA.reconData ?? 0,
        b: stB.reconData ?? 0,
        unit: ' s',
        decimals: 1,
        lowerIsBetter: false,
      });
    }
    if (stA.movementPenalty !== undefined || stB.movementPenalty !== undefined) {
      rows.push({
        label: 'Movement Penalty',
        a: stA.movementPenalty ?? 0,
        b: stB.movementPenalty ?? 0,
        unit: '%',
        decimals: 1,
        lowerIsBetter: true,
      });
    }
    rows.push({ label: 'Stealth Rating', a: stA.stealth, b: stB.stealth, unit: '', lowerIsBetter: false });

    if ((stA.oxygenCapacity ?? 0) > 0 || (stB.oxygenCapacity ?? 0) > 0) {
      rows.push({
        label: 'Oxygen Capacity',
        a: stA.oxygenCapacity ?? 0,
        b: stB.oxygenCapacity ?? 0,
        unit: '',
        lowerIsBetter: false,
      });
    }
    if ((stA.carrierDeckResources ?? 0) > 0 || (stB.carrierDeckResources ?? 0) > 0) {
      rows.push({
        label: 'Carrier Deck Resources',
        a: stA.carrierDeckResources ?? 0,
        b: stB.carrierDeckResources ?? 0,
        unit: '',
        lowerIsBetter: false,
      });
    }

    // Consumables
    const cA = stA.consumables;
    const cB = stB.consumables;
    if (cA || cB) {
      const consumableRows: Array<[string, number, number]> = [
        ['Repair Kit', cA?.damageControl ?? 0, cB?.damageControl ?? 0],
        ['Missile Decoys (Flares)', cA?.countermeasures ?? 0, cB?.countermeasures ?? 0],
        ['Ammunition Reserve', cA?.ammoReserve ?? 0, cB?.ammoReserve ?? 0],
        ['Smoke Screen', cA?.smoke ?? 0, cB?.smoke ?? 0],
        ['Engine Boost', cA?.engineBoost ?? 0, cB?.engineBoost ?? 0],
        ['Electronic Warfare', cA?.electronicWarfare ?? 0, cB?.electronicWarfare ?? 0],
        ['Torpedo Countermeasures', cA?.torpedoCountermeasures ?? 0, cB?.torpedoCountermeasures ?? 0],
      ];
      for (const [lbl, va, vb] of consumableRows) {
        if (va > 0 || vb > 0) {
          rows.push({ label: lbl, a: va, b: vb, unit: '', lowerIsBetter: false });
        }
      }
    }

    return { radarData, rows, textRows: [] as CompareTextRow[] };
  }, [shipA, shipB, statMode]);

  // Compute Weapon Comparison Data (Same-Category Peers + Full in-game specs)
  const weaponComparison = useMemo(() => {
    const stA = isMissileCompare
      ? applyWeaponSpecialization(weaponA.stats[statMode], weaponSpecBonusesA)
      : weaponA.stats[statMode];
    const stB = isMissileCompare
      ? applyWeaponSpecialization(weaponB.stats[statMode], weaponSpecBonusesB)
      : weaponB.stats[statMode];
    const peers = sameCategoryWeapons.length > 0 ? sameCategoryWeapons : WEAPONS;

    const maxBurst = Math.max(...peers.map((w) => w.stats[statMode].burstDamage), 1);
    const maxDpm = Math.max(...peers.map((w) => w.stats[statMode].dpm), 1);
    const maxRange = Math.max(...peers.map((w) => w.stats[statMode].range), 1);
    const maxVel = Math.max(...peers.map((w) => w.stats[statMode].projectileSpeed), 1);
    const minReload = Math.min(...peers.map((w) => Math.max(w.stats[statMode].reload, 0.1)));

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

    const rows: CompareRow[] = [
      { label: 'Damage / Hit', a: stA.damage, b: stB.damage, unit: '', lowerIsBetter: false },
      { label: 'Burst Damage', a: stA.burstDamage, b: stB.burstDamage, unit: '', lowerIsBetter: false },
      { label: 'Sustained DPM', a: stA.dpm, b: stB.dpm, unit: '', lowerIsBetter: false },
      { label: 'Reload Time', a: stA.reload, b: stB.reload, unit: ' s', decimals: 2, lowerIsBetter: true },
      { label: 'Effective Range', a: stA.range, b: stB.range, unit: ' km', decimals: 2, lowerIsBetter: false },
      { label: 'Max Projectile Speed', a: stA.projectileSpeed, b: stB.projectileSpeed, unit: ' kts', lowerIsBetter: false },
      ...((stA.projectileStartSpeed ?? 0) > 0 || (stB.projectileStartSpeed ?? 0) > 0
        ? [
            {
              label: 'Initial Launch Speed',
              a: stA.projectileStartSpeed ?? 0,
              b: stB.projectileStartSpeed ?? 0,
              unit: ' kts',
              lowerIsBetter: false,
            },
          ]
        : []),
      { label: 'Projectiles / Salvo', a: stA.projectilesPerSalvo, b: stB.projectilesPerSalvo, unit: 'x', lowerIsBetter: false },
    ];

    const optionalRows: Array<{
      label: string;
      a?: number;
      b?: number;
      unit: string;
      decimals?: number;
      lowerIsBetter: boolean;
    }> = [
      { label: 'Total Potential Damage', a: stA.totalDamage, b: stB.totalDamage, unit: '', lowerIsBetter: false },
      { label: 'Acceleration', a: stA.projectileAcceleration, b: stB.projectileAcceleration, unit: '', lowerIsBetter: false },
      { label: 'Projectile HP (Durability)', a: stA.projectileHealth, b: stB.projectileHealth, unit: '', lowerIsBetter: false },
      { label: 'Lock-on Time', a: stA.lockTime, b: stB.lockTime, unit: ' s', decimals: 2, lowerIsBetter: true },
      { label: 'Ammo Reserve', a: stA.ammoCount, b: stB.ammoCount, unit: '', lowerIsBetter: false },
      { label: 'Clip Size', a: stA.clipSize, b: stB.clipSize, unit: '', lowerIsBetter: false },
      { label: 'Min Firing Range', a: stA.minRange, b: stB.minRange, unit: ' km', decimals: 2, lowerIsBetter: true },
      { label: 'AoE Splash Damage', a: stA.aoeDamage, b: stB.aoeDamage, unit: '', lowerIsBetter: false },
      { label: 'Critical Chance', a: stA.criticalChance, b: stB.criticalChance, unit: '%', decimals: 1, lowerIsBetter: false },
      { label: 'Fire Rate', a: stA.fireRate, b: stB.fireRate, unit: '', decimals: 1, lowerIsBetter: false },
      { label: 'Accuracy', a: stA.accuracy, b: stB.accuracy, unit: '', decimals: 2, lowerIsBetter: false },
      { label: 'Recoil', a: stA.recoil, b: stB.recoil, unit: '', decimals: 2, lowerIsBetter: true },
      { label: 'Projectile Spread', a: stA.projectileSpread, b: stB.projectileSpread, unit: '', decimals: 2, lowerIsBetter: true },
      { label: 'Delay Between Shots', a: stA.launchDelay, b: stB.launchDelay, unit: ' s', decimals: 2, lowerIsBetter: true },
      { label: 'Delay Before Firing', a: stA.prepDelay, b: stB.prepDelay, unit: ' s', decimals: 2, lowerIsBetter: true },
      { label: 'Unit Health (HP)', a: stA.unitHp, b: stB.unitHp, unit: '', lowerIsBetter: false },
      { label: 'Afterburner Speed', a: stA.afterburnerSpeed, b: stB.afterburnerSpeed, unit: ' kts', lowerIsBetter: false },
      { label: 'Maneuvering', a: stA.maneuverability, b: stB.maneuverability, unit: '', decimals: 1, lowerIsBetter: false },
      { label: 'Squadron Size', a: stA.squadronSize, b: stB.squadronSize, unit: '', lowerIsBetter: false },
      { label: 'Aviation Reserve', a: stA.aviationReserve, b: stB.aviationReserve, unit: '', lowerIsBetter: false },
    ];

    for (const r of optionalRows) {
      if ((r.a ?? 0) > 0 || (r.b ?? 0) > 0) {
        rows.push({
          label: r.label,
          a: r.a ?? 0,
          b: r.b ?? 0,
          unit: r.unit,
          decimals: r.decimals,
          lowerIsBetter: r.lowerIsBetter,
        });
      }
    }

    const textRows: CompareTextRow[] = [];
    if (stA.guided !== undefined || stB.guided !== undefined) {
      textRows.push({
        label: 'Guidance',
        a: stA.guided ? 'Yes' : 'No',
        b: stB.guided ? 'Yes' : 'No',
      });
    }
    if (
      stA.susceptibleToCountermeasures !== undefined ||
      stB.susceptibleToCountermeasures !== undefined
    ) {
      textRows.push({
        label: 'Flare Bait',
        a: stA.susceptibleToCountermeasures ? 'Yes' : 'Immune',
        b: stB.susceptibleToCountermeasures ? 'Yes' : 'Immune',
      });
    }
    if (stA.ricochet !== undefined || stB.ricochet !== undefined) {
      textRows.push({
        label: 'Can Ricochet',
        a: stA.ricochet ? 'Yes' : 'No',
        b: stB.ricochet ? 'Yes' : 'No',
      });
    }

    return { radarData, rows, textRows };
  }, [weaponA, weaponB, sameCategoryWeapons, statMode, isMissileCompare, weaponSpecBonusesA, weaponSpecBonusesB]);

  const activeRadar = compareType === 'ships' ? shipComparison.radarData : weaponComparison.radarData;
  const activeRows = compareType === 'ships' ? shipComparison.rows : weaponComparison.rows;
  const activeTextRows = compareType === 'ships' ? shipComparison.textRows : weaponComparison.textRows;
  const labelA = compareType === 'ships' ? shipA.name : weaponA.name;
  const labelB = compareType === 'ships' ? shipB.name : weaponB.name;

  const handleSwap = () => {
    if (compareType === 'ships') {
      setShipAId(shipBId);
      setShipBId(shipAId);
    } else {
      const prevA = weaponSpecA;
      const prevB = weaponSpecB;
      setWeaponAId(weaponBId);
      setWeaponBId(weaponAId);
      if (isMissileCompare) {
        setWeaponSpecMapA((prev) => ({ ...prev, [weaponB.id]: prevB }));
        setWeaponSpecMapB((prev) => ({ ...prev, [weaponA.id]: prevA }));
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Mode & Entity Selectors */}
      <div className="hud-panel rounded-md p-3 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex rounded-md bg-slate-950 p-0.5 border border-slate-800 self-start">
            <button
              type="button"
              onClick={() => setCompareType('ships')}
              className={`flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-mono-stat font-semibold uppercase transition-colors cursor-pointer ${
                compareType === 'ships'
                  ? 'bg-amber-500/15 text-amber-400 border border-amber-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Anchor className="w-3.5 h-3.5" />
              Compare Ships
            </button>
            <button
              type="button"
              onClick={() => setCompareType('weapons')}
              className={`flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-mono-stat font-semibold uppercase transition-colors cursor-pointer ${
                compareType === 'weapons'
                  ? 'bg-amber-500/15 text-amber-400 border border-amber-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5" />
              Compare Weapons
            </button>
          </div>

          <button
            type="button"
            onClick={handleSwap}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-950 hover:bg-slate-800 border border-slate-800 px-3 py-1.5 text-xs font-mono-stat uppercase text-slate-300 transition-colors self-start sm:self-auto cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-amber-400" />
            Swap A / B
          </button>
        </div>

        {/* Same-Category Lock Bar for Weapons */}
        {compareType === 'weapons' && (
          <div className="flex flex-wrap items-center gap-1 pt-2 border-t border-slate-800">
            <span className="text-[10px] font-mono-stat uppercase tracking-wider text-slate-500 mr-1">
              Category:
            </span>
            {WEAPON_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => handleCategoryChange(cat)}
                className={`rounded-sm px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  weaponCategory === cat
                    ? 'bg-amber-500/15 text-amber-400 border border-amber-500/40'
                    : 'bg-slate-950 text-slate-400 border border-slate-800 hover:text-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {/* Unit A & Unit B Searchable Selector Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Unit A */}
          <div className="rounded-xl bg-slate-950/75 border border-sky-500/30 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-sky-400">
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

            <button
              type="button"
              onClick={() => openPicker(compareType === 'ships' ? 'shipA' : 'weaponA')}
              className="w-full flex items-center justify-between gap-3 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 px-3 py-2 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                {(compareType === 'ships' ? shipA.imageUrl : weaponA.imageUrl) && (
                  <img
                    src={compareType === 'ships' ? shipA.imageUrl : weaponA.imageUrl}
                    alt={labelA}
                    className="w-12 h-9 rounded object-cover bg-slate-950 border border-slate-800 shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-100 truncate">{labelA}</div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {compareType === 'ships'
                      ? `T${shipA.tier} • ${shipA.shipClass} • ${shipA.nation}`
                      : `T${weaponA.tier} • ${weaponA.category} • ${weaponA.nation}`}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1 text-xs text-sky-300 shrink-0">
                <Search className="w-3.5 h-3.5" />
                <span>Search</span>
              </div>
            </button>

            {isMissileCompare && weaponSpecDefA && (
              <button
                type="button"
                onClick={() => setShowSpecA((prev) => !prev)}
                className={`w-full flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs font-mono-stat uppercase transition-colors cursor-pointer ${
                  showSpecA || weaponSpecA.skills.length > 0
                    ? 'bg-sky-500/15 text-sky-300 border-sky-500/40'
                    : 'bg-slate-900/70 text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-600'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5" />
                  Specialization
                  {isEliteActive(weaponSpecDefA, weaponSpecA) && (
                    <span className="rounded-sm bg-amber-500/20 border border-amber-500/40 px-1 py-0.2 text-[10px] text-amber-300">
                      ELITE
                    </span>
                  )}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px]">
                  <span>
                    {weaponSpecA.skills.length}/{getMaxActiveSkills(weaponSpecDefA)}
                  </span>
                  {showSpecA ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </span>
              </button>
            )}
          </div>

          {/* Unit B */}
          <div className="rounded-xl bg-slate-950/75 border border-amber-500/30 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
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

            <button
              type="button"
              onClick={() => openPicker(compareType === 'ships' ? 'shipB' : 'weaponB')}
              className="w-full flex items-center justify-between gap-3 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 px-3 py-2 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                {(compareType === 'ships' ? shipB.imageUrl : weaponB.imageUrl) && (
                  <img
                    src={compareType === 'ships' ? shipB.imageUrl : weaponB.imageUrl}
                    alt={labelB}
                    className="w-12 h-9 rounded object-cover bg-slate-950 border border-slate-800 shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-100 truncate">{labelB}</div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {compareType === 'ships'
                      ? `T${shipB.tier} • ${shipB.shipClass} • ${shipB.nation}`
                      : `T${weaponB.tier} • ${weaponB.category} • ${weaponB.nation}`}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1 text-xs text-amber-300 shrink-0">
                <Search className="w-3.5 h-3.5" />
                <span>Search</span>
              </div>
            </button>

            {isMissileCompare && weaponSpecDefB && (
              <button
                type="button"
                onClick={() => setShowSpecB((prev) => !prev)}
                className={`w-full flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs font-mono-stat uppercase transition-colors cursor-pointer ${
                  showSpecB || weaponSpecB.skills.length > 0
                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                    : 'bg-slate-900/70 text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-600'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5" />
                  Specialization
                  {isEliteActive(weaponSpecDefB, weaponSpecB) && (
                    <span className="rounded-sm bg-amber-500/20 border border-amber-500/40 px-1 py-0.2 text-[10px] text-amber-300">
                      ELITE
                    </span>
                  )}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px]">
                  <span>
                    {weaponSpecB.skills.length}/{getMaxActiveSkills(weaponSpecDefB)}
                  </span>
                  {showSpecB ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Missile Specialization Panels (A & B) */}
        {isMissileCompare && (showSpecA || showSpecB) && (
          <div className="space-y-3 pt-2 border-t border-slate-800">
            {showSpecA && weaponSpecDefA && (
              <div className="rounded-xl bg-slate-950/75 border border-sky-500/30 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-sky-400">
                    Unit Alpha (A) — {weaponA.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowSpecA(false)}
                    className="text-[11px] font-mono-stat uppercase text-slate-400 hover:text-slate-200 cursor-pointer"
                  >
                    Hide
                  </button>
                </div>
                <SpecializationPanel
                  kind="weapon"
                  definition={weaponSpecDefA}
                  selection={weaponSpecA}
                  onChange={setWeaponSpecA}
                  compact
                />
              </div>
            )}

            {showSpecB && weaponSpecDefB && (
              <div className="rounded-xl bg-slate-950/75 border border-amber-500/30 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                    Unit Bravo (B) — {weaponB.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowSpecB(false)}
                    className="text-[11px] font-mono-stat uppercase text-slate-400 hover:text-slate-200 cursor-pointer"
                  >
                    Hide
                  </button>
                </div>
                <SpecializationPanel
                  kind="weapon"
                  definition={weaponSpecDefB}
                  selection={weaponSpecB}
                  onChange={setWeaponSpecB}
                  compact
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Radar Chart + Complete Side-by-Side Stat Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Radar Chart */}
        <div className="lg:col-span-5 hud-panel rounded-md p-4 flex flex-col justify-between">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-widest text-amber-400">
              Tactical Radar Profile
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Normalized 0–100 index relative to{' '}
              {compareType === 'ships' ? 'all ships' : `${weaponCategory} peers`} ({statMode.toUpperCase()})
            </p>
          </div>

          <div className="h-72 w-full mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="72%" data={activeRadar}>
                <PolarGrid stroke="#1e293b" />
                <PolarAngleAxis
                  dataKey="metric"
                  tick={{ fill: '#94a3b8', fontSize: 11, fontWeight: 600 }}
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
                  stroke="#F59E0B"
                  fill="#F59E0B"
                  fillOpacity={0.22}
                  strokeWidth={2}
                />
                <Radar
                  name={labelB}
                  dataKey="B"
                  stroke="#94a3b8"
                  fill="#94a3b8"
                  fillOpacity={0.18}
                  strokeWidth={2}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#090D16',
                    borderColor: '#1e293b',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Complete Side-by-Side Stat Table */}
        <div className="lg:col-span-7 hud-panel rounded-md p-4 overflow-x-auto">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-200 mb-4">
            Complete Head-to-Head Telemetry (A vs B)
          </h3>

          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-2.5 pr-3">Metric</th>
                <th className="py-2.5 px-3 text-right text-sky-300">
                  <span>{labelA}</span>
                  {isMissileCompare && weaponSpecA.skills.length > 0 && (
                    <span className="ml-1.5 inline-flex items-center rounded-sm bg-sky-500/15 border border-sky-500/35 px-1 py-0.5 text-[9px] font-mono-stat text-sky-300 align-middle">
                      SPEC {weaponSpecA.skills.length}
                    </span>
                  )}
                </th>
                <th className="py-2.5 px-3 text-right text-amber-300">
                  <span>{labelB}</span>
                  {isMissileCompare && weaponSpecB.skills.length > 0 && (
                    <span className="ml-1.5 inline-flex items-center rounded-sm bg-amber-500/15 border border-amber-500/35 px-1 py-0.5 text-[9px] font-mono-stat text-amber-300 align-middle">
                      SPEC {weaponSpecB.skills.length}
                    </span>
                  )}
                </th>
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
                    <td className="py-2.5 pr-3 text-xs font-medium text-slate-300">
                      {row.label}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-stat text-xs sm:text-sm font-semibold text-slate-100">
                      {fmtVal(row.a)}
                      {row.unit}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-stat text-xs sm:text-sm font-semibold text-slate-300">
                      {fmtVal(row.b)}
                      {row.unit}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono-stat text-xs font-bold">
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

              {activeTextRows.map((tr) => (
                <tr key={tr.label} className="hover:bg-slate-900/50 transition-colors">
                  <td className="py-2.5 pr-3 text-xs font-medium text-slate-300">{tr.label}</td>
                  <td className="py-2.5 px-3 text-right font-mono-stat text-xs font-semibold text-slate-100">
                    {tr.a}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-stat text-xs font-semibold text-slate-300">
                    {tr.b}
                  </td>
                  <td className="py-2.5 pl-3 text-right text-xs text-slate-500">—</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Ship Picker Modal for Compare A / B */}
      <ShipPickerModal
        isOpen={pickerTarget === 'shipA' || pickerTarget === 'shipB'}
        title={pickerTarget === 'shipA' ? 'Select Unit Alpha (Ship A)' : 'Select Unit Bravo (Ship B)'}
        currentShipId={pickerTarget === 'shipA' ? shipA.id : shipB.id}
        ships={SHIPS}
        statMode={statMode}
        onSelect={(id) => {
          if (pickerTarget === 'shipA') setShipAId(id);
          else if (pickerTarget === 'shipB') setShipBId(id);
        }}
        onClose={closePicker}
      />

      {/* Weapon Picker Modal (Strictly Same Category) for Compare A / B */}
      <WeaponPickerModal
        isOpen={pickerTarget === 'weaponA' || pickerTarget === 'weaponB'}
        category={weaponCategory}
        slotCount={1}
        currentWeaponId={pickerTarget === 'weaponA' ? weaponA.id : weaponB.id}
        weapons={sameCategoryWeapons}
        statMode={statMode}
        onSelect={(id) => {
          if (pickerTarget === 'weaponA') setWeaponAId(id);
          else if (pickerTarget === 'weaponB') setWeaponBId(id);
        }}
        onClose={closePicker}
      />
    </div>
  );
}
