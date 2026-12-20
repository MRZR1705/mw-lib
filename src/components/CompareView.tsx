import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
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
import {
  Anchor,
  ArrowLeftRight,
  Award,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Lock,
  RotateCcw,
  Search,
  Sliders,
  X,
} from 'lucide-react';
import { SHIPS } from '../data/ships';
import { WEAPONS } from '../data/weapons';
import type {
  LoadoutSelection,
  SpecializationSelection,
  StatMode,
  Weapon,
  WeaponCategory,
  WeaponSlot,
} from '../types/mw';
import {
  calculateLoadoutSummary,
  formatNumber,
  getDefaultLoadout,
  getWeaponById,
  WEAPON_CATEGORIES,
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
  initialView?: 'stats' | 'loadout';
  onSyncState?: (state: {
    mode: 'ships' | 'weapons';
    shipAId: string;
    shipBId: string;
    weaponAId: string;
    weaponBId: string;
    weaponCategory: WeaponCategory;
    view: 'stats' | 'loadout';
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
  initialView = 'stats',
  onSyncState,
}: CompareViewProps) {
  const [compareType, setCompareType] = useState<'ships' | 'weapons'>(initialMode);
  const [shipViewMode, setShipViewMode] = useState<'stats' | 'loadout'>(initialView);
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

  // Ship specialization state (mode=ships) with accordion (only 1 panel open at a time)
  const [shipSpecA, setShipSpecA] = useState<SpecializationSelection>(emptySpecializationSelection);
  const [shipSpecB, setShipSpecB] = useState<SpecializationSelection>(emptySpecializationSelection);
  const [openShipSpecPanel, setOpenShipSpecPanel] = useState<'A' | 'B' | null>(null);

  // Ship loadout state (persisted across Stats Only <-> + Loadout switches)
  const [loadoutA, setLoadoutA] = useState<LoadoutSelection>(() => {
    const s = SHIPS.find((x) => x.id === (initialShipId || SHIPS[0].id)) ?? SHIPS[0];
    return getDefaultLoadout(s);
  });
  const [loadoutB, setLoadoutB] = useState<LoadoutSelection>(() => {
    const s = SHIPS.find((x) => x.id === (initialShipBId || SHIPS[1]?.id || SHIPS[0].id)) ?? SHIPS[1] ?? SHIPS[0];
    return getDefaultLoadout(s);
  });
  const [slotSpecsA, setSlotSpecsA] = useState<Record<string, SpecializationSelection>>({});
  const [slotSpecsB, setSlotSpecsB] = useState<Record<string, SpecializationSelection>>({});

  // Slot weapon picker & specialization modal state
  const [slotPicker, setSlotPicker] = useState<{ side: 'A' | 'B'; slot: WeaponSlot } | null>(null);
  const [slotSpecModal, setSlotSpecModal] = useState<{
    side: 'A' | 'B';
    slot: WeaponSlot;
    weapon: Weapon;
  } | null>(null);

  // Weapon compare state (mode=weapons)
  const [pickerTarget, setPickerTarget] = useState<'shipA' | 'shipB' | 'weaponA' | 'weaponB' | null>(
    null
  );
  const [weaponSpecMapA, setWeaponSpecMapA] = useState<Record<string, SpecializationSelection>>({});
  const [weaponSpecMapB, setWeaponSpecMapB] = useState<Record<string, SpecializationSelection>>({});
  const [showSpecA, setShowSpecA] = useState(false);
  const [showSpecB, setShowSpecB] = useState(false);

  const shipA = useMemo(() => SHIPS.find((s) => s.id === shipAId) ?? SHIPS[0], [shipAId]);
  const shipB = useMemo(() => SHIPS.find((s) => s.id === shipBId) ?? SHIPS[1] ?? SHIPS[0], [shipBId]);

  const selectShipA = (nextId: string) => {
    if (nextId === shipAId) return;
    const nextShip = SHIPS.find((s) => s.id === nextId);
    setShipAId(nextId);
    setShipSpecA(emptySpecializationSelection());
    setSlotSpecsA({});
    if (nextShip) setLoadoutA(getDefaultLoadout(nextShip));
  };

  const selectShipB = (nextId: string) => {
    if (nextId === shipBId) return;
    const nextShip = SHIPS.find((s) => s.id === nextId);
    setShipBId(nextId);
    setShipSpecB(emptySpecializationSelection());
    setSlotSpecsB({});
    if (nextShip) setLoadoutB(getDefaultLoadout(nextShip));
  };

  useEffect(() => {
    onSyncState?.({
      mode: compareType,
      shipAId,
      shipBId,
      weaponAId,
      weaponBId,
      weaponCategory,
      view: shipViewMode,
    });
  }, [compareType, shipAId, shipBId, weaponAId, weaponBId, weaponCategory, shipViewMode]);

  useEffect(() => {
    setCompareType(initialMode);
  }, [initialMode]);

  useEffect(() => {
    setShipViewMode(initialView);
  }, [initialView]);

  useEffect(() => {
    if (initialShipId && initialShipId !== shipAId) {
      const nextShip = SHIPS.find((s) => s.id === initialShipId);
      setShipAId(initialShipId);
      setShipSpecA(emptySpecializationSelection());
      setSlotSpecsA({});
      if (nextShip) setLoadoutA(getDefaultLoadout(nextShip));
    }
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
    const onPopState = () => {
      setPickerTarget(null);
      setSlotPicker(null);
      setSlotSpecModal(null);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!slotSpecModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSlotSpecModal(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [slotSpecModal]);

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

  const openSlotPicker = (side: 'A' | 'B', slot: WeaponSlot) => {
    window.history.pushState({ modal: `compare-slot-${side}-${slot.id}` }, '');
    setSlotPicker({ side, slot });
  };

  const closeSlotPicker = () => {
    if (window.history.state?.modal?.startsWith('compare-slot-')) {
      window.history.back();
    } else {
      setSlotPicker(null);
    }
  };

  const handleSlotWeaponChange = (side: 'A' | 'B', slotId: string, weaponId: string) => {
    if (side === 'A') {
      setLoadoutA((prev) => ({ ...prev, [slotId]: weaponId }));
      setSlotSpecsA((prev) => {
        const next = { ...prev };
        delete next[slotId];
        return next;
      });
    } else {
      setLoadoutB((prev) => ({ ...prev, [slotId]: weaponId }));
      setSlotSpecsB((prev) => {
        const next = { ...prev };
        delete next[slotId];
        return next;
      });
    }
  };

  const handleResetLoadout = (side: 'A' | 'B') => {
    if (side === 'A') {
      setLoadoutA(getDefaultLoadout(shipA));
      setSlotSpecsA({});
    } else {
      setLoadoutB(getDefaultLoadout(shipB));
      setSlotSpecsB({});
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

  // Ship Specialization Definitions & Bonuses (additive from baseStats)
  const shipSpecDefA = useMemo(
    () => findShipSpecialization(shipA.id, shipA.name, shipA.shipClass),
    [shipA.id, shipA.name, shipA.shipClass]
  );
  const shipSpecDefB = useMemo(
    () => findShipSpecialization(shipB.id, shipB.name, shipB.shipClass),
    [shipB.id, shipB.name, shipB.shipClass]
  );
  const shipSpecBonusesA = useMemo(
    () => computeSpecBonuses(shipSpecDefA, shipSpecA),
    [shipSpecDefA, shipSpecA]
  );
  const shipSpecBonusesB = useMemo(
    () => computeSpecBonuses(shipSpecDefB, shipSpecB),
    [shipSpecDefB, shipSpecB]
  );

  // Weapon compare specs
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

  // Single Source of Truth: reuse calculateLoadoutSummary (identical to LoadoutBuilderView)
  const shipLoadoutSumA = useMemo(
    () => calculateLoadoutSummary(shipA, loadoutA, statMode, false, slotSpecsA),
    [shipA, loadoutA, statMode, slotSpecsA]
  );
  const shipLoadoutSumB = useMemo(
    () => calculateLoadoutSummary(shipB, loadoutB, statMode, false, slotSpecsB),
    [shipB, loadoutB, statMode, slotSpecsB]
  );

  // Compute Ship Comparison Data (Full in-game specs + optional + Loadout firepower)
  const shipComparison = useMemo(() => {
    const isLoadoutView = shipViewMode === 'loadout';
    const stA = applyShipSpecialization(shipA.stats[statMode], shipSpecBonusesA, shipA.stats.base);
    const stB = applyShipSpecialization(shipB.stats[statMode], shipSpecBonusesB, shipB.stats.base);

    const maxHp = Math.max(...SHIPS.map((s) => s.stats[statMode].hp), stA.hp, stB.hp, 1);
    const maxSpeed = Math.max(...SHIPS.map((s) => s.stats[statMode].speed), stA.speed, stB.speed, 1);
    const maxRadar = Math.max(
      ...SHIPS.map((s) => s.stats[statMode].radarRange),
      stA.radarRange,
      stB.radarRange,
      1
    );
    const maxManeuver = Math.max(
      ...SHIPS.map((s) => s.stats[statMode].maneuverability),
      stA.maneuverability,
      stB.maneuverability,
      1
    );
    const maxStealth = Math.max(
      ...SHIPS.map((s) => s.stats[statMode].stealth),
      stA.stealth,
      stB.stealth,
      1
    );

    const radarData = isLoadoutView
      ? (() => {
          const allShipSummaries = SHIPS.map((s) =>
            calculateLoadoutSummary(s, getDefaultLoadout(s), statMode)
          );
          const maxDpm = Math.max(
            ...allShipSummaries.map((x) => x.totalDpm),
            shipLoadoutSumA.totalDpm,
            shipLoadoutSumB.totalDpm,
            1
          );
          const maxBurst = Math.max(
            ...allShipSummaries.map((x) => x.totalBurstDamage),
            shipLoadoutSumA.totalBurstDamage,
            shipLoadoutSumB.totalBurstDamage,
            1
          );
          const maxAa = Math.max(
            ...allShipSummaries.map((x) => x.antiAirDpm),
            shipLoadoutSumA.antiAirDpm,
            shipLoadoutSumB.antiAirDpm,
            1
          );
          return [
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
              A: Math.round((shipLoadoutSumA.totalDpm / maxDpm) * 100),
              B: Math.round((shipLoadoutSumB.totalDpm / maxDpm) * 100),
            },
            {
              metric: 'Burst',
              A: Math.round((shipLoadoutSumA.totalBurstDamage / maxBurst) * 100),
              B: Math.round((shipLoadoutSumB.totalBurstDamage / maxBurst) * 100),
            },
            {
              metric: 'AA',
              A: Math.round((shipLoadoutSumA.antiAirDpm / maxAa) * 100),
              B: Math.round((shipLoadoutSumB.antiAirDpm / maxAa) * 100),
            },
            {
              metric: 'Radar',
              A: Math.round((stA.radarRange / maxRadar) * 100),
              B: Math.round((stB.radarRange / maxRadar) * 100),
            },
          ];
        })()
      : [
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
            metric: 'Maneuver',
            A: Math.round((stA.maneuverability / maxManeuver) * 100),
            B: Math.round((stB.maneuverability / maxManeuver) * 100),
          },
          {
            metric: 'Radar',
            A: Math.round((stA.radarRange / maxRadar) * 100),
            B: Math.round((stB.radarRange / maxRadar) * 100),
          },
          {
            metric: 'Stealth',
            A: Math.round((stA.stealth / maxStealth) * 100),
            B: Math.round((stB.stealth / maxStealth) * 100),
          },
        ];

    const rows: CompareRow[] = [
      { label: 'Health (HP)', a: stA.hp, b: stB.hp, unit: '', lowerIsBetter: false },
      { label: 'Top Speed', a: stA.speed, b: stB.speed, unit: ' kts', decimals: 2, lowerIsBetter: false },
      { label: 'Maneuverability', a: stA.maneuverability, b: stB.maneuverability, unit: '', decimals: 1, lowerIsBetter: false },
    ];

    if (isLoadoutView) {
      rows.push(
        {
          label: 'Total Burst Damage',
          a: shipLoadoutSumA.totalBurstDamage,
          b: shipLoadoutSumB.totalBurstDamage,
          unit: '',
          lowerIsBetter: false,
        },
        {
          label: 'Sustained DPM',
          a: shipLoadoutSumA.totalDpm,
          b: shipLoadoutSumB.totalDpm,
          unit: '',
          lowerIsBetter: false,
        },
        {
          label: 'Air Defense DPM',
          a: shipLoadoutSumA.antiAirDpm,
          b: shipLoadoutSumB.antiAirDpm,
          unit: '',
          lowerIsBetter: false,
        }
      );
    }

    rows.push({
      label: 'View / Radar Range',
      a: stA.radarRange,
      b: stB.radarRange,
      unit: ' km',
      decimals: 2,
      lowerIsBetter: false,
    });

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
  }, [
    shipA,
    shipB,
    statMode,
    shipViewMode,
    shipSpecBonusesA,
    shipSpecBonusesB,
    shipLoadoutSumA,
    shipLoadoutSumB,
  ]);

  // Compute Weapon Comparison Data (Same-Category Peers + Full in-game specs)
  const weaponComparison = useMemo(() => {
    const stA = isMissileCompare
      ? applyWeaponSpecialization(weaponA.stats[statMode], weaponSpecBonusesA, weaponA.stats.base)
      : weaponA.stats[statMode];
    const stB = isMissileCompare
      ? applyWeaponSpecialization(weaponB.stats[statMode], weaponSpecBonusesB, weaponB.stats.base)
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
      setShipSpecA(shipSpecB);
      setShipSpecB(shipSpecA);
      setLoadoutA(loadoutB);
      setLoadoutB(loadoutA);
      setSlotSpecsA(slotSpecsB);
      setSlotSpecsB(slotSpecsA);
      setOpenShipSpecPanel((prev) => (prev === 'A' ? 'B' : prev === 'B' ? 'A' : null));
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

  // Active modal weapon spec definition
  const modalWeaponSpecDef = useMemo(
    () =>
      slotSpecModal
        ? findWeaponSpecialization(
            slotSpecModal.weapon.id,
            slotSpecModal.weapon.name,
            slotSpecModal.weapon.category
          )
        : null,
    [slotSpecModal]
  );

  const modalWeaponSpecSel = slotSpecModal
    ? (slotSpecModal.side === 'A'
        ? slotSpecsA[slotSpecModal.slot.id]
        : slotSpecsB[slotSpecModal.slot.id]) ?? emptySpecializationSelection()
    : emptySpecializationSelection();

  const updateModalWeaponSpec = (next: SpecializationSelection) => {
    if (!slotSpecModal) return;
    if (slotSpecModal.side === 'A') {
      setSlotSpecsA((prev) => ({ ...prev, [slotSpecModal.slot.id]: next }));
    } else {
      setSlotSpecsB((prev) => ({ ...prev, [slotSpecModal.slot.id]: next }));
    }
  };

  const renderShipLoadoutColumn = (side: 'A' | 'B') => {
    const ship = side === 'A' ? shipA : shipB;
    const loadout = side === 'A' ? loadoutA : loadoutB;
    const slotSpecs = side === 'A' ? slotSpecsA : slotSpecsB;
    const summary = side === 'A' ? shipLoadoutSumA : shipLoadoutSumB;
    const dotClass = side === 'A' ? 'bg-cobalt-solid' : 'bg-ink-2';

    return (
      <div className="bridge-panel rounded-xl p-4 space-y-3 min-w-0">
        <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
          <div className="flex items-center gap-2 min-w-0">
            <span aria-hidden="true" className={`size-2 rounded-full shrink-0 ${dotClass}`} />
            <span className="text-sm font-semibold text-ink truncate">
              {ship.name}
            </span>
            <span className="font-mono-stat text-xs text-ink-3 shrink-0">
              {ship.slots.length} slots
            </span>
          </div>
          <button
            type="button"
            onClick={() => handleResetLoadout(side)}
            className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-line bg-canvas px-2.5 text-xs text-ink-2 hover:bg-raised hover:text-ink transition-colors duration-150 cursor-pointer shrink-0"
          >
            <RotateCcw className="size-3" strokeWidth={1.5} />
            Reset Loadout
          </button>
        </div>

        {/* Slot Rows */}
        <div className="divide-y divide-line">
          {ship.slots.map((slot) => {
            const activeWeaponId = slot.locked
              ? slot.defaultWeaponId
              : loadout[slot.id] || slot.defaultWeaponId;
            const weapon = getWeaponById(activeWeaponId);
            const specDef = weapon
              ? findWeaponSpecialization(weapon.id, weapon.name, weapon.category)
              : null;
            const specSel = slotSpecs[slot.id] ?? emptySpecializationSelection();
            const specCount = specSel.skills.length;
            const maxSkills = specDef ? getMaxActiveSkills(specDef) : 4;
            const specBonuses = specDef ? computeSpecBonuses(specDef, specSel) : {};
            const wStats = weapon
              ? applyWeaponSpecialization(weapon.stats[statMode], specBonuses, weapon.stats.base)
              : undefined;

            return (
              <div key={slot.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono-stat text-xs font-semibold text-ink w-7 shrink-0">
                    {slot.count}×
                  </span>
                  <span className="hidden sm:inline text-xs text-ink-3 w-[98px] truncate shrink-0">
                    {slot.category}
                  </span>

                  {slot.locked ? (
                    <div className="flex-1 min-w-0 flex items-center gap-1.5 rounded-lg bg-raised/70 border border-line px-2.5 py-1.5 text-xs text-ink-2">
                      <Lock className="size-3 text-ink-3 shrink-0" strokeWidth={1.5} />
                      <span className="truncate font-medium text-ink">
                        {weapon?.name ?? slot.defaultWeaponId}
                      </span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openSlotPicker(side, slot)}
                      className="flex-1 min-w-0 flex items-center justify-between gap-2 rounded-lg bg-canvas hover:bg-raised border border-line px-2.5 py-1.5 text-left text-xs transition-colors duration-150 cursor-pointer"
                    >
                      <span className="truncate font-medium text-ink">
                        {weapon?.name ?? activeWeaponId}
                      </span>
                      <ChevronDown className="size-3.5 text-ink-3 shrink-0" strokeWidth={1.5} />
                    </button>
                  )}

                  {weapon && specDef ? (
                    <button
                      type="button"
                      onClick={() => setSlotSpecModal({ side, slot, weapon })}
                      title={`Weapon specialization (${specCount}/${maxSkills})`}
                      className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2 font-mono-stat text-[11px] transition-colors duration-150 cursor-pointer shrink-0 ${
                        specCount > 0
                          ? 'bg-cobalt-soft border-cobalt-border text-cobalt font-medium'
                          : 'bg-surface border-line text-ink-3 hover:bg-raised hover:text-ink'
                      }`}
                    >
                      <Sliders className="size-3" strokeWidth={1.5} />
                      <span>
                        {specCount}/{maxSkills}
                      </span>
                    </button>
                  ) : (
                    <span
                      title="No specialization data"
                      className="inline-flex h-7 items-center rounded-lg border border-line/60 px-2 font-mono-stat text-[11px] text-ink-3/50 shrink-0"
                    >
                      —
                    </span>
                  )}
                </div>

                {/* Compact single-line per-slot stats (identical formulas to LoadoutBuilderView) */}
                {wStats && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 pl-9 font-mono-stat text-[11px] text-ink-3">
                    <span>
                      Burst <strong className="font-medium text-ink-2">{formatNumber(wStats.burstDamage * slot.count)}</strong>
                    </span>
                    <span>
                      DPM <strong className="font-medium text-cobalt">{formatNumber(wStats.dpm * slot.count)}</strong>
                    </span>
                    <span>{wStats.reload.toFixed(2)}s</span>
                    <span>{wStats.range.toFixed(1)} km</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Column Footer Summary */}
        <div className="grid grid-cols-3 gap-2 border-t border-line pt-3 text-xs">
          <div>
            <div className="text-[11px] text-ink-3">Total Burst</div>
            <div className="font-mono-stat font-semibold text-ink">
              {formatNumber(summary.totalBurstDamage)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-ink-3">Sustained DPM</div>
            <div className="font-mono-stat font-semibold text-cobalt">
              {formatNumber(summary.totalDpm)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-ink-3">Air Defense</div>
            <div className="font-mono-stat font-semibold text-ink">
              {formatNumber(summary.antiAirDpm)}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Mode Controls */}
      <div className="flex flex-col gap-5 border-b border-line pb-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-ink">
              Side-by-side comparison
            </h2>
            <p className="mt-1 text-sm text-ink-2">
              Head-to-head telemetry in {statMode === 'max' ? 'max-level' : 'base'} configuration
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex h-9 items-center rounded-lg border border-line bg-raised p-0.5">
              <button
                type="button"
                onClick={() => setCompareType('ships')}
                className={`flex h-full items-center gap-2 rounded-md px-3 text-[13px] transition-colors duration-150 cursor-pointer ${
                  compareType === 'ships'
                    ? 'bg-surface text-ink font-medium shadow-[0_1px_2px_rgba(15,23,42,0.1)]'
                    : 'text-ink-3 hover:text-ink-2'
                }`}
              >
                <Anchor className="size-4" strokeWidth={1.5} />
                Ships
              </button>
              <button
                type="button"
                onClick={() => setCompareType('weapons')}
                className={`flex h-full items-center gap-2 rounded-md px-3 text-[13px] transition-colors duration-150 cursor-pointer ${
                  compareType === 'weapons'
                    ? 'bg-surface text-ink font-medium shadow-[0_1px_2px_rgba(15,23,42,0.1)]'
                    : 'text-ink-3 hover:text-ink-2'
                }`}
              >
                <Crosshair className="size-4" strokeWidth={1.5} />
                Weapons
              </button>
            </div>

            {/* Stats Only vs + Loadout segmented switch (ships mode only) */}
            {compareType === 'ships' && (
              <div
                role="group"
                aria-label="Ship comparison view"
                className="inline-flex h-9 items-center rounded-lg border border-line bg-raised p-0.5"
              >
                <button
                  type="button"
                  aria-pressed={shipViewMode === 'stats'}
                  onClick={() => setShipViewMode('stats')}
                  className={`flex h-full items-center rounded-md px-3 text-[13px] transition-colors duration-150 cursor-pointer ${
                    shipViewMode === 'stats'
                      ? 'bg-surface text-ink font-medium shadow-[0_1px_2px_rgba(15,23,42,0.1)]'
                      : 'text-ink-3 hover:text-ink-2'
                  }`}
                >
                  Stats Only
                </button>
                <button
                  type="button"
                  aria-pressed={shipViewMode === 'loadout'}
                  onClick={() => setShipViewMode('loadout')}
                  className={`flex h-full items-center rounded-md px-3 text-[13px] transition-colors duration-150 cursor-pointer ${
                    shipViewMode === 'loadout'
                      ? 'bg-cobalt-solid text-white font-medium shadow-[0_1px_2px_rgba(15,23,42,0.12)]'
                      : 'text-ink-3 hover:text-ink-2'
                  }`}
                >
                  + Loadout
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleSwap}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3.5 text-[13px] text-ink-2 hover:bg-raised hover:text-ink transition-colors duration-150 cursor-pointer"
            >
              <ArrowLeftRight className="size-4" strokeWidth={1.5} />
              Swap A / B
            </button>
          </div>
        </div>

        {/* Same-Category Bar for Weapons */}
        {compareType === 'weapons' && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-ink-3 mr-1">Category</span>
            {WEAPON_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => handleCategoryChange(cat)}
                className={`rounded-lg px-2.5 py-1 text-xs border transition-colors duration-150 cursor-pointer ${
                  weaponCategory === cat
                    ? 'bg-cobalt-solid text-white border-cobalt-solid font-medium'
                    : 'bg-surface text-ink-2 border-line hover:bg-raised hover:text-ink'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {/* Unit A & Unit B Selector Plates */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Unit A */}
          <div className="bridge-panel rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-medium text-ink">
                <span aria-hidden="true" className="size-2 rounded-full bg-cobalt-solid" />
                Unit A
              </span>
              {compareType === 'ships' ? (
                <RarityBadge rarity={shipA.rarity} />
              ) : (
                <div className="flex items-center gap-2">
                  <CategoryBadge category={weaponA.category} />
                  <RarityBadge rarity={weaponA.rarity} />
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => openPicker(compareType === 'ships' ? 'shipA' : 'weaponA')}
              className="w-full flex items-center justify-between gap-3 rounded-lg bg-canvas hover:bg-raised border border-line px-3 py-2.5 text-left transition-colors duration-150 cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                {(compareType === 'ships' ? shipA.imageUrl : weaponA.imageUrl) && (
                  <img
                    src={compareType === 'ships' ? shipA.imageUrl : weaponA.imageUrl}
                    alt={labelA}
                    className="w-14 h-10 rounded-md object-cover bg-surface border border-line shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <div className="text-base font-semibold tracking-[-0.01em] text-ink truncate leading-snug">
                    {labelA}
                  </div>
                  <div className="font-mono-stat text-xs text-ink-3 truncate">
                    {compareType === 'ships'
                      ? `T${shipA.tier} · ${shipA.shipClass} · ${shipA.nation}`
                      : `T${weaponA.tier} · ${weaponA.category} · ${weaponA.nation}`}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-ink-2 shrink-0">
                <Search className="size-4 text-ink-3" strokeWidth={1.5} />
                <span className="hidden sm:inline">Change</span>
              </div>
            </button>

            {compareType === 'ships' && shipSpecDefA && (
              <button
                type="button"
                onClick={() => setOpenShipSpecPanel((prev) => (prev === 'A' ? null : 'A'))}
                className={`w-full flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition-colors duration-150 cursor-pointer ${
                  openShipSpecPanel === 'A' || shipSpecA.skills.length > 0
                    ? 'bg-cobalt-soft text-cobalt border-cobalt-border font-medium'
                    : 'bg-canvas text-ink-2 border-line hover:bg-raised hover:text-ink'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Award className="size-3.5" strokeWidth={1.5} />
                  Specialization
                  {isEliteActive(shipSpecDefA, shipSpecA) && (
                    <span className="font-mono-stat text-[11px] text-cobalt">· Elite</span>
                  )}
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono-stat text-xs">
                  <span>
                    {shipSpecA.skills.length}/{getMaxActiveSkills(shipSpecDefA)}
                  </span>
                  {openShipSpecPanel === 'A' ? (
                    <ChevronUp className="size-3.5" strokeWidth={1.5} />
                  ) : (
                    <ChevronDown className="size-3.5" strokeWidth={1.5} />
                  )}
                </span>
              </button>
            )}

            {isMissileCompare && weaponSpecDefA && (
              <button
                type="button"
                onClick={() => setShowSpecA((prev) => !prev)}
                className={`w-full flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition-colors duration-150 cursor-pointer ${
                  showSpecA || weaponSpecA.skills.length > 0
                    ? 'bg-cobalt-soft text-cobalt border-cobalt-border font-medium'
                    : 'bg-canvas text-ink-2 border-line hover:bg-raised hover:text-ink'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Award className="size-3.5" strokeWidth={1.5} />
                  Specialization
                  {isEliteActive(weaponSpecDefA, weaponSpecA) && (
                    <span className="font-mono-stat text-[11px] text-cobalt">· Elite</span>
                  )}
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono-stat text-xs">
                  <span>
                    {weaponSpecA.skills.length}/{getMaxActiveSkills(weaponSpecDefA)}
                  </span>
                  {showSpecA ? (
                    <ChevronUp className="size-3.5" strokeWidth={1.5} />
                  ) : (
                    <ChevronDown className="size-3.5" strokeWidth={1.5} />
                  )}
                </span>
              </button>
            )}
          </div>

          {/* Unit B */}
          <div className="bridge-panel rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-medium text-ink">
                <span aria-hidden="true" className="size-2 rounded-full bg-ink-2" />
                Unit B
              </span>
              {compareType === 'ships' ? (
                <RarityBadge rarity={shipB.rarity} />
              ) : (
                <div className="flex items-center gap-2">
                  <CategoryBadge category={weaponB.category} />
                  <RarityBadge rarity={weaponB.rarity} />
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => openPicker(compareType === 'ships' ? 'shipB' : 'weaponB')}
              className="w-full flex items-center justify-between gap-3 rounded-lg bg-canvas hover:bg-raised border border-line px-3 py-2.5 text-left transition-colors duration-150 cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                {(compareType === 'ships' ? shipB.imageUrl : weaponB.imageUrl) && (
                  <img
                    src={compareType === 'ships' ? shipB.imageUrl : weaponB.imageUrl}
                    alt={labelB}
                    className="w-14 h-10 rounded-md object-cover bg-surface border border-line shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <div className="text-base font-semibold tracking-[-0.01em] text-ink truncate leading-snug">
                    {labelB}
                  </div>
                  <div className="font-mono-stat text-xs text-ink-3 truncate">
                    {compareType === 'ships'
                      ? `T${shipB.tier} · ${shipB.shipClass} · ${shipB.nation}`
                      : `T${weaponB.tier} · ${weaponB.category} · ${weaponB.nation}`}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-ink-2 shrink-0">
                <Search className="size-4 text-ink-3" strokeWidth={1.5} />
                <span className="hidden sm:inline">Change</span>
              </div>
            </button>

            {compareType === 'ships' && shipSpecDefB && (
              <button
                type="button"
                onClick={() => setOpenShipSpecPanel((prev) => (prev === 'B' ? null : 'B'))}
                className={`w-full flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition-colors duration-150 cursor-pointer ${
                  openShipSpecPanel === 'B' || shipSpecB.skills.length > 0
                    ? 'bg-raised text-ink border-line-strong font-medium'
                    : 'bg-canvas text-ink-2 border-line hover:bg-raised hover:text-ink'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Award className="size-3.5" strokeWidth={1.5} />
                  Specialization
                  {isEliteActive(shipSpecDefB, shipSpecB) && (
                    <span className="font-mono-stat text-[11px] text-cobalt">· Elite</span>
                  )}
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono-stat text-xs">
                  <span>
                    {shipSpecB.skills.length}/{getMaxActiveSkills(shipSpecDefB)}
                  </span>
                  {openShipSpecPanel === 'B' ? (
                    <ChevronUp className="size-3.5" strokeWidth={1.5} />
                  ) : (
                    <ChevronDown className="size-3.5" strokeWidth={1.5} />
                  )}
                </span>
              </button>
            )}

            {isMissileCompare && weaponSpecDefB && (
              <button
                type="button"
                onClick={() => setShowSpecB((prev) => !prev)}
                className={`w-full flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition-colors duration-150 cursor-pointer ${
                  showSpecB || weaponSpecB.skills.length > 0
                    ? 'bg-raised text-ink border-line-strong font-medium'
                    : 'bg-canvas text-ink-2 border-line hover:bg-raised hover:text-ink'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Award className="size-3.5" strokeWidth={1.5} />
                  Specialization
                  {isEliteActive(weaponSpecDefB, weaponSpecB) && (
                    <span className="font-mono-stat text-[11px] text-cobalt">· Elite</span>
                  )}
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono-stat text-xs">
                  <span>
                    {weaponSpecB.skills.length}/{getMaxActiveSkills(weaponSpecDefB)}
                  </span>
                  {showSpecB ? (
                    <ChevronUp className="size-3.5" strokeWidth={1.5} />
                  ) : (
                    <ChevronDown className="size-3.5" strokeWidth={1.5} />
                  )}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Full-width Accordion Ship Specialization Panel (only 1 open at a time) */}
        {compareType === 'ships' && openShipSpecPanel && (
          <div className="pt-2">
            {openShipSpecPanel === 'A' && shipSpecDefA && (
              <div className="bridge-panel rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-medium text-ink">
                    <span aria-hidden="true" className="size-2 rounded-full bg-cobalt-solid" />
                    Unit A — {shipA.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setOpenShipSpecPanel(null)}
                    className="text-xs text-ink-3 hover:text-ink cursor-pointer"
                  >
                    Hide
                  </button>
                </div>
                <SpecializationPanel
                  kind="ship"
                  definition={shipSpecDefA}
                  selection={shipSpecA}
                  onChange={setShipSpecA}
                  compact
                />
              </div>
            )}

            {openShipSpecPanel === 'B' && shipSpecDefB && (
              <div className="bridge-panel rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-medium text-ink">
                    <span aria-hidden="true" className="size-2 rounded-full bg-ink-2" />
                    Unit B — {shipB.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setOpenShipSpecPanel(null)}
                    className="text-xs text-ink-3 hover:text-ink cursor-pointer"
                  >
                    Hide
                  </button>
                </div>
                <SpecializationPanel
                  kind="ship"
                  definition={shipSpecDefB}
                  selection={shipSpecB}
                  onChange={setShipSpecB}
                  compact
                />
              </div>
            )}
          </div>
        )}

        {/* Collapsible Missile Specialization Panels (A & B) */}
        {isMissileCompare && (showSpecA || showSpecB) && (
          <div className="space-y-4 pt-2">
            {showSpecA && weaponSpecDefA && (
              <div className="bridge-panel rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-medium text-ink">
                    <span aria-hidden="true" className="size-2 rounded-full bg-cobalt-solid" />
                    Unit A — {weaponA.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowSpecA(false)}
                    className="text-xs text-ink-3 hover:text-ink cursor-pointer"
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
              <div className="bridge-panel rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-medium text-ink">
                    <span aria-hidden="true" className="size-2 rounded-full bg-ink-2" />
                    Unit B — {weaponB.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowSpecB(false)}
                    className="text-xs text-ink-3 hover:text-ink cursor-pointer"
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

      {/* 2-Column Side-by-Side Loadout Area (mode=ships & + Loadout active) */}
      {compareType === 'ships' && shipViewMode === 'loadout' && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {renderShipLoadoutColumn('A')}
          {renderShipLoadoutColumn('B')}
        </section>
      )}

      {/* Radar Chart (Sticky Left) + Complete Side-by-Side Stat Table (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 lg:sticky lg:top-20 bridge-panel rounded-xl p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-lg font-semibold tracking-[-0.01em] text-ink">
              Performance profile
            </h3>
            <p className="text-xs text-ink-3 mt-0.5">
              Normalized 0–100 index relative to{' '}
              {compareType === 'ships' ? 'all ships' : `${weaponCategory} peers`} ({statMode})
            </p>
          </div>

          <div className="h-72 w-full mt-3">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="72%" data={activeRadar}>
                <PolarGrid stroke="var(--c-line)" />
                <PolarAngleAxis
                  dataKey="metric"
                  tick={{ fill: 'var(--c-ink-2)', fontSize: 12, fontWeight: 500 }}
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
            Head-to-head specifications
          </h3>

          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-line text-xs text-ink-3">
                <th className="py-2.5 pr-3 font-medium">Metric</th>
                <th className="py-2.5 px-3 text-right font-medium text-cobalt">
                  <span>{labelA}</span>
                  {compareType === 'ships' && shipSpecA.skills.length > 0 && (
                    <span className="ml-1.5 font-mono-stat text-[11px] text-ink-3">
                      ({shipSpecA.skills.length} skills)
                    </span>
                  )}
                  {isMissileCompare && weaponSpecA.skills.length > 0 && (
                    <span className="ml-1.5 font-mono-stat text-[11px] text-ink-3">
                      ({weaponSpecA.skills.length} skills)
                    </span>
                  )}
                </th>
                <th className="py-2.5 px-3 text-right font-medium text-ink">
                  <span>{labelB}</span>
                  {compareType === 'ships' && shipSpecB.skills.length > 0 && (
                    <span className="ml-1.5 font-mono-stat text-[11px] text-ink-3">
                      ({shipSpecB.skills.length} skills)
                    </span>
                  )}
                  {isMissileCompare && weaponSpecB.skills.length > 0 && (
                    <span className="ml-1.5 font-mono-stat text-[11px] text-ink-3">
                      ({weaponSpecB.skills.length} skills)
                    </span>
                  )}
                </th>
                <th className="py-2.5 pl-3 text-right font-medium">Delta (A − B)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-sm">
              {activeRows.map((row) => {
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

              {activeTextRows.map((tr) => (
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

      {/* Ship Picker Modal for Compare A / B */}
      <ShipPickerModal
        isOpen={pickerTarget === 'shipA' || pickerTarget === 'shipB'}
        title={pickerTarget === 'shipA' ? 'Select ship A' : 'Select ship B'}
        currentShipId={pickerTarget === 'shipA' ? shipA.id : shipB.id}
        ships={SHIPS}
        statMode={statMode}
        onSelect={(id) => {
          if (pickerTarget === 'shipA') selectShipA(id);
          else if (pickerTarget === 'shipB') selectShipB(id);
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

      {/* Weapon Picker Modal for Ship Loadout Slots */}
      <WeaponPickerModal
        isOpen={Boolean(slotPicker)}
        category={slotPicker?.slot.category ?? null}
        slotCount={slotPicker?.slot.count ?? 1}
        currentWeaponId={
          slotPicker
            ? (slotPicker.side === 'A'
                ? loadoutA[slotPicker.slot.id]
                : loadoutB[slotPicker.slot.id]) || slotPicker.slot.defaultWeaponId
            : ''
        }
        weapons={
          slotPicker
            ? WEAPONS.filter(
                (w) => w.category === slotPicker.slot.category && !w.isLockedExclusive
              )
            : []
        }
        statMode={statMode}
        onSelect={(weaponId) => {
          if (slotPicker) handleSlotWeaponChange(slotPicker.side, slotPicker.slot.id, weaponId);
        }}
        onClose={closeSlotPicker}
      />

      {/* Weapon Specialization Modal per Slot */}
      <AnimatePresence>
        {slotSpecModal && modalWeaponSpecDef && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => setSlotSpecModal(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--c-backdrop)] backdrop-blur-[2px] p-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="bridge-panel w-full max-w-5xl max-h-[90vh] overflow-y-auto rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-4 border-b border-line pb-3">
                <div className="flex items-center gap-3 min-w-0">
                  {slotSpecModal.weapon.imageUrl && (
                    <img
                      src={slotSpecModal.weapon.imageUrl}
                      alt={slotSpecModal.weapon.name}
                      className="size-11 rounded-lg object-cover bg-raised border border-line shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap text-xs text-ink-3">
                      <span className="font-mono-stat font-medium text-ink">
                        Unit {slotSpecModal.side}
                      </span>
                      <span>·</span>
                      <span className="font-mono-stat">{slotSpecModal.slot.count}×</span>
                      <span>{slotSpecModal.slot.category}</span>
                      {slotSpecModal.slot.locked && (
                        <span className="inline-flex items-center gap-1">
                          <Lock className="size-3" strokeWidth={1.5} />
                          Locked
                        </span>
                      )}
                    </div>
                    <h2 className="text-lg font-semibold tracking-[-0.01em] text-ink truncate">
                      {slotSpecModal.weapon.name}
                    </h2>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSlotSpecModal(null)}
                  aria-label="Close weapon specialization modal"
                  className="inline-flex size-8 items-center justify-center rounded-lg border border-line bg-canvas text-ink-3 hover:bg-raised hover:text-ink transition-colors duration-150 cursor-pointer shrink-0"
                >
                  <X className="size-4" strokeWidth={1.5} />
                </button>
              </div>

              <SpecializationPanel
                kind="weapon"
                definition={modalWeaponSpecDef}
                selection={modalWeaponSpecSel}
                onChange={updateModalWeaponSpec}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
