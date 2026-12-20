import shipSpecsJson from '../data/ship-specializations.json';
import weaponSpecsJson from '../data/weapon-specializations.json';
import type {
  ShipClass,
  ShipStats,
  SpecializationDefinition,
  SpecializationSelection,
  WeaponCategory,
  WeaponStats,
} from '../types/mw';
import { normalizeSearchText } from './calculations';

const SHIP_SPECS = shipSpecsJson as unknown as Record<string, SpecializationDefinition>;
const WEAPON_SPECS = weaponSpecsJson as unknown as Record<string, SpecializationDefinition>;

export const SHIP_QUOTAS = { t1: 3, t2: 2, t3: 1 } as const;
export const WEAPON_QUOTAS = { t1: 2, t2: 1, t3: 1 } as const;

export function emptySpecializationSelection(): SpecializationSelection {
  return { skills: [], roles: [] };
}

function matchSpecFromMap(
  id: string,
  name: string | undefined,
  map: Record<string, SpecializationDefinition>
): SpecializationDefinition | null {
  if (!id) return null;
  if (map[id]) return map[id];

  // Strip trailing 8-char mwstats hash if present (e.g. ers-tensho-127-mm-3xbuikcc -> ers-tensho-127-mm)
  const stripped = id.replace(/-[a-z0-9]{8}$/i, '');
  if (map[stripped]) return map[stripped];

  const normId = normalizeSearchText(stripped);
  const normName = name ? normalizeSearchText(name) : '';

  // Find longest key matching prefix or normalized prefix
  const keys = Object.keys(map).sort((a, b) => b.length - a.length);
  for (const key of keys) {
    if (id.startsWith(`${key}-`) || stripped === key || stripped.startsWith(`${key}-`)) {
      return map[key];
    }
    const normKey = normalizeSearchText(key);
    if (
      normKey &&
      (normId === normKey ||
        normId.startsWith(normKey) ||
        (normName && (normName === normKey || normName.startsWith(normKey))))
    ) {
      return map[key];
    }
  }

  return null;
}

export function findShipSpecialization(
  shipId: string,
  shipName?: string,
  shipClass?: ShipClass
): SpecializationDefinition | null {
  const exact = matchSpecFromMap(shipId, shipName, SHIP_SPECS);
  if (exact) return exact;

  // Fallback by ship class using USS Zumwalt as baseline template
  if (shipClass && SHIP_SPECS['uss-zumwalt']) {
    return SHIP_SPECS['uss-zumwalt'];
  }
  return SHIP_SPECS['uss-zumwalt'] ?? null;
}

export function isShipSpecFallback(shipId: string, shipName?: string): boolean {
  return matchSpecFromMap(shipId, shipName, SHIP_SPECS) === null;
}

export function findWeaponSpecialization(
  weaponId: string,
  weaponName?: string,
  weaponCategory?: WeaponCategory
): SpecializationDefinition | null {
  const exact = matchSpecFromMap(weaponId, weaponName, WEAPON_SPECS);
  if (exact) return exact;

  // Fallback by weapon category
  if (weaponCategory === 'Cannon' || weaponCategory === 'Autocannon' || weaponCategory === 'Air Defense') {
    return WEAPON_SPECS['ers-tensho-127-mm'] ?? WEAPON_SPECS['asn4g'] ?? null;
  }
  return WEAPON_SPECS['asn4g'] ?? WEAPON_SPECS['df-12'] ?? WEAPON_SPECS['ers-tensho-127-mm'] ?? null;
}

export function isWeaponSpecFallback(weaponId: string, weaponName?: string): boolean {
  return matchSpecFromMap(weaponId, weaponName, WEAPON_SPECS) === null;
}

export function getMaxActiveSkills(def: SpecializationDefinition): number {
  return def.branches.length === 4
    ? SHIP_QUOTAS.t1 + SHIP_QUOTAS.t2 + SHIP_QUOTAS.t3 // 6
    : WEAPON_QUOTAS.t1 + WEAPON_QUOTAS.t2 + WEAPON_QUOTAS.t3; // 4
}

