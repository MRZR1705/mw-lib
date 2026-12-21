import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, ListFilter, RotateCcw, Search, X } from 'lucide-react';
import type { Rarity, StatMode, Weapon, WeaponCategory } from '../../types/mw';
import {
  getWeaponMetaTags,
  isWeaponMeta,
  META_SEASON,
  META_TAG_LIST,
  META_TAGS,
  type MetaTagId,
  type MetaTagTone,
} from '../../data/meta';
import { formatNumber, matchesSearch } from '../../utils/calculations';
import { CategoryBadge, RarityBadge } from '../Badges';
import { formatMessage, useLang } from '../../i18n/LanguageContext';
import {
  translateNation,
  translateObtainLabel,
  translateWeaponCategory,
} from '../../i18n/labels';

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

const META_TONE_CLASSES: Record<MetaTagTone, string> = {
  orange:
    'bg-orange-500/10 text-orange-700 border-orange-500/25 dark:bg-orange-400/15 dark:text-orange-300 dark:border-orange-400/30',
  amber:
    'bg-amber-500/12 text-amber-800 border-amber-500/25 dark:bg-amber-400/15 dark:text-amber-300 dark:border-amber-400/30',
  yellow:
    'bg-yellow-500/12 text-yellow-800 border-yellow-500/30 dark:bg-yellow-400/15 dark:text-yellow-300 dark:border-yellow-400/30',
  emerald:
    'bg-emerald-500/10 text-emerald-700 border-emerald-500/25 dark:bg-emerald-400/15 dark:text-emerald-300 dark:border-emerald-400/30',
  violet:
    'bg-violet-500/10 text-violet-700 border-violet-500/25 dark:bg-violet-400/15 dark:text-violet-300 dark:border-violet-400/30',
  cyan:
    'bg-cyan-500/10 text-cyan-700 border-cyan-500/25 dark:bg-cyan-400/15 dark:text-cyan-300 dark:border-cyan-400/30',
  sky:
    'bg-sky-500/10 text-sky-700 border-sky-500/25 dark:bg-sky-400/15 dark:text-sky-300 dark:border-sky-400/30',
  indigo:
    'bg-indigo-500/10 text-indigo-700 border-indigo-500/25 dark:bg-indigo-400/15 dark:text-indigo-300 dark:border-indigo-400/30',
  teal:
    'bg-teal-500/10 text-teal-700 border-teal-500/25 dark:bg-teal-400/15 dark:text-teal-300 dark:border-teal-400/30',
};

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
  const { lang, t } = useLang();
  const [search, setSearch] = useState('');
  const [rarityFilter, setRarityFilter] = useState<'All' | Rarity>('All');
  const [sortBy, setSortBy] = useState<'dpm' | 'burst'>('dpm');
  const [metaOnly, setMetaOnly] = useState(false);
  const [selectedMetaTags, setSelectedMetaTags] = useState<MetaTagId[]>([]);
  const [metaMenuOpen, setMetaMenuOpen] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const metaButtonRef = useRef<HTMLButtonElement>(null);
  const metaPopoverRef = useRef<HTMLDivElement>(null);
  const [popoverStyle, setPopoverStyle] = useState<{
    top: number;
    left: number;
    maxHeight: number;
  } | null>(null);

  const updatePopoverPosition = useCallback(() => {
    const btn = metaButtonRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const popoverWidth = 240; // matches w-60
    const margin = 12;
    const gap = 6;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Right-align to trigger button, clamped safely inside viewport
    let left = rect.right - popoverWidth;
    if (left < margin) left = margin;
    if (left + popoverWidth > vw - margin) {
      left = Math.max(margin, vw - margin - popoverWidth);
    }

    const cap = Math.floor(vh * 0.6);
    const spaceBelow = vh - rect.bottom - margin - gap;
    const spaceAbove = rect.top - margin - gap;
    const desiredHeight = Math.min(metaPopoverRef.current?.scrollHeight || 340, cap);
    const flipUp = spaceBelow < desiredHeight && spaceAbove > spaceBelow;

    if (flipUp) {
      const maxHeight = Math.max(160, Math.min(spaceAbove, cap));
      const actualHeight = Math.min(desiredHeight, maxHeight);
      setPopoverStyle({
        top: Math.max(margin, Math.round(rect.top - actualHeight - gap)),
        left: Math.round(left),
        maxHeight,
      });
    } else {
      const maxHeight = Math.max(160, Math.min(spaceBelow, cap));
      setPopoverStyle({
        top: Math.round(rect.bottom + gap),
        left: Math.round(left),
        maxHeight,
      });
    }
  }, []);

  useLayoutEffect(() => {
    if (!metaMenuOpen) {
      setPopoverStyle(null);
      return;
    }
    updatePopoverPosition();
  }, [metaMenuOpen, updatePopoverPosition]);

  useEffect(() => {
    if (!metaMenuOpen) return;
    const handleViewportChange = () => updatePopoverPosition();
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('scroll', handleViewportChange, true);
    return () => {
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('scroll', handleViewportChange, true);
    };
  }, [metaMenuOpen, updatePopoverPosition]);

  useEffect(() => {
    if (isOpen) {
      setSearch('');
      setRarityFilter('All');
      setMetaOnly(false);
      setSelectedMetaTags([]);
      setMetaMenuOpen(false);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen, category]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (metaMenuOpen) {
          e.stopPropagation();
          setMetaMenuOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, metaMenuOpen, onClose]);

  useEffect(() => {
    if (!metaMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      const inButton = metaButtonRef.current?.contains(target) ?? false;
      const inPopover = metaPopoverRef.current?.contains(target) ?? false;
      if (!inButton && !inPopover) {
        setMetaMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [metaMenuOpen]);

  // Count how many weapons in the current slot match each meta tag
  const metaCounts = useMemo(() => {
    let anyMeta = 0;
    const byTag: Record<MetaTagId, number> = {
      meta_s_plus: 0,
      meta_s: 0,
      recommended: 0,
      best_f2p: 0,
      anti_flare: 0,
      anti_air: 0,
      anti_sub: 0,
      burst: 0,
      fast_reload: 0,
    };
    for (const w of weapons) {
      const tags = getWeaponMetaTags(w.id);
      if (isWeaponMeta(w.id)) {
        anyMeta++;
      }
      for (const tag of tags) {
        byTag[tag]++;
      }
    }
    return { anyMeta, byTag };
  }, [weapons]);

  const activeMetaFilterCount = selectedMetaTags.length > 0 ? selectedMetaTags.length : metaOnly ? 1 : 0;

  const toggleMetaOnly = () => {
    setMetaOnly((prev) => {
      const next = !prev;
      if (next) setSelectedMetaTags([]);
      return next;
    });
  };

  const toggleMetaTag = (tagId: MetaTagId) => {
    setMetaOnly(false);
    setSelectedMetaTags((prev) =>
      prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId]
    );
  };

  const resetMetaFilter = () => {
    setMetaOnly(false);
    setSelectedMetaTags([]);
  };

  const filtered = useMemo(() => {
    const list = weapons.filter((w) => {
      if (rarityFilter !== 'All' && w.rarity !== rarityFilter) return false;
      if (selectedMetaTags.length > 0) {
        const tags = getWeaponMetaTags(w.id);
        if (!selectedMetaTags.some((tagId) => tags.includes(tagId))) return false;
      } else if (metaOnly) {
        if (!isWeaponMeta(w.id)) return false;
      }
      return matchesSearch(search, w.name, w.nation, w.rarity, w.source);
    });
    return [...list].sort((a, b) => {
      const sa = a.stats[statMode];
      const sb = b.stats[statMode];
      return sortBy === 'dpm' ? sb.dpm - sa.dpm : sb.burstDamage - sa.burstDamage;
    });
  }, [weapons, rarityFilter, search, sortBy, statMode, metaOnly, selectedMetaTags]);

  const translatedCategory = category ? translateWeaponCategory(category, lang) : '';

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
            <div className="shrink-0 relative z-20 p-5 border-b border-line space-y-3.5 bg-canvas/70">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="font-mono-stat text-xs font-semibold px-2 py-0.5 rounded bg-cobalt-solid text-white">
                    {slotCount}×
                  </span>
                  <CategoryBadge category={category} />
                  <h2 className="text-lg font-semibold tracking-[-0.01em] text-ink">
                    {t.modals.selectWeapon}
                  </h2>
                  <span className="font-mono-stat text-xs text-ink-3">{filtered.length}</span>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={t.modals.closeWeaponPicker}
                  className="inline-flex size-8 items-center justify-center rounded-lg border border-line bg-surface text-ink-3 hover:bg-raised hover:text-ink transition-colors duration-150 cursor-pointer shrink-0"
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
                  placeholder={formatMessage(t.modals.searchWeaponPlaceholder, {
                    category: translatedCategory.toLowerCase(),
                  })}
                  className="h-9 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-ink-3 focus:outline-none focus:border-cobalt transition-colors duration-150"
                />
              </div>

              {/* Single Row: Rarity Filter | Meta Dropdown + Sort Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex h-8 items-center rounded-lg border border-line bg-raised p-0.5 max-w-full overflow-x-auto">
                  {RARITIES.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRarityFilter(r)}
                      className={`h-full rounded-md px-2.5 text-xs whitespace-nowrap transition-colors cursor-pointer ${
                        rarityFilter === r
                          ? 'bg-surface text-ink font-medium shadow-[0_1px_2px_rgba(15,23,42,0.1)]'
                          : 'text-ink-3 hover:text-ink'
                      }`}
                    >
                      {r === 'All' ? t.common.all : r}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {/* Meta Multi-Select Checklist Dropdown */}
                  <div className="relative">
                    <button
                      ref={metaButtonRef}
                      type="button"
                      aria-expanded={metaMenuOpen}
                      aria-haspopup="menu"
                      onClick={() => setMetaMenuOpen((prev) => !prev)}
                      className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                        activeMetaFilterCount > 0 || metaMenuOpen
                          ? 'bg-cobalt-soft border-cobalt-border text-cobalt font-medium'
                          : 'bg-surface border-line text-ink-2 hover:bg-raised hover:text-ink'
                      }`}
                    >
                      <ListFilter className="size-3.5 shrink-0" strokeWidth={1.5} />
                      <span>
                        {activeMetaFilterCount > 0
                          ? `${t.modals.metaFilter} (${activeMetaFilterCount})`
                          : t.modals.metaFilter}
                      </span>
                      <ChevronDown
                        className={`size-3.5 shrink-0 transition-transform duration-150 ${
                          metaMenuOpen ? 'rotate-180' : ''
                        }`}
                        strokeWidth={1.5}
                      />
                    </button>

                    {metaMenuOpen &&
                      createPortal(
                        <div
                          ref={metaPopoverRef}
                          role="menu"
                          onClick={(e) => e.stopPropagation()}
                          style={{
                            position: 'fixed',
                            top: popoverStyle?.top ?? -9999,
                            left: popoverStyle?.left ?? -9999,
                            maxHeight: popoverStyle?.maxHeight ?? '60vh',
                          }}
                          className="z-[70] w-60 flex flex-col max-h-[60vh] rounded-xl border border-line-strong bg-surface shadow-[var(--c-shadow-overlay)] overflow-hidden"
                        >
                          <div className="flex-1 overflow-y-auto modal-scrollbar p-1.5 space-y-0.5">
                            {/* Top Option: Meta Only */}
                            <button
                              type="button"
                              role="menuitemcheckbox"
                              aria-checked={metaOnly}
                              onClick={toggleMetaOnly}
                              className="w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs hover:bg-raised transition-colors cursor-pointer"
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <span
                                  className={`inline-flex size-4 items-center justify-center rounded border transition-colors shrink-0 ${
                                    metaOnly
                                      ? 'bg-cobalt-solid border-cobalt-solid text-white'
                                      : 'border-line-strong bg-canvas'
                                  }`}
                                >
                                  {metaOnly && <Check className="size-3" strokeWidth={2.5} />}
                                </span>
                                <span className="font-medium text-ink truncate">
                                  {t.modals.metaOnly}
                                </span>
                              </span>
                              <span className="font-mono-stat text-[11px] text-ink-3 shrink-0">
                                {metaCounts.anyMeta}
                              </span>
                            </button>

                            <div className="my-1 border-t border-line" />

                            {/* Specific Meta Tag Checkboxes */}
                            {META_TAG_LIST.map(([tagId, meta]) => {
                              const checked = selectedMetaTags.includes(tagId);
                              const count = metaCounts.byTag[tagId];
                              return (
                                <button
                                  key={tagId}
                                  type="button"
                                  role="menuitemcheckbox"
                                  aria-checked={checked}
                                  onClick={() => toggleMetaTag(tagId)}
                                  className="w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs hover:bg-raised transition-colors cursor-pointer"
                                >
                                  <span className="flex items-center gap-2 min-w-0">
                                    <span
                                      className={`inline-flex size-4 items-center justify-center rounded border transition-colors shrink-0 ${
                                        checked
                                          ? 'bg-cobalt-solid border-cobalt-solid text-white'
                                          : 'border-line-strong bg-canvas'
                                      }`}
                                    >
                                      {checked && <Check className="size-3" strokeWidth={2.5} />}
                                    </span>
                                    <span
                                      className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-medium leading-none truncate ${META_TONE_CLASSES[meta.tone]}`}
                                    >
                                      {lang === 'id' ? meta.labelId : meta.labelEn}
                                    </span>
                                  </span>
                                  <span className="font-mono-stat text-[11px] text-ink-3 shrink-0">
                                    {count}
                                  </span>
                                </button>
                              );
                            })}
                          </div>

                          {/* Popover Footer: Season + Reset */}
                          <div className="shrink-0 flex items-center justify-between gap-2 border-t border-line bg-canvas/70 px-3 py-2 text-[11px]">
                            <span className="text-ink-3 font-mono-stat">
                              {formatMessage(t.modals.metaSeasonLabel, { season: META_SEASON })}
                            </span>
                            {activeMetaFilterCount > 0 && (
                              <button
                                type="button"
                                onClick={resetMetaFilter}
                                className="inline-flex items-center gap-1 font-medium text-cobalt hover:underline cursor-pointer"
                              >
                                <RotateCcw className="size-3" strokeWidth={1.6} />
                                {t.common.reset}
                              </button>
                            )}
                          </div>
                        </div>,
                        document.body
                      )}
                  </div>

                  {/* DPM | Burst Sort Toggle */}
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
                      {t.modals.sortDpm}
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
                      {t.modals.sortBurst}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Scrollable List (min-h keeps modal height stable when filter returns 0-1 items) */}
            <div className="flex-1 min-h-[340px] overflow-y-auto modal-scrollbar p-3 space-y-2 bg-canvas/50">
              {filtered.map((w) => {
                const stats = w.stats[statMode];
                const isSelected = w.id === currentWeaponId;
                const metaTags = getWeaponMetaTags(w.id).slice(0, 3);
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
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-semibold text-ink truncate">
                            {w.name}
                          </span>
                          <RarityBadge rarity={w.rarity} />
                          {metaTags.map((tagId) => {
                            const meta = META_TAGS[tagId];
                            return (
                              <span
                                key={tagId}
                                className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-medium leading-none whitespace-nowrap ${META_TONE_CLASSES[meta.tone]}`}
                              >
                                {lang === 'id' ? meta.labelId : meta.labelEn}
                              </span>
                            );
                          })}
                          {isSelected && (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-cobalt">
                              <Check className="size-3.5" strokeWidth={2} /> {t.common.equipped}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-ink-3">
                          {translateNation(w.nation, lang)} · {translateObtainLabel(w.source, lang)} · {t.modals.reloadShort} {stats.reload.toFixed(2)} {t.common.sec} · {t.modals.rangeShort}{' '}
                          {stats.range.toFixed(1)} km
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 space-y-0.5">
                      <div className="font-mono-stat text-[13px] font-semibold text-cobalt">
                        {formatNumber(stats.dpm)} DPM
                      </div>
                      <div className="font-mono-stat text-xs text-ink-3">
                        {t.modals.burstLabel} {formatNumber(stats.burstDamage)}
                      </div>
                    </div>
                  </button>
                );
              })}

              {filtered.length === 0 && (
                <div className="py-12 text-center text-sm text-ink-3 space-y-2">
                  <p>
                    {search.trim()
                      ? formatMessage(t.modals.noWeaponsSearch, {
                          category: translatedCategory,
                          query: search,
                        })
                      : formatMessage(t.modals.noWeaponsMetaFilter, {
                          category: translatedCategory,
                        })}
                  </p>
                  {activeMetaFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={resetMetaFilter}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs text-ink-2 hover:bg-raised hover:text-ink transition-colors cursor-pointer"
                    >
                      <RotateCcw className="size-3" strokeWidth={1.5} />
                      {t.common.reset}
                    </button>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
