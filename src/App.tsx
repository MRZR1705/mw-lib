import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Coins,
  Database,
  GitCompareArrows,
  Radar,
  Sliders,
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
  { id: 'catalog', label: 'Database', icon: <Database className="w-3.5 h-3.5" /> },
  { id: 'builder', label: 'Loadout & DPM', icon: <Wrench className="w-3.5 h-3.5" /> },
  { id: 'compare', label: 'Compare', icon: <GitCompareArrows className="w-3.5 h-3.5" /> },
  { id: 'market', label: 'Market Tax', icon: <Coins className="w-3.5 h-3.5" /> },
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
    <div className="min-h-screen flex flex-col bg-[#090D16] text-slate-100">
      {/* Compact CIC Command Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#090D16]/95">
        <div className="max-w-[1400px] mx-auto px-3 sm:px-5 py-2 flex flex-col md:flex-row md:items-center justify-between gap-2">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-900 border border-slate-800 text-amber-500">
                <Radar className="w-4 h-4" />
              </div>
              <div className="flex items-baseline gap-2">
                <h1 className="text-sm font-bold tracking-wider uppercase text-slate-100">
                  MW // CIC
                </h1>
                <span className="hidden sm:inline-block font-mono-stat text-[10px] text-slate-500 uppercase">
                  NAVAL TELEMETRY DB
                </span>
              </div>
            </div>

            <div className="md:hidden">
              <StatModeToggle statMode={statMode} onChange={setStatMode} />
            </div>
          </div>

          <div className="flex items-center justify-between md:justify-end gap-2.5 overflow-x-auto">
            <nav
              aria-label="Primary Navigation"
              className="inline-flex items-center gap-1 rounded-md bg-slate-900 p-0.5 border border-slate-800"
            >
              {TABS.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      if (tab.id !== activeTab) navigateToTab(tab.id);
                    }}
                    className={`relative flex items-center gap-1.5 rounded-sm px-2.5 py-1.5 text-xs font-medium uppercase tracking-wider whitespace-nowrap transition-colors cursor-pointer ${
                      isActive
                        ? 'text-amber-400 bg-slate-950 border border-amber-500/40'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="hidden md:block">
              <StatModeToggle statMode={statMode} onChange={setStatMode} />
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1400px] w-full mx-auto px-3 sm:px-5 py-4">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.14 }}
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

      {/* Compact Status Footer */}
      <footer className="border-t border-slate-800 bg-[#090D16] py-2.5 px-3 sm:px-5">
        <div className="max-w-[1400px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-1 text-[11px] font-mono-stat text-slate-500">
          <span>MW // COMMAND INFORMATION CENTER</span>
          <span>
            MODE: <strong className="text-amber-500 uppercase">{statMode}</strong>
          </span>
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
  return (
    <div className="inline-flex items-center gap-0.5 rounded-md bg-slate-900 p-0.5 border border-slate-800">
      <Sliders className="w-3 h-3 text-slate-500 ml-1.5 mr-0.5 hidden sm:block" />
      <button
        type="button"
        onClick={() => onChange('base')}
        className={`rounded-sm px-2 py-1 text-[11px] font-mono-stat font-semibold uppercase transition-colors cursor-pointer ${
          statMode === 'base'
            ? 'bg-amber-500/15 text-amber-400 border border-amber-500/40'
            : 'text-slate-400 hover:text-slate-200 border border-transparent'
        }`}
      >
        Base
      </button>
      <button
        type="button"
        onClick={() => onChange('max')}
        className={`rounded-sm px-2 py-1 text-[11px] font-mono-stat font-semibold uppercase transition-colors cursor-pointer ${
          statMode === 'max'
            ? 'bg-amber-500/15 text-amber-400 border border-amber-500/40'
            : 'text-slate-400 hover:text-slate-200 border border-transparent'
        }`}
      >
        Max
      </button>
    </div>
  );
}

export default App;
