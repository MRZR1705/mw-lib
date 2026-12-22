import { useEffect, useMemo, useState } from 'react';
import {
  Anchor,
  ArrowLeftRight,
  Crosshair,
  Plus,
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
import { CompareLoadoutColumn, type CompareSide } from '../components/compare/CompareLoadoutColumn';
import {
  CompareResultsSection,
  type CompareRow,
  type CompareTextRow,
} from '../components/compare/CompareResultsSection';
import { CompareSlotSpecModal } from '../components/compare/CompareSlotSpecModal';
import { CompareUnitSpecModal } from '../components/compare/CompareUnitSpecModal';
import { ShipPickerModal } from '../components/modals/ShipPickerModal';
import { WeaponDetailModal } from '../components/modals/WeaponDetailModal';
import { WeaponPickerModal } from '../components/modals/WeaponPickerModal';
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
  initialShipCId?: string;
  initialWeaponId?: string;
  initialWeaponBId?: string;
  initialWeaponCId?: string;
  initialWeaponCategory?: WeaponCategory;
  initialView?: 'stats' | 'loadout';
  onSyncState?: (state: {
    mode: 'ships' | 'weapons';
    shipAId: string;
    shipBId: string;
    shipCId?: string;
    weaponAId: string;
    weaponBId: string;
    weaponCId?: string;
    weaponCategory: WeaponCategory;
    view: 'stats' | 'loadout';
  }) => void;
}

