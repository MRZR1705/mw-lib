import type { Rarity, WeaponCategory } from '../types/mw';
import { getRarityStyles } from '../utils/calculations';

export function RarityBadge({ rarity }: { rarity: Rarity }) {
  const styles = getRarityStyles(rarity);
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-ink-2 whitespace-nowrap">
      <span aria-hidden="true" className={`size-1.5 rounded-full ${styles.dot}`} />
      {rarity}
    </span>
  );
}

export function CategoryBadge({ category }: { category: WeaponCategory }) {
  return (
    <span className="inline-flex items-center rounded border border-line bg-raised px-2 py-0.5 text-xs text-ink-2">
      {category}
    </span>
  );
}
