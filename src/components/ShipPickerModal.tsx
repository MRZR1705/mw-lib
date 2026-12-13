import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Search, X } from 'lucide-react';
import type { Rarity, Ship, ShipClass, StatMode, Tier } from '../types/mw';
import { formatNumber, matchesSearch } from '../utils/calculations';
import { RarityBadge } from './Badges';

interface ShipPickerModalProps {
  isOpen: boolean;
  title?: string;
  currentShipId: string;
  ships: Ship[];
  statMode: StatMode;
  onSelect: (shipId: string) => void;
  onClose: () => void;
}

const TIERS: Array<'All' | Tier> = ['All', 3, 2, 1];
const RARITIES: Array<'All' | Rarity> = ['All', 'Common', 'Rare', 'Epic', 'Legendary'];
const CLASSES: Array<'All' | ShipClass> = [
  'All',
  'Corvette',
  'Frigate',
  'Destroyer',
  'Cruiser',
  'Battleship',
  'Aircraft Carrier',
  'Assault Carrier',
  'Submarine',
  'Ekranoplan',
  'Assault Landing Ship',
  'Hovercraft',
];

export function ShipPickerModal({
  isOpen,
  title = 'Select Warship',
  currentShipId,
  ships,
  statMode,
  onSelect,
  onClose,
}: ShipPickerModalProps) {
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<'All' | Tier>('All');
  const [classFilter, setClassFilter] = useState<'All' | ShipClass>('All');
  const [rarityFilter, setRarityFilter] = useState<'All' | Rarity>('All');
  const [sortBy, setSortBy] = useState<'hp' | 'speed' | 'name'>('hp');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setSearch('');
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const filtered = useMemo(() => {
    const list = ships.filter((s) => {
      if (tierFilter !== 'All' && s.tier !== tierFilter) return false;
      if (classFilter !== 'All' && s.shipClass !== classFilter) return false;
      if (rarityFilter !== 'All' && s.rarity !== rarityFilter) return false;
      return matchesSearch(search, s.name, s.hullCode, s.nation, s.shipClass, s.rarity);
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      const sa = a.stats[statMode];
      const sb = b.stats[statMode];
      return sortBy === 'hp' ? sb.hp - sa.hp : sb.speed - sa.speed;
    });
  }, [ships, tierFilter, classFilter, rarityFilter, search, sortBy, statMode]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ duration: 0.16 }}
            onClick={(e) => e.stopPropagation()}
            className="hud-panel w-full max-w-2xl max-h-[88vh] flex flex-col rounded-md overflow-hidden"
          >
            {/* Header */}
            <div className="p-4 sm:p-5 border-b border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm sm:text-base font-semibold text-slate-100">
                  {title} ({filtered.length})
                </h2>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close ship picker"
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
                  placeholder="Search ship name, hull code, nation (e.g. zumwalt, 055a, iowa)..."
                  className="w-full rounded-lg bg-slate-950/90 border border-slate-700/80 pl-9 pr-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400/70"
                />
              </div>

              {/* Filters & Sort */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {TIERS.map((t) => (
                    <button
                      key={String(t)}
                      type="button"
                      onClick={() => setTierFilter(t)}
                      className={`rounded-sm px-2 py-0.5 text-[11px] font-mono-stat font-medium transition-colors cursor-pointer ${
                        tierFilter === t
                          ? 'bg-amber-500/15 text-amber-400 border border-amber-500/40'
                          : 'bg-slate-950 text-slate-400 border border-slate-800 hover:text-slate-200'
                      }`}
                    >
                      {t === 'All' ? 'All Tiers' : `T${t}`}
                    </button>
                  ))}

                  <select
                    value={classFilter}
                    onChange={(e) => setClassFilter(e.target.value as 'All' | ShipClass)}
                    aria-label="Filter by class"
                    className="rounded-md bg-slate-900/90 border border-slate-800 px-2 py-1 text-[11px] text-slate-200 focus:outline-none focus:border-sky-400/60"
                  >
                    {CLASSES.map((c) => (
                      <option key={c} value={c} className="bg-slate-900">
                        {c === 'All' ? 'All Classes' : c}
                      </option>
                    ))}
                  </select>

                  <select
                    value={rarityFilter}
                    onChange={(e) => setRarityFilter(e.target.value as 'All' | Rarity)}
                    aria-label="Filter by rarity"
                    className="rounded-md bg-slate-900/90 border border-slate-800 px-2 py-1 text-[11px] text-slate-200 focus:outline-none focus:border-sky-400/60"
                  >
                    {RARITIES.map((r) => (
                      <option key={r} value={r} className="bg-slate-900">
                        {r === 'All' ? 'All Rarities' : r}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="inline-flex rounded-lg bg-slate-900/90 p-0.5 border border-slate-800 text-[11px]">
                  {(['hp', 'speed', 'name'] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setSortBy(k)}
                      className={`rounded-md px-2 py-1 font-medium capitalize transition-colors cursor-pointer ${
                        sortBy === k ? 'bg-slate-800 text-slate-100' : 'text-slate-400'
                      }`}
                    >
                      {k === 'hp' ? 'HP' : k}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Scrollable Ship List */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {filtered.slice(0, 80).map((s) => {
                const stats = s.stats[statMode];
                const isSelected = s.id === currentShipId;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      onSelect(s.id);
                      onClose();
                    }}
                    className={`w-full text-left rounded-md p-2.5 border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                      isSelected
                        ? 'bg-amber-500/10 border-amber-500/50'
                        : 'bg-slate-950/70 border-slate-800 hover:border-slate-700 hover:bg-slate-900'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {s.imageUrl && (
                        <img
                          src={s.imageUrl}
                          alt={s.name}
                          loading="lazy"
                          className="w-14 h-10 rounded-lg object-cover bg-slate-950 border border-slate-800 shrink-0"
                        />
                      )}
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono-stat text-[10px] text-slate-300 bg-slate-800 border border-slate-700 px-1.5 py-0.5 rounded">
                            T{s.tier}
                          </span>
                          <span className="text-sm font-semibold text-slate-100 truncate">
                            {s.name}
                          </span>
                          <RarityBadge rarity={s.rarity} />
                          {isSelected && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-sky-300">
                              <Check className="w-3 h-3" /> Selected
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400">
                          {s.shipClass} • {s.nation} • {s.hullCode}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 space-y-0.5">
                      <div className="font-mono-stat text-sm font-semibold text-emerald-300">
                        {formatNumber(stats.hp)} HP
                      </div>
                      <div className="font-mono-stat text-xs text-slate-400">
                        {stats.speed.toFixed(1)} kts
                      </div>
                    </div>
                  </button>
                );
              })}

              {filtered.length === 0 && (
                <div className="py-10 text-center text-sm text-slate-400">
                  No ships match "{search}".
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
