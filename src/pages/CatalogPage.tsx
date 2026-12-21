import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Anchor,
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  Bookmark,
  ChevronDown,
  Crosshair,
  Eye,
  GitCompareArrows,
  ListFilter,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Wrench,
  X,
} from 'lucide-react';
import { SHIPS } from '../data/ships';
import { WEAPONS } from '../data/weapons';
import type { Rarity, Ship, ShipClass, StatMode, Tier, Weapon, WeaponCategory } from '../types/mw';
import {
  calculateLoadoutSummary,
  formatNumber,
  getDefaultLoadout,
  getRarityStyles,
  matchesSearch,
  WEAPON_CATEGORIES,
} from '../utils/calculations';
import { useLang, formatMessage } from '../i18n/LanguageContext';
import { translateNation, translateShipClass, translateWeaponCategory } from '../i18n/labels';
import { HowToObtain } from '../components/HowToObtain';
import { SavedBuildsModal } from '../components/modals/SavedBuildsModal';
import { ShipDetailModal } from '../components/modals/ShipDetailModal';
import { WeaponDetailModal } from '../components/modals/WeaponDetailModal';
import { deleteBuild, getSavedBuilds, type SavedBuild } from '../utils/savedBuilds';

interface CatalogViewProps {
  statMode: StatMode;
  externalSearch?: string;
  onExternalSearchChange?: (value: string) => void;
  onOpenInBuilder: (shipId: string) => void;
  onLoadSavedBuild?: (build: SavedBuild) => void;
  onCompareShip: (shipId: string) => void;
  onCompareWeapon: (weaponId: string) => void;
}

type CatalogSubTab = 'ships' | 'weapons';
type SortKey = 'hp' | 'speed' | 'burst' | 'dpm';

