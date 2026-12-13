export type Rarity = 'Common' | 'Rare' | 'Epic' | 'Legendary';

export type Tier = 1 | 2 | 3;

export type ShipClass =
  | 'Corvette'
  | 'Frigate'
  | 'Destroyer'
  | 'Cruiser'
  | 'Battleship'
  | 'Aircraft Carrier'
  | 'Assault Carrier'
  | 'Submarine'
  | 'Ekranoplan'
  | 'Assault Landing Ship'
  | 'Hovercraft';

export type WeaponCategory =
  | 'Missile'
  | 'Cannon'
  | 'Autocannon'
  | 'Grenade Launcher'
  | 'Torpedo'
  | 'Air Defense'
  | 'Helicopter'
  | 'Strike Fighter'
  | 'Fighter'
  | 'Bomber'
  | 'Drone'
  | 'Unmanned Vessel';

export type StatMode = 'base' | 'max';

export type ObtainSourceType =
  | 'shop_dollar'
  | 'shop_gold'
  | 'market'
  | 'battle_pass'
  | 'vault'
  | 'gacha'
  | 'crate'
  | 'bundle'
  | 'event'
  | 'ranked'
  | 'ship_stock'
  | 'other';

export interface ObtainMethod {
  type: ObtainSourceType;
  label: string;
  detail?: string;
}

export type ObtainSourceInput =
  | string
  | ObtainMethod
  | Array<string | ObtainMethod>;

export interface WeaponStats {
  /** Damage per single projectile / hit */
  damage: number;
  /** Total damage in a single full salvo / burst */
  burstDamage: number;
  /** Sustained Damage Per Minute */
  dpm: number;
  /** Reload time in seconds */
  reload: number;
  /** Effective range in km */
  range: number;
  /** Projectile max velocity in knots (0 for hitscan/laser or N/A) */
  projectileSpeed: number;
  /** Number of projectiles fired per salvo */
  projectilesPerSalvo: number;
  /** Projectile initial launch speed in knots */
  projectileStartSpeed?: number;
  /** Projectile acceleration */
  projectileAcceleration?: number;
  /** Projectile durability / HP (ketahanan terhadap AA) */
  projectileHealth?: number;
  /** Lock-on time in seconds */
  lockTime?: number;
  /** Total ammo reserve */
  ammoCount?: number;
  /** Clip size per magazine */
  clipSize?: number;
  /** Total potential damage across all ammo */
  totalDamage?: number;
  /** Area of Effect splash damage */
  aoeDamage?: number;
  /** AoE splash radius */
  aoeRadius?: number;
  /** Critical hit chance (%) */
  criticalChance?: number;
  /** Whether projectile can be distracted by flares/countermeasures */
  susceptibleToCountermeasures?: boolean;
  /** Guided projectile */
  guided?: boolean;
  /** Minimum firing range in km */
  minRange?: number;
  /** Weapon recoil */
  recoil?: number;
  /** Weapon accuracy */
  accuracy?: number;
  /** Projectile spread / dispersion */
  projectileSpread?: number;
  /** Fire rate */
  fireRate?: number;
  /** Shots in volley (weaponFireCount) */
  shotsInVolley?: number;
  /** Projectiles per shot (weaponLaunchCount) */
  projectilesPerShot?: number;
  /** Delay between shots (s) */
  launchDelay?: number;
  /** Delay before firing (s) */
  prepDelay?: number;
  /** Burst length (s) */
  burstLength?: number;
  /** Attack length (s) */
  attackLength?: number;
  /** Flight altitude */
  flightAltitude?: number;
  /** Whether projectile can ricochet */
  ricochet?: boolean;
  /** Damage including critical hit */
  damageWithCrit?: number;
  /** Aircraft/UUV specific: unit HP */
  unitHp?: number;
  /** Aircraft specific: afterburner speed (knots) */
  afterburnerSpeed?: number;
  /** Aircraft specific: minimum speed (knots) */
  minSpeed?: number;
  /** Aircraft specific: maneuvering ability */
  maneuverability?: number;
  /** Aircraft specific: squadron size */
  squadronSize?: number;
  /** Aircraft specific: aviation reserve */
  aviationReserve?: number;
}

export interface SpecializationBonusMap {
  desc: string;
  [statKey: string]: string | number | undefined;
}

export interface SpecializationBranch {
  name: string;
  subtitle: string;
  role: SpecializationBonusMap;
  t1: SpecializationBonusMap;
  t2: SpecializationBonusMap;
  t3: SpecializationBonusMap;
}

