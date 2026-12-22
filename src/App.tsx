import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Coins,
  Database,
  GitCompareArrows,
  Globe,
  Moon,
  Radar,
  Search,
  Sun,
  Wrench,
  X,
} from 'lucide-react';
const CatalogPage = lazy(() => import('./pages/CatalogPage'));
const ComparePage = lazy(() => import('./pages/ComparePage'));
const LoadoutBuilderPage = lazy(() => import('./pages/LoadoutBuilderPage'));
const MarketTaxPage = lazy(() => import('./pages/MarketTaxPage'));
import { PageSkeleton } from './components/PageSkeleton';
import { CompareTray, type CompareTrayState } from './components/CompareTray';
import { SHIPS } from './data/ships';
import { WEAPONS } from './data/weapons';
import { useLang } from './i18n/LanguageContext';
import type { StatMode, WeaponCategory } from './types/mw';
import {
  isCompactShareHash,
  parseCompactShareHash,
  type BuildSharePayload,
} from './utils/buildShare';
import type { SavedBuild } from './utils/savedBuilds';

type MainTab = 'catalog' | 'builder' | 'compare' | 'market';

function parseHashState() {
  const fullHash = window.location.hash;
  if (isCompactShareHash(fullHash)) {
    const compact = parseCompactShareHash(fullHash);
    if (compact) {
      return {
        tab: 'builder' as MainTab,
        stat: compact.statMode,
        ship: compact.shipId,
        mode: 'ships' as const,
        a: '',
        b: '',
        c: '',
        cat: undefined as WeaponCategory | undefined,
        view: 'stats' as const,
        compactPayload: compact.payload as BuildSharePayload | null,
        compactHash: fullHash,
      };
    }
    // Corrupt/invalid #b/... link: safely fall back to builder default without crashing
    return {
      tab: 'builder' as MainTab,
      stat: 'max' as StatMode,
      ship: SHIPS[0].id,
      mode: 'ships' as const,
      a: '',
      b: '',
      c: '',
      cat: undefined as WeaponCategory | undefined,
      view: 'stats' as const,
      compactPayload: null as BuildSharePayload | null,
      compactHash: '',
    };
  }

  const raw = fullHash.replace(/^#/, '');
  const [tabPart, queryPart] = raw.split('?');
  const params = new URLSearchParams(queryPart || '');
  const tab: MainTab =
    tabPart === 'builder' || tabPart === 'compare' || tabPart === 'market' ? tabPart : 'catalog';
  const stat: StatMode = params.get('stat') === 'base' ? 'base' : 'max';
  const ship = params.get('ship') || '';
  const mode: 'ships' | 'weapons' = params.get('mode') === 'weapons' ? 'weapons' : 'ships';
  const a = params.get('a') || '';
  const b = params.get('b') || '';
  const c = params.get('c') || '';
  const cat = (params.get('cat') as WeaponCategory | null) || undefined;
  const view: 'stats' | 'loadout' = params.get('view') === 'loadout' ? 'loadout' : 'stats';
  return {
    tab,
    stat,
    ship,
    mode,
    a,
    b,
    c,
    cat,
    view,
    compactPayload: null as BuildSharePayload | null,
    compactHash: '',
  };
}

function buildHashUrl(
  tab: MainTab,
  params: Record<string, string | undefined>
): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v) sp.set(k, v);
  }
  const qs = sp.toString();
  return qs ? `#${tab}?${qs}` : `#${tab}`;
}

const TAB_DEFS: Array<{ id: MainTab; icon: React.ReactNode }> = [
  { id: 'catalog', icon: <Database className="size-4" strokeWidth={1.5} /> },
  { id: 'builder', icon: <Wrench className="size-4" strokeWidth={1.5} /> },
  { id: 'compare', icon: <GitCompareArrows className="size-4" strokeWidth={1.5} /> },
  { id: 'market', icon: <Coins className="size-4" strokeWidth={1.5} /> },
];

