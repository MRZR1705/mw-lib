import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Search, X } from 'lucide-react';
import type { Rarity, StatMode, Weapon, WeaponCategory } from '../types/mw';
import { formatCompact, formatNumber, matchesSearch } from '../utils/calculations';
import { CategoryBadge, RarityBadge } from './Badges';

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
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ duration: 0.16 }}
            onClick={(e) => e.stopPropagation()}
            className="hud-panel w-full max-w-2xl max-h-[85vh] flex flex-col rounded-md overflow-hidden"
          >
            {/* Header */}
            <div className="p-4 sm:p-5 border-b border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono-stat text-xs font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700">
                    {slotCount}x
                  </span>
                  <CategoryBadge category={category} />
                  <h2 className="text-sm sm:text-base font-semibold text-slate-100">
                    Select Weapon ({filtered.length})
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close weapon picker"
                  className="rounded-lg bg-slate-800/80 hover:bg-slate-800 border border-slate-700 p-1.5 text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Search Input */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  ref={inputRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={`Search ${category} (e.g. df12, atmaca, monarc)...`}
                  className="w-full rounded-lg bg-slate-950/90 border border-slate-700/80 pl-9 pr-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400/70"
                />
              </div>

              {/* Filters & Sort */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {RARITIES.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRarityFilter(r)}
                      className={`rounded-sm px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                        rarityFilter === r
                          ? 'bg-amber-500/15 text-amber-400 border border-amber-500/40'
                          : 'bg-slate-950 text-slate-400 border border-slate-800 hover:text-slate-200'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>

                <div className="inline-flex rounded-lg bg-slate-900/90 p-0.5 border border-slate-800 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setSortBy('dpm')}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                      sortBy === 'dpm' ? 'bg-slate-800 text-slate-100' : 'text-slate-400'
                    }`}
                  >
                    Sort: DPM
                  </button>
                  <button
                    type="button"
                    onClick={() => setSortBy('burst')}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                      sortBy === 'burst' ? 'bg-slate-800 text-slate-100' : 'text-slate-400'
                    }`}
                  >
                    Sort: Burst
                  </button>
                </div>
              </div>
            </div>

            {/* Scrollable List */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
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
                    className={`w-full text-left rounded-md p-2.5 border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                      isSelected
                        ? 'bg-amber-500/10 border-amber-500/50'
                        : 'bg-slate-950/70 border-slate-800 hover:border-slate-700 hover:bg-slate-900'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {w.imageUrl && (
                        <img
                          src={w.imageUrl}
                          alt={w.name}
                          loading="lazy"
                          className="w-11 h-11 rounded-lg object-cover bg-slate-950 border border-slate-800 shrink-0"
                        />
                      )}
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-slate-100 truncate">
                            {w.name}
                          </span>
                          <RarityBadge rarity={w.rarity} />
                          {isSelected && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-sky-300">
                              <Check className="w-3 h-3" /> Equipped
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400">
                          {w.nation} • {w.source} • Reload {stats.reload.toFixed(2)}s • Range{' '}
                          {stats.range.toFixed(1)} km
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 space-y-0.5">
                      <div className="font-mono-stat text-sm font-semibold text-sky-300">
                        {formatCompact(stats.dpm)} DPM
                      </div>
                      <div className="font-mono-stat text-xs text-slate-400">
                        Burst {formatNumber(stats.burstDamage)}
                      </div>
                    </div>
                  </button>
                );
              })}

              {filtered.length === 0 && (
                <div className="py-10 text-center text-sm text-slate-400">
                  No {category} weapons match "{search}".
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