export interface SpecializationDefinition {
  elite: SpecializationBonusMap;
  branches: SpecializationBranch[];
}

export interface SpecializationSelection {
  /** Active skill nodes keyed as `${branchIndex}-t1`, `${branchIndex}-t2`, `${branchIndex}-t3` */
  skills: string[];
  /** Active role bonus branch indices (0..branches.length-1) */
  roles: number[];
}

export interface Weapon {
  id: string;
  name: string;
  category: WeaponCategory;
  tier: Tier;
  rarity: Rarity;
  nation: string;
  /** Whether this weapon is exclusive/locked to a specific ship */
  isLockedExclusive?: boolean;
  /** Short tactical description */
  description: string;
  /** Approximate Artcoin market price (0 if Shop/Dollar/Gold item) */
  marketPriceAC?: number;
  /** Icon / thumbnail image URL */
  imageUrl?: string;
  /** Acquisition source (legacy single string) */
  source: 'Shop' | 'Market' | 'Battle Pass' | 'Gacha' | 'Bundle' | 'Ship Stock';
  /** Multi-source acquisition methods (supports array of objects or legacy string) */
  howToObtain?: ObtainSourceInput;
  /** Optional alias for howToObtain */
  obtain?: ObtainSourceInput;
  stats: {
    base: WeaponStats;
    max: WeaponStats;
  };
  /** Optional individual sub-weapon stats for multi-mode / hybrid weapons (e.g. SY-400, JRNG-6) */
  subWeapons?: Array<{
    label: string;
    base: WeaponStats;
    max: WeaponStats;
  }>;
}

export interface WeaponSlot {
  /** Unique slot identifier on the ship (e.g. 'missile-1', 'ad-locked') */
  id: string;
  category: WeaponCategory;
  /** Number of weapon mounts in this slot */
  count: number;
  /** If true, the weapon cannot be swapped by the player */
  locked: boolean;
  /** Weapon ID equipped by default (or permanently if locked) */
  defaultWeaponId: string;
}

export interface ShipStats {
  hp: number;
  /** Top speed in knots */
  speed: number;
  /** Maneuverability rating */
  maneuverability: number;
  /** Surface/Air radar view range in km */
  radarRange: number;
  /** Underwater visibility / sonar detection range in km */
  sonarRange: number;
  /** Stealth rating (0 = none, higher = lower detectability) */
  stealth: number;
  /** Whether ship has stealth capability */
  hasStealth?: boolean;
  /** Stealth percentage rate */
  stealthRate?: number;
  /** Submarine oxygen capacity */
  oxygenCapacity?: number;
  /** Carrier deck resources */
  carrierDeckResources?: number;
  /** Surface visibility range in km */
  surfaceVisibility?: number;
  /** Aerial visibility range in km */
  aerialVisibility?: number;
  /** Underwater visibility range in km */
  underwaterVisibility?: number;
  /** Recon data duration in seconds */
  reconData?: number;
  /** Turning / movement speed penalty (%) */
  movementPenalty?: number;
  /** Stock maximum potential DPM */
  totalDpm?: number;
  /** Stock DPM vs surface targets */
  totalDpmSurface?: number;
  /** Stock DPM vs air targets */
  totalDpmAir?: number;
  /** Stock DPM vs underwater targets */
  totalDpmUnderwater?: number;
  /** Consumable charges */
  consumables?: {
    damageControl?: number;
    countermeasures?: number;
    ammoReserve?: number;
    smoke?: number;
    electronicWarfare?: number;
    engineBoost?: number;
    torpedoCountermeasures?: number;
    oxygenReserve?: number;
  };
}

export interface Ship {
  id: string;
  name: string;
  hullCode: string;
  shipClass: ShipClass;
  tier: Tier;
  rarity: Rarity;
  nation: string;
  description: string;
  marketPriceAC?: number;
  imageUrl?: string;
  /** Acquisition source (legacy single string) */
  source: 'Shop' | 'Market' | 'Battle Pass' | 'Gacha' | 'Bundle';
  /** Multi-source acquisition methods (supports array of objects or legacy string) */
  howToObtain?: ObtainSourceInput;
  /** Optional alias for howToObtain */
  obtain?: ObtainSourceInput;
  stats: {
    base: ShipStats;
    max: ShipStats;
  };
  slots: WeaponSlot[];
}

export interface LoadoutSelection {
  [slotId: string]: string; // slotId -> weaponId
}

export interface CategoryDamageBreakdown {
  category: WeaponCategory;
  burstDamage: number;
  dpm: number;
  percentage: number;
}
