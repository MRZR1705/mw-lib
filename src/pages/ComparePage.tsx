import { useEffect, useMemo, useState } from 'react';
import {
  Anchor,
  ArrowLeftRight,
  Award,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Search,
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
  getDefaultLoadout,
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
import { CategoryBadge, RarityBadge } from '../components/Badges';
import { formatMessage, useLang } from '../i18n/LanguageContext';
import { translateNation, translateShipClass, translateWeaponCategory } from '../i18n/labels';
import { CompareLoadoutColumn } from '../components/compare/CompareLoadoutColumn';
import {
  CompareResultsSection,
  type CompareRow,
  type CompareTextRow,
} from '../components/compare/CompareResultsSection';
import { CompareSlotSpecModal } from '../components/compare/CompareSlotSpecModal';
import { ShipPickerModal } from '../components/modals/ShipPickerModal';
import { WeaponPickerModal } from '../components/modals/WeaponPickerModal';
import { SpecializationPanel } from '../components/SpecializationPanel';
import {
  decodeSpecSelection,
  getSavedBuilds,
  type SavedBuild,
} from '../utils/savedBuilds';

interface ComparePageProps {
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

export function ComparePage({
  statMode,
  initialMode = 'ships',
  initialShipId,
  initialShipBId,
  initialWeaponId,
  initialWeaponBId,
  initialWeaponCategory,
  initialView = 'stats',
  onSyncState,
}: ComparePageProps) {
  const { lang, t } = useLang();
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
    const s =
      SHIPS.find((x) => x.id === (initialShipBId || SHIPS[1]?.id || SHIPS[0].id)) ??
      SHIPS[1] ??
      SHIPS[0];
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
  const [savedBuilds, setSavedBuilds] = useState<SavedBuild[]>(() => getSavedBuilds());

  useEffect(() => {
    if (shipViewMode === 'loadout') {
      setSavedBuilds(getSavedBuilds());
    }
  }, [shipViewMode]);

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

  const handleLoadBuild = (side: 'A' | 'B', build: SavedBuild) => {
    const targetShip = SHIPS.find((s) => s.id === build.shipId);
    if (!targetShip) return;

    const defaults = getDefaultLoadout(targetShip);
    const mergedSlots: LoadoutSelection = { ...defaults };
    for (const slot of targetShip.slots) {
      if (slot.locked) {
        mergedSlots[slot.id] = slot.defaultWeaponId;
      } else if (build.slots[slot.id]) {
        mergedSlots[slot.id] = build.slots[slot.id];
      }
    }

    const decodedShipSpec = decodeSpecSelection(build.shipSpecs);
    const decodedWeaponSpecs: Record<string, SpecializationSelection> = {};
    for (const [slotId, codes] of Object.entries(build.weaponSpecs || {})) {
      const sel = decodeSpecSelection(codes);
      if (sel.skills.length > 0) decodedWeaponSpecs[slotId] = sel;
    }

    if (side === 'A') {
      setShipAId(targetShip.id);
      setLoadoutA(mergedSlots);
      setShipSpecA(decodedShipSpec);
      setSlotSpecsA(decodedWeaponSpecs);
    } else {
      setShipBId(targetShip.id);
      setLoadoutB(mergedSlots);
      setShipSpecB(decodedShipSpec);
      setSlotSpecsB(decodedWeaponSpecs);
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

  // Single Source of Truth: reuse calculateLoadoutSummary (identical to LoadoutBuilderPage)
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
              metric: t.compare.radarSpeed,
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
              metric: t.compare.radarRadar,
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
            metric: t.compare.radarSpeed,
            A: Math.round((stA.speed / maxSpeed) * 100),
            B: Math.round((stB.speed / maxSpeed) * 100),
          },
          {
            metric: t.compare.radarManeuver,
            A: Math.round((stA.maneuverability / maxManeuver) * 100),
            B: Math.round((stB.maneuverability / maxManeuver) * 100),
          },
          {
            metric: t.compare.radarRadar,
            A: Math.round((stA.radarRange / maxRadar) * 100),
            B: Math.round((stB.radarRange / maxRadar) * 100),
          },
          {
            metric: t.compare.radarStealth,
            A: Math.round((stA.stealth / maxStealth) * 100),
            B: Math.round((stB.stealth / maxStealth) * 100),
          },
        ];

    const rows: CompareRow[] = [
      { label: t.stats.hp, a: stA.hp, b: stB.hp, unit: '', lowerIsBetter: false },
      { label: t.stats.topSpeed, a: stA.speed, b: stB.speed, unit: ' kts', decimals: 2, lowerIsBetter: false },
      { label: t.stats.maneuverability, a: stA.maneuverability, b: stB.maneuverability, unit: '', decimals: 1, lowerIsBetter: false },
    ];

    if (isLoadoutView) {
      rows.push(
        {
          label: t.builder.totalBurstDamage,
          a: shipLoadoutSumA.totalBurstDamage,
          b: shipLoadoutSumB.totalBurstDamage,
          unit: '',
          lowerIsBetter: false,
        },
        {
          label: t.builder.sustainedDpm,
          a: shipLoadoutSumA.totalDpm,
          b: shipLoadoutSumB.totalDpm,
          unit: '',
          lowerIsBetter: false,
        },
        {
          label: t.builder.airDefenseDpm,
          a: shipLoadoutSumA.antiAirDpm,
          b: shipLoadoutSumB.antiAirDpm,
          unit: '',
          lowerIsBetter: false,
        }
      );
    }

    rows.push({
      label: t.stats.radarRange,
      a: stA.radarRange,
      b: stB.radarRange,
      unit: ' km',
      decimals: 2,
      lowerIsBetter: false,
    });

    if (stA.surfaceVisibility !== undefined || stB.surfaceVisibility !== undefined) {
      rows.push({
        label: t.stats.surfaceVisibility,
        a: stA.surfaceVisibility ?? 0,
        b: stB.surfaceVisibility ?? 0,
        unit: ' km',
        decimals: 2,
        lowerIsBetter: true,
      });
    }
    if (stA.aerialVisibility !== undefined || stB.aerialVisibility !== undefined) {
      rows.push({
        label: t.stats.aerialVisibility,
        a: stA.aerialVisibility ?? 0,
        b: stB.aerialVisibility ?? 0,
        unit: ' km',
        decimals: 2,
        lowerIsBetter: true,
      });
    }
    rows.push({
      label: t.stats.underwaterSonar,
      a: stA.underwaterVisibility ?? stA.sonarRange,
      b: stB.underwaterVisibility ?? stB.sonarRange,
      unit: ' km',
      decimals: 2,
      lowerIsBetter: true,
    });
    if (stA.reconData !== undefined || stB.reconData !== undefined) {
      rows.push({
        label: t.stats.reconData,
        a: stA.reconData ?? 0,
        b: stB.reconData ?? 0,
        unit: ` ${t.common.sec}`,
        decimals: 1,
        lowerIsBetter: false,
      });
    }
    if (stA.movementPenalty !== undefined || stB.movementPenalty !== undefined) {
      rows.push({
        label: t.stats.movementPenalty,
        a: stA.movementPenalty ?? 0,
        b: stB.movementPenalty ?? 0,
        unit: '%',
        decimals: 1,
        lowerIsBetter: true,
      });
    }
    rows.push({ label: t.compare.stealthRating, a: stA.stealth, b: stB.stealth, unit: '', lowerIsBetter: false });

    if ((stA.oxygenCapacity ?? 0) > 0 || (stB.oxygenCapacity ?? 0) > 0) {
      rows.push({
        label: t.compare.oxygenCapacity,
        a: stA.oxygenCapacity ?? 0,
        b: stB.oxygenCapacity ?? 0,
        unit: '',
        lowerIsBetter: false,
      });
    }
    if ((stA.carrierDeckResources ?? 0) > 0 || (stB.carrierDeckResources ?? 0) > 0) {
      rows.push({
        label: t.compare.carrierDeckResources,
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
        [t.stats.repairKit, cA?.damageControl ?? 0, cB?.damageControl ?? 0],
        [t.stats.missileDecoy, cA?.countermeasures ?? 0, cB?.countermeasures ?? 0],
        [t.stats.ammoReserve, cA?.ammoReserve ?? 0, cB?.ammoReserve ?? 0],
        [t.compare.smokeScreen, cA?.smoke ?? 0, cB?.smoke ?? 0],
        [t.compare.engineBoost, cA?.engineBoost ?? 0, cB?.engineBoost ?? 0],
        [t.stats.electronicWarfare, cA?.electronicWarfare ?? 0, cB?.electronicWarfare ?? 0],
        [t.compare.torpedoCountermeasures, cA?.torpedoCountermeasures ?? 0, cB?.torpedoCountermeasures ?? 0],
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
    t,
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
        metric: t.compare.radarRange,
        A: Math.round((stA.range / maxRange) * 100),
        B: Math.round((stB.range / maxRange) * 100),
      },
      {
        metric: t.compare.radarVelocity,
        A: Math.round((stA.projectileSpeed / maxVel) * 100),
        B: Math.round((stB.projectileSpeed / maxVel) * 100),
      },
      {
        metric: t.compare.radarCycleSpeed,
        A: Math.round((minReload / Math.max(stA.reload, 0.1)) * 100),
        B: Math.round((minReload / Math.max(stB.reload, 0.1)) * 100),
      },
    ];

    const rows: CompareRow[] = [
      { label: t.stats.damagePerHit, a: stA.damage, b: stB.damage, unit: '', lowerIsBetter: false },
      { label: t.stats.burstDamage, a: stA.burstDamage, b: stB.burstDamage, unit: '', lowerIsBetter: false },
      { label: t.stats.sustainedDpm, a: stA.dpm, b: stB.dpm, unit: '', lowerIsBetter: false },
      { label: t.stats.reloadTime, a: stA.reload, b: stB.reload, unit: ` ${t.common.sec}`, decimals: 2, lowerIsBetter: true },
      { label: t.stats.effectiveRange, a: stA.range, b: stB.range, unit: ' km', decimals: 2, lowerIsBetter: false },
      { label: t.stats.maxProjectileSpeed, a: stA.projectileSpeed, b: stB.projectileSpeed, unit: ' kts', lowerIsBetter: false },
      ...((stA.projectileStartSpeed ?? 0) > 0 || (stB.projectileStartSpeed ?? 0) > 0
        ? [
            {
              label: t.stats.initialLaunchSpeed,
              a: stA.projectileStartSpeed ?? 0,
              b: stB.projectileStartSpeed ?? 0,
              unit: ' kts',
              lowerIsBetter: false,
            },
          ]
        : []),
      { label: t.stats.projectilesPerSalvo, a: stA.projectilesPerSalvo, b: stB.projectilesPerSalvo, unit: 'x', lowerIsBetter: false },
    ];

    const optionalRows: Array<{
      label: string;
      a?: number;
      b?: number;
      unit: string;
      decimals?: number;
      lowerIsBetter: boolean;
    }> = [
      { label: t.stats.totalPotentialDamage, a: stA.totalDamage, b: stB.totalDamage, unit: '', lowerIsBetter: false },
      { label: t.stats.acceleration, a: stA.projectileAcceleration, b: stB.projectileAcceleration, unit: '', lowerIsBetter: false },
      { label: t.stats.projectileHp, a: stA.projectileHealth, b: stB.projectileHealth, unit: '', lowerIsBetter: false },
      { label: t.stats.lockOnTime, a: stA.lockTime, b: stB.lockTime, unit: ` ${t.common.sec}`, decimals: 2, lowerIsBetter: true },
      { label: t.stats.ammoReserve, a: stA.ammoCount, b: stB.ammoCount, unit: '', lowerIsBetter: false },
      { label: t.stats.clipSize, a: stA.clipSize, b: stB.clipSize, unit: '', lowerIsBetter: false },
      { label: t.stats.minFiringRange, a: stA.minRange, b: stB.minRange, unit: ' km', decimals: 2, lowerIsBetter: true },
      { label: t.stats.aoeSplashDamage, a: stA.aoeDamage, b: stB.aoeDamage, unit: '', lowerIsBetter: false },
      { label: t.stats.criticalChance, a: stA.criticalChance, b: stB.criticalChance, unit: '%', decimals: 1, lowerIsBetter: false },
      { label: t.stats.fireRate, a: stA.fireRate, b: stB.fireRate, unit: '', decimals: 1, lowerIsBetter: false },
      { label: t.stats.accuracy, a: stA.accuracy, b: stB.accuracy, unit: '', decimals: 2, lowerIsBetter: false },
      { label: t.stats.recoil, a: stA.recoil, b: stB.recoil, unit: '', decimals: 2, lowerIsBetter: true },
      { label: t.stats.projectileSpread, a: stA.projectileSpread, b: stB.projectileSpread, unit: '', decimals: 2, lowerIsBetter: true },
      { label: t.stats.delayBetweenShots, a: stA.launchDelay, b: stB.launchDelay, unit: ` ${t.common.sec}`, decimals: 2, lowerIsBetter: true },
      { label: t.stats.delayBeforeFiring, a: stA.prepDelay, b: stB.prepDelay, unit: ` ${t.common.sec}`, decimals: 2, lowerIsBetter: true },
      { label: t.stats.unitHp, a: stA.unitHp, b: stB.unitHp, unit: '', lowerIsBetter: false },
      { label: t.stats.afterburnerSpeed, a: stA.afterburnerSpeed, b: stB.afterburnerSpeed, unit: ' kts', lowerIsBetter: false },
      { label: t.stats.maneuvering, a: stA.maneuverability, b: stB.maneuverability, unit: '', decimals: 1, lowerIsBetter: false },
      { label: t.stats.squadronSize, a: stA.squadronSize, b: stB.squadronSize, unit: '', lowerIsBetter: false },
      { label: t.stats.aviationReserve, a: stA.aviationReserve, b: stB.aviationReserve, unit: '', lowerIsBetter: false },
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
        label: t.modals.guidance,
        a: stA.guided ? t.common.yes : t.common.no,
        b: stB.guided ? t.common.yes : t.common.no,
      });
    }
    if (
      stA.susceptibleToCountermeasures !== undefined ||
      stB.susceptibleToCountermeasures !== undefined
    ) {
      textRows.push({
        label: t.modals.flareBait,
        a: stA.susceptibleToCountermeasures ? t.common.yes : t.common.immune,
        b: stB.susceptibleToCountermeasures ? t.common.yes : t.common.immune,
      });
    }
    if (stA.ricochet !== undefined || stB.ricochet !== undefined) {
      textRows.push({
        label: t.stats.canRicochet,
        a: stA.ricochet ? t.common.yes : t.common.no,
        b: stB.ricochet ? t.common.yes : t.common.no,
      });
    }

    return { radarData, rows, textRows };
  }, [weaponA, weaponB, sameCategoryWeapons, statMode, isMissileCompare, weaponSpecBonusesA, weaponSpecBonusesB, t]);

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

  return (
    <div className="space-y-6">
      {/* Header & Mode Controls */}
      <div className="flex flex-col gap-5 border-b border-line pb-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-ink">
              {t.compare.title}
            </h2>
            <p className="mt-1 text-sm text-ink-2">
              {formatMessage(t.compare.subtitle, {
                mode: statMode === 'max' ? t.compare.maxLevel : t.compare.baseConfig,
              })}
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
                {t.compare.ships}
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
                {t.compare.weapons}
              </button>
            </div>

            {compareType === 'ships' && (
              <div
                role="group"
                aria-label={t.compare.shipViewAria}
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
                  {t.compare.statsOnly}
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
                  {t.compare.plusLoadout}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleSwap}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3.5 text-[13px] text-ink-2 hover:bg-raised hover:text-ink transition-colors duration-150 cursor-pointer"
            >
              <ArrowLeftRight className="size-4" strokeWidth={1.5} />
              {t.compare.swapUnits}
            </button>
          </div>
        </div>

        {/* Same-Category Bar for Weapons */}
        {compareType === 'weapons' && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-ink-3 mr-1">{t.compare.category}</span>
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
                {translateWeaponCategory(cat, lang)}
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
                {t.compare.unitA}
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
                      ? `T${shipA.tier} · ${translateShipClass(shipA.shipClass, lang)} · ${translateNation(shipA.nation, lang)}`
                      : `T${weaponA.tier} · ${translateWeaponCategory(weaponA.category, lang)} · ${translateNation(weaponA.nation, lang)}`}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-ink-2 shrink-0">
                <Search className="size-4 text-ink-3" strokeWidth={1.5} />
                <span className="hidden sm:inline">{t.common.change}</span>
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
                  {t.compare.specialization}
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
                  {t.compare.specialization}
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
                {t.compare.unitB}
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
                      ? `T${shipB.tier} · ${translateShipClass(shipB.shipClass, lang)} · ${translateNation(shipB.nation, lang)}`
                      : `T${weaponB.tier} · ${translateWeaponCategory(weaponB.category, lang)} · ${translateNation(weaponB.nation, lang)}`}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-ink-2 shrink-0">
                <Search className="size-4 text-ink-3" strokeWidth={1.5} />
                <span className="hidden sm:inline">{t.common.change}</span>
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
                  {t.compare.specialization}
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
                  {t.compare.specialization}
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

        {/* Full-width Accordion Ship Specialization Panel */}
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
                    {t.common.hide}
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
                    {t.common.hide}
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
                    {t.common.hide}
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
                    {t.common.hide}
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
          <CompareLoadoutColumn
            side="A"
            ship={shipA}
            loadout={loadoutA}
            slotSpecs={slotSpecsA}
            summary={shipLoadoutSumA}
            statMode={statMode}
            savedBuilds={savedBuilds}
            onLoadBuild={handleLoadBuild}
            onResetLoadout={handleResetLoadout}
            onOpenSlotPicker={openSlotPicker}
            onOpenSlotSpecModal={setSlotSpecModal}
          />
          <CompareLoadoutColumn
            side="B"
            ship={shipB}
            loadout={loadoutB}
            slotSpecs={slotSpecsB}
            summary={shipLoadoutSumB}
            statMode={statMode}
            savedBuilds={savedBuilds}
            onLoadBuild={handleLoadBuild}
            onResetLoadout={handleResetLoadout}
            onOpenSlotPicker={openSlotPicker}
            onOpenSlotSpecModal={setSlotSpecModal}
          />
        </section>
      )}

      {/* Radar Chart + Complete Head-to-Head Specifications Table */}
      <CompareResultsSection
        compareType={compareType}
        weaponCategory={weaponCategory}
        statMode={statMode}
        labelA={labelA}
        labelB={labelB}
        skillsCountA={
          compareType === 'ships'
            ? shipSpecA.skills.length
            : isMissileCompare
              ? weaponSpecA.skills.length
              : 0
        }
        skillsCountB={
          compareType === 'ships'
            ? shipSpecB.skills.length
            : isMissileCompare
              ? weaponSpecB.skills.length
              : 0
        }
        radarData={activeRadar}
        rows={activeRows}
        textRows={activeTextRows}
      />

      {/* Ship Picker Modal for Compare A / B */}
      <ShipPickerModal
        isOpen={pickerTarget === 'shipA' || pickerTarget === 'shipB'}
        title={pickerTarget === 'shipA' ? t.compare.selectShipA : t.compare.selectShipB}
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
      <CompareSlotSpecModal
        target={slotSpecModal}
        definition={modalWeaponSpecDef}
        selection={modalWeaponSpecSel}
        onChange={updateModalWeaponSpec}
        onClose={() => setSlotSpecModal(null)}
      />
    </div>
  );
}

export default ComparePage;