const SHIP_CLASSES: Array<'All' | ShipClass> = [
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

const TIERS: Array<'All' | Tier> = ['All', 3, 2, 1];

const RARITIES: Array<'All' | Rarity> = ['All', 'Common', 'Rare', 'Epic', 'Legendary'];

export function CatalogPage({
  statMode,
  externalSearch,
  onExternalSearchChange,
  onOpenInBuilder,
  onLoadSavedBuild,
  onCompareShip,
  onCompareWeapon,
}: CatalogViewProps) {
  const { lang, t } = useLang();
  const [subTab, setSubTab] = useState<CatalogSubTab>('ships');
  const [internalSearch, setInternalSearch] = useState('');
  const search = externalSearch !== undefined ? externalSearch : internalSearch;
  const setSearch = onExternalSearchChange ?? setInternalSearch;
  const [rarityFilter, setRarityFilter] = useState<'All' | Rarity>('All');
  const [tierFilter, setTierFilter] = useState<'All' | Tier>(3);
  const [shipClassFilter, setShipClassFilter] = useState<'All' | ShipClass>('All');
  const [weaponCatFilter, setWeaponCatFilter] = useState<'All' | WeaponCategory>('All');
  const [sortKey, setSortKey] = useState<SortKey>('dpm');
  const [sortAsc, setSortAsc] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(24);
  const [selectedWeapon, setSelectedWeapon] = useState<Weapon | null>(null);
  const [selectedShip, setSelectedShip] = useState<Ship | null>(null);
  const [savedBuilds, setSavedBuilds] = useState<SavedBuild[]>(() => getSavedBuilds());
  const [showSavedModal, setShowSavedModal] = useState(false);

  // Sidebar & Mobile Drawer state
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [openAccordions, setOpenAccordions] = useState({
    tier: true,
    rarity: true,
    classCat: true,
  });

  const activeFilterCount =
    (tierFilter !== 'All' ? 1 : 0) +
    (rarityFilter !== 'All' ? 1 : 0) +
    (subTab === 'ships' ? (shipClassFilter !== 'All' ? 1 : 0) : weaponCatFilter !== 'All' ? 1 : 0);

  const handleResetFilters = () => {
    setTierFilter('All');
    setRarityFilter('All');
    setShipClassFilter('All');
    setWeaponCatFilter('All');
    setVisibleLimit(24);
  };

  const toggleAccordion = (key: 'tier' | 'rarity' | 'classCat') => {
    setOpenAccordions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  useEffect(() => {
    const onPopState = () => {
      setSelectedWeapon(null);
      setSelectedShip(null);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const openWeaponStats = (weapon: Weapon) => {
    window.history.pushState({ modal: 'catalog-weapon-stats', weaponId: weapon.id }, '');
    setSelectedWeapon(weapon);
  };

  const openShipStats = (ship: Ship) => {
    window.history.pushState({ modal: 'catalog-ship-stats', shipId: ship.id }, '');
    setSelectedShip(ship);
  };

  const enrichedShips = useMemo(() => {
    return SHIPS.map((ship) => {
      const summary = calculateLoadoutSummary(ship, getDefaultLoadout(ship), statMode);
      return {
        ship,
        stats: ship.stats[statMode],
        burst: summary.totalBurstDamage,
        dpm: summary.totalDpm,
        antiAirDpm: summary.antiAirDpm,
      };
    });
  }, [statMode]);

  const maxShipHp = useMemo(
    () => Math.max(...enrichedShips.map((s) => s.stats.hp), 1),
    [enrichedShips]
  );
  const maxShipSpeed = useMemo(
    () => Math.max(...enrichedShips.map((s) => s.stats.speed), 1),
    [enrichedShips]
  );
  const maxShipDpm = useMemo(
    () => Math.max(...enrichedShips.map((s) => s.dpm), 1),
    [enrichedShips]
  );

  const filteredShips = useMemo(() => {
    const list = enrichedShips.filter(({ ship }) => {
      if (tierFilter !== 'All' && ship.tier !== tierFilter) return false;
      if (rarityFilter !== 'All' && ship.rarity !== rarityFilter) return false;
      if (shipClassFilter !== 'All' && ship.shipClass !== shipClassFilter) return false;
      return matchesSearch(search, ship.name, ship.hullCode, ship.nation, ship.shipClass);
    });

    list.sort((a, b) => {
      let valA = 0;
      let valB = 0;
      if (sortKey === 'hp') {
        valA = a.stats.hp;
        valB = b.stats.hp;
      } else if (sortKey === 'speed') {
        valA = a.stats.speed;
        valB = b.stats.speed;
      } else if (sortKey === 'burst') {
        valA = a.burst;
        valB = b.burst;
      } else {
        valA = a.dpm;
        valB = b.dpm;
      }
      return sortAsc ? valA - valB : valB - valA;
    });

    return list;
  }, [enrichedShips, search, tierFilter, rarityFilter, shipClassFilter, sortKey, sortAsc]);

  const maxWeaponBurst = useMemo(
    () => Math.max(...WEAPONS.map((w) => w.stats[statMode].burstDamage), 1),
    [statMode]
  );
  const maxWeaponDpm = useMemo(
    () => Math.max(...WEAPONS.map((w) => w.stats[statMode].dpm), 1),
    [statMode]
  );

  const filteredWeapons = useMemo(() => {
    const list = WEAPONS.filter((w) => {
      if (tierFilter !== 'All' && w.tier !== tierFilter) return false;
      if (rarityFilter !== 'All' && w.rarity !== rarityFilter) return false;
      if (weaponCatFilter !== 'All' && w.category !== weaponCatFilter) return false;
      return matchesSearch(search, w.name, w.nation, w.category, w.rarity);
    });

    list.sort((a, b) => {
      const sa = a.stats[statMode];
      const sb = b.stats[statMode];
      let valA = 0;
      let valB = 0;
      if (sortKey === 'burst') {
        valA = sa.burstDamage;
        valB = sb.burstDamage;
      } else if (sortKey === 'speed') {
        valA = sa.projectileSpeed;
        valB = sb.projectileSpeed;
      } else if (sortKey === 'hp') {
        // Fallback for HP when in weapon view: range
        valA = sa.range;
        valB = sb.range;
      } else {
        valA = sa.dpm;
        valB = sb.dpm;
      }
      return sortAsc ? valA - valB : valB - valA;
    });

    return list;
  }, [search, tierFilter, rarityFilter, weaponCatFilter, sortKey, sortAsc, statMode]);

  const renderFilterSidebarContent = (isMobile = false) => (
    <div>
      {/* Sidebar header + reset */}
      <div className="flex h-8 items-center justify-between">
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-semibold text-ink">{t.catalog.filters}</span>
          {activeFilterCount > 0 && (
            <span className="font-mono-stat text-xs text-cobalt">
              {formatMessage(t.catalog.activeCount, { count: activeFilterCount })}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={activeFilterCount === 0}
            onClick={handleResetFilters}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs text-ink-2 hover:bg-raised hover:text-ink disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-150 cursor-pointer"
          >
            <RotateCcw className="size-3.5" strokeWidth={1.5} />
            {t.common.reset}
          </button>
          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              aria-label={t.catalog.closeFilters}
              className="inline-flex size-8 items-center justify-center rounded-lg text-ink-3 hover:bg-raised hover:text-ink transition-colors duration-150 cursor-pointer"
            >
              <X className="size-4" strokeWidth={1.5} />
            </button>
          )}
        </div>
      </div>

      {/* Tier */}
      <FilterSection
        label={t.catalog.tier}
        open={openAccordions.tier}
        onToggle={() => toggleAccordion('tier')}
      >
        <div className="grid grid-cols-4 gap-1 rounded-lg bg-canvas p-1 border border-line">
          {TIERS.map((tItem) => {
            const active = tierFilter === tItem;
            return (
              <button
                key={String(tItem)}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setTierFilter(tItem);
                  setVisibleLimit(24);
                }}
                className={`h-7 rounded-md text-xs font-mono-stat transition-colors duration-150 cursor-pointer ${
                  active
                    ? 'bg-surface text-ink font-medium shadow-[0_1px_2px_rgba(15,23,42,0.1)]'
                    : 'text-ink-3 hover:text-ink'
                }`}
              >
                {tItem === 'All' ? t.common.all : `T${tItem}`}
              </button>
            );
          })}
        </div>
      </FilterSection>

      {/* Rarity */}
      <FilterSection
        label={t.catalog.rarity}
        open={openAccordions.rarity}
        onToggle={() => toggleAccordion('rarity')}
      >
        <div className="flex flex-col gap-0.5">
          {RARITIES.map((r) => (
            <FilterRow
              key={r}
              active={rarityFilter === r}
              onClick={() => {
                setRarityFilter(r);
                setVisibleLimit(24);
              }}
            >
              <span className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className={`size-1.5 rounded-full ${
                    r === 'All' ? 'bg-ink-3/40' : getRarityStyles(r).dot
                  }`}
                />
                {r === 'All' ? t.common.all : r}
              </span>
            </FilterRow>
          ))}
        </div>
      </FilterSection>

      {/* Class / Category */}
      <FilterSection
        label={subTab === 'ships' ? t.catalog.class : t.catalog.category}
        open={openAccordions.classCat}
        onToggle={() => toggleAccordion('classCat')}
      >
        <div className="flex flex-col gap-0.5">
          {subTab === 'ships'
            ? SHIP_CLASSES.map((cls) => (
                <FilterRow
                  key={cls}
                  active={shipClassFilter === cls}
                  onClick={() => {
                    setShipClassFilter(cls);
                    setVisibleLimit(24);
                  }}
                >
                  <span className="truncate">
                    {cls === 'All' ? t.common.all : translateShipClass(cls, lang)}
                  </span>
                </FilterRow>
              ))
            : (['All', ...WEAPON_CATEGORIES] as const).map((cat) => (
                <FilterRow
                  key={cat}
                  active={weaponCatFilter === cat}
                  onClick={() => {
                    setWeaponCatFilter(cat);
                    setVisibleLimit(24);
                  }}
                >
                  <span className="truncate">
                    {cat === 'All' ? t.common.all : translateWeaponCategory(cat, lang)}
                  </span>
                </FilterRow>
              ))}
        </div>
      </FilterSection>
    </div>
  );

  const activeCount = subTab === 'ships' ? filteredShips.length : filteredWeapons.length;
  const controlClass =
    'h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-[13px] text-ink shadow-[var(--c-shadow-card)] transition-colors duration-150 hover:border-line-strong cursor-pointer';

  return (
    <div className="space-y-5">
      {/* Compact Toolbar: Sub-tabs | Count | Sort | Collapsible Filter Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Desktop Collapsible Filter Toggle */}
          <button
            type="button"
            onClick={() => setDesktopSidebarOpen((prev) => !prev)}
            aria-pressed={desktopSidebarOpen}
            className={`hidden lg:inline-flex ${controlClass}`}
          >
            {desktopSidebarOpen ? (
              <PanelLeftClose className="size-4 text-ink-2" strokeWidth={1.5} />
            ) : (
              <PanelLeftOpen className="size-4 text-ink-2" strokeWidth={1.5} />
            )}
            <span>{desktopSidebarOpen ? t.catalog.hideFilters : t.catalog.filters}</span>
            {activeFilterCount > 0 && (
              <span className="font-mono-stat text-xs font-medium text-cobalt">
                {activeFilterCount}
              </span>
            )}
          </button>

          {/* Mobile Drawer Trigger */}
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className={`inline-flex lg:hidden ${controlClass}`}
          >
            <ListFilter className="size-4 text-ink-2" strokeWidth={1.5} />
            <span>{t.catalog.filters}</span>
            {activeFilterCount > 0 && (
              <span className="font-mono-stat text-xs font-medium text-cobalt">
                {activeFilterCount}
              </span>
            )}
          </button>

          {/* Ships / Weapons Sub-tab */}
          <div
            role="tablist"
            aria-label={t.catalog.catalogAriaLabel}
            className="inline-flex h-9 items-center rounded-lg border border-line bg-raised p-0.5"
          >
            {(
              [
                { id: 'ships', label: t.catalog.ships, count: SHIPS.length, Icon: Anchor },
                { id: 'weapons', label: t.catalog.weapons, count: WEAPONS.length, Icon: Crosshair },
              ] as const
            ).map(({ id, label, count, Icon }) => {
              const active = subTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setSubTab(id);
                    setVisibleLimit(24);
                  }}
                  className={`flex h-full items-center gap-2 rounded-md px-3 text-[13px] transition-colors duration-150 cursor-pointer ${
                    active
                      ? 'bg-surface text-ink font-medium shadow-[0_1px_2px_rgba(15,23,42,0.1)]'
                      : 'text-ink-3 hover:text-ink-2'
                  }`}
                >
                  <Icon className="size-4" strokeWidth={1.5} />
                  {label}
                  <span className="font-mono-stat text-xs text-ink-3">{count}</span>
                </button>
              );
            })}
          </div>

          <span className="hidden sm:inline text-xs text-ink-3 font-mono-stat">
            {formatMessage(t.catalog.results, { count: formatNumber(activeCount) })}
          </span>
        </div>

        {/* Sort Controls + Quick Saved Builds Access */}
        <div className="flex flex-wrap items-center gap-2">
          <label className={`inline-flex ${controlClass}`}>
            <span className="text-ink-3">{t.catalog.sort}</span>
            <select
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
              aria-label={t.catalog.sortByAria}
              className="bg-transparent text-[13px] font-medium text-ink focus:outline-none cursor-pointer"
            >
              <option value="dpm" className="bg-surface text-ink">
                {t.catalog.sortDpm}
              </option>
              <option value="burst" className="bg-surface text-ink">
                {t.catalog.sortBurst}
              </option>
              <option value="hp" className="bg-surface text-ink">
                {subTab === 'ships' ? t.catalog.sortHp : t.catalog.sortRange}
              </option>
              <option value="speed" className="bg-surface text-ink">
                {subTab === 'ships' ? t.catalog.sortSpeed : t.catalog.sortVelocity}
              </option>
            </select>
          </label>

          <button
            type="button"
            onClick={() => setSortAsc((prev) => !prev)}
            title={sortAsc ? t.catalog.ascending : t.catalog.descending}
            aria-label={sortAsc ? t.catalog.sortedAsc : t.catalog.sortedDesc}
            className="inline-flex size-9 items-center justify-center rounded-lg border border-line bg-surface text-ink-2 shadow-[var(--c-shadow-card)] hover:border-line-strong hover:text-ink transition-colors duration-150 cursor-pointer"
          >
            {sortAsc ? (
              <ArrowUpNarrowWide className="size-4" strokeWidth={1.5} />
            ) : (
              <ArrowDownWideNarrow className="size-4" strokeWidth={1.5} />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setSavedBuilds(getSavedBuilds());
              setShowSavedModal(true);
            }}
            className={`inline-flex ${controlClass}`}
          >
            <Bookmark className="size-4 text-cobalt shrink-0" strokeWidth={1.5} />
            <span>{t.catalog.savedBuilds}</span>
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-cobalt-soft border border-cobalt-border px-1.5 font-mono-stat text-[11px] font-medium text-cobalt">
              {savedBuilds.length}
            </span>
          </button>
        </div>
      </div>

      {/* Main Layout: Collapsible Left Sidebar + Auto-Expanding Spacious Card Grid */}
      <div className="flex items-start gap-6">
        {desktopSidebarOpen && (
          <aside className="hidden lg:block w-64 shrink-0 sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto bridge-panel rounded-xl p-4">
            {renderFilterSidebarContent(false)}
          </aside>
        )}

        <div className="flex-1 min-w-0">
          <AnimatePresence mode="wait" initial={false}>
            {subTab === 'ships' ? (
              <motion.div
                key="ships-grid"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.12 } }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className={`grid grid-cols-1 md:grid-cols-2 ${
                  desktopSidebarOpen ? 'xl:grid-cols-3' : 'lg:grid-cols-3 xl:grid-cols-4'
                } gap-5`}
              >
                {filteredShips.slice(0, visibleLimit).map(({ ship, stats, burst, dpm, antiAirDpm }) => (
                  <ShipCard
                    key={ship.id}
                    ship={ship}
                    stats={stats}
                    burst={burst}
                    dpm={dpm}
                    antiAirDpm={antiAirDpm}
                    maxHp={maxShipHp}
                    maxSpeed={maxShipSpeed}
                    maxDpm={maxShipDpm}
                    onViewStats={() => openShipStats(ship)}
                    onOpenInBuilder={() => onOpenInBuilder(ship.id)}
                    onCompareShip={() => onCompareShip(ship.id)}
                  />
                ))}
                {filteredShips.length > visibleLimit && (
                  <ShowMoreButton
                    remaining={filteredShips.length - visibleLimit}
                    onClick={() => setVisibleLimit((prev) => prev + 24)}
                  />
                )}
                {filteredShips.length === 0 && (
                  <EmptyResults
                    label={t.catalog.noShipsMatch}
                    canReset={activeFilterCount > 0 || search.length > 0}
                    onReset={() => {
                      handleResetFilters();
                      setSearch('');
                    }}
                  />
                )}
              </motion.div>
            ) : (
              <motion.div
                key="weapons-grid"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.12 } }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className={`grid grid-cols-1 md:grid-cols-2 ${
                  desktopSidebarOpen ? 'xl:grid-cols-3' : 'lg:grid-cols-3 xl:grid-cols-4'
                } gap-5`}
              >
                {filteredWeapons.slice(0, visibleLimit).map((weapon) => (
                  <WeaponCard
                    key={weapon.id}
                    weapon={weapon}
                    statMode={statMode}
                    maxBurst={maxWeaponBurst}
                    maxDpm={maxWeaponDpm}
                    onViewStats={() => openWeaponStats(weapon)}
                    onCompareWeapon={() => onCompareWeapon(weapon.id)}
                  />
                ))}
                {filteredWeapons.length > visibleLimit && (
                  <ShowMoreButton
                    remaining={filteredWeapons.length - visibleLimit}
                    onClick={() => setVisibleLimit((prev) => prev + 24)}
                  />
                )}
                {filteredWeapons.length === 0 && (
                  <EmptyResults
                    label={t.catalog.noWeaponsMatch}
                    canReset={activeFilterCount > 0 || search.length > 0}
                    onReset={() => {
                      handleResetFilters();
                      setSearch('');
                    }}
                  />
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Mobile filter drawer (< lg) */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => setMobileDrawerOpen(false)}
            className="fixed inset-0 z-50 lg:hidden bg-[var(--c-backdrop)] backdrop-blur-[2px] flex"
          >
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-[280px] max-w-[85vw] h-full bg-surface border-r border-line p-4 overflow-y-auto shadow-2xl"
            >
              {renderFilterSidebarContent(true)}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      <WeaponDetailModal
        weapon={selectedWeapon}
        statMode={statMode}
        onClose={() => {
          if (window.history.state?.modal === 'catalog-weapon-stats') {
            window.history.back();
          } else {
            setSelectedWeapon(null);
          }
        }}
        onCompare={onCompareWeapon}
      />

      <ShipDetailModal
        ship={selectedShip}
        statMode={statMode}
        onClose={() => {
          if (window.history.state?.modal === 'catalog-ship-stats') {
            window.history.back();
          } else {
            setSelectedShip(null);
          }
        }}
        onOpenInBuilder={onOpenInBuilder}
      />

      <SavedBuildsModal
        isOpen={showSavedModal}
        builds={savedBuilds}
        activeBuildId={null}
        statMode={statMode}
        onLoad={(build) => {
          if (onLoadSavedBuild) {
            onLoadSavedBuild(build);
          } else {
            onOpenInBuilder(build.shipId);
          }
        }}
        onDelete={(id) => setSavedBuilds(deleteBuild(id))}
        onClose={() => setShowSavedModal(false)}
      />
    </div>
  );
}