export function isEliteActive(
  def: SpecializationDefinition,
  selection: SpecializationSelection
): boolean {
  const maxActive = getMaxActiveSkills(def);
  return maxActive > 0 && selection.skills.length >= maxActive;
}

export function countSelectedByTier(selection: SpecializationSelection): {
  t1: number;
  t2: number;
  t3: number;
} {
  let t1 = 0;
  let t2 = 0;
  let t3 = 0;
  for (const key of selection.skills) {
    if (key.endsWith('-t1')) t1++;
    else if (key.endsWith('-t2')) t2++;
    else if (key.endsWith('-t3')) t3++;
  }
  return { t1, t2, t3 };
}

export function computeSpecBonuses(
  def: SpecializationDefinition | null,
  selection: SpecializationSelection | undefined
): Record<string, number> {
  const totals: Record<string, number> = {};
  if (!def || !selection) return totals;

  const addBonusMap = (map: Record<string, string | number | undefined>) => {
    for (const [k, v] of Object.entries(map)) {
      if (k === 'desc' || typeof v !== 'number') continue;
      totals[k] = (totals[k] || 0) + v;
    }
  };

  const appliedRoles = new Set<number>();

  for (const skillKey of selection.skills) {
    const [bIdxStr, tier] = skillKey.split('-');
    const bIdx = Number(bIdxStr);
    const branch = def.branches[bIdx];
    if (!branch) continue;
    if (tier === 't1' || tier === 't2' || tier === 't3') {
      addBonusMap(branch[tier]);
      if (branch.role && !appliedRoles.has(bIdx)) {
        addBonusMap(branch.role);
        appliedRoles.add(bIdx);
      }
    }
  }

  for (const roleIdx of selection.roles) {
    if (appliedRoles.has(roleIdx)) continue;
    const branch = def.branches[roleIdx];
    if (branch?.role) {
      addBonusMap(branch.role);
      appliedRoles.add(roleIdx);
    }
  }

  if (isEliteActive(def, selection)) {
    addBonusMap(def.elite);
  }

  return totals;
}

const addPct = (current: number, baseVal: number, pct: number | undefined): number =>
  current + baseVal * ((pct || 0) / 100);

export function applyShipSpecialization(
  stats: ShipStats,
  bonuses: Record<string, number>,
  baseStats?: ShipStats
): ShipStats {
  if (Object.keys(bonuses).length === 0) return stats;

  const base = baseStats ?? stats;

  const nextConsumables = stats.consumables
    ? {
        ...stats.consumables,
        damageControl: (stats.consumables.damageControl ?? 0) + (bonuses.repairFlat || 0),
        countermeasures: (stats.consumables.countermeasures ?? 0) + (bonuses.decoyFlat || 0),
        ammoReserve: (stats.consumables.ammoReserve ?? 0) + (bonuses.ammoFlat || 0),
        electronicWarfare:
          (stats.consumables.electronicWarfare ?? 0) + (bonuses.ewFlat || 0),
        smoke: (stats.consumables.smoke ?? 0) + (bonuses.smokeFlat || 0),
        engineBoost: (stats.consumables.engineBoost ?? 0) + (bonuses.engineBoostFlat || 0),
        oxygenReserve: (stats.consumables.oxygenReserve ?? 0) + (bonuses.oxygenFlat || 0),
      }
    : undefined;

  return {
    ...stats,
    hp: Math.round(addPct(stats.hp, base.hp, bonuses.hp)),
    speed: Number(addPct(stats.speed, base.speed, bonuses.speed).toFixed(2)),
    maneuverability: Number(
      addPct(stats.maneuverability, base.maneuverability, bonuses.maneuver).toFixed(1)
    ),
    radarRange: Number(addPct(stats.radarRange, base.radarRange, bonuses.viewRange).toFixed(2)),
    surfaceVisibility:
      stats.surfaceVisibility !== undefined
        ? Number(
            addPct(
              stats.surfaceVisibility,
              base.surfaceVisibility ?? stats.surfaceVisibility,
              bonuses.surfaceVisibility
            ).toFixed(2)
          )
        : undefined,
    aerialVisibility:
      stats.aerialVisibility !== undefined
        ? Number(
            addPct(
              stats.aerialVisibility,
              base.aerialVisibility ?? stats.aerialVisibility,
              bonuses.aerialVisibility
            ).toFixed(2)
          )
        : undefined,
    underwaterVisibility:
      stats.underwaterVisibility !== undefined
        ? Number(
            addPct(
              stats.underwaterVisibility,
              base.underwaterVisibility ?? stats.underwaterVisibility,
              bonuses.underwaterVisibility
            ).toFixed(2)
          )
        : undefined,
    sonarRange: Number(
      addPct(stats.sonarRange, base.sonarRange, bonuses.underwaterVisibility).toFixed(2)
    ),
    reconData:
      stats.reconData !== undefined
        ? Number(
            addPct(
              stats.reconData,
              base.reconData ?? stats.reconData,
              bonuses.reconData
            ).toFixed(1)
          )
        : undefined,
    movementPenalty:
      stats.movementPenalty !== undefined
        ? Number(
            addPct(
              stats.movementPenalty,
              base.movementPenalty ?? stats.movementPenalty,
              bonuses.movementPenalty
            ).toFixed(1)
          )
        : undefined,
    ...(nextConsumables ? { consumables: nextConsumables } : {}),
  };
}

