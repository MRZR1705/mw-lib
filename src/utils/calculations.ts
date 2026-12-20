import { WEAPONS } from '../data/weapons';
import type {
  CategoryDamageBreakdown,
  LoadoutSelection,
  Rarity,
  Ship,
  SpecializationSelection,
  StatMode,
  Weapon,
  WeaponCategory,
} from '../types/mw';
import {
  applyWeaponSpecialization,
  computeSpecBonuses,
  findWeaponSpecialization,
} from './specializations';

export const WEAPON_MAP: Record<string, Weapon> = Object.fromEntries(
  WEAPONS.map((w) => [w.id, w])
);

export const WEAPON_CATEGORIES: WeaponCategory[] = [
  'Missile',
  'Cannon',
  'Autocannon',
  'Grenade Launcher',
  'Torpedo',
  'Air Defense',
  'Helicopter',
  'Strike Fighter',
  'Fighter',
  'Bomber',
  'Drone',
  'Unmanned Vessel',
];

export const OFFENSIVE_CATEGORIES: WeaponCategory[] = [
  'Missile',
  'Cannon',
  'Autocannon',
  'Grenade Launcher',
  'Torpedo',
  'Helicopter',
  'Strike Fighter',
  'Fighter',
  'Bomber',
  'Drone',
  'Unmanned Vessel',
];

export function getWeaponById(id: string): Weapon | undefined {
  return WEAPON_MAP[id];
}

export function getDefaultLoadout(ship: Ship): LoadoutSelection {
  const loadout: LoadoutSelection = {};
  for (const slot of ship.slots) {
    loadout[slot.id] = slot.defaultWeaponId;
  }
  return loadout;
}

export interface LoadoutSummary {
  totalBurstDamage: number;
  totalDpm: number;
  antiAirDpm: number;
  offensiveBurstDamage: number;
  offensiveDpm: number;
  breakdown: CategoryDamageBreakdown[];
}

export function calculateLoadoutSummary(
  ship: Ship,
  loadout: LoadoutSelection,
  mode: StatMode,
  includeAirDefenseInTotal = false,
  weaponSpecsBySlot?: Record<string, SpecializationSelection>
): LoadoutSummary {
  const categoryTotals: Record<WeaponCategory, { burst: number; dpm: number }> = {
    Missile: { burst: 0, dpm: 0 },
    Cannon: { burst: 0, dpm: 0 },
    Autocannon: { burst: 0, dpm: 0 },
    'Grenade Launcher': { burst: 0, dpm: 0 },
    Torpedo: { burst: 0, dpm: 0 },
    'Air Defense': { burst: 0, dpm: 0 },
    Helicopter: { burst: 0, dpm: 0 },
    'Strike Fighter': { burst: 0, dpm: 0 },
    Fighter: { burst: 0, dpm: 0 },
    Bomber: { burst: 0, dpm: 0 },
    Drone: { burst: 0, dpm: 0 },
    'Unmanned Vessel': { burst: 0, dpm: 0 },
  };

  for (const slot of ship.slots) {
    const weaponId = slot.locked ? slot.defaultWeaponId : loadout[slot.id] || slot.defaultWeaponId;
    const weapon = getWeaponById(weaponId);
    if (!weapon) continue;

    let stats = weapon.stats[mode];
    const slotSpecSel = weaponSpecsBySlot?.[slot.id];
    if (slotSpecSel && (slotSpecSel.skills.length > 0 || slotSpecSel.roles.length > 0)) {
      const specDef = findWeaponSpecialization(weapon.id, weapon.name, weapon.category);
      if (specDef) {
        const bonuses = computeSpecBonuses(specDef, slotSpecSel);
        stats = applyWeaponSpecialization(stats, bonuses, weapon.stats.base);
      }
    }

    categoryTotals[slot.category].burst += stats.burstDamage * slot.count;
    categoryTotals[slot.category].dpm += stats.dpm * slot.count;
  }

  let offensiveBurstDamage = 0;
  let offensiveDpm = 0;

  for (const cat of OFFENSIVE_CATEGORIES) {
    offensiveBurstDamage += categoryTotals[cat].burst;
    offensiveDpm += categoryTotals[cat].dpm;
  }

  const antiAirDpm = categoryTotals['Air Defense'].dpm;
  const antiAirBurst = categoryTotals['Air Defense'].burst;

  const totalBurstDamage = includeAirDefenseInTotal
    ? offensiveBurstDamage + antiAirBurst
    : offensiveBurstDamage;
  const totalDpm = includeAirDefenseInTotal ? offensiveDpm + antiAirDpm : offensiveDpm;

  const breakdown: CategoryDamageBreakdown[] = OFFENSIVE_CATEGORIES.map((cat) => {
    const dpm = categoryTotals[cat].dpm;
    const burstDamage = categoryTotals[cat].burst;
    return {
      category: cat,
      burstDamage,
      dpm,
      percentage: offensiveDpm > 0 ? Math.round((dpm / offensiveDpm) * 1000) / 10 : 0,
    };
  }).filter((item) => item.dpm > 0 || item.burstDamage > 0);

  return {
    totalBurstDamage,
    totalDpm,
    antiAirDpm,
    offensiveBurstDamage,
    offensiveDpm,
    breakdown,
  };
}

