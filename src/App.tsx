import { useCallback, useEffect, useState } from 'react';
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
import type { StatMode } from './types/mw';

type MainTab = 'catalog' | 'builder' | 'compare' | 'market';

const TABS: Array<{ id: MainTab; label: string; icon: React.ReactNode }> = [
  { id: 'catalog', label: 'Database Catalog', icon: <Database className="w-4 h-4" /> },
  { id: 'builder', label: 'Loadout & DPM', icon: <Wrench className="w-4 h-4" /> },
  { id: 'compare', label: 'Head-to-Head', icon: <GitCompareArrows className="w-4 h-4" /> },
  { id: 'market', label: 'Artcoin Tax', icon: <Coins className="w-4 h-4" /> },
];

export function App() {
  const getInitialTab = (): MainTab => {
    const hash = window.location.hash.replace('#', '');
    if (hash === 'builder' || hash === 'compare' || hash === 'market') return hash;
    return 'catalog';
  };

  const [activeTab, setActiveTab] = useState<MainTab>(getInitialTab);
  const [statMode, setStatMode] = useState<StatMode>('max');
  const [builderShipId, setBuilderShipId] = useState<string>(SHIPS[0].id);
  const [compareMode, setCompareMode] = useState<'ships' | 'weapons'>('ships');
  const [compareShipId, setCompareShipId] = useState<string>(SHIPS[0].id);
  const [compareWeaponId, setCompareWeaponId] = useState<string>('atmaca');

  useEffect(() => {
    if (!window.history.state?.tab) {
      window.history.replaceState({ tab: activeTab }, '', `#${activeTab}`);
    }

    const onPopState = (e: PopStateEvent) => {
      const nextTab = e.state?.tab as MainTab | undefined;
      if (nextTab && ['catalog', 'builder', 'compare', 'market'].includes(nextTab)) {
        setActiveTab(nextTab);
        if (e.state?.builderShipId) setBuilderShipId(e.state.builderShipId);
        if (e.state?.compareMode) setCompareMode(e.state.compareMode);
        if (e.state?.compareShipId) setCompareShipId(e.state.compareShipId);
        if (e.state?.compareWeaponId) setCompareWeaponId(e.state.compareWeaponId);
      } else {
        setActiveTab('catalog');
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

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
      if (extra?.builderShipId) setBuilderShipId(extra.builderShipId);
      if (extra?.compareMode) setCompareMode(extra.compareMode);
      if (extra?.compareShipId) setCompareShipId(extra.compareShipId);
      if (extra?.compareWeaponId) setCompareWeaponId(extra.compareWeaponId);

      setActiveTab(tab);
      window.history.pushState({ tab, ...extra }, '', `#${tab}`);
    },
    []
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
    <div className="min-h-screen flex flex-col text-slate-100">
      {/* Top Command HUD Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#090d16]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800/90 border border-slate-700/80 text-sky-400">
                <Radar className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-base sm:text-lg font-semibold tracking-tight text-slate-100">
                    MW Command Hub
                  </h1>
                  <span className="hidden sm:inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-mono-stat font-medium bg-slate-800 text-slate-300 border border-slate-700">
                    TIER III
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  Naval Database & Loadout Calculator
                </p>
              </div>
            </div>

            {/* Mobile Stat Toggle */}
            <div className="md:hidden">
              <StatModeToggle statMode={statMode} onChange={setStatMode} />
            </div>
          </div>

          {/* Navigation + Desktop Stat Toggle */}
          <div className="flex items-center justify-between md:justify-end gap-3 overflow-x-auto pb-1 md:pb-0">
            <nav
              aria-label="Primary Navigation"
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900/80 p-1 border border-slate-800"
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
                    className={`relative flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      isActive ? 'text-slate-100' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="active-nav-pill"
                        transition={{ type: 'spring', stiffness: 400, damping: 34 }}
                        className="absolute inset-0 rounded-md bg-slate-800 border border-slate-700"
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-1.5">
                      {tab.icon}
                      <span>{tab.label}</span>
                    </span>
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
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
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
                initialShipId={compareShipId}
                initialWeaponId={compareWeaponId}
              />
            )}
            {activeTab === 'market' && <MarketTaxView />}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800/70 bg-[#040911]/80 py-4 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>MW Command Hub — Modern Warships Tactical Loadout & Market Utility</span>
          <span className="font-mono-stat">
            STAT MODE: <strong className="text-cyan-400 uppercase">{statMode}</strong> • TIER III META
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
    <div className="inline-flex items-center gap-1 rounded-lg bg-slate-900/90 p-1 border border-slate-800">
      <Sliders className="w-3.5 h-3.5 text-slate-500 ml-1.5 mr-0.5 hidden sm:block" />
      <button
        type="button"
        onClick={() => onChange('base')}
        className={`rounded-md px-2.5 py-1 text-[11px] font-mono-stat font-medium uppercase transition-colors cursor-pointer ${
          statMode === 'base'
            ? 'bg-slate-800 text-slate-100 border border-slate-700'
            : 'text-slate-400 hover:text-slate-200 border border-transparent'
        }`}
      >
        Base
      </button>
      <button
        type="button"
        onClick={() => onChange('max')}
        className={`rounded-md px-2.5 py-1 text-[11px] font-mono-stat font-medium uppercase transition-colors cursor-pointer ${
          statMode === 'max'
            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
            : 'text-slate-400 hover:text-slate-200 border border-transparent'
        }`}
      >
        Max Upgrade
      </button>
    </div>
  );
}

export default App;