export function applyWeaponSpecialization(
  stats: WeaponStats,
  bonuses: Record<string, number>,
  baseStats?: WeaponStats
): WeaponStats {
  if (Object.keys(bonuses).length === 0) return stats;

  const base = baseStats ?? stats;

  const nextDamage = Math.round(addPct(stats.damage, base.damage, bonuses.dmg));
  const nextBurstDamage = Math.round(addPct(stats.burstDamage, base.burstDamage, bonuses.dmg));
  const nextReload = Number(Math.max(0.1, addPct(stats.reload, base.reload, bonuses.reload)).toFixed(2));
  const burstRatio = stats.burstDamage > 0 ? nextBurstDamage / stats.burstDamage : 1;
  const reloadRatio = stats.reload > 0 ? stats.reload / nextReload : 1;
  const nextDpm = Math.round(stats.dpm * burstRatio * reloadRatio);

  const nextAmmoCount =
    stats.ammoCount !== undefined
      ? Math.round(addPct(stats.ammoCount, base.ammoCount ?? stats.ammoCount, bonuses.ammo))
      : undefined;

  const ammoRatio =
    stats.ammoCount && nextAmmoCount !== undefined ? nextAmmoCount / stats.ammoCount : 1;
  const nextTotalDamage =
    stats.totalDamage !== undefined
      ? Math.round(stats.totalDamage * burstRatio * ammoRatio)
      : undefined;

  return {
    ...stats,
    damage: nextDamage,
    burstDamage: nextBurstDamage,
    dpm: nextDpm,
    reload: nextReload,
    range: Number(addPct(stats.range, base.range, bonuses.range).toFixed(2)),
    projectileSpeed: Math.round(
      addPct(stats.projectileSpeed, base.projectileSpeed, bonuses.maxSpeed)
    ),
    projectileStartSpeed:
      stats.projectileStartSpeed !== undefined
        ? Math.round(
            addPct(
              stats.projectileStartSpeed,
              base.projectileStartSpeed ?? stats.projectileStartSpeed,
              bonuses.initialSpeed
            )
          )
        : undefined,
    projectileHealth:
      stats.projectileHealth !== undefined
        ? Math.round(
            addPct(
              stats.projectileHealth,
              base.projectileHealth ?? stats.projectileHealth,
              bonuses.hp
            )
          )
        : undefined,
    ammoCount: nextAmmoCount,
    lockTime:
      stats.lockTime !== undefined
        ? Number(
            Math.max(
              0,
              addPct(stats.lockTime, base.lockTime ?? stats.lockTime, bonuses.targetAcquisition)
            ).toFixed(2)
          )
        : undefined,
    totalDamage: nextTotalDamage,
  };
}
