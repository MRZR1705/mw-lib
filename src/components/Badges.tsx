import type { Rarity, WeaponCategory } from '../types/mw';
import { getRarityStyles } from '../utils/calculations';

export function RarityBadge({ rarity }: { rarity: Rarity }) {
  const styles = getRarityStyles(rarity);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium border ${styles.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${styles.dot}`} />
      {rarity}
    </span>
  );
}

const CATEGORY_DOT_MAP: Record<WeaponCategory, string> = {
  Missile: 'bg-sky-400',
  Cannon: 'bg-amber-400',
  Autocannon: 'bg-orange-400',
  'Grenade Launcher': 'bg-rose-400',
  Torpedo: 'bg-emerald-400',
  'Air Defense': 'bg-violet-400',
  Helicopter: 'bg-cyan-400',
  'Strike Fighter': 'bg-blue-400',
  Fighter: 'bg-indigo-400',
  Bomber: 'bg-yellow-400',
  Drone: 'bg-teal-400',
  'Unmanned Vessel': 'bg-lime-400',
};

export function CategoryBadge({ category }: { category: WeaponCategory }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium bg-slate-800/80 text-slate-300 border border-slate-700/80">
      <span className={`h-1.5 w-1.5 rounded-full ${CATEGORY_DOT_MAP[category]}`} />
      {category}
    </span>
  );
}