export function App() {
  const { lang, toggleLang, t } = useLang();
  const initial = parseHashState();

  const [activeTab, setActiveTab] = useState<MainTab>(initial.tab);
  const [statMode, setStatMode] = useState<StatMode>(initial.stat);
  const [builderShipId, setBuilderShipId] = useState<string>(
    initial.ship && SHIPS.some((s) => s.id === initial.ship) ? initial.ship : SHIPS[0].id
  );
  const [builderBuildParam, setBuilderBuildParam] = useState<string>(
    initial.tab === 'builder' && !initial.compactHash ? initial.b : ''
  );
  const [builderCompactPayload, setBuilderCompactPayload] = useState<BuildSharePayload | null>(
    initial.compactPayload
  );
  const [builderCompactHash, setBuilderCompactHash] = useState<string>(initial.compactHash);
  const [pendingSavedBuild, setPendingSavedBuild] = useState<SavedBuild | null>(null);
  const [compareMode, setCompareMode] = useState<'ships' | 'weapons'>(initial.mode);
  const [compareShipAId, setCompareShipAId] = useState<string>(
    initial.mode === 'ships' && initial.a && SHIPS.some((s) => s.id === initial.a)
      ? initial.a
      : SHIPS[0].id
  );
  const [compareShipBId, setCompareShipBId] = useState<string>(
    initial.mode === 'ships' && initial.b && SHIPS.some((s) => s.id === initial.b)
      ? initial.b
      : SHIPS[1]?.id || SHIPS[0].id
  );
  const [compareShipCId, setCompareShipCId] = useState<string | undefined>(
    initial.mode === 'ships' && initial.c && SHIPS.some((s) => s.id === initial.c)
      ? initial.c
      : undefined
  );
  const [compareWeaponAId, setCompareWeaponAId] = useState<string>(
    initial.mode === 'weapons' && initial.a && WEAPONS.some((w) => w.id === initial.a)
      ? initial.a
      : WEAPONS[0].id
  );
  const [compareWeaponBId, setCompareWeaponBId] = useState<string>(
    initial.mode === 'weapons' && initial.b && WEAPONS.some((w) => w.id === initial.b)
      ? initial.b
      : WEAPONS[1]?.id || WEAPONS[0].id
  );
  const [compareWeaponCId, setCompareWeaponCId] = useState<string | undefined>(
    initial.mode === 'weapons' && initial.c && WEAPONS.some((w) => w.id === initial.c)
      ? initial.c
      : undefined
  );
  const [compareTray, setCompareTray] = useState<CompareTrayState>({
    type: 'ships',
    ids: [],
  });
  const [compareWeaponCat, setCompareWeaponCat] = useState<WeaponCategory | undefined>(
    initial.cat
  );
  const [compareView, setCompareView] = useState<'stats' | 'loadout'>(initial.view);
  const lastHashRef = useRef<string>(window.location.hash);
  const [hashSyncTick, setHashSyncTick] = useState(0);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('mw-theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('mw-theme', theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    const onPopState = () => {
      if (window.location.hash === lastHashRef.current) {
        // Modal closed via history.back() on the same URL — keep latest React state and re-sync hash
        setHashSyncTick((t) => t + 1);
        return;
      }
      lastHashRef.current = window.location.hash;
      const parsed = parseHashState();
      setActiveTab(parsed.tab);
      setStatMode(parsed.stat);
      if (parsed.tab === 'builder') {
        if (parsed.ship && SHIPS.some((s) => s.id === parsed.ship)) {
          setBuilderShipId(parsed.ship);
        }
        setBuilderBuildParam(parsed.compactHash ? '' : parsed.b);
        setBuilderCompactPayload(parsed.compactPayload);
        setBuilderCompactHash(parsed.compactHash);
      } else if (parsed.ship && SHIPS.some((s) => s.id === parsed.ship)) {
        setBuilderShipId(parsed.ship);
      }
      setCompareMode(parsed.mode);
      setCompareView(parsed.view);
      if (parsed.mode === 'ships') {
        if (parsed.a && SHIPS.some((s) => s.id === parsed.a)) setCompareShipAId(parsed.a);
        if (parsed.b && SHIPS.some((s) => s.id === parsed.b)) setCompareShipBId(parsed.b);
      } else {
        if (parsed.a && WEAPONS.some((w) => w.id === parsed.a)) setCompareWeaponAId(parsed.a);
        if (parsed.b && WEAPONS.some((w) => w.id === parsed.b)) setCompareWeaponBId(parsed.b);
        if (parsed.cat) setCompareWeaponCat(parsed.cat);
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Keep current URL hash in sync when state changes inside active tab (without polluting history)
  useEffect(() => {
    if (window.history.state?.modal) return;
    let url = `#${activeTab}`;
    if (activeTab === 'builder') {
      if (builderCompactHash) {
        url = builderCompactHash;
      } else {
        url = buildHashUrl('builder', {
          ship: builderShipId,
          stat: statMode,
          b: builderBuildParam || undefined,
        });
      }
    } else if (activeTab === 'compare') {
      url =
        compareMode === 'ships'
          ? buildHashUrl('compare', {
              mode: 'ships',
              a: compareShipAId,
              b: compareShipBId,
              c: compareShipCId || undefined,
              view: compareView === 'loadout' ? 'loadout' : undefined,
              stat: statMode,
            })
          : buildHashUrl('compare', {
              mode: 'weapons',
              cat: compareWeaponCat,
              a: compareWeaponAId,
              b: compareWeaponBId,
              c: compareWeaponCId || undefined,
              stat: statMode,
            });
    } else {
      url = buildHashUrl(activeTab, { stat: statMode });
    }
    if (window.location.hash !== url) {
      window.history.replaceState({ tab: activeTab }, '', url);
    }
    lastHashRef.current = url;
  }, [
    activeTab,
    statMode,
    builderShipId,
    builderBuildParam,
    builderCompactHash,
    compareMode,
    compareShipAId,
    compareShipBId,
    compareShipCId,
    compareWeaponAId,
    compareWeaponBId,
    compareWeaponCId,
    compareWeaponCat,
    compareView,
    hashSyncTick,
  ]);

  const navigateToTab = useCallback(
    (
      tab: MainTab,
      extra?: {
        builderShipId?: string;
        compareMode?: 'ships' | 'weapons';
        compareShipId?: string;
        compareWeaponId?: string;
      }
    ) => {
      const nextBuilderShip = extra?.builderShipId ?? builderShipId;
      const nextCompareMode = extra?.compareMode ?? compareMode;
      const nextCompareShipA = extra?.compareShipId ?? compareShipAId;
      const nextCompareWeaponA = extra?.compareWeaponId ?? compareWeaponAId;

      if (extra?.builderShipId) {
        setBuilderShipId(extra.builderShipId);
        setBuilderBuildParam('');
        setBuilderCompactPayload(null);
        setBuilderCompactHash('');
      }
      if (extra?.compareMode) setCompareMode(extra.compareMode);
      if (extra?.compareShipId) setCompareShipAId(extra.compareShipId);
      if (extra?.compareWeaponId) {
        setCompareWeaponAId(extra.compareWeaponId);
        const found = WEAPONS.find((w) => w.id === extra.compareWeaponId);
        if (found) setCompareWeaponCat(found.category);
      }

      setActiveTab(tab);
      let url = `#${tab}`;
      if (tab === 'builder') {
        if (!extra?.builderShipId && builderCompactHash) {
          url = builderCompactHash;
        } else {
          url = buildHashUrl('builder', {
            ship: nextBuilderShip,
            stat: statMode,
            b: extra?.builderShipId ? undefined : builderBuildParam || undefined,
          });
        }
      } else if (tab === 'compare') {
        url =
          nextCompareMode === 'ships'
            ? buildHashUrl('compare', {
                mode: 'ships',
                a: nextCompareShipA,
                b: compareShipBId,
                view: compareView === 'loadout' ? 'loadout' : undefined,
                stat: statMode,
              })
            : buildHashUrl('compare', {
                mode: 'weapons',
                a: nextCompareWeaponA,
                b: compareWeaponBId,
                stat: statMode,
              });
      } else {
        url = buildHashUrl(tab, { stat: statMode });
      }
      window.history.pushState({ tab }, '', url);
      lastHashRef.current = url;
    },
    [
      builderShipId,
      builderBuildParam,
      builderCompactHash,
      compareMode,
      compareShipAId,
      compareShipBId,
      compareWeaponAId,
      compareWeaponBId,
      compareView,
      statMode,
    ]
  );

  const handleOpenInBuilder = (shipId: string) => {
    navigateToTab('builder', { builderShipId: shipId });
  };

  const handleCompareShip = (shipId: string) => {
    navigateToTab('compare', { compareMode: 'ships', compareShipId: shipId });
  };

  const handleCompareWeapon = (weaponId: string) => {
    navigateToTab('compare', { compareMode: 'weapons', compareWeaponId: weaponId });
  };

  const handleToggleTrayItem = useCallback(
    (type: 'ships' | 'weapons', id: string): 'added' | 'removed' | 'full' | 'mismatch' => {
      if (compareTray.ids.length > 0 && compareTray.type !== type) {
        return 'mismatch';
      }
      if (compareTray.ids.includes(id)) {
        setCompareTray((prev) => ({
          ...prev,
          ids: prev.ids.filter((x) => x !== id),
        }));
        return 'removed';
      }
      if (compareTray.ids.length >= 3) {
        return 'full';
      }
      setCompareTray((prev) => ({
        type,
        ids: prev.ids.length === 0 ? [id] : [...prev.ids, id],
      }));
      return 'added';
    },
    [compareTray]
  );

  const handleResetAndAddTrayItem = useCallback((type: 'ships' | 'weapons', id: string) => {
    setCompareTray({ type, ids: [id] });
  }, []);

  const handleRemoveTrayItem = useCallback((id: string) => {
    setCompareTray((prev) => ({
      ...prev,
      ids: prev.ids.filter((x) => x !== id),
    }));
  }, []);

  const handleClearTray = useCallback(() => {
    setCompareTray((prev) => ({ ...prev, ids: [] }));
  }, []);

  const handleCompareFromTray = useCallback(() => {
    if (compareTray.ids.length < 2) return;
    const [a, b, c] = compareTray.ids;
    if (compareTray.type === 'ships') {
      setCompareMode('ships');
      setCompareShipAId(a);
      setCompareShipBId(b);
      setCompareShipCId(c || undefined);
      setActiveTab('compare');
      const url = buildHashUrl('compare', {
        mode: 'ships',
        a,
        b,
        c: c || undefined,
        view: compareView === 'loadout' ? 'loadout' : undefined,
        stat: statMode,
      });
      window.history.pushState({ tab: 'compare' }, '', url);
      lastHashRef.current = url;
    } else {
      const firstWeapon = WEAPONS.find((w) => w.id === a);
      const cat = firstWeapon?.category;
      setCompareMode('weapons');
      if (cat) setCompareWeaponCat(cat);
      setCompareWeaponAId(a);
      setCompareWeaponBId(b);
      setCompareWeaponCId(c || undefined);
      setActiveTab('compare');
      const url = buildHashUrl('compare', {
        mode: 'weapons',
        cat,
        a,
        b,
        c: c || undefined,
        stat: statMode,
      });
      window.history.pushState({ tab: 'compare' }, '', url);
      lastHashRef.current = url;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [compareTray, compareView, statMode]);

  const handleLoadSavedBuildFromCatalog = (build: SavedBuild) => {
    setBuilderShipId(build.shipId);
    setBuilderBuildParam('');
    setBuilderCompactPayload(null);
    setBuilderCompactHash('');
    setPendingSavedBuild(build);
    navigateToTab('builder', { builderShipId: build.shipId });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      {/* Compact Top Bar: Logo | Nav | Search | Base/Max | Theme */}
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur-xs">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center gap-x-5 gap-y-2 py-2 lg:py-0 lg:h-14">
          {/* Logo */}
          <button
            type="button"
            aria-label={t.nav.homeAriaLabel}
            onClick={() => {
              setCatalogSearch('');
              if (activeTab !== 'catalog') navigateToTab('catalog');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="order-1 flex items-center gap-2.5 shrink-0 rounded-lg px-1.5 py-1 -ml-1.5 text-left transition-opacity duration-150 hover:opacity-80 cursor-pointer"
          >
            <Radar className="size-[18px] text-cobalt" strokeWidth={1.5} aria-hidden="true" />
            <h1 className="text-[15px] font-semibold leading-none tracking-[-0.01em] text-ink">
              MW Command Hub
            </h1>
          </button>

          {/* Primary Nav */}
          <nav
            aria-label={t.nav.ariaLabel}
            className="order-4 lg:order-2 -ml-2.5 lg:ml-0 flex w-[calc(100%+0.625rem)] lg:w-auto overflow-x-auto border-t border-line lg:border-t-0 pt-1 lg:pt-0"
          >
            {TAB_DEFS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => {
                    if (tab.id !== activeTab) navigateToTab(tab.id);
                  }}
                  className={`relative flex h-10 lg:h-14 items-center gap-2 px-3 text-sm whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                    isActive ? 'text-ink font-medium' : 'text-ink-3 hover:text-ink-2'
                  }`}
                >
                  <span className={isActive ? 'text-cobalt' : ''}>{tab.icon}</span>
                  <span>{t.nav[tab.id]}</span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-3 bottom-0 h-0.5 bg-cobalt-solid"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Search Input */}
          <div className="order-3 lg:order-3 relative flex-1 min-w-[180px] lg:max-w-[260px] lg:ml-auto">
            <Search
              className="size-4 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.5}
            />
            <input
              type="text"
              value={catalogSearch}
              onChange={(e) => {
                setCatalogSearch(e.target.value);
                if (activeTab !== 'catalog' && e.target.value.trim().length > 0) {
                  navigateToTab('catalog');
                }
              }}
              placeholder={t.nav.searchPlaceholder}
              aria-label={t.nav.searchAriaLabel}
              className="h-8 w-full rounded-lg border border-line bg-canvas pl-9 pr-7 text-[13px] text-ink placeholder:text-ink-3 transition-colors duration-150 hover:border-line-strong focus:bg-surface focus:outline-none focus:border-cobalt"
            />
            {catalogSearch && (
              <button
                type="button"
                onClick={() => setCatalogSearch('')}
                aria-label={t.nav.clearSearchAriaLabel}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-ink-3 hover:text-ink cursor-pointer"
              >
                <X className="size-3.5" strokeWidth={1.5} />
              </button>
            )}
          </div>

          {/* Right Controls: Base/Max + Language + Theme Toggle */}
          <div className="order-2 lg:order-4 ml-auto lg:ml-0 flex items-center gap-2 shrink-0">
            <StatModeToggle statMode={statMode} onChange={setStatMode} />

            <button
              type="button"
              onClick={toggleLang}
              aria-label={t.nav.switchLanguage}
              title={t.nav.switchLanguage}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-canvas px-2 text-xs font-mono-stat font-medium text-ink-2 hover:bg-raised hover:text-ink transition-colors duration-150 cursor-pointer"
            >
              <Globe className="size-3.5 text-ink-3" strokeWidth={1.5} aria-hidden="true" />
              <span>{lang.toUpperCase()}</span>
            </button>

            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? t.nav.switchToLight : t.nav.switchToDark}
              title={theme === 'dark' ? t.nav.lightMode : t.nav.darkMode}
              className="inline-flex size-8 items-center justify-center rounded-lg border border-line bg-canvas text-ink-2 hover:bg-raised hover:text-ink transition-colors duration-150 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="size-4" strokeWidth={1.5} />
              ) : (
                <Moon className="size-4" strokeWidth={1.5} />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          >
            <Suspense fallback={<PageSkeleton tab={activeTab} />}>
              {activeTab === 'catalog' && (
                <CatalogPage
                  statMode={statMode}
                  externalSearch={catalogSearch}
                  onExternalSearchChange={setCatalogSearch}
                  onOpenInBuilder={handleOpenInBuilder}
                  onLoadSavedBuild={handleLoadSavedBuildFromCatalog}
                  onCompareShip={handleCompareShip}
                  onCompareWeapon={handleCompareWeapon}
                  compareTray={compareTray}
                  onToggleTrayItem={handleToggleTrayItem}
                  onResetAndAddTrayItem={handleResetAndAddTrayItem}
                />
              )}
              {activeTab === 'builder' && (
                <LoadoutBuilderPage
                  statMode={statMode}
                  selectedShipId={builderShipId}
                  sharedBuildParam={builderBuildParam}
                  sharedCompactPayload={builderCompactPayload}
                  sharedCompactHash={builderCompactHash}
                  initialSavedBuild={pendingSavedBuild}
                  onSavedBuildConsumed={() => setPendingSavedBuild(null)}
                  onSharedBuildChange={(encoded) => {
                    setBuilderBuildParam(encoded);
                    if (!encoded) {
                      setBuilderCompactPayload(null);
                      setBuilderCompactHash('');
                    }
                  }}
                  onSelectShip={(nextShipId) => {
                    setBuilderShipId(nextShipId);
                    setBuilderBuildParam('');
                    setBuilderCompactPayload(null);
                    setBuilderCompactHash('');
                  }}
                />
              )}
              {activeTab === 'compare' && (
                <ComparePage
                  statMode={statMode}
                  initialMode={compareMode}
                  initialShipId={compareShipAId}
                  initialShipBId={compareShipBId}
                  initialShipCId={compareShipCId}
                  initialWeaponId={compareWeaponAId}
                  initialWeaponBId={compareWeaponBId}
                  initialWeaponCId={compareWeaponCId}
                  initialWeaponCategory={compareWeaponCat}
                  initialView={compareView}
                  onSyncState={(next) => {
                    setCompareMode(next.mode);
                    setCompareShipAId(next.shipAId);
                    setCompareShipBId(next.shipBId);
                    setCompareShipCId(next.shipCId);
                    setCompareWeaponAId(next.weaponAId);
                    setCompareWeaponBId(next.weaponBId);
                    setCompareWeaponCId(next.weaponCId);
                    setCompareWeaponCat(next.weaponCategory);
                    setCompareView(next.view);
                  }}
                />
              )}
              {activeTab === 'market' && <MarketTaxPage />}
            </Suspense>
          </motion.div>
        </AnimatePresence>
      </main>

      {activeTab === 'catalog' && (
        <CompareTray
          tray={compareTray}
          onRemove={handleRemoveTrayItem}
          onClear={handleClearTray}
          onCompare={handleCompareFromTray}
        />
      )}

      <footer className="border-t border-line bg-surface">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 flex h-12 items-center justify-between text-xs text-ink-3">
          <span>MW Command Hub</span>
          <span>{statMode === 'max' ? t.nav.footerMax : t.nav.footerBase}</span>
        </div>
      </footer>
    </div>
  );
}

function StatModeToggle({
  statMode,
  onChange,
}: {
  statMode: StatMode;
  onChange: (mode: StatMode) => void;
}) {
  const { t } = useLang();
  const options: Array<{ id: StatMode; label: string }> = [
    { id: 'base', label: t.common.base },
    { id: 'max', label: t.common.max },
  ];
  return (
    <div
      role="group"
      aria-label={t.nav.statLevelAriaLabel}
      className="inline-flex h-8 items-center rounded-lg border border-line bg-canvas p-0.5"
    >
      {options.map((opt) => {
        const active = statMode === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.id)}
            className={`h-full rounded-md px-2.5 text-[13px] transition-colors duration-150 cursor-pointer ${
              active
                ? 'bg-surface text-ink font-medium shadow-[0_1px_2px_rgba(15,23,42,0.1)]'
                : 'text-ink-3 hover:text-ink-2'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export default App;
