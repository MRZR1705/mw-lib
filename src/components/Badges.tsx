import type { Rarity, WeaponCategory } from '../types/mw';
import { getRarityStyles } from '../utils/calculations';

export function RarityBadge({ rarity }: { rarity: Rarity }) {
  const styles = getRarityStyles(rarity);
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-[10px] font-mono-stat font-semibold uppercase tracking-wider border ${styles.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${styles.dot}`} />
      {rarity}
    </span>
  );
}

export function CategoryBadge({ category }: { category: WeaponCategory }) {
  return (
    <span className="inline-flex items-center rounded-sm px-1.5 py-0.5 text-[10px] font-mono-stat font-medium uppercase tracking-wider bg-slate-950 text-slate-300 border border-slate-800">
      {category}
    </span>
  );
}
