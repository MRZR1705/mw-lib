import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Search, X } from 'lucide-react';
import type { Rarity, StatMode, Weapon, WeaponCategory } from '../../types/mw';
import { formatNumber, matchesSearch } from '../../utils/calculations';
import { CategoryBadge, RarityBadge } from '../Badges';

interface WeaponPickerModalProps {
  isOpen: boolean;
  category: WeaponCategory | null;
  slotCount: number;
  currentWeaponId: string;
  weapons: Weapon[];
  statMode: StatMode;
  onSelect: (weaponId: string) => void;
  onClose: () => void;
}

const RARITIES: Array<'All' | Rarity> = ['All', 'Common', 'Rare', 'Epic', 'Legendary'];

export function WeaponPickerModal({
  isOpen,
  category,
  slotCount,
  currentWeaponId,
  weapons,
  statMode,
  onSelect,
  onClose,
}: WeaponPickerModalProps) {
  const [search, setSearch] = useState('');
  const [rarityFilter, setRarityFilter] = useState<'All' | Rarity>('All');
  const [sortBy, setSortBy] = useState<'dpm' | 'burst'>('dpm');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setSearch('');
      setRarityFilter('All');
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen, category]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const filtered = useMemo(() => {
    const list = weapons.filter((w) => {
      if (rarityFilter !== 'All' && w.rarity !== rarityFilter) return false;
      return matchesSearch(search, w.name, w.nation, w.rarity, w.source);
    });
    return [...list].sort((a, b) => {
      const sa = a.stats[statMode];
      const sb = b.stats[statMode];
      return sortBy === 'dpm' ? sb.dpm - sa.dpm : sb.burstDamage - sa.burstDamage;
    });
  }, [weapons, rarityFilter, search, sortBy, statMode]);

  return (
    <AnimatePresence>
      {isOpen && category && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--c-backdrop)] backdrop-blur-[2px] p-4"
        >
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="bridge-panel w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl overflow-hidden shadow-2xl"
          >
            {/* Header */}
            <div className="p-5 border-b border-line space-y-3.5 bg-canvas/70">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="font-mono-stat text-xs font-semibold px-2 py-0.5 rounded bg-cobalt-solid text-white">
                    {slotCount}×
                  </span>
                  <CategoryBadge category={category} />
                  <h2 className="text-lg font-semibold tracking-[-0.01em] text-ink">
                    Select weapon
                  </h2>
                  <span className="font-mono-stat text-xs text-ink-3">{filtered.length}</span>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close weapon picker"
                  className="inline-flex size-8 items-center justify-center rounded-lg border border-line bg-surface text-ink-3 hover:bg-raised hover:text-ink transition-colors duration-150 cursor-pointer"
                >
                  <X className="size-4" strokeWidth={1.5} />
                </button>
              </div>

              {/* Search Input */}
              <div className="relative">
                <Search
                  className="size-4 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.5}
                />
                <input
                  ref={inputRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={`Search ${category.toLowerCase()}`}
                  className="h-9 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-ink-3 focus:outline-none focus:border-cobalt transition-colors duration-150"
                />
              </div>

              {/* Filters & Sort */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex h-8 items-center rounded-lg border border-line bg-raised p-0.5">
                  {RARITIES.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRarityFilter(r)}
                      className={`h-full rounded-md px-2.5 text-xs transition-colors cursor-pointer ${
                        rarityFilter === r
                          ? 'bg-surface text-ink font-medium shadow-[0_1px_2px_rgba(15,23,42,0.1)]'
                          : 'text-ink-3 hover:text-ink'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>

                <div className="inline-flex h-8 items-center rounded-lg bg-raised p-0.5 border border-line text-xs">
                  <button
                    type="button"
                    onClick={() => setSortBy('dpm')}
                    className={`h-full rounded-md px-2.5 transition-colors cursor-pointer ${
                      sortBy === 'dpm'
                        ? 'bg-surface text-ink font-medium shadow-[0_1px_2px_rgba(15,23,42,0.1)]'
                        : 'text-ink-3 hover:text-ink'
                    }`}
                  >
                    DPM
                  </button>
                  <button
                    type="button"
                    onClick={() => setSortBy('burst')}
                    className={`h-full rounded-md px-2.5 transition-colors cursor-pointer ${
                      sortBy === 'burst'
                        ? 'bg-surface text-ink font-medium shadow-[0_1px_2px_rgba(15,23,42,0.1)]'
                        : 'text-ink-3 hover:text-ink'
                    }`}
                  >
                    Burst
                  </button>
                </div>
              </div>
            </div>

            {/* Scrollable List */}
            <div className="flex-1 overflow-y-auto modal-scrollbar p-3 space-y-2 bg-canvas/50">
              {filtered.map((w) => {
                const stats = w.stats[statMode];
                const isSelected = w.id === currentWeaponId;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => {
                      onSelect(w.id);
                      onClose();
                    }}
                    className={`w-full text-left rounded-xl p-3 border transition-colors duration-150 flex items-center justify-between gap-3 cursor-pointer ${
                      isSelected
                        ? 'bg-surface border-cobalt-border shadow-[var(--c-shadow-card)]'
                        : 'bg-surface border-line hover:border-line-strong hover:bg-canvas/60'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {w.imageUrl && (
                        <img
                          src={w.imageUrl}
                          alt={w.name}
                          loading="lazy"
                          className="size-11 rounded-lg object-cover bg-raised border border-line shrink-0"
                        />
                      )}
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-ink truncate">
                            {w.name}
                          </span>
                          <RarityBadge rarity={w.rarity} />
                          {isSelected && (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-cobalt">
                              <Check className="size-3.5" strokeWidth={2} /> Equipped
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-ink-3">
                          {w.nation} · {w.source} · Reload {stats.reload.toFixed(2)} s · Range{' '}
                          {stats.range.toFixed(1)} km
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 space-y-0.5">
                      <div className="font-mono-stat text-[13px] font-semibold text-cobalt">
                        {formatNumber(stats.dpm)} DPM
                      </div>
                      <div className="font-mono-stat text-xs text-ink-3">
                        Burst {formatNumber(stats.burstDamage)}
                      </div>
                    </div>
                  </button>
                );
              })}

              {filtered.length === 0 && (
                <div className="py-12 text-center text-sm text-ink-3">
                  No {category} weapons match "{search}"
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
