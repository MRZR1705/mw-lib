import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Coins,
  Database,
  GitCompareArrows,
  Radar,
  Wrench,
} from 'lucide-react';
import { CatalogView } from './components/CatalogView';
import { CompareView } from './components/CompareView';
import { LoadoutBuilderView } from './components/LoadoutBuilderView';
import { MarketTaxView } from './components/MarketTaxView';
import { SHIPS } from './data/ships';
import { WEAPONS } from './data/weapons';
import type { StatMode, WeaponCategory } from './types/mw';

type MainTab = 'catalog' | 'builder' | 'compare' | 'market';

function parseHashState() {
  const raw = window.location.hash.replace(/^#/, '');
  const [tabPart, queryPart] = raw.split('?');
  const params = new URLSearchParams(queryPart || '');
  const tab: MainTab =
    tabPart === 'builder' || tabPart === 'compare' || tabPart === 'market' ? tabPart : 'catalog';
  const stat: StatMode = params.get('stat') === 'base' ? 'base' : 'max';
  const ship = params.get('ship') || '';
  const mode: 'ships' | 'weapons' = params.get('mode') === 'weapons' ? 'weapons' : 'ships';
  const a = params.get('a') || '';
  const b = params.get('b') || '';
  const cat = (params.get('cat') as WeaponCategory | null) || undefined;
  return { tab, stat, ship, mode, a, b, cat };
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

const TABS: Array<{ id: MainTab; label: string; icon: React.ReactNode }> = [
  { id: 'catalog', label: 'Database', icon: <Database className="size-4" strokeWidth={1.5} /> },
  { id: 'builder', label: 'Loadout & DPM', icon: <Wrench className="size-4" strokeWidth={1.5} /> },
  { id: 'compare', label: 'Compare', icon: <GitCompareArrows className="size-4" strokeWidth={1.5} /> },
  { id: 'market', label: 'Market tax', icon: <Coins className="size-4" strokeWidth={1.5} /> },
];

export function App() {
  const initial = parseHashState();

  const [activeTab, setActiveTab] = useState<MainTab>(initial.tab);
  const [statMode, setStatMode] = useState<StatMode>(initial.stat);
  const [builderShipId, setBuilderShipId] = useState<string>(
    initial.ship && SHIPS.some((s) => s.id === initial.ship) ? initial.ship : SHIPS[0].id
  );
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
  const [compareWeaponCat, setCompareWeaponCat] = useState<WeaponCategory | undefined>(
    initial.cat
  );
  const lastHashRef = useRef<string>(window.location.hash);
  const [hashSyncTick, setHashSyncTick] = useState(0);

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
      if (parsed.ship && SHIPS.some((s) => s.id === parsed.ship)) {
        setBuilderShipId(parsed.ship);
      }
      setCompareMode(parsed.mode);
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
      url = buildHashUrl('builder', { ship: builderShipId, stat: statMode });
    } else if (activeTab === 'compare') {
      url =
        compareMode === 'ships'
          ? buildHashUrl('compare', {
              mode: 'ships',
              a: compareShipAId,
              b: compareShipBId,
              stat: statMode,
            })
          : buildHashUrl('compare', {
              mode: 'weapons',
              cat: compareWeaponCat,
              a: compareWeaponAId,
              b: compareWeaponBId,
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
    compareMode,
    compareShipAId,
    compareShipBId,
    compareWeaponAId,
    compareWeaponBId,
    compareWeaponCat,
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

      if (extra?.builderShipId) setBuilderShipId(extra.builderShipId);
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
        url = buildHashUrl('builder', { ship: nextBuilderShip, stat: statMode });
      } else if (tab === 'compare') {
        url =
          nextCompareMode === 'ships'
            ? buildHashUrl('compare', {
                mode: 'ships',
                a: nextCompareShipA,
                b: compareShipBId,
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
      compareMode,
      compareShipAId,
      compareShipBId,
      compareWeaponAId,
      compareWeaponBId,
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

  return (
    <div className="min-h-screen flex flex-col bg-ink-1 text-fg">
      <header className="sticky top-0 z-30 border-b border-fg/8 bg-ink-0">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center gap-x-8">
          <div className="order-1 flex h-14 items-center gap-3">
            <Radar className="size-[18px] text-amber-500" strokeWidth={1.5} aria-hidden="true" />
            <h1 className="text-[15px] font-medium leading-none text-fg">MW Command Hub</h1>
            <span className="hidden xl:inline text-[13px] leading-none text-fg-3">
              Ship & weapon database
            </span>
          </div>

          <div className="order-2 lg:order-3 ml-auto">
            <StatModeToggle statMode={statMode} onChange={setStatMode} />
          </div>

          <nav
            aria-label="Primary Navigation"
            className="order-3 lg:order-2 -ml-3 lg:ml-0 flex w-[calc(100%+0.75rem)] lg:w-auto overflow-x-auto"
          >
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => {
                    if (tab.id !== activeTab) navigateToTab(tab.id);
                  }}
                  className={`relative flex h-11 lg:h-14 items-center gap-2 px-3 text-sm whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                    isActive ? 'text-fg' : 'text-fg-3 hover:text-fg-2'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-amber-500"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            {activeTab === 'catalog' && (
              <CatalogView
                statMode={statMode}
                onOpenInBuilder={handleOpenInBuilder}
                onCompareShip={handleCompareShip}
                onCompareWeapon={handleCompareWeapon}
              />
            )}
            {activeTab === 'builder' && (
              <LoadoutBuilderView
                statMode={statMode}
                selectedShipId={builderShipId}
                onSelectShip={setBuilderShipId}
              />
            )}
            {activeTab === 'compare' && (
              <CompareView
                statMode={statMode}
                initialMode={compareMode}
                initialShipId={compareShipAId}
                initialShipBId={compareShipBId}
                initialWeaponId={compareWeaponAId}
                initialWeaponBId={compareWeaponBId}
                initialWeaponCategory={compareWeaponCat}
                onSyncState={(next) => {
                  setCompareMode(next.mode);
                  setCompareShipAId(next.shipAId);
                  setCompareShipBId(next.shipBId);
                  setCompareWeaponAId(next.weaponAId);
                  setCompareWeaponBId(next.weaponBId);
                  setCompareWeaponCat(next.weaponCategory);
                }}
              />
            )}
            {activeTab === 'market' && <MarketTaxView />}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="border-t border-fg/8 bg-ink-0">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 flex h-12 items-center justify-between text-xs text-fg-3">
          <span>MW Command Hub</span>
          <span>{statMode === 'max' ? 'Showing max-level stats' : 'Showing base stats'}</span>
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
  const options: Array<{ id: StatMode; label: string }> = [
    { id: 'base', label: 'Base' },
    { id: 'max', label: 'Max' },
  ];
  return (
    <div className="flex items-center gap-2">
      <span className="hidden sm:inline text-[13px] text-fg-3">Stats</span>
      <div
        role="group"
        aria-label="Stat level"
        className="inline-flex h-8 items-center rounded-lg border border-fg/8 bg-ink-2 p-0.5"
      >
        {options.map((opt) => {
          const active = statMode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(opt.id)}
              className={`h-full rounded-md px-3 text-[13px] transition-colors duration-150 cursor-pointer ${
                active
                  ? 'bg-ink-4 text-fg shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                  : 'text-fg-3 hover:text-fg-2'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default App;