export function ComparePage({
  statMode,
  initialMode = 'ships',
  initialShipId,
  initialShipBId,
  initialShipCId,
  initialWeaponId,
  initialWeaponBId,
  initialWeaponCId,
  initialWeaponCategory,
  initialView = 'stats',
  onSyncState,
}: ComparePageProps) {
  const { lang, t } = useLang();
  const [compareType, setCompareType] = useState<'ships' | 'weapons'>(initialMode);
  const [shipViewMode, setShipViewMode] = useState<'stats' | 'loadout'>(initialView);
  const [shipAId, setShipAId] = useState(initialShipId || SHIPS[0].id);
  const [shipBId, setShipBId] = useState(initialShipBId || SHIPS[1]?.id || SHIPS[0].id);
  const [shipCId, setShipCId] = useState<string | null>(
    initialShipCId && SHIPS.some((s) => s.id === initialShipCId) ? initialShipCId : null
  );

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
  const [weaponCId, setWeaponCId] = useState<string | null>(
    initialWeaponCId &&
      WEAPONS.some(
        (w) =>
          w.id === initialWeaponCId &&
          w.category === (initialWeaponCategory || initialWeaponObj.category)
      )
      ? initialWeaponCId
      : null
  );

  // Ship specialization state (mode=ships) with accordion (only 1 panel open at a time)
  const [shipSpecA, setShipSpecA] = useState<SpecializationSelection>(emptySpecializationSelection);
  const [shipSpecB, setShipSpecB] = useState<SpecializationSelection>(emptySpecializationSelection);
  const [shipSpecC, setShipSpecC] = useState<SpecializationSelection>(emptySpecializationSelection);
  const [activeUnitSpecModal, setActiveUnitSpecModal] = useState<CompareSide | null>(null);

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
  const [loadoutC, setLoadoutC] = useState<LoadoutSelection>(() => {
    const s = initialShipCId ? SHIPS.find((x) => x.id === initialShipCId) : null;
    return s ? getDefaultLoadout(s) : getDefaultLoadout(SHIPS[2] ?? SHIPS[0]);
  });
  const [slotSpecsA, setSlotSpecsA] = useState<Record<string, SpecializationSelection>>({});
  const [slotSpecsB, setSlotSpecsB] = useState<Record<string, SpecializationSelection>>({});
  const [slotSpecsC, setSlotSpecsC] = useState<Record<string, SpecializationSelection>>({});

  // Slot weapon picker & specialization modal state
  const [slotPicker, setSlotPicker] = useState<{ side: CompareSide; slot: WeaponSlot } | null>(null);
  const [slotSpecModal, setSlotSpecModal] = useState<{
    side: CompareSide;
    slot: WeaponSlot;
    weapon: Weapon;
  } | null>(null);
  const [inspectSlot, setInspectSlot] = useState<{
    side: CompareSide;
    slot: WeaponSlot;
    weapon: Weapon;
  } | null>(null);

  // Weapon compare state (mode=weapons)
  const [pickerTarget, setPickerTarget] = useState<
    'shipA' | 'shipB' | 'shipC' | 'weaponA' | 'weaponB' | 'weaponC' | null
  >(null);
  const [weaponSpecMapA, setWeaponSpecMapA] = useState<Record<string, SpecializationSelection>>({});
  const [weaponSpecMapB, setWeaponSpecMapB] = useState<Record<string, SpecializationSelection>>({});
  const [weaponSpecMapC, setWeaponSpecMapC] = useState<Record<string, SpecializationSelection>>({});
  const [savedBuilds, setSavedBuilds] = useState<SavedBuild[]>(() => getSavedBuilds());

  useEffect(() => {
    if (shipViewMode === 'loadout') {
      setSavedBuilds(getSavedBuilds());
    }
  }, [shipViewMode]);

  const shipA = useMemo(() => SHIPS.find((s) => s.id === shipAId) ?? SHIPS[0], [shipAId]);
  const shipB = useMemo(() => SHIPS.find((s) => s.id === shipBId) ?? SHIPS[1] ?? SHIPS[0], [shipBId]);
  const shipC = useMemo(
    () => (shipCId ? SHIPS.find((s) => s.id === shipCId) ?? null : null),
    [shipCId]
  );

  const selectShipA = (nextId: string) => {
    if (nextId === shipAId) return;
    const nextShip = SHIPS.find((s) => s.id === nextId);
    setShipAId(nextId);
    setShipSpecA(emptySpecializationSelection());
    setSlotSpecsA({});
    setActiveUnitSpecModal((prev) => (prev === 'A' ? null : prev));
    if (nextShip) setLoadoutA(getDefaultLoadout(nextShip));
  };

  const selectShipB = (nextId: string) => {
    if (nextId === shipBId) return;
    const nextShip = SHIPS.find((s) => s.id === nextId);
    setShipBId(nextId);
    setShipSpecB(emptySpecializationSelection());
    setSlotSpecsB({});
    setActiveUnitSpecModal((prev) => (prev === 'B' ? null : prev));
    if (nextShip) setLoadoutB(getDefaultLoadout(nextShip));
  };

  const selectShipC = (nextId: string) => {
    const nextShip = SHIPS.find((s) => s.id === nextId);
    setShipCId(nextId);
    setShipSpecC(emptySpecializationSelection());
    setSlotSpecsC({});
    setActiveUnitSpecModal((prev) => (prev === 'C' ? null : prev));
    if (nextShip) setLoadoutC(getDefaultLoadout(nextShip));
  };

  const handleAddThirdUnit = () => {
    if (compareType === 'ships') {
      const candidate =
        SHIPS.find((s) => s.id !== shipAId && s.id !== shipBId) ?? SHIPS[2] ?? SHIPS[0];
      selectShipC(candidate.id);
    } else {
      const candidate =
        sameCategoryWeapons.find((w) => w.id !== weaponAId && w.id !== weaponBId) ??
        sameCategoryWeapons[2] ??
        sameCategoryWeapons[0];
      if (candidate) setWeaponCId(candidate.id);
    }
  };

  const handleRemoveUnit = (side: CompareSide) => {
    if (!hasThird) return;
    if (compareType === 'ships') {
      if (side === 'A') {
        setShipAId(shipBId);
        setShipSpecA(shipSpecB);
        setLoadoutA(loadoutB);
        setSlotSpecsA(slotSpecsB);
        if (shipCId) {
          setShipBId(shipCId);
          setShipSpecB(shipSpecC);
          setLoadoutB(loadoutC);
          setSlotSpecsB(slotSpecsC);
        }
      } else if (side === 'B') {
        if (shipCId) {
          setShipBId(shipCId);
          setShipSpecB(shipSpecC);
          setLoadoutB(loadoutC);
          setSlotSpecsB(slotSpecsC);
        }
      }
      setShipCId(null);
      setShipSpecC(emptySpecializationSelection());
      setSlotSpecsC({});
    } else {
      if (side === 'A') {
        setWeaponAId(weaponBId);
        if (weaponCId) setWeaponBId(weaponCId);
      } else if (side === 'B') {
        if (weaponCId) setWeaponBId(weaponCId);
      }
      setWeaponCId(null);
    }

    setActiveUnitSpecModal((prev) => {
      if (!prev) return null;
      if (prev === side) return null;
      if (side === 'A') return prev === 'B' ? 'A' : prev === 'C' ? 'B' : null;
      if (side === 'B') return prev === 'C' ? 'B' : prev;
      return prev;
    });
    setSlotSpecModal((prev) => (prev && prev.side === side ? null : prev));
    setInspectSlot((prev) => (prev && prev.side === side ? null : prev));
  };

  useEffect(() => {
    onSyncState?.({
      mode: compareType,
      shipAId,
      shipBId,
      shipCId: shipCId || undefined,
      weaponAId,
      weaponBId,
      weaponCId: weaponCId || undefined,
      weaponCategory,
      view: shipViewMode,
    });
  }, [compareType, shipAId, shipBId, shipCId, weaponAId, weaponBId, weaponCId, weaponCategory, shipViewMode]);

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
    if (initialShipBId && initialShipBId !== shipBId) {
      const nextShip = SHIPS.find((s) => s.id === initialShipBId);
      setShipBId(initialShipBId);
      setShipSpecB(emptySpecializationSelection());
      setSlotSpecsB({});
      if (nextShip) setLoadoutB(getDefaultLoadout(nextShip));
    }
  }, [initialShipBId]);

  useEffect(() => {
    if (initialShipCId) {
      if (SHIPS.some((s) => s.id === initialShipCId) && initialShipCId !== shipCId) {
        const nextShip = SHIPS.find((s) => s.id === initialShipCId);
        setShipCId(initialShipCId);
        setShipSpecC(emptySpecializationSelection());
        setSlotSpecsC({});
        if (nextShip) setLoadoutC(getDefaultLoadout(nextShip));
      }
    }
  }, [initialShipCId]);

  useEffect(() => {
    if (initialWeaponId) {
      const found = WEAPONS.find((w) => w.id === initialWeaponId);
      if (found) {
        setWeaponCategory(found.category);
        setWeaponAId(found.id);
        setWeaponBId((prevB) => {
          if (
            initialWeaponBId &&
            WEAPONS.some((w) => w.id === initialWeaponBId && w.category === found.category)
          ) {
            return initialWeaponBId;
          }
          const validPrev = WEAPONS.some((w) => w.id === prevB && w.category === found.category);
          if (validPrev) return prevB;
          const peer = WEAPONS.find((w) => w.category === found.category && w.id !== found.id);
          return peer?.id ?? found.id;
        });
        if (
          initialWeaponCId &&
          WEAPONS.some((w) => w.id === initialWeaponCId && w.category === found.category)
        ) {
          setWeaponCId(initialWeaponCId);
        }
      }
    }
  }, [initialWeaponId, initialWeaponBId, initialWeaponCId]);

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

  const openPicker = (
    target: 'shipA' | 'shipB' | 'shipC' | 'weaponA' | 'weaponB' | 'weaponC'
  ) => {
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

  const openSlotPicker = (side: CompareSide, slot: WeaponSlot) => {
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

  const handleSlotWeaponChange = (side: CompareSide, slotId: string, weaponId: string) => {
    if (side === 'A') {
      setLoadoutA((prev) => ({ ...prev, [slotId]: weaponId }));
      setSlotSpecsA((prev) => {
        const next = { ...prev };
        delete next[slotId];
        return next;
      });
    } else if (side === 'B') {
      setLoadoutB((prev) => ({ ...prev, [slotId]: weaponId }));
      setSlotSpecsB((prev) => {
        const next = { ...prev };
        delete next[slotId];
        return next;
      });
    } else {
      setLoadoutC((prev) => ({ ...prev, [slotId]: weaponId }));
      setSlotSpecsC((prev) => {
        const next = { ...prev };
        delete next[slotId];
        return next;
      });
    }
  };

  const handleResetLoadout = (side: CompareSide) => {
    if (side === 'A') {
      setLoadoutA(getDefaultLoadout(shipA));
      setSlotSpecsA({});
    } else if (side === 'B') {
      setLoadoutB(getDefaultLoadout(shipB));
      setSlotSpecsB({});
    } else if (shipC) {
      setLoadoutC(getDefaultLoadout(shipC));
      setSlotSpecsC({});
    }
  };

  const handleLoadBuild = (side: CompareSide, build: SavedBuild) => {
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
    } else if (side === 'B') {
      setShipBId(targetShip.id);
      setLoadoutB(mergedSlots);
      setShipSpecB(decodedShipSpec);
      setSlotSpecsB(decodedWeaponSpecs);
    } else {
      setShipCId(targetShip.id);
      setLoadoutC(mergedSlots);
      setShipSpecC(decodedShipSpec);
      setSlotSpecsC(decodedWeaponSpecs);
    }
  };

  const handleCategoryChange = (cat: WeaponCategory) => {
    setWeaponCategory(cat);
    setActiveUnitSpecModal(null);
    const list = WEAPONS.filter((w) => w.category === cat);
    if (list.length > 0) {
      setWeaponAId(list[0].id);
      setWeaponBId(list[1]?.id ?? list[0].id);
      setWeaponCId((prev) => (prev ? (list[2]?.id ?? list[0].id) : null));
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
  const weaponC = useMemo(
    () => (weaponCId ? sameCategoryWeapons.find((w) => w.id === weaponCId) ?? null : null),
    [sameCategoryWeapons, weaponCId]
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
  const shipSpecDefC = useMemo(
    () => (shipC ? findShipSpecialization(shipC.id, shipC.name, shipC.shipClass) : null),
    [shipC]
  );
  const shipSpecBonusesA = useMemo(
    () => computeSpecBonuses(shipSpecDefA, shipSpecA),
    [shipSpecDefA, shipSpecA]
  );
  const shipSpecBonusesB = useMemo(
    () => computeSpecBonuses(shipSpecDefB, shipSpecB),
    [shipSpecDefB, shipSpecB]
  );
  const shipSpecBonusesC = useMemo(
    () => (shipC ? computeSpecBonuses(shipSpecDefC, shipSpecC) : {}),
    [shipC, shipSpecDefC, shipSpecC]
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
  const weaponSpecDefC = useMemo(
    () =>
      isMissileCompare && weaponC
        ? findWeaponSpecialization(weaponC.id, weaponC.name, weaponC.category)
        : null,
    [isMissileCompare, weaponC]
  );

  const weaponSpecA = useMemo(
    () => weaponSpecMapA[weaponA.id] ?? emptySpecializationSelection(),
    [weaponSpecMapA, weaponA.id]
  );
  const weaponSpecB = useMemo(
    () => weaponSpecMapB[weaponB.id] ?? emptySpecializationSelection(),
    [weaponSpecMapB, weaponB.id]
  );
  const weaponSpecC = useMemo(
    () => (weaponC ? weaponSpecMapC[weaponC.id] ?? emptySpecializationSelection() : emptySpecializationSelection()),
    [weaponSpecMapC, weaponC]
  );

  const weaponSpecBonusesA = useMemo(
    () => (isMissileCompare ? computeSpecBonuses(weaponSpecDefA, weaponSpecA) : {}),
    [isMissileCompare, weaponSpecDefA, weaponSpecA]
  );
  const weaponSpecBonusesB = useMemo(
    () => (isMissileCompare ? computeSpecBonuses(weaponSpecDefB, weaponSpecB) : {}),
    [isMissileCompare, weaponSpecDefB, weaponSpecB]
  );
  const weaponSpecBonusesC = useMemo(
    () => (isMissileCompare && weaponC ? computeSpecBonuses(weaponSpecDefC, weaponSpecC) : {}),
    [isMissileCompare, weaponC, weaponSpecDefC, weaponSpecC]
  );

  const setWeaponSpecA = (next: SpecializationSelection) => {
    setWeaponSpecMapA((prev) => ({ ...prev, [weaponA.id]: next }));
  };
  const setWeaponSpecB = (next: SpecializationSelection) => {
    setWeaponSpecMapB((prev) => ({ ...prev, [weaponB.id]: next }));
  };
  const setWeaponSpecC = (next: SpecializationSelection) => {
    if (!weaponC) return;
    setWeaponSpecMapC((prev) => ({ ...prev, [weaponC.id]: next }));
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
  const shipLoadoutSumC = useMemo(
    () => (shipC ? calculateLoadoutSummary(shipC, loadoutC, statMode, false, slotSpecsC) : null),
    [shipC, loadoutC, statMode, slotSpecsC]
  );

  // Compute Ship Comparison Data (Full in-game specs + optional + Loadout firepower)
  const shipComparison = useMemo(() => {
    const isLoadoutView = shipViewMode === 'loadout';
    const stA = applyShipSpecialization(shipA.stats[statMode], shipSpecBonusesA, shipA.stats.base);
    const stB = applyShipSpecialization(shipB.stats[statMode], shipSpecBonusesB, shipB.stats.base);
    const stC = shipC
      ? applyShipSpecialization(shipC.stats[statMode], shipSpecBonusesC, shipC.stats.base)
      : null;

    const maxHp = Math.max(...SHIPS.map((s) => s.stats[statMode].hp), stA.hp, stB.hp, stC?.hp ?? 0, 1);
    const maxSpeed = Math.max(
      ...SHIPS.map((s) => s.stats[statMode].speed),
      stA.speed,
      stB.speed,
      stC?.speed ?? 0,
      1
    );
    const maxRadar = Math.max(
      ...SHIPS.map((s) => s.stats[statMode].radarRange),
      stA.radarRange,
      stB.radarRange,
      stC?.radarRange ?? 0,
      1
    );
    const maxManeuver = Math.max(
      ...SHIPS.map((s) => s.stats[statMode].maneuverability),
      stA.maneuverability,
      stB.maneuverability,
      stC?.maneuverability ?? 0,
      1
    );
    const maxStealth = Math.max(
      ...SHIPS.map((s) => s.stats[statMode].stealth),
      stA.stealth,
      stB.stealth,
      stC?.stealth ?? 0,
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
            shipLoadoutSumC?.totalDpm ?? 0,
            1
          );
          const maxBurst = Math.max(
            ...allShipSummaries.map((x) => x.totalBurstDamage),
            shipLoadoutSumA.totalBurstDamage,
            shipLoadoutSumB.totalBurstDamage,
            shipLoadoutSumC?.totalBurstDamage ?? 0,
            1
          );
          const maxAa = Math.max(
            ...allShipSummaries.map((x) => x.antiAirDpm),
            shipLoadoutSumA.antiAirDpm,
            shipLoadoutSumB.antiAirDpm,
            shipLoadoutSumC?.antiAirDpm ?? 0,
            1
          );
          return [
            {
              metric: 'HP',
              A: Math.round((stA.hp / maxHp) * 100),
              B: Math.round((stB.hp / maxHp) * 100),
              C: stC ? Math.round((stC.hp / maxHp) * 100) : undefined,
            },
            {
              metric: t.compare.radarSpeed,
              A: Math.round((stA.speed / maxSpeed) * 100),
              B: Math.round((stB.speed / maxSpeed) * 100),
              C: stC ? Math.round((stC.speed / maxSpeed) * 100) : undefined,
            },
            {
              metric: 'DPM',
              A: Math.round((shipLoadoutSumA.totalDpm / maxDpm) * 100),
              B: Math.round((shipLoadoutSumB.totalDpm / maxDpm) * 100),
              C: shipLoadoutSumC ? Math.round((shipLoadoutSumC.totalDpm / maxDpm) * 100) : undefined,
            },
            {
              metric: 'Burst',
              A: Math.round((shipLoadoutSumA.totalBurstDamage / maxBurst) * 100),
              B: Math.round((shipLoadoutSumB.totalBurstDamage / maxBurst) * 100),
              C: shipLoadoutSumC
                ? Math.round((shipLoadoutSumC.totalBurstDamage / maxBurst) * 100)
                : undefined,
            },
            {
              metric: 'AA',
              A: Math.round((shipLoadoutSumA.antiAirDpm / maxAa) * 100),
              B: Math.round((shipLoadoutSumB.antiAirDpm / maxAa) * 100),
              C: shipLoadoutSumC ? Math.round((shipLoadoutSumC.antiAirDpm / maxAa) * 100) : undefined,
            },
            {
              metric: t.compare.radarRadar,
              A: Math.round((stA.radarRange / maxRadar) * 100),
              B: Math.round((stB.radarRange / maxRadar) * 100),
              C: stC ? Math.round((stC.radarRange / maxRadar) * 100) : undefined,
            },
          ];
        })()
      : [
          {
            metric: 'HP',
            A: Math.round((stA.hp / maxHp) * 100),
            B: Math.round((stB.hp / maxHp) * 100),
            C: stC ? Math.round((stC.hp / maxHp) * 100) : undefined,
          },
          {
            metric: t.compare.radarSpeed,
            A: Math.round((stA.speed / maxSpeed) * 100),
            B: Math.round((stB.speed / maxSpeed) * 100),
            C: stC ? Math.round((stC.speed / maxSpeed) * 100) : undefined,
          },
          {
            metric: t.compare.radarManeuver,
            A: Math.round((stA.maneuverability / maxManeuver) * 100),
            B: Math.round((stB.maneuverability / maxManeuver) * 100),
            C: stC ? Math.round((stC.maneuverability / maxManeuver) * 100) : undefined,
          },
          {
            metric: t.compare.radarRadar,
            A: Math.round((stA.radarRange / maxRadar) * 100),
            B: Math.round((stB.radarRange / maxRadar) * 100),
            C: stC ? Math.round((stC.radarRange / maxRadar) * 100) : undefined,
          },
          {
            metric: t.compare.radarStealth,
            A: Math.round((stA.stealth / maxStealth) * 100),
            B: Math.round((stB.stealth / maxStealth) * 100),
            C: stC ? Math.round((stC.stealth / maxStealth) * 100) : undefined,
          },
        ];

    const rows: CompareRow[] = [
      { label: t.stats.hp, a: stA.hp, b: stB.hp, c: stC?.hp, unit: '', lowerIsBetter: false },
      { label: t.stats.topSpeed, a: stA.speed, b: stB.speed, c: stC?.speed, unit: ' kts', decimals: 2, lowerIsBetter: false },
      { label: t.stats.maneuverability, a: stA.maneuverability, b: stB.maneuverability, c: stC?.maneuverability, unit: '', decimals: 1, lowerIsBetter: false },
    ];

    if (isLoadoutView) {
      rows.push(
        {
          label: t.builder.totalBurstDamage,
          a: shipLoadoutSumA.totalBurstDamage,
          b: shipLoadoutSumB.totalBurstDamage,
          c: shipLoadoutSumC?.totalBurstDamage,
          unit: '',
          lowerIsBetter: false,
        },
        {
          label: t.builder.sustainedDpm,
          a: shipLoadoutSumA.totalDpm,
          b: shipLoadoutSumB.totalDpm,
          c: shipLoadoutSumC?.totalDpm,
          unit: '',
          lowerIsBetter: false,
        },
        {
          label: t.builder.airDefenseDpm,
          a: shipLoadoutSumA.antiAirDpm,
          b: shipLoadoutSumB.antiAirDpm,
          c: shipLoadoutSumC?.antiAirDpm,
          unit: '',
          lowerIsBetter: false,
        }
      );
    }

    rows.push({
      label: t.stats.radarRange,
      a: stA.radarRange,
      b: stB.radarRange,
      c: stC?.radarRange,
      unit: ' km',
      decimals: 2,
      lowerIsBetter: false,
    });

    if (
      stA.surfaceVisibility !== undefined ||
      stB.surfaceVisibility !== undefined ||
      stC?.surfaceVisibility !== undefined
    ) {
      rows.push({
        label: t.stats.surfaceVisibility,
        a: stA.surfaceVisibility ?? 0,
        b: stB.surfaceVisibility ?? 0,
        c: stC ? (stC.surfaceVisibility ?? 0) : undefined,
        unit: ' km',
        decimals: 2,
        lowerIsBetter: true,
      });
    }
    if (
      stA.aerialVisibility !== undefined ||
      stB.aerialVisibility !== undefined ||
      stC?.aerialVisibility !== undefined
    ) {
      rows.push({
        label: t.stats.aerialVisibility,
        a: stA.aerialVisibility ?? 0,
        b: stB.aerialVisibility ?? 0,
        c: stC ? (stC.aerialVisibility ?? 0) : undefined,
        unit: ' km',
        decimals: 2,
        lowerIsBetter: true,
      });
    }
    rows.push({
      label: t.stats.underwaterSonar,
      a: stA.underwaterVisibility ?? stA.sonarRange,
      b: stB.underwaterVisibility ?? stB.sonarRange,
      c: stC ? (stC.underwaterVisibility ?? stC.sonarRange) : undefined,
      unit: ' km',
      decimals: 2,
      lowerIsBetter: true,
    });
    if (stA.reconData !== undefined || stB.reconData !== undefined || stC?.reconData !== undefined) {
      rows.push({
        label: t.stats.reconData,
        a: stA.reconData ?? 0,
        b: stB.reconData ?? 0,
        c: stC ? (stC.reconData ?? 0) : undefined,
        unit: ` ${t.common.sec}`,
        decimals: 1,
        lowerIsBetter: false,
      });
    }
    if (
      stA.movementPenalty !== undefined ||
      stB.movementPenalty !== undefined ||
      stC?.movementPenalty !== undefined
    ) {
      rows.push({
        label: t.stats.movementPenalty,
        a: stA.movementPenalty ?? 0,
        b: stB.movementPenalty ?? 0,
        c: stC ? (stC.movementPenalty ?? 0) : undefined,
        unit: '%',
        decimals: 1,
        lowerIsBetter: true,
      });
    }
    rows.push({
      label: t.compare.stealthRating,
      a: stA.stealth,
      b: stB.stealth,
      c: stC?.stealth,
      unit: '',
      lowerIsBetter: false,
    });

    if (
      (stA.oxygenCapacity ?? 0) > 0 ||
      (stB.oxygenCapacity ?? 0) > 0 ||
      (stC?.oxygenCapacity ?? 0) > 0
    ) {
      rows.push({
        label: t.compare.oxygenCapacity,
        a: stA.oxygenCapacity ?? 0,
        b: stB.oxygenCapacity ?? 0,
        c: stC ? (stC.oxygenCapacity ?? 0) : undefined,
        unit: '',
        lowerIsBetter: false,
      });
    }
    if (
      (stA.carrierDeckResources ?? 0) > 0 ||
      (stB.carrierDeckResources ?? 0) > 0 ||
      (stC?.carrierDeckResources ?? 0) > 0
    ) {
      rows.push({
        label: t.compare.carrierDeckResources,
        a: stA.carrierDeckResources ?? 0,
        b: stB.carrierDeckResources ?? 0,
        c: stC ? (stC.carrierDeckResources ?? 0) : undefined,
        unit: '',
        lowerIsBetter: false,
      });
    }

    const cA = stA.consumables;
    const cB = stB.consumables;
    const cC = stC?.consumables;
    if (cA || cB || cC) {
      const consumableRows: Array<[string, number, number, number]> = [
        [t.stats.repairKit, cA?.damageControl ?? 0, cB?.damageControl ?? 0, cC?.damageControl ?? 0],
        [t.stats.missileDecoy, cA?.countermeasures ?? 0, cB?.countermeasures ?? 0, cC?.countermeasures ?? 0],
        [t.stats.ammoReserve, cA?.ammoReserve ?? 0, cB?.ammoReserve ?? 0, cC?.ammoReserve ?? 0],
        [t.compare.smokeScreen, cA?.smoke ?? 0, cB?.smoke ?? 0, cC?.smoke ?? 0],
        [t.compare.engineBoost, cA?.engineBoost ?? 0, cB?.engineBoost ?? 0, cC?.engineBoost ?? 0],
        [t.stats.electronicWarfare, cA?.electronicWarfare ?? 0, cB?.electronicWarfare ?? 0, cC?.electronicWarfare ?? 0],
        [t.compare.torpedoCountermeasures, cA?.torpedoCountermeasures ?? 0, cB?.torpedoCountermeasures ?? 0, cC?.torpedoCountermeasures ?? 0],
      ];
      for (const [lbl, va, vb, vc] of consumableRows) {
        if (va > 0 || vb > 0 || (stC && vc > 0)) {
          rows.push({
            label: lbl,
            a: va,
            b: vb,
            c: stC ? vc : undefined,
            unit: '',
            lowerIsBetter: false,
          });
        }
      }
    }

    return { radarData, rows, textRows: [] as CompareTextRow[] };
  }, [
    shipA,
    shipB,
    shipC,
    statMode,
    shipViewMode,
    shipSpecBonusesA,
    shipSpecBonusesB,
    shipSpecBonusesC,
    shipLoadoutSumA,
    shipLoadoutSumB,
    shipLoadoutSumC,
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
    const stC = weaponC
      ? isMissileCompare
        ? applyWeaponSpecialization(weaponC.stats[statMode], weaponSpecBonusesC, weaponC.stats.base)
        : weaponC.stats[statMode]
      : null;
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
        C: stC ? Math.round((stC.burstDamage / maxBurst) * 100) : undefined,
      },
      {
        metric: 'DPM',
        A: Math.round((stA.dpm / maxDpm) * 100),
        B: Math.round((stB.dpm / maxDpm) * 100),
        C: stC ? Math.round((stC.dpm / maxDpm) * 100) : undefined,
      },
      {
        metric: t.compare.radarRange,
        A: Math.round((stA.range / maxRange) * 100),
        B: Math.round((stB.range / maxRange) * 100),
        C: stC ? Math.round((stC.range / maxRange) * 100) : undefined,
      },
      {
        metric: t.compare.radarVelocity,
        A: Math.round((stA.projectileSpeed / maxVel) * 100),
        B: Math.round((stB.projectileSpeed / maxVel) * 100),
        C: stC ? Math.round((stC.projectileSpeed / maxVel) * 100) : undefined,
      },
      {
        metric: t.compare.radarCycleSpeed,
        A: Math.round((minReload / Math.max(stA.reload, 0.1)) * 100),
        B: Math.round((minReload / Math.max(stB.reload, 0.1)) * 100),
        C: stC ? Math.round((minReload / Math.max(stC.reload, 0.1)) * 100) : undefined,
      },
    ];

    const rows: CompareRow[] = [
      { label: t.stats.damagePerHit, a: stA.damage, b: stB.damage, c: stC?.damage, unit: '', lowerIsBetter: false },
      { label: t.stats.burstDamage, a: stA.burstDamage, b: stB.burstDamage, c: stC?.burstDamage, unit: '', lowerIsBetter: false },
      { label: t.stats.sustainedDpm, a: stA.dpm, b: stB.dpm, c: stC?.dpm, unit: '', lowerIsBetter: false },
      { label: t.stats.reloadTime, a: stA.reload, b: stB.reload, c: stC?.reload, unit: ` ${t.common.sec}`, decimals: 2, lowerIsBetter: true },
      { label: t.stats.effectiveRange, a: stA.range, b: stB.range, c: stC?.range, unit: ' km', decimals: 2, lowerIsBetter: false },
      { label: t.stats.maxProjectileSpeed, a: stA.projectileSpeed, b: stB.projectileSpeed, c: stC?.projectileSpeed, unit: ' kts', lowerIsBetter: false },
      ...((stA.projectileStartSpeed ?? 0) > 0 ||
      (stB.projectileStartSpeed ?? 0) > 0 ||
      (stC?.projectileStartSpeed ?? 0) > 0
        ? [
            {
              label: t.stats.initialLaunchSpeed,
              a: stA.projectileStartSpeed ?? 0,
              b: stB.projectileStartSpeed ?? 0,
              c: stC ? (stC.projectileStartSpeed ?? 0) : undefined,
              unit: ' kts',
              lowerIsBetter: false,
            },
          ]
        : []),
      {
        label: t.stats.projectilesPerSalvo,
        a: stA.projectilesPerSalvo,
        b: stB.projectilesPerSalvo,
        c: stC?.projectilesPerSalvo,
        unit: 'x',
        lowerIsBetter: false,
      },
    ];

    const optionalRows: Array<{
      label: string;
      a?: number;
      b?: number;
      c?: number;
      unit: string;
      decimals?: number;
      lowerIsBetter: boolean;
    }> = [
      { label: t.stats.totalPotentialDamage, a: stA.totalDamage, b: stB.totalDamage, c: stC?.totalDamage, unit: '', lowerIsBetter: false },
      { label: t.stats.acceleration, a: stA.projectileAcceleration, b: stB.projectileAcceleration, c: stC?.projectileAcceleration, unit: '', lowerIsBetter: false },
      { label: t.stats.projectileHp, a: stA.projectileHealth, b: stB.projectileHealth, c: stC?.projectileHealth, unit: '', lowerIsBetter: false },
      { label: t.stats.lockOnTime, a: stA.lockTime, b: stB.lockTime, c: stC?.lockTime, unit: ` ${t.common.sec}`, decimals: 2, lowerIsBetter: true },
      { label: t.stats.ammoReserve, a: stA.ammoCount, b: stB.ammoCount, c: stC?.ammoCount, unit: '', lowerIsBetter: false },
      { label: t.stats.clipSize, a: stA.clipSize, b: stB.clipSize, c: stC?.clipSize, unit: '', lowerIsBetter: false },
      { label: t.stats.minFiringRange, a: stA.minRange, b: stB.minRange, c: stC?.minRange, unit: ' km', decimals: 2, lowerIsBetter: true },
      { label: t.stats.aoeSplashDamage, a: stA.aoeDamage, b: stB.aoeDamage, c: stC?.aoeDamage, unit: '', lowerIsBetter: false },
      { label: t.stats.criticalChance, a: stA.criticalChance, b: stB.criticalChance, c: stC?.criticalChance, unit: '%', decimals: 1, lowerIsBetter: false },
      { label: t.stats.fireRate, a: stA.fireRate, b: stB.fireRate, c: stC?.fireRate, unit: '', decimals: 1, lowerIsBetter: false },
      { label: t.stats.accuracy, a: stA.accuracy, b: stB.accuracy, c: stC?.accuracy, unit: '', decimals: 2, lowerIsBetter: false },
      { label: t.stats.recoil, a: stA.recoil, b: stB.recoil, c: stC?.recoil, unit: '', decimals: 2, lowerIsBetter: true },
      { label: t.stats.projectileSpread, a: stA.projectileSpread, b: stB.projectileSpread, c: stC?.projectileSpread, unit: '', decimals: 2, lowerIsBetter: true },
      { label: t.stats.delayBetweenShots, a: stA.launchDelay, b: stB.launchDelay, c: stC?.launchDelay, unit: ` ${t.common.sec}`, decimals: 2, lowerIsBetter: true },
      { label: t.stats.delayBeforeFiring, a: stA.prepDelay, b: stB.prepDelay, c: stC?.prepDelay, unit: ` ${t.common.sec}`, decimals: 2, lowerIsBetter: true },
      { label: t.stats.unitHp, a: stA.unitHp, b: stB.unitHp, c: stC?.unitHp, unit: '', lowerIsBetter: false },
      { label: t.stats.afterburnerSpeed, a: stA.afterburnerSpeed, b: stB.afterburnerSpeed, c: stC?.afterburnerSpeed, unit: ' kts', lowerIsBetter: false },
      { label: t.stats.maneuvering, a: stA.maneuverability, b: stB.maneuverability, c: stC?.maneuverability, unit: '', decimals: 1, lowerIsBetter: false },
      { label: t.stats.squadronSize, a: stA.squadronSize, b: stB.squadronSize, c: stC?.squadronSize, unit: '', lowerIsBetter: false },
      { label: t.stats.aviationReserve, a: stA.aviationReserve, b: stB.aviationReserve, c: stC?.aviationReserve, unit: '', lowerIsBetter: false },
    ];

    for (const r of optionalRows) {
      if ((r.a ?? 0) > 0 || (r.b ?? 0) > 0 || (stC && (r.c ?? 0) > 0)) {
        rows.push({
          label: r.label,
          a: r.a ?? 0,
          b: r.b ?? 0,
          c: stC ? (r.c ?? 0) : undefined,
          unit: r.unit,
          decimals: r.decimals,
          lowerIsBetter: r.lowerIsBetter,
        });
      }
    }

    const textRows: CompareTextRow[] = [];
    if (stA.guided !== undefined || stB.guided !== undefined || stC?.guided !== undefined) {
      textRows.push({
        label: t.modals.guidance,
        a: stA.guided ? t.common.yes : t.common.no,
        b: stB.guided ? t.common.yes : t.common.no,
        c: stC ? (stC.guided ? t.common.yes : t.common.no) : undefined,
      });
    }
    if (
      stA.susceptibleToCountermeasures !== undefined ||
      stB.susceptibleToCountermeasures !== undefined ||
      stC?.susceptibleToCountermeasures !== undefined
    ) {
      textRows.push({
        label: t.modals.flareBait,
        a: stA.susceptibleToCountermeasures ? t.common.yes : t.common.immune,
        b: stB.susceptibleToCountermeasures ? t.common.yes : t.common.immune,
        c: stC ? (stC.susceptibleToCountermeasures ? t.common.yes : t.common.immune) : undefined,
      });
    }
    if (stA.ricochet !== undefined || stB.ricochet !== undefined || stC?.ricochet !== undefined) {
      textRows.push({
        label: t.stats.canRicochet,
        a: stA.ricochet ? t.common.yes : t.common.no,
        b: stB.ricochet ? t.common.yes : t.common.no,
        c: stC ? (stC.ricochet ? t.common.yes : t.common.no) : undefined,
      });
    }

    return { radarData, rows, textRows };
  }, [
    weaponA,
    weaponB,
    weaponC,
    sameCategoryWeapons,
    statMode,
    isMissileCompare,
    weaponSpecBonusesA,
    weaponSpecBonusesB,
    weaponSpecBonusesC,
    t,
  ]);

  const hasThird = compareType === 'ships' ? Boolean(shipC) : Boolean(weaponC);
  const activeRadar = compareType === 'ships' ? shipComparison.radarData : weaponComparison.radarData;
  const activeRows = compareType === 'ships' ? shipComparison.rows : weaponComparison.rows;
  const activeTextRows = compareType === 'ships' ? shipComparison.textRows : weaponComparison.textRows;
  const labelA = compareType === 'ships' ? shipA.name : weaponA.name;
  const labelB = compareType === 'ships' ? shipB.name : weaponB.name;
  const labelC = compareType === 'ships' ? shipC?.name : weaponC?.name;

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
      setActiveUnitSpecModal((prev) => (prev === 'A' ? 'B' : prev === 'B' ? 'A' : prev));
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
        : slotSpecModal.side === 'B'
          ? slotSpecsB[slotSpecModal.slot.id]
          : slotSpecsC[slotSpecModal.slot.id]) ?? emptySpecializationSelection()
    : emptySpecializationSelection();

  const updateModalWeaponSpec = (next: SpecializationSelection) => {
    if (!slotSpecModal) return;
    if (slotSpecModal.side === 'A') {
      setSlotSpecsA((prev) => ({ ...prev, [slotSpecModal.slot.id]: next }));
    } else if (slotSpecModal.side === 'B') {
      setSlotSpecsB((prev) => ({ ...prev, [slotSpecModal.slot.id]: next }));
    } else {
      setSlotSpecsC((prev) => ({ ...prev, [slotSpecModal.slot.id]: next }));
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
                onClick={() => {
                  setCompareType('ships');
                  setActiveUnitSpecModal(null);
                }}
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
                onClick={() => {
                  setCompareType('weapons');
                  setActiveUnitSpecModal(null);
                }}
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

            {!hasThird && (
              <button
                type="button"
                onClick={handleAddThirdUnit}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-dashed border-cobalt-border bg-cobalt-soft/50 px-3.5 text-[13px] font-medium text-cobalt hover:bg-cobalt-soft transition-colors duration-150 cursor-pointer"
              >
                <Plus className="size-4" strokeWidth={1.75} />
                {t.compare.addThird}
              </button>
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

        {/* Unit A, Unit B (& optional Unit C) Selector Plates */}
        <div
          className={`grid grid-cols-1 gap-4 ${
            hasThird ? 'md:grid-cols-3' : 'md:grid-cols-2'
          }`}
        >
          {/* Unit A */}
          <div className="bridge-panel rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 min-h-[24px]">
              <span className="inline-flex items-center gap-2 text-xs font-medium text-ink">
                <span aria-hidden="true" className="size-2 rounded-full bg-cobalt-solid" />
                {t.compare.unitA}
              </span>
              <div className="flex items-center gap-2">
                {compareType === 'ships' ? (
                  <RarityBadge rarity={shipA.rarity} />
                ) : (
                  <>
                    <CategoryBadge category={weaponA.category} />
                    <RarityBadge rarity={weaponA.rarity} />
                  </>
                )}
                {hasThird && (
                  <button
                    type="button"
                    onClick={() => handleRemoveUnit('A')}
                    aria-label={formatMessage(t.compare.removeUnit, { side: 'A' })}
                    title={formatMessage(t.compare.removeUnit, { side: 'A' })}
                    className="inline-flex size-6 items-center justify-center rounded-md border border-line bg-canvas text-ink-3 hover:bg-neg/10 hover:border-neg/30 hover:text-neg transition-colors cursor-pointer"
                  >
                    <X className="size-3.5" strokeWidth={1.6} />
                  </button>
                )}
              </div>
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
                onClick={() => setActiveUnitSpecModal('A')}
                className={`w-full flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition-colors duration-150 cursor-pointer ${
                  shipSpecA.skills.length > 0
                    ? 'bg-cobalt-soft text-cobalt border-cobalt-border font-medium'
                    : 'bg-canvas text-ink-2 border-line hover:bg-raised hover:text-ink'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <Sliders className="size-3.5 shrink-0" strokeWidth={1.5} />
                  <span className="truncate">{t.builder.shipSkills}</span>
                  {isEliteActive(shipSpecDefA, shipSpecA) && (
                    <span className="font-mono-stat text-[11px] text-cobalt shrink-0">
                      · {t.common.elite}
                    </span>
                  )}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono-stat text-[11px] leading-none shrink-0 ${
                    shipSpecA.skills.length > 0
                      ? 'bg-cobalt-solid text-white'
                      : 'bg-raised text-ink-3'
                  }`}
                >
                  {shipSpecA.skills.length}/{getMaxActiveSkills(shipSpecDefA)}
                </span>
              </button>
            )}

            {isMissileCompare && weaponSpecDefA && (
              <button
                type="button"
                onClick={() => setActiveUnitSpecModal('A')}
                className={`w-full flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition-colors duration-150 cursor-pointer ${
                  weaponSpecA.skills.length > 0
                    ? 'bg-cobalt-soft text-cobalt border-cobalt-border font-medium'
                    : 'bg-canvas text-ink-2 border-line hover:bg-raised hover:text-ink'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <Sliders className="size-3.5 shrink-0" strokeWidth={1.5} />
                  <span className="truncate">{t.builder.shipSkills}</span>
                  {isEliteActive(weaponSpecDefA, weaponSpecA) && (
                    <span className="font-mono-stat text-[11px] text-cobalt shrink-0">
                      · {t.common.elite}
                    </span>
                  )}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono-stat text-[11px] leading-none shrink-0 ${
                    weaponSpecA.skills.length > 0
                      ? 'bg-cobalt-solid text-white'
                      : 'bg-raised text-ink-3'
                  }`}
                >
                  {weaponSpecA.skills.length}/{getMaxActiveSkills(weaponSpecDefA)}
                </span>
              </button>
            )}
          </div>

          {/* Unit B */}
          <div className="bridge-panel rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 min-h-[24px]">
              <span className="inline-flex items-center gap-2 text-xs font-medium text-ink">
                <span aria-hidden="true" className="size-2 rounded-full bg-ink-2" />
                {t.compare.unitB}
              </span>
              <div className="flex items-center gap-2">
                {compareType === 'ships' ? (
                  <RarityBadge rarity={shipB.rarity} />
                ) : (
                  <>
                    <CategoryBadge category={weaponB.category} />
                    <RarityBadge rarity={weaponB.rarity} />
                  </>
                )}
                {hasThird && (
                  <button
                    type="button"
                    onClick={() => handleRemoveUnit('B')}
                    aria-label={formatMessage(t.compare.removeUnit, { side: 'B' })}
                    title={formatMessage(t.compare.removeUnit, { side: 'B' })}
                    className="inline-flex size-6 items-center justify-center rounded-md border border-line bg-canvas text-ink-3 hover:bg-neg/10 hover:border-neg/30 hover:text-neg transition-colors cursor-pointer"
                  >
                    <X className="size-3.5" strokeWidth={1.6} />
                  </button>
                )}
              </div>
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
                onClick={() => setActiveUnitSpecModal('B')}
                className={`w-full flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition-colors duration-150 cursor-pointer ${
                  shipSpecB.skills.length > 0
                    ? 'bg-raised text-ink border-line-strong font-medium'
                    : 'bg-canvas text-ink-2 border-line hover:bg-raised hover:text-ink'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <Sliders className="size-3.5 shrink-0" strokeWidth={1.5} />
                  <span className="truncate">{t.builder.shipSkills}</span>
                  {isEliteActive(shipSpecDefB, shipSpecB) && (
                    <span className="font-mono-stat text-[11px] text-cobalt shrink-0">
                      · {t.common.elite}
                    </span>
                  )}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono-stat text-[11px] leading-none shrink-0 ${
                    shipSpecB.skills.length > 0
                      ? 'bg-ink text-surface'
                      : 'bg-raised text-ink-3'
                  }`}
                >
                  {shipSpecB.skills.length}/{getMaxActiveSkills(shipSpecDefB)}
                </span>
              </button>
            )}

            {isMissileCompare && weaponSpecDefB && (
              <button
                type="button"
                onClick={() => setActiveUnitSpecModal('B')}
                className={`w-full flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition-colors duration-150 cursor-pointer ${
                  weaponSpecB.skills.length > 0
                    ? 'bg-raised text-ink border-line-strong font-medium'
                    : 'bg-canvas text-ink-2 border-line hover:bg-raised hover:text-ink'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <Sliders className="size-3.5 shrink-0" strokeWidth={1.5} />
                  <span className="truncate">{t.builder.shipSkills}</span>
                  {isEliteActive(weaponSpecDefB, weaponSpecB) && (
                    <span className="font-mono-stat text-[11px] text-cobalt shrink-0">
                      · {t.common.elite}
                    </span>
                  )}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono-stat text-[11px] leading-none shrink-0 ${
                    weaponSpecB.skills.length > 0
                      ? 'bg-ink text-surface'
                      : 'bg-raised text-ink-3'
                  }`}
                >
                  {weaponSpecB.skills.length}/{getMaxActiveSkills(weaponSpecDefB)}
                </span>
              </button>
            )}
          </div>

          {/* Unit C (Optional) */}
          {hasThird && (compareType === 'ships' ? shipC : weaponC) && (
            <div className="bridge-panel rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 min-h-[24px]">
                <span className="inline-flex items-center gap-2 text-xs font-medium text-ink">
                  <span aria-hidden="true" className="size-2 rounded-full bg-emerald-500" />
                  {t.compare.unitC}
                </span>
                <div className="flex items-center gap-2">
                  {compareType === 'ships' && shipC ? (
                    <RarityBadge rarity={shipC.rarity} />
                  ) : weaponC ? (
                    <>
                      <CategoryBadge category={weaponC.category} />
                      <RarityBadge rarity={weaponC.rarity} />
                    </>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => handleRemoveUnit('C')}
                    aria-label={formatMessage(t.compare.removeUnit, { side: 'C' })}
                    title={formatMessage(t.compare.removeUnit, { side: 'C' })}
                    className="inline-flex size-6 items-center justify-center rounded-md border border-line bg-canvas text-ink-3 hover:bg-neg/10 hover:border-neg/30 hover:text-neg transition-colors cursor-pointer"
                  >
                    <X className="size-3.5" strokeWidth={1.6} />
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openPicker(compareType === 'ships' ? 'shipC' : 'weaponC')}
                className="w-full flex items-center justify-between gap-3 rounded-lg bg-canvas hover:bg-raised border border-line px-3 py-2.5 text-left transition-colors duration-150 cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {(compareType === 'ships' ? shipC?.imageUrl : weaponC?.imageUrl) && (
                    <img
                      src={compareType === 'ships' ? shipC?.imageUrl : weaponC?.imageUrl}
                      alt={labelC}
                      className="w-14 h-10 rounded-md object-cover bg-surface border border-line shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="text-base font-semibold tracking-[-0.01em] text-ink truncate leading-snug">
                      {labelC}
                    </div>
                    <div className="font-mono-stat text-xs text-ink-3 truncate">
                      {compareType === 'ships' && shipC
                        ? `T${shipC.tier} · ${translateShipClass(shipC.shipClass, lang)} · ${translateNation(shipC.nation, lang)}`
                        : weaponC
                          ? `T${weaponC.tier} · ${translateWeaponCategory(weaponC.category, lang)} · ${translateNation(weaponC.nation, lang)}`
                          : ''}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-ink-2 shrink-0">
                  <Search className="size-4 text-ink-3" strokeWidth={1.5} />
                  <span className="hidden sm:inline">{t.common.change}</span>
                </div>
              </button>

              {compareType === 'ships' && shipSpecDefC && (
                <button
                  type="button"
                  onClick={() => setActiveUnitSpecModal('C')}
                  className={`w-full flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition-colors duration-150 cursor-pointer ${
                    shipSpecC.skills.length > 0
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 font-medium'
                      : 'bg-canvas text-ink-2 border-line hover:bg-raised hover:text-ink'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <Sliders className="size-3.5 shrink-0" strokeWidth={1.5} />
                    <span className="truncate">{t.builder.shipSkills}</span>
                    {isEliteActive(shipSpecDefC, shipSpecC) && (
                      <span className="font-mono-stat text-[11px] text-emerald-600 dark:text-emerald-400 shrink-0">
                        · {t.common.elite}
                      </span>
                    )}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono-stat text-[11px] leading-none shrink-0 ${
                      shipSpecC.skills.length > 0
                        ? 'bg-emerald-600 text-white'
                        : 'bg-raised text-ink-3'
                    }`}
                  >
                    {shipSpecC.skills.length}/{getMaxActiveSkills(shipSpecDefC)}
                  </span>
                </button>
              )}

              {isMissileCompare && weaponSpecDefC && (
                <button
                  type="button"
                  onClick={() => setActiveUnitSpecModal('C')}
                  className={`w-full flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition-colors duration-150 cursor-pointer ${
                    weaponSpecC.skills.length > 0
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 font-medium'
                      : 'bg-canvas text-ink-2 border-line hover:bg-raised hover:text-ink'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <Sliders className="size-3.5 shrink-0" strokeWidth={1.5} />
                    <span className="truncate">{t.builder.shipSkills}</span>
                    {isEliteActive(weaponSpecDefC, weaponSpecC) && (
                      <span className="font-mono-stat text-[11px] text-emerald-600 dark:text-emerald-400 shrink-0">
                        · {t.common.elite}
                      </span>
                    )}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono-stat text-[11px] leading-none shrink-0 ${
                      weaponSpecC.skills.length > 0
                        ? 'bg-emerald-600 text-white'
                        : 'bg-raised text-ink-3'
                    }`}
                  >
                    {weaponSpecC.skills.length}/{getMaxActiveSkills(weaponSpecDefC)}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>

      </div>

      {/* 2 or 3-Column Side-by-Side Loadout Area (mode=ships & + Loadout active) */}
      {compareType === 'ships' && shipViewMode === 'loadout' && (
        <section
          className={`grid grid-cols-1 gap-4 items-start ${
            shipC ? 'lg:grid-cols-3' : 'lg:grid-cols-2'
          }`}
        >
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
            onOpenSlotStats={setInspectSlot}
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
            onOpenSlotStats={setInspectSlot}
          />
          {shipC && shipLoadoutSumC && (
            <CompareLoadoutColumn
              side="C"
              ship={shipC}
              loadout={loadoutC}
              slotSpecs={slotSpecsC}
              summary={shipLoadoutSumC}
              statMode={statMode}
              savedBuilds={savedBuilds}
              onLoadBuild={handleLoadBuild}
              onResetLoadout={handleResetLoadout}
              onOpenSlotPicker={openSlotPicker}
              onOpenSlotSpecModal={setSlotSpecModal}
              onOpenSlotStats={setInspectSlot}
            />
          )}
        </section>
      )}

      {/* Radar Chart + Complete Head-to-Head Specifications Table */}
      <CompareResultsSection
        compareType={compareType}
        weaponCategory={weaponCategory}
        statMode={statMode}
        hasThird={hasThird}
        labelA={labelA}
        labelB={labelB}
        labelC={labelC}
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
        skillsCountC={
          compareType === 'ships'
            ? shipSpecC.skills.length
            : isMissileCompare && weaponC
              ? weaponSpecC.skills.length
              : 0
        }
        radarData={activeRadar}
        rows={activeRows}
        textRows={activeTextRows}
      />

      {/* Ship Picker Modal for Compare A / B / C */}
      <ShipPickerModal
        isOpen={pickerTarget === 'shipA' || pickerTarget === 'shipB' || pickerTarget === 'shipC'}
        title={
          pickerTarget === 'shipA'
            ? t.compare.selectShipA
            : pickerTarget === 'shipB'
              ? t.compare.selectShipB
              : t.compare.unitC
        }
        currentShipId={
          pickerTarget === 'shipA'
            ? shipA.id
            : pickerTarget === 'shipB'
              ? shipB.id
              : (shipC?.id ?? '')
        }
        ships={SHIPS}
        statMode={statMode}
        onSelect={(id) => {
          if (pickerTarget === 'shipA') selectShipA(id);
          else if (pickerTarget === 'shipB') selectShipB(id);
          else if (pickerTarget === 'shipC') selectShipC(id);
        }}
        onClose={closePicker}
      />

      {/* Weapon Picker Modal (Strictly Same Category) for Compare A / B / C */}
      <WeaponPickerModal
        isOpen={
          pickerTarget === 'weaponA' || pickerTarget === 'weaponB' || pickerTarget === 'weaponC'
        }
        category={weaponCategory}
        slotCount={1}
        currentWeaponId={
          pickerTarget === 'weaponA'
            ? weaponA.id
            : pickerTarget === 'weaponB'
              ? weaponB.id
              : (weaponC?.id ?? '')
        }
        weapons={sameCategoryWeapons}
        statMode={statMode}
        onSelect={(id) => {
          if (pickerTarget === 'weaponA') {
            setWeaponAId(id);
            setActiveUnitSpecModal((prev) => (prev === 'A' ? null : prev));
          } else if (pickerTarget === 'weaponB') {
            setWeaponBId(id);
            setActiveUnitSpecModal((prev) => (prev === 'B' ? null : prev));
          } else if (pickerTarget === 'weaponC') {
            setWeaponCId(id);
            setActiveUnitSpecModal((prev) => (prev === 'C' ? null : prev));
          }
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
                : slotPicker.side === 'B'
                  ? loadoutB[slotPicker.slot.id]
                  : loadoutC[slotPicker.slot.id]) || slotPicker.slot.defaultWeaponId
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

      {/* Weapon Detail Stats Modal per Slot (with live specialization bonuses, specs hidden) */}
      <WeaponDetailModal
        weapon={inspectSlot?.weapon ?? null}
        statMode={statMode}
        showSpecializations={false}
        specSelection={
          inspectSlot
            ? (inspectSlot.side === 'A'
                ? slotSpecsA[inspectSlot.slot.id]
                : inspectSlot.side === 'B'
                  ? slotSpecsB[inspectSlot.slot.id]
                  : slotSpecsC[inspectSlot.slot.id]) ?? emptySpecializationSelection()
            : undefined
        }
        onSpecChange={(next) => {
          if (!inspectSlot) return;
          if (inspectSlot.side === 'A') {
            setSlotSpecsA((prev) => ({ ...prev, [inspectSlot.slot.id]: next }));
          } else if (inspectSlot.side === 'B') {
            setSlotSpecsB((prev) => ({ ...prev, [inspectSlot.slot.id]: next }));
          } else {
            setSlotSpecsC((prev) => ({ ...prev, [inspectSlot.slot.id]: next }));
          }
        }}
        onClose={() => setInspectSlot(null)}
      />

      {/* Unified Unit Specialization Modal (Ships A/B/C & Weapons A/B/C) */}
      {activeUnitSpecModal &&
        (() => {
          if (compareType === 'ships') {
            const ship =
              activeUnitSpecModal === 'A'
                ? shipA
                : activeUnitSpecModal === 'B'
                  ? shipB
                  : shipC;
            const def =
              activeUnitSpecModal === 'A'
                ? shipSpecDefA
                : activeUnitSpecModal === 'B'
                  ? shipSpecDefB
                  : shipSpecDefC;
            const sel =
              activeUnitSpecModal === 'A'
                ? shipSpecA
                : activeUnitSpecModal === 'B'
                  ? shipSpecB
                  : shipSpecC;
            const onChange =
              activeUnitSpecModal === 'A'
                ? setShipSpecA
                : activeUnitSpecModal === 'B'
                  ? setShipSpecB
                  : setShipSpecC;
            if (!ship || !def) return null;
            return (
              <CompareUnitSpecModal
                isOpen
                kind="ship"
                side={activeUnitSpecModal}
                title={ship.name}
                imageUrl={ship.imageUrl}
                tier={ship.tier}
                subtitle={translateShipClass(ship.shipClass, lang)}
                nation={ship.nation}
                rarity={ship.rarity}
                definition={def}
                selection={sel}
                onChange={onChange}
                onClose={() => setActiveUnitSpecModal(null)}
              />
            );
          }
          const weapon =
            activeUnitSpecModal === 'A'
              ? weaponA
              : activeUnitSpecModal === 'B'
                ? weaponB
                : weaponC;
          const def =
            activeUnitSpecModal === 'A'
              ? weaponSpecDefA
              : activeUnitSpecModal === 'B'
                ? weaponSpecDefB
                : weaponSpecDefC;
          const sel =
            activeUnitSpecModal === 'A'
              ? weaponSpecA
              : activeUnitSpecModal === 'B'
                ? weaponSpecB
                : weaponSpecC;
          const onChange =
            activeUnitSpecModal === 'A'
              ? setWeaponSpecA
              : activeUnitSpecModal === 'B'
                ? setWeaponSpecB
                : setWeaponSpecC;
          if (!weapon || !def) return null;
          return (
            <CompareUnitSpecModal
              isOpen
              kind="weapon"
              side={activeUnitSpecModal}
              title={weapon.name}
              imageUrl={weapon.imageUrl}
              tier={weapon.tier}
              subtitle={translateWeaponCategory(weapon.category, lang)}
              nation={weapon.nation}
              rarity={weapon.rarity}
              definition={def}
              selection={sel}
              onChange={onChange}
              onClose={() => setActiveUnitSpecModal(null)}
            />
          );
        })()}
    </div>
  );
}

export default ComparePage;