/* ---------- Sidebar pieces ---------- */

function FilterSection({
  label,
  open,
  onToggle,
  children,
}: {
  label: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="mt-4 border-t border-line pt-4">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex h-8 w-full items-center justify-between rounded-lg text-[13px] font-medium text-ink-2 hover:text-ink transition-colors duration-150 cursor-pointer"
      >
        <span>{label}</span>
        <ChevronDown
          className={`size-4 text-ink-3 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
          strokeWidth={1.5}
        />
      </button>
      {open && <div className="mt-2">{children}</div>}
    </div>
  );
}

function FilterRow({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`flex h-8 w-full items-center justify-between gap-2 rounded-lg px-2.5 text-left text-[13px] transition-colors duration-150 cursor-pointer ${
        active
          ? 'bg-cobalt-soft text-cobalt font-medium'
          : 'text-ink-2 hover:bg-raised hover:text-ink'
      }`}
    >
      {children}
      {active && <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-cobalt-solid" />}
    </button>
  );
}

/* ---------- Results pieces ---------- */

function ShowMoreButton({ remaining, onClick }: { remaining: number; onClick: () => void }) {
  const { t } = useLang();
  return (
    <div className="col-span-full flex justify-center pt-4">
      <button
        type="button"
        onClick={onClick}
        className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-surface px-5 text-sm text-ink shadow-[var(--c-shadow-card)] hover:border-line-strong hover:bg-raised transition-colors duration-150 cursor-pointer"
      >
        {t.catalog.showMore}
        <span className="font-mono-stat text-xs text-ink-3">
          {formatMessage(t.catalog.remaining, { count: formatNumber(remaining) })}
        </span>
      </button>
    </div>
  );
}

function EmptyResults({
  label,
  canReset,
  onReset,
}: {
  label: string;
  canReset: boolean;
  onReset: () => void;
}) {
  const { t } = useLang();
  return (
    <div className="col-span-full flex flex-col items-center gap-3 rounded-xl border border-dashed border-line-strong bg-surface/60 px-6 py-16 text-center">
      <p className="text-sm text-ink-2">{label}</p>
      {canReset && (
        <button
          type="button"
          onClick={onReset}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 text-[13px] text-ink hover:bg-raised transition-colors duration-150 cursor-pointer"
        >
          <RotateCcw className="size-3.5" strokeWidth={1.5} />
          {t.catalog.resetFilters}
        </button>
      )}
    </div>
  );
}

function Meter({ value, max, accent = false }: { value: number; max: number; accent?: boolean }) {
  const ratio = Math.min(1, Math.max(0, max > 0 ? value / max : 0));
  return (
    <div className="h-1 w-full overflow-hidden rounded-full bg-raised">
      <div
        className={`h-full w-full origin-left rounded-full transition-transform duration-300 ease-out-soft ${
          accent ? 'bg-cobalt-solid' : 'bg-ink-2'
        }`}
        style={{ transform: `scaleX(${ratio})` }}
      />
    </div>
  );
}

function MeterRow({
  label,
  value,
  max,
  display,
}: {
  label: string;
  value: number;
  max: number;
  display: string;
}) {
  return (
    <div className="grid grid-cols-[96px_1fr_auto] items-center gap-3">
      <span className="text-xs text-ink-3">{label}</span>
      <Meter value={value} max={max} />
      <span className="font-mono-stat text-[13px] text-ink text-right min-w-[72px]">{display}</span>
    </div>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <div className="text-xs text-ink-3">{label}</div>
      <div className="mt-0.5 font-mono-stat text-[13px] font-medium text-ink">{value}</div>
    </div>
  );
}

function RarityLabel({ rarity }: { rarity: Rarity }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-ink-2 whitespace-nowrap">
      <span aria-hidden="true" className={`size-1.5 rounded-full ${getRarityStyles(rarity).dot}`} />
      {rarity}
    </span>
  );
}

function CardImage({ src, alt }: { src?: string; alt: string }) {
  if (!src) return null;
  return (
    <div className="h-44 overflow-hidden border-b border-line bg-raised">
      <img src={src} alt={alt} loading="lazy" className="h-full w-full object-cover" />
    </div>
  );
}

const cardButton =
  'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line bg-canvas px-2.5 text-[13px] text-ink-2 hover:bg-raised hover:text-ink transition-colors duration-150 cursor-pointer';

function ShipCard({
  ship,
  stats,
  burst,
  dpm,
  antiAirDpm,
  maxHp,
  maxSpeed,
  maxDpm,
  onViewStats,
  onOpenInBuilder,
  onCompareShip,
}: {
  ship: Ship;
  stats: Ship['stats']['base'];
  burst: number;
  dpm: number;
  antiAirDpm: number;
  maxHp: number;
  maxSpeed: number;
  maxDpm: number;
  onViewStats: () => void;
  onOpenInBuilder: () => void;
  onCompareShip: () => void;
}) {
  const { lang, t } = useLang();
  return (
    <article className="bridge-panel bridge-panel-hover flex flex-col overflow-hidden rounded-xl">
      <CardImage src={ship.imageUrl} alt={ship.name} />

      <div className="flex flex-1 flex-col p-5">
        {/* Hull code & rarity */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <span className="font-mono-stat text-xs text-ink-2 whitespace-nowrap">
              T{ship.tier} · {ship.hullCode}
            </span>
            <span className="truncate text-xs text-ink-3">
              {translateNation(ship.nation, lang)}
            </span>
          </div>
          <RarityLabel rarity={ship.rarity} />
        </div>

        {/* Title & source */}
        <div className="mt-2 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-[17px] font-semibold leading-snug tracking-[-0.01em] text-ink">
              {ship.name}
            </h3>
            <p className="mt-0.5 text-[13px] text-ink-3">
              {translateShipClass(ship.shipClass, lang)}
            </p>
          </div>
          <div className="shrink-0 pt-0.5">
            {ship.marketPriceAC ? (
              <span className="font-mono-stat text-xs text-ink-2 whitespace-nowrap">
                {formatNumber(ship.marketPriceAC)} AC
              </span>
            ) : (
              <HowToObtain
                variant="inline"
                obtain={ship.howToObtain ?? ship.obtain}
                fallbackSource={ship.source}
                marketPriceAC={ship.marketPriceAC}
              />
            )}
          </div>
        </div>

        <p className="mt-2.5 text-[13px] leading-5 text-ink-2 line-clamp-2">{ship.description}</p>

        {/* Focal Figure: Stock DPM */}
        <div className="mt-4 border-t border-line pt-4">
          <div className="text-xs text-ink-3">{t.catalog.stockDpm}</div>
          <div className="mt-1 font-mono-stat text-2xl leading-none font-semibold text-cobalt">
            {formatNumber(dpm)}
          </div>
          <div className="mt-3">
            <Meter value={dpm} max={maxDpm} accent />
          </div>
        </div>

        {/* Secondary Metrics */}
        <div className="mt-4 space-y-2">
          <MeterRow
            label={t.catalog.hp}
            value={stats.hp}
            max={maxHp}
            display={formatNumber(stats.hp)}
          />
          <MeterRow
            label={t.catalog.topSpeed}
            value={stats.speed}
            max={maxSpeed}
            display={`${stats.speed.toFixed(1)} kts`}
          />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-3.5">
          <Figure label={t.catalog.stockBurst} value={formatNumber(burst)} />
          <Figure label={t.catalog.aaDpm} value={formatNumber(antiAirDpm)} />
        </div>

        {/* Calm Technical Hardpoints List (no busy pill badges) */}
        <div className="mt-4 border-t border-line pt-3.5">
          <div className="text-xs text-ink-3">{t.catalog.hardpoints}</div>
          <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
            {ship.slots.map((slot) => (
              <li
                key={slot.id}
                className="flex items-center gap-1.5 min-w-0 text-ink-2"
                title={slot.locked ? t.catalog.lockedSlotTitle : t.catalog.customSlotTitle}
              >
                <span className="font-mono-stat font-medium text-ink shrink-0">{slot.count}×</span>
                <span className="truncate">{translateWeaponCategory(slot.category, lang)}</span>
                {slot.locked && (
                  <Lock className="size-3 text-ink-3 shrink-0" strokeWidth={1.5} aria-label={t.common.locked} />
                )}
              </li>
            ))}
          </ul>
        </div>

        {/* Actions */}
        <div className="mt-auto grid grid-cols-3 gap-2 pt-5">
          <button type="button" onClick={onViewStats} className={cardButton}>
            <Eye className="size-3.5" strokeWidth={1.5} />
            {t.catalog.stats}
          </button>
          <button type="button" onClick={onOpenInBuilder} className={cardButton}>
            <Wrench className="size-3.5" strokeWidth={1.5} />
            {t.catalog.builder}
          </button>
          <button type="button" onClick={onCompareShip} className={cardButton}>
            <GitCompareArrows className="size-3.5" strokeWidth={1.5} />
            {t.catalog.compare}
          </button>
        </div>
      </div>
    </article>
  );
}

function WeaponCard({
  weapon,
  statMode,
  maxBurst,
  maxDpm,
  onViewStats,
  onCompareWeapon,
}: {
  weapon: Weapon;
  statMode: StatMode;
  maxBurst: number;
  maxDpm: number;
  onViewStats: () => void;
  onCompareWeapon: () => void;
}) {
  const { lang, t } = useLang();
  const stats = weapon.stats[statMode];

  return (
    <article className="bridge-panel bridge-panel-hover flex flex-col overflow-hidden rounded-xl">
      <CardImage src={weapon.imageUrl} alt={weapon.name} />

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <span className="font-mono-stat text-xs text-ink-2 whitespace-nowrap">
              {translateWeaponCategory(weapon.category, lang)}
            </span>
            <span className="truncate text-xs text-ink-3">
              {translateNation(weapon.nation, lang)}
            </span>
          </div>
          <RarityLabel rarity={weapon.rarity} />
        </div>

        <div className="mt-2 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-[17px] font-semibold leading-snug tracking-[-0.01em] text-ink">
              {weapon.name}
            </h3>
            {weapon.isLockedExclusive && (
              <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-ink-3">
                <Lock className="size-3" strokeWidth={1.5} />
                {t.catalog.shipLocked}
              </p>
            )}
          </div>
          <div className="shrink-0 pt-0.5">
            {weapon.marketPriceAC ? (
              <span className="font-mono-stat text-xs text-ink-2 whitespace-nowrap">
                {formatNumber(weapon.marketPriceAC)} AC
              </span>
            ) : (
              <HowToObtain
                variant="inline"
                obtain={weapon.howToObtain ?? weapon.obtain}
                fallbackSource={weapon.source}
                marketPriceAC={weapon.marketPriceAC}
                isLockedExclusive={weapon.isLockedExclusive}
              />
            )}
          </div>
        </div>

        <p className="mt-2.5 text-[13px] leading-5 text-ink-2 line-clamp-2">{weapon.description}</p>

        {/* Focal Figure: Sustained DPM */}
        <div className="mt-4 border-t border-line pt-4">
          <div className="text-xs text-ink-3">{t.catalog.sustainedDpm}</div>
          <div className="mt-1 font-mono-stat text-2xl leading-none font-semibold text-cobalt">
            {formatNumber(stats.dpm)}
          </div>
          <div className="mt-3">
            <Meter value={stats.dpm} max={maxDpm} accent />
          </div>
        </div>

        <div className="mt-4">
          <MeterRow
            label={formatMessage(t.catalog.burstSalvo, { count: stats.projectilesPerSalvo })}
            value={stats.burstDamage}
            max={maxBurst}
            display={formatNumber(stats.burstDamage)}
          />
        </div>

        <div className="mt-4 grid grid-cols-3 gap-3 border-t border-line pt-3.5">
          <Figure label={t.catalog.reload} value={`${stats.reload.toFixed(2)} ${t.common.sec}`} />
          <Figure label={t.catalog.range} value={`${stats.range.toFixed(1)} km`} />
          <Figure label={t.catalog.velocity} value={`${stats.projectileSpeed} kts`} />
        </div>

        <div className="mt-auto grid grid-cols-2 gap-2 pt-5">
          <button type="button" onClick={onViewStats} className={cardButton}>
            <Eye className="size-3.5" strokeWidth={1.5} />
            {t.catalog.stats}
          </button>
          <button type="button" onClick={onCompareWeapon} className={cardButton}>
            <GitCompareArrows className="size-3.5" strokeWidth={1.5} />
            {t.catalog.compare}
          </button>
        </div>
      </div>
    </article>
  );
}

export default CatalogPage;
