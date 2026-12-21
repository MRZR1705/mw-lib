import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Search, X } from 'lucide-react';
import type { Rarity, Ship, ShipClass, StatMode, Tier } from '../../types/mw';
import { formatNumber, matchesSearch } from '../../utils/calculations';
import { RarityBadge } from '../Badges';
import { formatMessage, useLang } from '../../i18n/LanguageContext';
import { translateNation, translateShipClass } from '../../i18n/labels';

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
  title,
  currentShipId,
  ships,
  statMode,
  onSelect,
  onClose,
}: ShipPickerModalProps) {
  const { lang, t } = useLang();
  const displayTitle = title ?? t.modals.selectWarship;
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
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--c-backdrop)] backdrop-blur-[2px] p-3 sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="bridge-panel w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl overflow-hidden shadow-2xl"
          >
            {/* Header */}
            <div className="p-5 border-b border-line space-y-3.5 bg-canvas/70">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-baseline gap-2">
                  <h2 className="text-lg font-semibold tracking-[-0.01em] text-ink">{displayTitle}</h2>
                  <span className="font-mono-stat text-xs text-ink-3">{filtered.length}</span>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={t.modals.closeShipPicker}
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
                  placeholder={t.modals.searchShipPlaceholder}
                  className="h-9 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-ink-3 focus:outline-none focus:border-cobalt transition-colors duration-150"
                />
              </div>

              {/* Filters & Sort */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="inline-flex h-8 items-center rounded-lg border border-line bg-raised p-0.5">
                    {TIERS.map((tItem) => (
                      <button
                        key={String(tItem)}
                        type="button"
                        onClick={() => setTierFilter(tItem)}
                        className={`h-full rounded-md px-2 font-mono-stat text-xs transition-colors cursor-pointer ${tierFilter === tItem
                            ? 'bg-surface text-ink font-medium shadow-[0_1px_2px_rgba(15,23,42,0.1)]'
                            : 'text-ink-3 hover:text-ink'
                          }`}
                      >
                        {tItem === 'All' ? t.common.all : `T${tItem}`}
                      </button>
                    ))}
                  </div>

                  <select
                    value={classFilter}
                    onChange={(e) => setClassFilter(e.target.value as 'All' | ShipClass)}
                    aria-label={t.modals.filterByClass}
                    className="h-8 rounded-lg bg-surface border border-line px-2.5 text-xs text-ink focus:outline-none focus:border-cobalt"
                  >
                    {CLASSES.map((c) => (
                      <option key={c} value={c} className="bg-surface text-ink">
                        {c === 'All' ? t.modals.allClasses : translateShipClass(c, lang)}
                      </option>
                    ))}
                  </select>

                  <select
                    value={rarityFilter}
                    onChange={(e) => setRarityFilter(e.target.value as 'All' | Rarity)}
                    aria-label={t.modals.filterByRarity}
                    className="h-8 rounded-lg bg-surface border border-line px-2.5 text-xs text-ink focus:outline-none focus:border-cobalt"
                  >
                    {RARITIES.map((r) => (
                      <option key={r} value={r} className="bg-surface text-ink">
                        {r === 'All' ? t.modals.allRarities : r}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="inline-flex h-8 items-center rounded-lg bg-raised p-0.5 border border-line text-xs">
                  {(['hp', 'speed', 'name'] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setSortBy(k)}
                      className={`h-full rounded-md px-2.5 transition-colors cursor-pointer ${sortBy === k
                          ? 'bg-surface text-ink font-medium shadow-[0_1px_2px_rgba(15,23,42,0.1)]'
                          : 'text-ink-3 hover:text-ink'
                        }`}
                    >
                      {k === 'hp' ? t.modals.sortHp : k === 'speed' ? t.modals.sortSpeed : t.modals.sortName}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Scrollable Ship List */}
            <div className="flex-1 overflow-y-auto modal-scrollbar p-3 space-y-2 bg-canvas/50">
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
                    className={`w-full text-left rounded-xl p-3 border transition-colors duration-150 flex items-center justify-between gap-3 cursor-pointer ${isSelected
                        ? 'bg-surface border-cobalt-border shadow-[var(--c-shadow-card)]'
                        : 'bg-surface border-line hover:border-line-strong hover:bg-canvas/60'
                      }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {s.imageUrl && (
                        <img
                          src={s.imageUrl}
                          alt={s.name}
                          loading="lazy"
                          className="w-14 h-10 rounded-lg object-cover bg-raised border border-line shrink-0"
                        />
                      )}
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono-stat text-xs text-ink-3">T{s.tier}</span>
                          <span className="text-sm font-semibold text-ink truncate">
                            {s.name}
                          </span>
                          <RarityBadge rarity={s.rarity} />
                          {isSelected && (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-cobalt">
                              <Check className="size-3.5" strokeWidth={2} /> {t.common.selected}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-ink-3">
                          {translateShipClass(s.shipClass, lang)} · {translateNation(s.nation, lang)} ·{' '}
                          <span className="font-mono-stat">{s.hullCode}</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 space-y-0.5">
                      <div className="font-mono-stat text-[13px] font-medium text-ink">
                        {formatNumber(stats.hp)} HP
                      </div>
                      <div className="font-mono-stat text-xs text-ink-3">
                        {stats.speed.toFixed(1)} kts
                      </div>
                    </div>
                  </button>
                );
              })}

              {filtered.length === 0 && (
                <div className="py-12 text-center text-sm text-ink-3">
                  {formatMessage(t.modals.noShipsSearch, { query: search })}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
