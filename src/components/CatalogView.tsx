import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Anchor,
  ArrowUpDown,
  ChevronDown,
  Crosshair,
  Eye,
  Filter,
  Lock,
  RotateCcw,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Unlock,
  Wrench,
  X,
} from 'lucide-react';
import { SHIPS } from '../data/ships';
import { WEAPONS } from '../data/weapons';
import type { Rarity, Ship, ShipClass, StatMode, Tier, Weapon, WeaponCategory } from '../types/mw';
import {
  calculateLoadoutSummary,
  formatCompact,
  formatNumber,
  getDefaultLoadout,
  matchesSearch,
  WEAPON_CATEGORIES,
} from '../utils/calculations';
import { CategoryBadge, RarityBadge } from './Badges';
import { HowToObtain } from './HowToObtain';
import { StatBar } from './StatBar';
import { ShipDetailModal } from './ShipDetailModal';
import { WeaponDetailModal } from './WeaponDetailModal';

interface CatalogViewProps {
  statMode: StatMode;
  onOpenInBuilder: (shipId: string) => void;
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

export function CatalogView({
  statMode,
  onOpenInBuilder,
  onCompareShip,
  onCompareWeapon,
}: CatalogViewProps) {
  const [subTab, setSubTab] = useState<CatalogSubTab>('ships');
  const [search, setSearch] = useState('');
  const [rarityFilter, setRarityFilter] = useState<'All' | Rarity>('All');
  const [tierFilter, setTierFilter] = useState<'All' | Tier>(3);
  const [shipClassFilter, setShipClassFilter] = useState<'All' | ShipClass>('All');
  const [weaponCatFilter, setWeaponCatFilter] = useState<'All' | WeaponCategory>('All');
  const [sortKey, setSortKey] = useState<SortKey>('dpm');
  const [sortAsc, setSortAsc] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(24);
  const [selectedWeapon, setSelectedWeapon] = useState<Weapon | null>(null);
  const [selectedShip, setSelectedShip] = useState<Ship | null>(null);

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
    <div className="space-y-3">
      {/* Sidebar Header + Reset */}
      <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
        <div className="flex items-center gap-1.5">
          <Filter className="w-3.5 h-3.5 text-amber-500" />
          <span className="text-xs font-bold uppercase tracking-widest text-slate-200">
            Filters
          </span>
          {activeFilterCount > 0 && (
            <span className="font-mono-stat text-[10px] font-bold px-1.5 py-0.5 rounded-sm bg-amber-500/15 text-amber-400 border border-amber-500/40">
              {activeFilterCount}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={activeFilterCount === 0}
            onClick={handleResetFilters}
            className="inline-flex items-center gap-1 rounded-sm bg-slate-950 hover:bg-slate-800 border border-slate-800 px-2 py-1 text-[10px] font-mono-stat uppercase text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              aria-label="Close filters"
              className="rounded-sm bg-slate-950 hover:bg-slate-800 border border-slate-800 p-1 text-slate-400 hover:text-slate-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Accordion 1: TIER (4-col compact grid) */}
      <div className="border-b border-slate-800/80 pb-3">
        <button
          type="button"
          onClick={() => toggleAccordion('tier')}
          className="w-full flex items-center justify-between text-[11px] font-mono-stat font-semibold uppercase tracking-widest text-slate-400 hover:text-slate-200 py-1 cursor-pointer"
        >
          <span>Tier</span>
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform ${openAccordions.tier ? 'rotate-180' : ''}`}
          />
        </button>
        {openAccordions.tier && (
          <div className="grid grid-cols-4 gap-1 mt-2">
            {TIERS.map((t) => (
              <button
                key={String(t)}
                type="button"
                onClick={() => {
                  setTierFilter(t);
                  setVisibleLimit(24);
                }}
                className={`rounded-sm py-1 text-[11px] font-mono-stat font-semibold text-center transition-colors cursor-pointer ${
                  tierFilter === t
                    ? 'bg-amber-500/15 text-amber-400 border border-amber-500/50'
                    : 'bg-slate-950 text-slate-400 border border-slate-800 hover:text-slate-200'
                }`}
              >
                {t === 'All' ? 'ALL' : `T${t}`}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Accordion 2: RARITY (2-col compact grid) */}
      <div className="border-b border-slate-800/80 pb-3">
        <button
          type="button"
          onClick={() => toggleAccordion('rarity')}
          className="w-full flex items-center justify-between text-[11px] font-mono-stat font-semibold uppercase tracking-widest text-slate-400 hover:text-slate-200 py-1 cursor-pointer"
        >
          <span>Rarity</span>
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform ${openAccordions.rarity ? 'rotate-180' : ''}`}
          />
        </button>
        {openAccordions.rarity && (
          <div className="grid grid-cols-2 gap-1 mt-2">
            {RARITIES.map((r, idx) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setRarityFilter(r);
                  setVisibleLimit(24);
                }}
                className={`rounded-sm px-2 py-1 text-[11px] font-medium text-center transition-colors cursor-pointer ${
                  idx === 0 ? 'col-span-2' : ''
                } ${
                  rarityFilter === r
                    ? 'bg-amber-500/15 text-amber-400 border border-amber-500/50'
                    : 'bg-slate-950 text-slate-400 border border-slate-800 hover:text-slate-200'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Accordion 3: CLASS / CATEGORY (1-col vertical scannable list) */}
      <div>
        <button
          type="button"
          onClick={() => toggleAccordion('classCat')}
          className="w-full flex items-center justify-between text-[11px] font-mono-stat font-semibold uppercase tracking-widest text-slate-400 hover:text-slate-200 py-1 cursor-pointer"
        >
          <span>{subTab === 'ships' ? 'Class' : 'Category'}</span>
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform ${openAccordions.classCat ? 'rotate-180' : ''}`}
          />
        </button>
        {openAccordions.classCat && (
          <div className="flex flex-col gap-1 mt-2">
            {subTab === 'ships'
              ? SHIP_CLASSES.map((cls) => {
                  const active = shipClassFilter === cls;
                  return (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => {
                        setShipClassFilter(cls);
                        setVisibleLimit(24);
                      }}
                      className={`w-full flex items-center justify-between rounded-sm px-2.5 py-1.5 text-xs text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-500/15 text-amber-400 border border-amber-500/50 font-semibold'
                          : 'bg-slate-950/70 text-slate-400 border border-slate-800/80 hover:text-slate-200 hover:border-slate-700'
                      }`}
                    >
                      <span className="truncate">{cls}</span>
                      {active && <span className="h-1.5 w-1.5 rounded-full bg-amber-400 shrink-0" />}
                    </button>
                  );
                })
              : (['All', ...WEAPON_CATEGORIES] as const).map((cat) => {
                  const active = weaponCatFilter === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setWeaponCatFilter(cat);
                        setVisibleLimit(24);
                      }}
                      className={`w-full flex items-center justify-between rounded-sm px-2.5 py-1.5 text-xs text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-500/15 text-amber-400 border border-amber-500/50 font-semibold'
                          : 'bg-slate-950/70 text-slate-400 border border-slate-800/80 hover:text-slate-200 hover:border-slate-700'
                      }`}
                    >
                      <span className="truncate">{cat}</span>
                      {active && <span className="h-1.5 w-1.5 rounded-full bg-amber-400 shrink-0" />}
                    </button>
                  );
                })}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Clean 1-Row Top Bar: Tabs | Search | Sort | Filters Toggle */}
      <div className="hud-panel rounded-md p-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        {/* Sub-tab switch */}
        <div className="inline-flex rounded-md bg-slate-950 p-0.5 border border-slate-800 self-start shrink-0">
          <button
            type="button"
            onClick={() => {
              setSubTab('ships');
              setVisibleLimit(24);
            }}
            className={`flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-mono-stat font-semibold uppercase transition-colors cursor-pointer ${
              subTab === 'ships'
                ? 'bg-amber-500/15 text-amber-400 border border-amber-500/40'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            <Anchor className="w-3.5 h-3.5" />
            Ships ({SHIPS.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setSubTab('weapons');
              setVisibleLimit(24);
            }}
            className={`flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-mono-stat font-semibold uppercase transition-colors cursor-pointer ${
              subTab === 'weapons'
                ? 'bg-amber-500/15 text-amber-400 border border-amber-500/40'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" />
            Weapons ({WEAPONS.length})
          </button>
        </div>

        {/* Search, Sort & Filters Toggle */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 flex-1 justify-end">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-amber-500/80 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                subTab === 'ships'
                  ? 'Search ship name, hull code, nation...'
                  : 'Search weapon name, category, nation...'
              }
              className="w-full rounded-md bg-slate-950 border border-slate-800 pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500/60"
            />
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center gap-1.5 rounded-md bg-slate-950 border border-slate-800 px-2 py-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
              <select
                value={sortKey}
                onChange={(e) => setSortKey(e.target.value as SortKey)}
                aria-label="Sort by"
                className="bg-transparent text-xs font-mono-stat text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="dpm" className="bg-slate-900">
                  Sort: DPM
                </option>
                <option value="burst" className="bg-slate-900">
                  Sort: Burst
                </option>
                <option value="hp" className="bg-slate-900">
                  {subTab === 'ships' ? 'Sort: HP' : 'Sort: Range'}
                </option>
                <option value="speed" className="bg-slate-900">
                  {subTab === 'ships' ? 'Sort: Speed' : 'Sort: Velocity'}
                </option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => setSortAsc((prev) => !prev)}
              title={sortAsc ? 'Ascending' : 'Descending'}
              className="rounded-md bg-slate-950 border border-slate-800 p-1.5 text-slate-400 hover:text-amber-400 hover:border-amber-500/40 transition-colors cursor-pointer"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
            </button>

            {/* Desktop Sidebar Toggle */}
            <button
              type="button"
              onClick={() => setDesktopSidebarOpen((prev) => !prev)}
              className={`hidden lg:inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-mono-stat font-semibold uppercase border transition-colors cursor-pointer ${
                desktopSidebarOpen
                  ? 'bg-amber-500/15 text-amber-400 border-amber-500/40'
                  : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-600'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="rounded-sm bg-amber-500 text-slate-950 px-1 text-[10px] font-bold">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {/* Mobile Drawer Trigger */}
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="lg:hidden inline-flex items-center gap-1.5 rounded-md bg-amber-500/15 text-amber-400 border border-amber-500/40 px-2.5 py-1.5 text-xs font-mono-stat font-semibold uppercase transition-colors cursor-pointer"
            >
              <Filter className="w-3.5 h-3.5" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="rounded-sm bg-amber-500 text-slate-950 px-1 text-[10px] font-bold">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Layout: Sticky Left Sidebar (Desktop) + Results Grid */}
      <div className="flex items-start gap-4">
        {/* Desktop Sticky Left Sidebar */}
        {desktopSidebarOpen && (
          <aside className="hidden lg:block w-[250px] shrink-0 sticky top-16 max-h-[calc(100vh-5rem)] overflow-y-auto hud-panel rounded-md p-3">
            {renderFilterSidebarContent(false)}
          </aside>
        )}

        {/* Results Grid */}
        <div className="flex-1 min-w-0">
          <AnimatePresence mode="wait">
            {subTab === 'ships' ? (
              <motion.div
                key="ships-grid"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
                className={`grid grid-cols-1 md:grid-cols-2 ${
                  desktopSidebarOpen ? 'xl:grid-cols-3' : 'xl:grid-cols-4'
                } gap-3`}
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
                    statMode={statMode}
                    onViewStats={() => openShipStats(ship)}
                    onOpenInBuilder={() => onOpenInBuilder(ship.id)}
                    onCompareShip={() => onCompareShip(ship.id)}
                  />
                ))}
                {filteredShips.length > visibleLimit && (
                  <div className="col-span-full flex justify-center pt-2">
                    <button
                      type="button"
                      onClick={() => setVisibleLimit((prev) => prev + 24)}
                      className="rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-800 px-4 py-2 text-xs font-mono-stat uppercase text-amber-400 transition-colors cursor-pointer"
                    >
                      Show More ({filteredShips.length - visibleLimit} remaining)
                    </button>
                  </div>
                )}
                {filteredShips.length === 0 && (
                  <div className="col-span-full hud-panel rounded-md p-10 text-center text-xs text-slate-400">
                    No warships match the active filters.
                  </div>
                )}
              </motion.div>
            ) : (
              <motion.div
                key="weapons-grid"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
                className={`grid grid-cols-1 md:grid-cols-2 ${
                  desktopSidebarOpen ? 'xl:grid-cols-3' : 'xl:grid-cols-4'
                } gap-3`}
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
                  <div className="col-span-full flex justify-center pt-2">
                    <button
                      type="button"
                      onClick={() => setVisibleLimit((prev) => prev + 24)}
                      className="rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-800 px-4 py-2 text-xs font-mono-stat uppercase text-amber-400 transition-colors cursor-pointer"
                    >
                      Show More ({filteredWeapons.length - visibleLimit} remaining)
                    </button>
                  </div>
                )}
                {filteredWeapons.length === 0 && (
                  <div className="col-span-full hud-panel rounded-md p-10 text-center text-xs text-slate-400">
                    No weapons match the active filters.
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Mobile Slide-Over Filter Drawer (< lg) */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileDrawerOpen(false)}
            className="fixed inset-0 z-50 lg:hidden bg-black/70 backdrop-blur-xs flex"
          >
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-[280px] max-w-[85vw] h-full bg-[#090D16] border-r border-slate-800 p-4 overflow-y-auto"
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
    </div>
  );
}

function ShipCard({
  ship,
  stats,
  burst,
  dpm,
  antiAirDpm,
  maxHp,
  maxSpeed,
  maxDpm,
  statMode,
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
  statMode: StatMode;
  onViewStats: () => void;
  onOpenInBuilder: () => void;
  onCompareShip: () => void;
}) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.2 }}
      className="hud-panel hud-panel-hover rounded-md p-3.5 flex flex-col justify-between gap-3"
    >
      <div className="space-y-3">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            {ship.imageUrl && (
              <img
                src={ship.imageUrl}
                alt={ship.name}
                loading="lazy"
                className="w-16 h-12 rounded-lg object-cover bg-slate-900 border border-slate-800 shrink-0"
              />
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono-stat text-[11px] font-medium text-slate-300 bg-slate-800/90 border border-slate-700/80 px-1.5 py-0.5 rounded">
                  T{ship.tier} • {ship.hullCode}
                </span>
                <span className="text-xs text-slate-400 truncate">{ship.nation}</span>
              </div>
              <h3 className="mt-1.5 text-base font-semibold tracking-tight text-slate-100 truncate">
                {ship.name}
              </h3>
              <p className="text-xs text-slate-400">{ship.shipClass}</p>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <RarityBadge rarity={ship.rarity} />
            {ship.marketPriceAC ? (
              <span className="font-mono-stat text-[11px] text-amber-300 flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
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

        <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">{ship.description}</p>

        {/* Key Stats */}
        <div className="space-y-2.5 pt-1">
          <StatBar
            label={`HP (${statMode.toUpperCase()})`}
            value={stats.hp}
            maxValue={maxHp}
            displayValue={formatNumber(stats.hp)}
            accent="emerald"
            compact
          />
          <StatBar
            label="Top Speed"
            value={stats.speed}
            maxValue={maxSpeed}
            displayValue={`${stats.speed.toFixed(1)} kts`}
            accent="cyan"
            compact
          />
          <StatBar
            label="Default Stock DPM"
            value={dpm}
            maxValue={maxDpm}
            displayValue={formatCompact(dpm)}
            accent="amber"
            compact
          />
        </div>

        {/* Burst & AA summary */}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <div className="rounded-lg bg-slate-900/70 border border-slate-800/90 px-3 py-2">
            <div className="text-[11px] text-slate-400">Stock Burst</div>
            <div className="font-mono-stat text-sm font-semibold text-slate-100">
              {formatNumber(burst)}
            </div>
          </div>
          <div className="rounded-lg bg-slate-900/70 border border-slate-800/90 px-3 py-2">
            <div className="text-[11px] text-slate-400">AA DPM</div>
            <div className="font-mono-stat text-sm font-semibold text-slate-100">
              {formatNumber(antiAirDpm)}
            </div>
          </div>
        </div>

        {/* Weapon Slots */}
        <div className="space-y-1.5">
          <div className="text-[11px] text-slate-400 font-medium">
            Hardpoints & Slots
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ship.slots.map((slot) => (
              <span
                key={slot.id}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium border ${
                  slot.locked
                    ? 'bg-amber-500/10 text-amber-200/90 border-amber-500/25'
                    : 'bg-slate-800/70 text-slate-300 border-slate-700/70'
                }`}
                title={slot.locked ? 'Locked built-in weapon' : 'Customizable slot'}
              >
                {slot.locked ? (
                  <Lock className="w-2.5 h-2.5 text-amber-400" />
                ) : (
                  <Unlock className="w-2.5 h-2.5 text-slate-400" />
                )}
                <span className="font-mono-stat font-semibold text-slate-100">{slot.count}x</span>
                <span>{slot.category}</span>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="grid grid-cols-3 gap-1.5 pt-2.5 border-t border-slate-800">
        <button
          type="button"
          onClick={onViewStats}
          className="flex items-center justify-center gap-1 rounded-sm bg-slate-950 hover:bg-slate-800 border border-slate-800 px-2 py-1.5 text-[11px] font-mono-stat uppercase text-slate-300 transition-colors cursor-pointer"
        >
          <Eye className="w-3 h-3 text-amber-400" />
          Stats
        </button>
        <button
          type="button"
          onClick={onOpenInBuilder}
          className="flex items-center justify-center gap-1 rounded-sm bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 px-2 py-1.5 text-[11px] font-mono-stat uppercase text-amber-300 transition-colors cursor-pointer"
        >
          <Wrench className="w-3 h-3" />
          Builder
        </button>
        <button
          type="button"
          onClick={onCompareShip}
          className="flex items-center justify-center gap-1 rounded-sm bg-slate-950 hover:bg-slate-800 border border-slate-800 px-2 py-1.5 text-[11px] font-mono-stat uppercase text-slate-300 transition-colors cursor-pointer"
        >
          <Shield className="w-3 h-3 text-slate-500" />
          Compare
        </button>
      </div>
    </motion.div>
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
  const stats = weapon.stats[statMode];

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.2 }}
      className="hud-panel hud-panel-hover rounded-md p-3.5 flex flex-col justify-between gap-3"
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            {weapon.imageUrl && (
              <img
                src={weapon.imageUrl}
                alt={weapon.name}
                loading="lazy"
                className="w-12 h-12 rounded-lg object-cover bg-slate-900 border border-slate-800 shrink-0"
              />
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <CategoryBadge category={weapon.category} />
                <span className="text-xs text-slate-400">{weapon.nation}</span>
                {weapon.isLockedExclusive && (
                  <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium bg-amber-500/10 text-amber-300 border border-amber-500/25">
                    <Lock className="w-2.5 h-2.5" />
                    Ship Locked
                  </span>
                )}
              </div>
              <h3 className="mt-1.5 text-base font-semibold tracking-tight text-slate-100 truncate">
                {weapon.name}
              </h3>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <RarityBadge rarity={weapon.rarity} />
            {weapon.marketPriceAC ? (
              <span className="font-mono-stat text-[11px] text-amber-300">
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

        <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">{weapon.description}</p>

        <div className="space-y-2.5 pt-1">
          <StatBar
            label={`Burst Damage (${stats.projectilesPerSalvo}x)`}
            value={stats.burstDamage}
            maxValue={maxBurst}
            displayValue={formatNumber(stats.burstDamage)}
            accent="amber"
            compact
          />
          <StatBar
            label="Sustained DPM"
            value={stats.dpm}
            maxValue={maxDpm}
            displayValue={formatNumber(stats.dpm)}
            accent="emerald"
            compact
          />
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1">
          <div className="rounded-lg bg-slate-900/70 border border-slate-800/90 px-2.5 py-2">
            <div className="text-[11px] text-slate-400">Reload</div>
            <div className="font-mono-stat text-xs font-semibold text-slate-100">
              {stats.reload.toFixed(2)}s
            </div>
          </div>
          <div className="rounded-lg bg-slate-900/70 border border-slate-800/90 px-2.5 py-2">
            <div className="text-[11px] text-slate-400">Range</div>
            <div className="font-mono-stat text-xs font-semibold text-slate-100">
              {stats.range.toFixed(1)} km
            </div>
          </div>
          <div className="rounded-lg bg-slate-900/70 border border-slate-800/90 px-2.5 py-2">
            <div className="text-[11px] text-slate-400">Velocity</div>
            <div className="font-mono-stat text-xs font-semibold text-slate-100">
              {stats.projectileSpeed} kts
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1.5 pt-2.5 border-t border-slate-800">
        <button
          type="button"
          onClick={onViewStats}
          className="flex items-center justify-center gap-1 rounded-sm bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 px-2.5 py-1.5 text-[11px] font-mono-stat uppercase text-amber-300 transition-colors cursor-pointer"
        >
          <Eye className="w-3 h-3" />
          Stats
        </button>
        <button
          type="button"
          onClick={onCompareWeapon}
          className="flex items-center justify-center gap-1 rounded-sm bg-slate-950 hover:bg-slate-800 border border-slate-800 px-2.5 py-1.5 text-[11px] font-mono-stat uppercase text-slate-300 transition-colors cursor-pointer"
        >
          <Crosshair className="w-3 h-3 text-slate-500" />
          Compare
        </button>
      </div>
    </motion.div>
  );
}