export function normalizeSearchText(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function matchesSearch(query: string, ...fields: Array<string | undefined>): boolean {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return true;

  const normQuery = normalizeSearchText(trimmed);
  const tokens = trimmed.split(/\s+/).filter(Boolean);

  return fields.some((field) => {
    if (!field) return false;
    const lowerField = field.toLowerCase();
    if (lowerField.includes(trimmed)) return true;
    if (normQuery && normalizeSearchText(field).includes(normQuery)) return true;
    if (tokens.length > 1 && tokens.every((t) => lowerField.includes(t) || normalizeSearchText(field).includes(normalizeSearchText(t)))) {
      return true;
    }
    return false;
  });
}

export function formatNumber(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

export function formatCompact(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(2)}M`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(1)}K`;
  }
  return `${Math.round(value)}`;
}

export function getRarityStyles(rarity: Rarity): {
  badge: string;
  dot: string;
  border: string;
  text: string;
  glow: string;
} {
  switch (rarity) {
    case 'Legendary':
      return {
        badge: 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/25',
        dot: 'bg-purple-600 dark:bg-purple-400',
        border: 'border-purple-500/25',
        text: 'text-purple-700 dark:text-purple-300',
        glow: '',
      };
    case 'Epic':
      return {
        badge: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25',
        dot: 'bg-amber-600 dark:bg-amber-400',
        border: 'border-amber-500/25',
        text: 'text-amber-700 dark:text-amber-300',
        glow: '',
      };
    case 'Rare':
      return {
        badge: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/25',
        dot: 'bg-sky-600 dark:bg-sky-400',
        border: 'border-sky-500/25',
        text: 'text-sky-700 dark:text-sky-300',
        glow: '',
      };
    case 'Common':
    default:
      return {
        badge: 'bg-raised text-ink-2 border-line',
        dot: 'bg-ink-3',
        border: 'border-line',
        text: 'text-ink-2',
        glow: '',
      };
  }
}

export const CATEGORY_COLORS: Record<WeaponCategory, string> = {
  Missile: '#22d3ee', // cyan-400
  Cannon: '#f59e0b', // amber-500
  Autocannon: '#fb923c', // orange-400
  'Grenade Launcher': '#f43f5e', // rose-500
  Torpedo: '#34d399', // emerald-400
  'Air Defense': '#a78bfa', // violet-400
  Helicopter: '#38bdf8', // sky-400
  'Strike Fighter': '#60a5fa', // blue-400
  Fighter: '#818cf8', // indigo-400
  Bomber: '#facc15', // yellow-400
  Drone: '#2dd4bf', // teal-400
  'Unmanned Vessel': '#a3e635', // lime-400
};
